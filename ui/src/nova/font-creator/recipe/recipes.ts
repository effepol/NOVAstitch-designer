// Module q (B55, plan approved rev 2518): the recipe of every letter of a font.
//
// Each letter alone, its pieces whole, never cut. Where it starts and ends is chosen among the ends of its
// pieces, so that:
// 1. it is sewn without defects: one trim (the last), no jump, no thread in sight nor over the sewing (but along
//    the satin under it, as «Ottimizza» allows), on the engine's real plan, at 100 % and at the font's smallest
//    and largest size;
// 2. among those, the thread that is not embroidery is the least: the runs hidden under the letter, and the way from
//    the letter before and to the one after, on average. The neighbours are the font's own letters, with their
//    advances and kerning, weighed by one table for every font (pairs.ts);
// 3. never worse than the letter as the font draws it (rev 2523): no more thread in sight, nor over the sewing. (That no
//    word is cut more often than today depends on its letters: the lettering sees to it, where it knows them.)
// A start or an end set by hand stays; the program chooses the other. Every letter's neighbours depend on their own
// starts and ends: rounds over the letters, in their order, until none changes.
//
// The routes are module r's (wholePieces); where it finds none, the lettering's own way of today (sewGlyph), when it
// cuts nothing. No route without defects: no recipe, and the letter is sewn as today.
// Always the same answer: the limits are counts, never time; ties go to the first.

import type { DesignObject, PlanData, StitchDocument, Vec2 } from "../../../types";
import { emptyDoc } from "./emptyDoc";
import { mapGeometry } from "../../../lib/textLayout";
import { satinRails } from "../../../lib/multicolorSatin";
import { groupMeasure, zeroAlong } from "../../optimizer/gruppo";
import { groupObjects, wholePieces, ZERO_TOL } from "../../optimizer/pezziInteri";
import { unsewn } from "../../optimizer/planMeasure";
import { planWith, type StradaAEngine } from "../../optimizer/stradaAEngine";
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
  /** The letters are joined (a script): the start and the end stay where the letter has them today, on the join. Not
   *  said: seen on the letters, side by side (joinedSides): in a script the capitals often join only what follows. */
  joined?: boolean;
  /** Routes computed for one letter, at most; three times as many while none is without defects. */
  tries?: number;
  /** Rounds over the letters, at most. */
  rounds?: number;
  /** Routes computed before for a letter that has not changed (cache.ts): only spares the computing, never the answer. */
  known?: (letter: string) => RouteMemory | undefined;
  /** This letter alone, its neighbours as drawn: its routes computed ahead, beside other letters' (client.ts). */
  only?: string;
  /** With `only`: of the routes it would try, one every `of` from `at`; `all`: also the ones tried only while none is
   *  without defects. */
  share?: { at: number; of: number; all?: boolean };
  /** How far it has gone: letter `done` of `of`, in a round (the first is by far the longest). */
  onProgress?: (p: { round: number; done: number; of: number }) => void;
}

/** What is kept of a letter: the route found from one point to another; null: none without defects. */
export type RouteMemory = Map<string, LetterRecipe | null>;

export interface LetterRecipe {
  steps: RouteStep[];
  /** Whose route it is: module r's whole pieces, the font's own, or the lettering's «a rami». */
  from: "whole" | "drawn" | "today";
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
/** The machine sews on to the next letter up to here, in sight (mm); beyond it cuts. It is the starting value of the
 *  machine's «sew straight up to» (sewThrough): a font's recipes do not depend on the settings of the machine at hand. */
const SEWN_ON = 3;
/** What a cut between two letters weighs, in mm of thread between them. */
const CUT = 20;
/** Two letters meet when one starts this near the end of the other (mm), and a side is on the join when it meets at
 *  least this part of its neighbours. */
const MEET = 1;
const MOSTLY = 0.5;

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
const tidy = (p: Vec2): Vec2 => [r6(p[0]), r6(p[1])];

const startOf = ({ steps }: LetterRecipe): Vec2 => steps[0].via?.[0] ?? steps[0].start;
const endOf = ({ steps }: LetterRecipe): Vec2 => steps[steps.length - 1].end;
/** The running stitch between the pieces, mm. */
export const hiddenWay = (steps: readonly RouteStep[]) => steps.reduce((s, { via }) => s + (via ? via.slice(1).reduce((l, q, i) => l + dist(via[i], q), 0) : 0), 0);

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

export class Letter {
  readonly objects: DesignObject[];
  readonly doc: StitchDocument;
  /** Where it can start or end: the ends of its pieces, each once. */
  readonly ends: Vec2[] = [];
  readonly hand: { start: Vec2 | null; end: Vec2 | null };
  /** Where the font starts and ends it as drawn; `start` and `end` are these until a recipe is found. */
  readonly drawn: { start: Vec2; end: Vec2 };
  /** What it leaves in sight and over the sewing as drawn, at each size; measured only when a route is looked for. */
  private asDrawnNet: { sight: number; over: number; trims: number }[] | null = null;
  start: Vec2;
  end: Vec2;
  recipe: LetterRecipe | null = null;
  private readonly asDrawn: DesignObject[];
  private found = false;
  private tried = new Map<string, LetterRecipe | null>();

  constructor(
    readonly letter: FontLetter,
    private eng: StradaAEngine,
    private sizes: number[],
    private tries: number,
    joined: { start: boolean; end: boolean },
    private memory?: RouteMemory,
  ) {
    // as in a lettering: the measure tells a run that joins two pieces from an embroidered line by this mark (without
    // it a run left in sight counts as embroidery, and any route looks clean)
    const inText = (o: DesignObject) => ({ ...o, text: { group: "recipe", letter: 0, glyph: letter.name } }) as unknown as DesignObject;
    this.objects = letter.objects.map((o) => inText(bare(o)));
    this.asDrawn = (letter.drawn ?? letter.objects).map(inText);
    this.doc = this.docOf(this.objects);
    const first = endsOf(this.asDrawn[0])!;
    const last = endsOf(this.asDrawn[this.asDrawn.length - 1])!;
    const at = (p?: FontPoint) => (p ? pointOf(this.objects.filter((o) => o.id === p.object), { piece: 0, t: p.t }) : null);
    this.hand = { start: at(letter.start) ?? (joined.start ? first[0] : null), end: at(letter.end) ?? (joined.end ? last[1] : null) };
    this.drawn = { start: first[0], end: last[1] };
    this.start = this.hand.start ?? first[0];
    this.end = this.hand.end ?? last[1];
    for (const o of this.objects) for (const p of endsOf(o)!) if (!this.ends.some((q) => dist(p, q) < HERE)) this.ends.push(p);
    for (const p of [first[0], last[1]]) if (!this.ends.some((q) => dist(p, q) < HERE)) this.ends.push(p);
  }

  private drawnNet() {
    return (this.asDrawnNet ??= this.sizes.map((s) => {
      const objects = this.asDrawn.map((o) => mapGeometry(o, ([x, y]) => [x * s, y * s], null));
      const m = groupMeasure(this.docOf(objects), objects, this.eng);
      return { sight: m.sight, over: m.piecesLen, trims: m.trims };
    }));
  }

  /** In `parts` that do not touch: as drawn it has more trims than one a part, or thread in sight or over the sewing. */
  worthParts(parts: number): boolean {
    return this.drawnNet().some((n) => n.trims > parts || n.sight > ZERO_TOL || n.over > ZERO_TOL);
  }

  private docOf(objects: DesignObject[]): StitchDocument {
    return { ...emptyDoc(), threads: [{ id: this.letter.objects[0].thread, name: "", color: "#000000", brand: "", code: "" }], objects };
  }

  /** The plan of its pieces as drawn, at each size. */
  private drawnPlan: PlanData[] = [];

  /** B127: is a divided column sewn from end to end, on the engine's plan? Asked with the net of «Ottimizza» (unsewn): the
   *  other measures count trims and thread in sight, and half a letter left bare has none of the two. */
  private sewnToTheEnd(steps: RouteStep[], i: number, objects: DesignObject[], sewn: DesignObject[]): boolean {
    if (!steps.some((s) => s.span)) return true;
    const plan = (this.drawnPlan[i] ??= planWith(this.eng, this.docOf(objects)));
    return !unsewn({ objects, plan }, { objects: sewn, plan: planWith(this.eng, this.docOf(sewn)) }).some((o) => o.missing);
  }

  /** Sewn at every size without defects and never worse than drawn: the thread left along a satin, the most of them (mm at 100 %); null: a defect. `spare`: the trims between parts that do not touch. */
  clean(steps: RouteStep[], spare = 0): number | null {
    let along = 0;
    const net = this.drawnNet();
    for (const [i, s] of this.sizes.entries()) {
      const place = ([x, y]: Vec2): Vec2 => [x * s, y * s];
      const objects = s === 1 ? this.objects : this.objects.map((o) => mapGeometry(o, place, null));
      const sewn = applyRecipe(objects, steps, undefined, place);
      if (!sewn) return null;
      const m = groupMeasure(this.docOf(objects), sewn, this.eng);
      if (!zeroAlong(m, spare) || (spare && m.trims > net[i].trims) || m.sight > net[i].sight + ZERO_TOL || m.piecesLen > net[i].over + ZERO_TOL) return null;
      if (!this.sewnToTheEnd(steps, i, objects, sewn)) return null;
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
    // the ends as module r sets them: which end is the first, in a column sewn backwards, is its own reading
    const sewn = new Map(groupObjects(this.doc, w.order, w.links).map((o) => [o.id, o]));
    return w.order.map(({ id }, k) => {
      const { start, end } = sewn.get(id)!;
      const via = w.links[k];
      return { object: id, start: tidy(start!), end: tidy(end!), ...(via?.length > 1 ? { via: via.map(tidy) } : {}) };
    });
  }

  /** A letter with its runs as steps; null when a piece is cut, or sewn twice. */
  private read(sewn: readonly DesignObject[]): RouteStep[] | null {
    const steps: RouteStep[] = [];
    let via: Vec2[] = [];
    for (const o of sewn) {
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
  private route(S: Vec2, E: Vec2): LetterRecipe | null {
    const key = `${S} ${E}`;
    const known = this.tried.get(key);
    if (known !== undefined) return known;
    if (this.tried.size >= (this.found ? this.tries : this.tries * 3)) return null;
    const before = this.memory?.get(key);
    const found = before === undefined ? this.search(S, E) : before;
    this.memory?.set(key, found);
    this.tried.set(key, found);
    if (found) this.found = true;
    return found;
  }

  private search(S: Vec2, E: Vec2): LetterRecipe | null {
    let found: LetterRecipe | null = null;
    for (const from of ["whole", "drawn", "today"] as const) {
      if (from === "drawn" && (dist(S, this.drawn.start) > HERE || dist(E, this.drawn.end) > HERE)) continue;
      const raw = from === "whole" ? this.whole(S, E) : this.read(from === "drawn" ? this.asDrawn : sewGlyph(this.objects, S, E, "ltr"));
      const steps = raw && this.byHand(raw);
      const along = steps && this.clean(steps);
      if (steps && along !== null && (!found || along < found.along - ZERO_TOL)) found = { steps, from, along };
      if (found && found.along <= ZERO_TOL) break;
    }
    return found;
  }

  /** Its starts and ends, the best for these neighbours first. */
  private pairs(before: (p: Vec2) => number, after: (p: Vec2) => number) {
    const S = this.hand.start ? [this.hand.start] : this.ends;
    const E = this.hand.end ? [this.hand.end] : this.ends;
    const from = S.map(before);
    const to = E.map(after);
    return S.flatMap((s, i) => E.map((e, j) => ({ i, j, s, e, cost: from[i] + to[j] })))
      // back where it started: only for a letter with nowhere else to end
      .filter((p) => S.length * E.length === 1 || dist(p.s, p.e) >= HERE)
      .sort((a, b) => a.cost - b.cost || a.i - b.i || a.j - b.j);
  }

  /** Some of the routes to look for, whatever the others give. */
  ahead(before: (p: Vec2) => number, after: (p: Vec2) => number, { at, of, all }: { at: number; of: number; all?: boolean }): void {
    this.pairs(before, after)
      .slice(0, all ? this.tries * 3 : this.tries)
      .forEach((p, i) => {
        if (i % of === at) this.route(p.s, p.e);
      });
  }

  /** The best start and end for these neighbours; true when they changed. */
  choose(before: (p: Vec2) => number, after: (p: Vec2) => number): boolean {
    const pairs = this.pairs(before, after);
    // the way to the neighbours is known at once, the way hidden under the letter only with its route: no pair whose
    // first alone is longer than the best whole can win
    let best: { r: LetterRecipe; cost: number } | null = null;
    for (const p of pairs) {
      if (best && p.cost >= best.cost - 1e-9) break;
      const r = this.route(p.s, p.e);
      const cost = r ? p.cost + hiddenWay(r.steps) * HIDDEN + r.along * IN_SIGHT : 0;
      if (r && (!best || cost < best.cost - 1e-9)) best = { r, cost };
    }
    if (!best) return false;
    const start = startOf(best.r);
    const end = endOf(best.r);
    const changed = !this.recipe || dist(start, this.start) > 1e-6 || dist(end, this.end) > 1e-6;
    this.recipe = best.r;
    this.start = start;
    this.end = end;
    return changed;
  }
}

interface Beside<T> { n: T; w: number; dx: number }
/** Every letter's neighbours before and after it, with how often they are and how far they stand (mm, at 100 %). */
function neighbours<T extends { name: string; advance: number }>(l: T, all: readonly T[], kern: (a: string, b: string) => number): { before: Beside<T>[]; after: Beside<T>[] } {
  return {
    before: all.map((n) => ({ n, w: pairWeight(n.name, l.name), dx: kern(n.name, l.name) - n.advance })),
    after: all.map((n) => ({ n, w: pairWeight(l.name, n.name), dx: l.advance - kern(l.name, n.name) })),
  };
}

/** The sides of each letter that are on a join: there the font ends one letter where it starts the next. */
export function joinedSides(letters: readonly FontLetter[], kern: (left: string, right: string) => number = () => 0): Map<string, { start: boolean; end: boolean }> {
  const all = letters.flatMap((l) => {
    const drawn = (l.drawn ?? l.objects).filter((o) => o.visible !== false && endsOf(o));
    return drawn.length ? [{ name: l.name, advance: l.advance, start: endsOf(drawn[0])![0], end: endsOf(drawn[drawn.length - 1])![1] }] : [];
  });
  type Side = (typeof all)[number];
  const meets = (list: Beside<Side>[], mine: Vec2, other: "start" | "end") => {
    const total = list.reduce((s, x) => s + x.w, 0);
    return total > 0 && list.reduce((s, x) => s + (dist(mine, [x.n[other][0] + x.dx, x.n[other][1]]) <= MEET ? x.w : 0), 0) >= total * MOSTLY;
  };
  return new Map(
    all.map((l) => {
      const { before, after } = neighbours(l, all, kern);
      return [l.name, { start: meets(before, l.start, "end"), end: meets(after, l.end, "start") }];
    }),
  );
}

/** The recipes of a font's letters, by name; a letter without one is not in the answer. */
export function letterRecipes(letters: readonly FontLetter[], eng: StradaAEngine, p: RecipeOptions = {}): Map<string, LetterRecipe> {
  const sizes = [...new Set([1, p.minScale ?? 1, p.maxScale ?? 1])];
  const kern = p.kerning ?? (() => 0);
  const joins = p.joined === undefined ? joinedSides(letters, kern) : null;
  const sidesOf = (l: FontLetter) => joins?.get(l.name) ?? { start: !!p.joined, end: !!p.joined };
  const all = letters.filter((l) => l.objects.some((o) => endsOf(o))).map((l) => (recipeFits(l.objects) ? new Letter(l, eng, sizes, p.tries ?? TRIES, sidesOf(l), p.known?.(l.name)) : null));
  const work = all.filter((l): l is Letter => !!l);
  // every neighbour with its weight and how far it stands, once
  const names = work.map((l, at) => ({ name: l.letter.name, advance: l.letter.advance, at }));
  const beside = names.map((l) => neighbours(l, names, kern));
  // the thread between two letters, and the cut it costs where the machine does not sew on, at the sizes of the font
  const way = (d: number) => d + (CUT * sizes.filter((s) => d * s > SEWN_ON).length) / sizes.length;
  const mean = (list: Beside<(typeof names)[number]>[], at: (n: Letter) => Vec2) => {
    const total = list.reduce((s, x) => s + x.w, 0);
    return (q: Vec2) => list.reduce((s, x) => { const [ex, ey] = at(work[x.n.at]); return s + x.w * way(dist(q, [ex + x.dx, ey])); }, 0) / total;
  };
  for (let round = 0; round < (p.only !== undefined ? 1 : (p.rounds ?? ROUNDS)); round++) {
    let changed = false;
    work.forEach((l, i) => {
      if (p.only !== undefined && l.letter.name !== p.only) return;
      const [before, after] = [mean(beside[i].before, (n) => n.end), mean(beside[i].after, (n) => n.start)];
      if (p.share) l.ahead(before, after, p.share);
      else if (l.choose(before, after)) changed = true;
      p.onProgress?.({ round, done: i + 1, of: work.length });
    });
    if (!changed) break;
  }
  return new Map(work.filter((l) => l.recipe).map((l) => [l.letter.name, l.recipe!]));
}
