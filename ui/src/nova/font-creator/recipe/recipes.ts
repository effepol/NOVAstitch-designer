// Module q (B55, plan approved rev 2518): the recipe of every letter of a font.
//
// Each letter alone, its pieces whole, never cut. Where it starts and ends is chosen among the ends of its
// pieces, so that:
// 1. it is sewn without defects: one trim (the last), no jump, no thread in sight nor over the sewing (but along
//    the satin under it, as «Ottimizza» allows), on the engine's real plan, at 100 % and at the font's smallest
//    and largest size;
// 2. among those, the thread that is not embroidery is the least: the runs hidden under the letter, and the way from
//    the letter before and to the one after, on average. The neighbours are the font's own letters, with their
//    advances and kerning, weighed by one table for every font (pairs.ts).
// A start or an end set by hand stays; the program chooses the other. Every letter's neighbours depend on their own
// starts and ends: rounds over the letters, in their order, until none changes.
//
// The routes are module r's (wholePieces); where it finds none, the lettering's own way of today (sewGlyph), when it
// cuts nothing. No route without defects: no recipe, and the letter is sewn as today.
// Always the same answer: the limits are counts, never time; ties go to the first.

import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { emptyDoc } from "../../../store";
import { mapGeometry } from "../../../lib/textLayout";
import { satinRails } from "../../../lib/multicolorSatin";
import { groupMeasure, zeroAlong } from "../../optimizer/gruppo";
import { wholePieces, ZERO_TOL } from "../../optimizer/pezziInteri";
import type { StradaAEngine } from "../../optimizer/stradaAEngine";
import { pointOf } from "../lettering";
import { endsOf, sewGlyph } from "../rtl";
import { applyRecipe } from "./apply";
import { pairWeight } from "./pairs";
import type { FontLetter, FontPoint, RouteStep } from "./types";

export interface RecipeOptions {
  /** How much closer the pair is set, mm (above zero: closer). */
  kerning?: (left: string, right: string) => number;
  /** The font's smallest and largest size (1 = 100 %). */
  minScale?: number;
  maxScale?: number;
  /** The letters are joined (a script): the start and the end stay where the letter has them today, on the join. */
  joined?: boolean;
  /** Routes computed for one letter, at most; three times as many while none is without defects. */
  tries?: number;
  /** Rounds over the letters, at most. */
  rounds?: number;
}

export interface LetterRecipe {
  steps: RouteStep[];
  /** Whose route it is: module r's whole pieces, or the lettering's of today. */
  from: "whole" | "today";
  /** Thread in sight along the satin under it, mm: allowed, and avoided where the way round is short. */
  along: number;
}

const TRIES = 16;
const ROUNDS = 6;
const HERE = 0.05;
/** A millimetre in sight along a satin counts as this many hidden. */
const IN_SIGHT = 10;
/** A millimetre hidden under the letter against one between two letters, that shows or is cut. */
const HIDDEN = 0.25;

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
const tidy = (p: Vec2): Vec2 => [r6(p[0]), r6(p[1])];

/** The running stitch between the pieces, mm. */
const hiddenWay = (steps: readonly RouteStep[]) => steps.reduce((s, { via }) => s + (via ? via.slice(1).reduce((l, q, i) => l + dist(via[i], q), 0) : 0), 0);

/** A piece as it is drawn, with nothing that says how it was sewn before. */
function bare(o: DesignObject): DesignObject {
  const { start: _s, end: _e, link: _l, ...rest } = o;
  void _s, void _e, void _l;
  return { ...rest, visible: true, locked: false, trimAfter: false, stopAfter: false };
}

/** A letter the recipe can sew: columns and open lines, of one thread. */
export function recipeFits(objects: readonly DesignObject[]): boolean {
  return (
    objects.length > 0 &&
    objects.every((o) => o.thread === objects[0].thread && o.paths.length > 0 && (satinRails(o) !== null || (o.stitch.type === "running" && o.paths.length === 1 && !o.paths[0].closed && o.paths[0].nodes.length > 1)))
  );
}

class Letter {
  readonly objects: DesignObject[];
  readonly doc: StitchDocument;
  /** Where it can start or end: the ends of its pieces, each once. */
  readonly ends: Vec2[] = [];
  readonly hand: { start: Vec2 | null; end: Vec2 | null };
  /** Today's start and end, kept until a recipe is found. */
  start: Vec2;
  end: Vec2;
  recipe: LetterRecipe | null = null;
  private found = false;
  private tried = new Map<string, LetterRecipe | null>();

  constructor(
    readonly letter: FontLetter,
    private eng: StradaAEngine,
    private sizes: number[],
    private tries: number,
    joined: boolean,
  ) {
    this.objects = letter.objects.map(bare);
    this.doc = this.docOf(this.objects);
    const first = endsOf(letter.objects[0])!;
    const last = endsOf(letter.objects[letter.objects.length - 1])!;
    const at = (p?: FontPoint) => (p ? pointOf(this.objects.filter((o) => o.id === p.object), { piece: 0, t: p.t }) : null);
    this.hand = { start: at(letter.start) ?? (joined ? first[0] : null), end: at(letter.end) ?? (joined ? last[1] : null) };
    this.start = this.hand.start ?? first[0];
    this.end = this.hand.end ?? last[1];
    for (const o of this.objects) for (const p of endsOf(o)!) if (!this.ends.some((q) => dist(p, q) < HERE)) this.ends.push(p);
  }

  private docOf(objects: DesignObject[]): StitchDocument {
    return { ...emptyDoc(), threads: [{ id: this.letter.objects[0].thread, name: "", color: "#000000", brand: "", code: "" }], objects };
  }

  /** Sewn at every size without defects: the thread left along a satin, the most of them (mm at 100 %); null: a defect. */
  private clean(steps: RouteStep[]): number | null {
    let along = 0;
    for (const s of this.sizes) {
      const place = ([x, y]: Vec2): Vec2 => [x * s, y * s];
      const objects = s === 1 ? this.objects : this.objects.map((o) => mapGeometry(o, place, null));
      const sewn = applyRecipe(objects, steps, undefined, place);
      if (!sewn) return null;
      const m = groupMeasure(this.docOf(objects), sewn, this.eng);
      if (!zeroAlong(m)) return null;
      along = Math.max(along, m.overAlong / s);
    }
    return along;
  }

  /** The ends as given by hand: a route starts and ends at a piece's end, the hand may have chosen a point inside it. */
  private byHand(steps: RouteStep[]): RouteStep[] | null {
    const out = steps.map((s) => ({ ...s }));
    const { start, end } = this.letter;
    if (start) {
      if (out[0].object !== start.object) return null;
      out[0].start = tidy(this.hand.start!);
      delete out[0].via;
    }
    if (end) {
      if (out[out.length - 1].object !== end.object) return null;
      out[out.length - 1].end = tidy(this.hand.end!);
    }
    return out;
  }

  private whole(S: Vec2, E: Vec2): RouteStep[] | null {
    const w = wholePieces(this.doc, this.objects.map((o) => o.id), this.eng, { start: S, end: E });
    if (!w) return null;
    return w.order.map(({ id, reverse }, k) => {
      const [a, b] = endsOf(this.objects.find((o) => o.id === id)!)!;
      const via = w.links[k];
      return { object: id, start: tidy(reverse ? b : a), end: tidy(reverse ? a : b), ...(via?.length > 1 ? { via: via.map(tidy) } : {}) };
    });
  }

  private today(S: Vec2, E: Vec2): RouteStep[] | null {
    const steps: RouteStep[] = [];
    let via: Vec2[] = [];
    for (const o of sewGlyph(this.objects, S, E, "ltr")) {
      const own = this.objects.some((x) => x.id === o.id);
      const ends = endsOf(o);
      if (!ends || (o as { visitOf?: string }).visitOf || o.span) return null;
      if (!own) {
        // a link of its own, or a part of a cut piece
        if (o.stitch.type !== "running" || o.paths.length !== 1) return null;
        for (const n of o.paths[0].nodes) via.push(tidy(n.p));
        continue;
      }
      steps.push({ object: o.id, start: tidy(ends[0]), end: tidy(ends[1]), ...(via.length > 1 ? { via } : {}) });
      via = [];
    }
    // a run after the last piece takes the needle across its end, to E: the recipe ends with the piece
    return steps.length === this.objects.length ? steps : null;
  }

  /** The route from S to E without defects; null: none, or no tries left. */
  private route(i: number, j: number, S: Vec2, E: Vec2): LetterRecipe | null {
    const key = `${i}-${j}`;
    const known = this.tried.get(key);
    if (known !== undefined) return known;
    if (this.tried.size >= (this.found ? this.tries : this.tries * 3)) return null;
    let found: LetterRecipe | null = null;
    for (const from of ["whole", "today"] as const) {
      const raw = from === "whole" ? this.whole(S, E) : this.today(S, E);
      const steps = raw && this.byHand(raw);
      const along = steps && this.clean(steps);
      if (steps && along !== null && (!found || along < found.along - ZERO_TOL)) found = { steps, from, along };
      if (found && found.along <= ZERO_TOL) break;
    }
    this.tried.set(key, found);
    if (found) this.found = true;
    return found;
  }

  /** The best start and end for these neighbours; true when they changed. */
  choose(before: (p: Vec2) => number, after: (p: Vec2) => number): boolean {
    const S = this.hand.start ? [this.hand.start] : this.ends;
    const E = this.hand.end ? [this.hand.end] : this.ends;
    const from = S.map(before);
    const to = E.map(after);
    const pairs = S.flatMap((s, i) => E.map((e, j) => ({ i, j, s, e, cost: from[i] + to[j] })))
      // back where it started: only for a letter with nowhere else to end
      .filter((p) => S.length * E.length === 1 || dist(p.s, p.e) >= HERE)
      .sort((a, b) => a.cost - b.cost || a.i - b.i || a.j - b.j);
    // the way to the neighbours is known at once, the way hidden under the letter only with its route: no pair whose
    // first alone is longer than the best whole can win
    let best: { r: LetterRecipe; cost: number } | null = null;
    for (const p of pairs) {
      if (best && p.cost >= best.cost - 1e-9) break;
      const r = this.route(p.i, p.j, p.s, p.e);
      const cost = r ? p.cost + hiddenWay(r.steps) * HIDDEN + r.along * IN_SIGHT : 0;
      if (r && (!best || cost < best.cost - 1e-9)) best = { r, cost };
    }
    if (!best) return false;
    const { steps } = best.r;
    const start = steps[0].via?.[0] ?? steps[0].start;
    const end = steps[steps.length - 1].end;
    const changed = !this.recipe || dist(start, this.start) > 1e-6 || dist(end, this.end) > 1e-6;
    this.recipe = best.r;
    this.start = start;
    this.end = end;
    return changed;
  }
}

/** The recipes of a font's letters, by name; a letter without one is not in the answer. */
export function letterRecipes(letters: readonly FontLetter[], eng: StradaAEngine, p: RecipeOptions = {}): Map<string, LetterRecipe> {
  const sizes = [...new Set([1, p.minScale ?? 1, p.maxScale ?? 1])];
  const all = letters.filter((l) => l.objects.some((o) => endsOf(o))).map((l) => (recipeFits(l.objects) ? new Letter(l, eng, sizes, p.tries ?? TRIES, !!p.joined) : null));
  const work = all.filter((l): l is Letter => !!l);
  const kern = p.kerning ?? (() => 0);
  // every neighbour with its weight and how far it stands, once
  const beside = work.map((l) => ({
    before: work.map((n) => ({ n, w: pairWeight(n.letter.name, l.letter.name), dx: kern(n.letter.name, l.letter.name) - n.letter.advance })),
    after: work.map((n) => ({ n, w: pairWeight(l.letter.name, n.letter.name), dx: l.letter.advance - kern(l.letter.name, n.letter.name) })),
  }));
  const mean = (list: (typeof beside)[number]["before"], at: (n: Letter) => Vec2) => {
    const total = list.reduce((s, x) => s + x.w, 0);
    return (q: Vec2) => list.reduce((s, x) => { const [ex, ey] = at(x.n); return s + x.w * dist(q, [ex + x.dx, ey]); }, 0) / total;
  };
  for (let round = 0; round < (p.rounds ?? ROUNDS); round++) {
    let changed = false;
    work.forEach((l, i) => {
      if (l.choose(mean(beside[i].before, (n) => n.end), mean(beside[i].after, (n) => n.start))) changed = true;
    });
    if (!changed) break;
  }
  return new Map(work.filter((l) => l.recipe).map((l) => [l.letter.name, l.recipe!]));
}
