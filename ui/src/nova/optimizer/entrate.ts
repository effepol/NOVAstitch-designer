// Module r, board B216 (rev 2813, human decision-maker: in a lettering no passage in sight is longer than 3 mm). The route
// measures the way between two letters where they are nearest; the engine begins the next column at the first point of its
// underlay, which can be on its far side: with slanted rows a way of 2.5 mm was sewn as one of 4. So, on the design as
// chosen, a passage enters the column from its near side and goes to that point under it. What is still too long is cut.
// Designs without letters: nothing changes.

import type { DesignObject, PlanData, StitchDocument, Vec2 } from "../../types";
import { FLAG } from "../../types";
import { heldByOptimize } from "../core/noOptimize";
import { isPassage } from "./doc";
import type { PlanMeasure } from "./planMeasure";
import { passageStitch, rails } from "./postman";

const INSIDE = 0.3; // mm: how far inside the column's side the passage begins, under its rows
const LESS = 0.1; // mm in sight: a passage that spares no more than this is not worth its two stitches
const SAME = 0.05; // mm: two stitches as long, on one line (the plan is rounded)
const TOL = 0.01; // mm, as the net's (maiPeggio.ts)

export interface Sewn { doc: StitchDocument; plan: PlanData; m: PlanMeasure }
export interface EntryTools {
  sew: (doc: StitchDocument) => Sewn;
  /** The design's «sew straight up to» (mm). */
  sewThrough: number;
  /** Whether the new one is no worse than the old for the net, thread in sight aside. */
  fine: (now: Sewn, was: Sewn) => boolean;
}

const d = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const toward = (a: Vec2, b: Vec2, by: number): Vec2 => { const L = d(a, b); return L > 2 * by ? [a[0] + ((b[0] - a[0]) * by) / L, a[1] + ((b[1] - a[1]) * by) / L] : a; };

/** The point of a column's outline nearest to `q`, a hair inside. */
function nearSide(o: DesignObject, q: Vec2): Vec2 | null {
  const r = rails(o);
  if (!r) return null;
  const n = Math.min(r[0].length, r[1].length), h = n >> 1;
  let best: { p: Vec2; in: Vec2 } | null = null;
  const look = (a: Vec2, b: Vec2, into: Vec2) => {
    const L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, t = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / L2)) : 0;
    const p: Vec2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (!best || d(p, q) < d(best.p, q)) best = { p, in: into };
  };
  for (const k of [0, 1]) for (let i = 1; i < n; i++) look(r[k][i - 1], r[k][i], r[1 - k][i]);
  for (const i of [0, n - 1]) look(r[0][i], r[1][i], r[0][h]);
  const b = best as { p: Vec2; in: Vec2 } | null;
  return b && toward(b.p, b.in, INSIDE);
}

/** Two pieces of letters sewn one after the other, neither held as it is. */
const both = (a: DesignObject | undefined, b: DesignObject | undefined): boolean =>
  !!a?.text && !!b?.text && a.thread === b.thread && !heldByOptimize(a) && !heldByOptimize(b);
/** The piece sewn before the one at `k`, the passages between them left out. */
const before = (objs: readonly DesignObject[], k: number): number => { let i = k - 1; while (i >= 0 && isPassage(objs[i])) i--; return i; };

const point = (plan: PlanData, i: number): Vec2 => [plan.coords[2 * i], plan.coords[2 * i + 1]];
/** A point in the middle of a long way between two pieces: the engine sews it in equal stitches, of the piece before. */
const midWay = (plan: PlanData, i: number): boolean => {
  const [a, b, c] = [i - 1, i, i + 1].map((k) => point(plan, k));
  return i > 0 && i + 1 < plan.objects.length && Math.abs(d(a, b) - d(b, c)) < SAME && d(b, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]) < SAME;
};

/** The last point of the object at `from` and the first one sewn after it; null: a trim or a stop between them. */
function between(plan: PlanData, from: number): [number, number] | null {
  let i0 = -1;
  for (let i = 0; i < plan.objects.length; i++) {
    const cmd = plan.flags[i] & FLAG.COMMANDS;
    if (plan.objects[i] === from && !cmd) i0 = i;
    else if (i0 >= 0) { if (cmd) return null; while (i0 > 0 && plan.objects[i0 - 1] === from && midWay(plan, i0)) i0--; return [i0, i]; }
  }
  return null;
}

export function enteredNear(start: Sewn, t: EntryTools): Sewn {
  let now = start;
  for (let k = 1; k < now.doc.objects.length; k++) {
    const objs = now.doc.objects, o = objs[k], from = before(objs, k), was = objs[from];
    if (isPassage(o) || !both(was, o) || (was.visitOf ?? was.id) === (o.visitOf ?? o.id)) continue;
    const at = between(now.plan, from);
    if (!at) continue;
    const [p, q] = at.map((i) => point(now.plan, i)), near = nearSide(o, p);
    if (!near || (d(p, q) <= t.sewThrough && d(p, q) - d(p, near) < LESS)) continue;
    const next = 1 + Math.max(0, ...objs.map((x) => +(/-rp(\d+)$/.exec(x.id)?.[1] ?? 0)));
    const passage = {
      ...(o.name ? { name: o.name } : {}), id: `${o.id.replace(/-(v|rp)\d+$/, "")}-rp${next}`, thread: o.thread, text: o.text, visible: true, locked: false,
      paths: [{ closed: false, nodes: [{ p: near }, { p: q }] }], stitch: passageStitch(objs), start: near, link: "join", ties: "none", trimAfter: false,
    } as DesignObject;
    const i = now.plan.objects[at[1]], one = t.sew({ ...now.doc, objects: [...objs.slice(0, i), passage, ...objs.slice(i)] });
    if (one.m.sight < now.m.sight - LESS && one.m.longestSight <= Math.max(now.m.longestSight, t.sewThrough) + TOL && t.fine(one, now)) (now = one), k++;
  }
  return now;
}

/** Each stretch in sight between two letters still longer than the limit becomes a trim. */
export function cutLong(start: Sewn, t: EntryTools): Sewn {
  let now = start;
  // a tenth of a mm over is not seen (rev 2761)
  while (now.m.longestBare > t.sewThrough + LESS && now.m.bareAt !== undefined) {
    const objs = now.doc.objects;
    let at = now.m.bareAt;
    while (midWay(now.plan, at) && !isPassage(objs[now.plan.objects[at]])) at++;
    let k = now.plan.objects[at];
    while (k < objs.length && isPassage(objs[k])) k++;
    const from = before(objs, k), a = objs[from], b = objs[k];
    if (!both(a, b)) break;
    // no `ties` is a lock at both ends (the engine's default, board B177): the cut adds a lock, it takes none away
    const one = t.sew({ ...now.doc, objects: [
      ...objs.slice(0, from), { ...a, link: undefined, trimAfter: true, ties: a.ties === "end" || a.ties === "none" ? "end" : "both" },
      { ...b, ties: b.ties === "start" || b.ties === "none" ? "start" : "both" }, ...objs.slice(k + 1)] });
    if (one.m.longestBare >= now.m.longestBare - TOL) break;
    now = one;
  }
  return now;
}
