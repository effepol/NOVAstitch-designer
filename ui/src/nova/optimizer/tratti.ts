// Module r (boards B243, B244; human decision-maker, rev 2893–2894): beyond «Cucitura dritta fino a» the thread is cut.
// Stretch by stretch: no stretch in sight in the design «Optimise» gives back is longer than the limit; the only ones left
// are the user's own, where the user drew them (a font's or a program's are cut too, boards B245, B250). A longer one is cut
// where it leaves the least: the passages between two pieces go and the first piece is trimmed.
// What a stretch is, and whether it is over: core/trattoScoperto.ts.

import type { DesignObject, PlanData, StitchDocument, Vec2 } from "../../types";
import { heldByOptimize } from "../core/noOptimize";
import { drawnLines, isPassage, overMaxOf } from "./doc";
import { limitOf, type Stretch } from "../core/trattoScoperto";
import { netSide } from "./maiPeggio";
import { ACROSS_MAX, overAlong } from "./nelVerso";
import { measurePlan, type PlanMeasure } from "./planMeasure";

/** A point of a stretch is on another within this (mm). */
const SAME = 0.1;

const toLine = (q: Vec2, line: readonly Vec2[]): number => {
  let best = Infinity;
  for (let k = 1; k < line.length; k++) {
    const a = line[k - 1], b = line[k], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)) : 0;
    best = Math.min(best, Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy));
  }
  return best;
};
/** The stretches in sight of a design sewn by this plan, in sewing order, each with its length and whether it is cut. */
export const stretchesOf = (doc: StitchDocument, plan: PlanData): Stretch[] =>
  measurePlan(doc.objects, plan, { overMax: overMaxOf(doc), sewThrough: limitOf(doc), drawn: drawnLines(doc) }).stretches;

/** The stretches over the limit the user drew: not a passage's, nor between two pieces of a lettering. */
export const drawnByHand = ({ doc, plan, m }: Sewn): Stretch[] =>
  m.longStretches.filter((s) => {
    const a = doc.objects[plan.objects[s.from]], b = doc.objects[plan.objects[s.to]];
    return !isPassage(a) && !isPassage(b) && (a === b || !(a.text && b.text));
  });

/** Whether the stretch lies whole on one the drawn design has. */
const drawnToo = (s: Stretch, drawn: readonly Stretch[]): boolean =>
  drawn.some((d) => s.length <= d.length + SAME && s.points.every((q, k) => toLine(q, d.points) <= SAME && (!k || toLine([(q[0] + s.points[k - 1][0]) / 2, (q[1] + s.points[k - 1][1]) / 2], d.points) <= SAME)));

/** The stretches in sight over the limit that the drawn design does not have. */
export const newStretches = (m: PlanMeasure, drawn: readonly Stretch[]): Stretch[] => m.longStretches.filter((s) => !drawnToo(s, drawn));

export interface Sewn { doc: StitchDocument; plan: PlanData; m: PlanMeasure }

/** The design with its new stretches over the limit cut (as it is, when it has none; what no cut shortens stays: the net refuses it). */
export function cutStretches(start: Sewn, drawn: readonly Stretch[], sew: (doc: StitchDocument) => Sewn): Sewn {
  const over = (x: Sewn) => newStretches(x.m, drawn).reduce((n, s) => n + s.length, 0);
  let now = start, left = over(now);
  while (left > 0) {
    const objs = now.doc.objects, s = newStretches(now.m, drawn)[0];
    // the pieces the stretch goes between: each piece sewn after passages, or straight after another piece, on its way
    let from = now.plan.objects[s.from], to = now.plan.objects[s.to];
    while (from > 0 && isPassage(objs[from])) from--;
    while (to < objs.length - 1 && isPassage(objs[to])) to++;
    let best: Sewn | null = null, bestLeft = left;
    for (let a = from, b = from + 1; b <= to; b++) {
      if (isPassage(objs[b])) continue;
      const one = sew({ ...now.doc, objects: [...objs.slice(0, a), ...cutBetween(objs[a], objs[b]), ...objs.slice(b + 1)] }), l = over(one);
      const less = best ? l - bestLeft || one.m.trims - best.m.trims || one.m.sight - best.m.sight : l - left;
      if (less < -1e-6) (best = one), (bestLeft = l);
      a = b;
    }
    if (!best) return now;
    (now = best), (left = bestLeft);
  }
  return now;
}

/**
 * Board B278 (human decision-maker, rev 2969): where the best way has a piece over the sewing longer than the design allows
 * (thresholds.overMax), it is cut there alone and the rest stays. Not where the cut's tie falls on a column already sewn
 * (rev 2980), nor where it puts a stretch over the limit: such a piece stays, and the net compares it as always. A piece the
 * human decision-maker allows is not cut: the join of two visits of a column (rev 2368, the piece's own `max`), and within a
 * divided group along the stitches under it (rev 2222) or across them where the other way is a trim, as here (rev 2226–2227).
 */
export function cutPieces(start: Sewn, overMax: number, sew: (doc: StitchDocument) => Sewn): Sewn {
  const long = (x: Sewn) => x.m.pieces.filter((p) => p.length > Math.max(overMax, p.max ?? 0) + 1e-9 && !inGroup(x, p));
  const been = new Set<string>();
  let now = start;
  for (;;) {
    const objs = now.doc.objects, left = long(now);
    let next: Sewn | null = null;
    for (const p of left) {
      if (p.from === undefined || p.to === undefined) continue;
      let from = now.plan.objects[p.from], to = now.plan.objects[p.to];
      // a long way to the next piece is sewn in more stitches, the first of them the object's it leaves
      if (from === to && now.plan.objects[p.to + 1] !== to && to < objs.length - 1) to++;
      while (from > 0 && isPassage(objs[from])) from--;
      while (to < objs.length - 1 && isPassage(objs[to])) to++;
      const way = `${objs[from].id} ${objs[to].id}`;
      if (from === to || been.has(way)) continue;
      been.add(way);
      for (let a = from, b = from + 1; b <= to; b++) {
        if (isPassage(objs[b])) continue;
        const one = sew({ ...now.doc, objects: [...objs.slice(0, a), ...cutBetween(objs[a], objs[b]), ...objs.slice(b + 1)] });
        a = b;
        if (long(one).length >= left.length || one.m.tiesOver > now.m.tiesOver + SAME || one.m.longStretches.length > now.m.longStretches.length) continue;
        if (!next || one.m.trims < next.m.trims || (one.m.trims === next.m.trims && one.m.sight < next.m.sight)) next = one;
      }
      if (next) break;
    }
    if (!next) return now;
    now = next;
  }
}

/** A piece over the sewing between two pieces of the same divided group, as the group's own rules allow it. */
function inGroup({ doc, plan, m }: Sewn, p: PlanMeasure["pieces"][number]): boolean {
  if (p.from === undefined || p.to === undefined) return false;
  const ends = [p.from, p.to].map((i) => doc.objects[plan.objects[i]]?.id);
  if (!(doc.nova?.splitGroups ?? []).some((g) => ends.every((id) => g.pieceIds.includes(id) || g.linkIds.includes(id)))) return false;
  return overAlong(doc.objects, plan, { ...m, pieces: [p] }, netSide(m)).across.every((l) => l <= ACROSS_MAX + 1e-9);
}

/** Two pieces with a trim in between, tied off on both sides of it (no `ties` is both ends already, board B177). A locked piece stays as it is. */
function cutBetween(a: DesignObject, b: DesignObject): DesignObject[] {
  const { link: _, ...free } = a;
  return [
    heldByOptimize(a) ? a : ({ ...free, trimAfter: true, ties: a.ties === "end" || a.ties === "none" ? "end" : "both" } as DesignObject),
    heldByOptimize(b) ? b : { ...b, ties: b.ties === "start" || b.ties === "none" ? "start" : "both" },
  ];
}
