// Module q (B62, PR 4): the letters no recipe without defects was found for. A font file holds clean letters: without
// the font's own runs these would be sewn worse than today. So the way the font sews them today is written as their
// recipe, defects and all. Where it can't be written (a piece cut, or sewn twice; a run after the last piece that sews
// something), or would not be as good as today at every size, null: the letter keeps the font's runs as pieces.

import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { emptyDoc } from "../../../store";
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

/** As good as today: nothing more of what a sewn word is judged by. Not looked at: the travel with the thread cut
 *  (cutTravel), that leaves no thread and follows from the trims, never more here. */
const asGood = (n: GroupMeasure, t: GroupMeasure) =>
  n.trims <= t.trims && n.jumps <= t.jumps && n.sight <= t.sight + ZERO_TOL && n.piecesLen <= t.piecesLen + ZERO_TOL && (n.fillPiecesLen ?? 0) <= (t.fillPiecesLen ?? 0) + ZERO_TOL && (n.sparse ?? 0) <= (t.sparse ?? 0) + ZERO_TOL;

/** The recipe that sews the letter as the font does today; null: it can't be written, the letter keeps its runs. */
export function todaysRecipe(letter: FontLetter, eng: StradaAEngine, sizes: readonly number[]): RouteStep[] | null {
  const inText = (o: DesignObject) => ({ ...o, text: { group: "recipe", letter: 0, glyph: letter.name } }) as unknown as DesignObject;
  const drawn = (letter.drawn ?? letter.objects).map(inText);
  const clean = letter.objects.map((o) => {
    const { start: _s, end: _e, link: _l, ...rest } = o;
    void _s, void _e, void _l;
    return inText({ ...rest, trimAfter: false, stopAfter: false });
  });
  const ends = glyphEnds(drawn);
  if (!ends) return null;
  const today = sewLetter(drawn, ends.start, ends.end);
  const threads = [...new Set(drawn.map((o) => o.thread))].map((id) => ({ id, name: "", color: "#000000", brand: "", code: "" }));
  const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads, objects });
  const tries = sizes.map((s) => {
    const place = ([x, y]: Vec2): Vec2 => [x * s, y * s];
    const at = (objs: readonly DesignObject[]) => (s === 1 ? [...objs] : objs.map((o) => mapGeometry(o, place, null)));
    const scaled = at(drawn);
    const base = glyphEnds(scaled)!;
    const now = groupMeasure(docOf(scaled), sewLetter(scaled, base.start, base.end), eng);
    return { place, objects: at(clean), now };
  });
  for (const onRuns of [false, true]) {
    const steps = stepsOf(today, clean, onRuns);
    if (!steps) return null;
    const good = tries.every(({ place, objects, now }) => {
      const sewn = applyRecipe(objects, steps, undefined, place);
      return !!sewn && asGood(groupMeasure(docOf(objects), sewn, eng), now);
    });
    if (good) return steps;
  }
  return null;
}
