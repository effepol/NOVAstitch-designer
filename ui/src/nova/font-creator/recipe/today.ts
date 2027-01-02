// Module q (B62, PR 4): the letters no recipe without defects was found for. A font file holds clean letters: without
// the font's own runs these would be sewn worse than today. So the way the font sews them today is written as their
// recipe, defects and all. Where it can't be written (a piece cut, or sewn twice; a run after the last piece that sews
// something), or would not be as good as today at every size, null: the letter keeps the font's runs as pieces.

import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { emptyDoc } from "./emptyDoc";
import { satinRails } from "../../../lib/multicolorSatin";
import { mapGeometry } from "../../../lib/textLayout";
import { groupMeasure, type GroupMeasure } from "../../optimizer/gruppo";
import { ZERO_TOL } from "../../optimizer/pezziInteri";
import type { StradaAEngine } from "../../optimizer/stradaAEngine";
import { sewLetter } from "../lettering";
import { endsOf, glyphEnds } from "../rtl";
import { applyRecipe } from "./apply";
import type { FontLetter, RouteStep } from "./types";

const r6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;
const tidy = (p: Vec2): Vec2 => [r6(p[0]), r6(p[1])];

/** An end of a piece this near the run beside it (mm) is written where the run touches it. It never says where the thread is cut. */
const NEAR = 3;
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * A letter as sewn, as steps: its pieces in their order, the runs between them, a jump or a trim where the font has one.
 * `onRuns`: a piece starts and ends where the runs beside it touch it, instead of at the middle of its own ends. Runs
 * after a cut (under the dot of an i) are left out: a recipe has no place for them, and the dot starts at its own end.
 */
export function stepsOf(sewn: readonly DesignObject[], pieces: readonly DesignObject[], onRuns = false): RouteStep[] | null {
  const steps: RouteStep[] = [];
  let via: Vec2[] = [];
  let cut: "trim" | "jump" | undefined;
  for (const o of sewn) {
    if (o.visible === false) continue;
    const ends = endsOf(o);
    if (!ends || o.visitOf || o.span) return null;
    if (pieces.some((x) => x.id === o.id)) {
      const start = onRuns && via.length > 1 && dist(via[via.length - 1], ends[0]) < NEAR ? via[via.length - 1] : tidy(ends[0]);
      steps.push({ object: o.id, start, end: tidy(ends[1]), ...(via.length > 1 ? { via } : {}), ...(cut ? { link: cut } : {}) });
      via = [];
      cut = undefined;
    } else {
      if (o.stitch.type !== "running" || o.paths.length !== 1) return null;
      const line = o.paths[0].nodes.map((n) => tidy(n.p));
      const last = steps[steps.length - 1];
      if (onRuns && last && !via.length && line.length && dist(line[0], last.end) < NEAR) last.end = line[0];
      if (!cut) via.push(...line);
    }
    const c = o.trimAfter ? "trim" : o.link === "jump" ? "jump" : undefined;
    if (c && via.length) return null;
    cut = c ?? cut;
  }
  return steps.length === pieces.length ? steps : null;
}

/** As good as today, but for the thread in sight: nothing more of what a sewn word is judged by. Not looked at: the travel with the thread cut
 *  (cutTravel), that leaves no thread and follows from the trims, never more here. */
const asGood = (n: GroupMeasure, t: GroupMeasure) =>
  n.trims <= t.trims && n.jumps <= t.jumps && n.piecesLen <= t.piecesLen + ZERO_TOL && (n.fillPiecesLen ?? 0) <= (t.fillPiecesLen ?? 0) + ZERO_TOL && (n.sparse ?? 0) <= (t.sparse ?? 0) + ZERO_TOL;

/** The point, and the two corners of the end of its column it stands at: from the middle the needle sews half a row
 *  more, in sight, to reach the corner where the rows start (B85). */
function corners(o: DesignObject | undefined, p: Vec2): Vec2[] {
  const rails = o && satinRails(o);
  if (!rails) return [p];
  const n = Math.min(rails[0].length, rails[1].length) - 1;
  const caps = [0, n].map((k): [Vec2, Vec2] => [tidy(rails[0][k]), tidy(rails[1][k])]);
  const far = ([a, b]: [Vec2, Vec2]) => dist(p, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  return [p, ...(far(caps[0]) <= far(caps[1]) ? caps[0] : caps[1])];
}

/**
 * The recipe that sews the letter as the font does today, or with less thread in sight over all the sizes, and nothing else
 * worse at any. At one size it may leave a little more in sight: the lettering sews such a word as today (measured.ts).
 * `free`: the sides the program may choose; there it also tries the corners of the column. Null: it can't be written (the
 * letter keeps its runs), or the font has no runs and nothing is gained.
 */
export function todaysRecipe(letter: FontLetter, eng: StradaAEngine, sizes: readonly number[], free: { start?: boolean; end?: boolean } = {}): RouteStep[] | null {
  // the runs the lettering adds too: without this mark the measure takes them for embroidery, and today looks clean
  const inText = (o: DesignObject) => ({ ...o, text: { group: "recipe", letter: 0, glyph: letter.name } }) as unknown as DesignObject;
  const drawn = (letter.drawn ?? letter.objects).map(inText);
  const clean = letter.objects.map((o) => {
    const { start: _s, end: _e, link: _l, ...rest } = o;
    void _s, void _e, void _l;
    return inText({ ...rest, trimAfter: false, stopAfter: false });
  });
  const ends = glyphEnds(drawn);
  if (!ends) return null;
  const sewn = drawn.filter((o) => o.visible !== false && endsOf(o));
  const threads = [...new Set(drawn.map((o) => o.thread))].map((id) => ({ id, name: "", color: "#000000", brand: "", code: "" }));
  const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads, objects });
  const tries = sizes.map((s) => {
    const place = ([x, y]: Vec2): Vec2 => [x * s, y * s];
    const at = (objs: readonly DesignObject[]) => (s === 1 ? [...objs] : objs.map((o) => mapGeometry(o, place, null)));
    const scaled = at(drawn);
    const base = glyphEnds(scaled)!;
    const sewnToday = sewLetter(scaled, base.start, base.end).map(inText);
    return { place, objects: at(clean), now: groupMeasure(docOf(sewnToday), sewnToday, eng) };
  });
  const measured = (steps: RouteStep[], { place, objects }: (typeof tries)[number]) => {
    const out = applyRecipe(objects, steps, undefined, place);
    return out && groupMeasure(docOf(out), out, eng);
  };
  // no runs to lose: only for less thread in sight
  const bare = clean.length === sewn.length;
  let best: { steps: RouteStep[]; sight: number } | null = null;
  const all = (m: readonly GroupMeasure[]) => m.reduce((s, x) => s + x.sight, 0);
  const today = all(tries.map((t) => t.now));
  const least = () => best?.sight ?? (bare ? today : today + 2 * ZERO_TOL);
  const from = free.start ? corners(sewn[0], ends.start) : [ends.start];
  const to = free.end ? corners(sewn[sewn.length - 1], ends.end) : [ends.end];
  for (const S of from)
    for (const E of to) {
      const way = sewLetter(drawn, S, E);
      for (const onRuns of [false, true]) {
        const steps = stepsOf(way, clean, onRuns);
        if (!steps) break;
        // from the point itself, and to it, when it is on the piece sewn there
        const there = steps.map((x) => ({ ...x }));
        const last = there[there.length - 1];
        if (there[0].object === sewn[0].id) {
          there[0].start = tidy(S);
          delete there[0].via;
        }
        if (last.object === sewn[sewn.length - 1].id) last.end = tidy(E);
        for (const x of [steps, there]) {
          const got: GroupMeasure[] = [];
          for (const t of tries) {
            const m = measured(x, t);
            if (!m || !asGood(m, t.now)) break;
            got.push(m);
          }
          if (got.length === tries.length && all(got) < least() - ZERO_TOL) best = { steps: x, sight: all(got) };
        }
      }
    }
  return (best as { steps: RouteStep[] } | null)?.steps ?? null;
}
