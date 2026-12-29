// Module k (Font Creator), k-13: the right-to-left version of a glyph, its
// start and end mirrored (the human decision-maker and the Architect, 04/12).
//
// - The axis: the vertical through the middle of the glyph's cell, between the
//   margins that space it.
// - The bands: the lowest quarter of the letter's height, the highest quarter,
//   the middle. Letters start and end almost always low or high.
// - A point is mirrored across the axis and keeps its band. No letter there:
//   the letter at the same x in the other band; none there either: the letter's
//   nearest point in its band; the band empty: the nearest point at all.
// - «In the letter»: inside an object's shape, or within 0.3 mm of a running line.
// - Start and end are exactly where the rule puts them, and the letter is sewn
//   without jumps: a glyph of satin columns is sewn as module m sews a group
//   (satin-tools/sequence.ts, branching: hidden running stitches along the
//   middle of a piece, its satin covering them); the first stitch is on the
//   start, the last on the end (a short stitch along the satin's first or last
//   stitch). Any other glyph: the object holding the start first, the one
//   holding the end last, the others reversed with their start and end swapped.
// The user retouches it afterwards.

import { t } from "../core/i18n";
import { defaultStitch, objectBoundsCached, type Box } from "../../lib/geometry";
import { flattenSubPath } from "../../lib/bezier";
import { satinRails } from "../../lib/multicolorSatin";
import { sequence, type Piece, type Step } from "../satin-tools/sequence";
import { comesBack, homeEnd } from "../core/lineEnds";
import { isOver } from "../core/trattoScoperto";
import { signsOf } from "./dotCuts";
import { insideRings } from "../optimizer/cover";
import { OVER_MAX } from "../optimizer/params";
import type { DesignObject, StitchParams, Vec2 } from "../../types";

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
const mul = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const mid = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** How near a running line counts as on it (mm). */
export const NEAR_LINE = 0.3;

function inPoly(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [p, r] = [poly[i], poly[j]];
    if (p[1] > q[1] !== r[1] > q[1] && q[0] < ((r[0] - p[0]) * (q[1] - p[1])) / (r[1] - p[1]) + p[0]) c = !c;
  }
  return c;
}
function nearestOnSeg(a: Vec2, b: Vec2, q: Vec2): Vec2 {
  const e = sub(b, a);
  const l2 = dot(e, e);
  const k = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(q, a), e) / l2));
  return add(a, mul(e, k));
}
function nearestOnLine(pts: Vec2[], q: Vec2, closed: boolean): Vec2 {
  let best = pts[0];
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const p = nearestOnSeg(pts[i], pts[(i + 1) % pts.length], q);
    if (len(sub(p, q)) < len(sub(best, q))) best = p;
  }
  return best;
}

/** An object's ink: the area it covers (rings, even-odd) or the line it runs. */
interface Ink {
  rings: Vec2[][];
  lines: Vec2[][];
}
function inkOf(o: DesignObject): Ink {
  const rails = satinRails(o);
  if (rails) return { rings: [[...rails[0], ...[...rails[1]].reverse()]], lines: [] };
  const paths = o.paths.filter((sp) => sp.nodes.length >= 2).map((sp) => ({ closed: sp.closed, pts: flattenSubPath(sp, 0.1) }));
  if (o.stitch.type === "running" || !paths.some((p) => p.closed)) return { rings: [], lines: paths.map((p) => p.pts) };
  return { rings: paths.filter((p) => p.closed).map((p) => p.pts), lines: [] };
}
function holds(ink: Ink, q: Vec2): boolean {
  if (ink.rings.length && ink.rings.reduce((c, r) => (inPoly(r, q) ? !c : c), false)) return true;
  return ink.lines.some((l) => len(sub(nearestOnLine(l, q, false), q)) <= NEAR_LINE);
}
/** The points along an object's ink, a twentieth of a millimetre apart (outlines and lines). */
function inkPoints(ink: Ink): Vec2[] {
  const out: Vec2[] = [];
  for (const [pts, closed] of [...ink.rings.map((r) => [r, true] as const), ...ink.lines.map((l) => [l, false] as const)]) {
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const k = Math.max(1, Math.ceil(len(sub(b, a)) / 0.05));
      for (let j = 0; j < k; j++) out.push(add(a, mul(sub(b, a), j / k)));
    }
    if (!closed && pts.length) out.push(pts[pts.length - 1]);
  }
  return out;
}

/** Where an object begins and ends sewing, by its settings (its start and end, or its way). */
export function endsOf(o: DesignObject): [Vec2, Vec2] | null {
  // a stretch of a divided column (B112): its own two ends, not the column's
  if (o.span) return [o.start ?? o.span.from, o.end ?? o.span.to];
  const rails = satinRails(o);
  let a: Vec2;
  let b: Vec2;
  if (rails) {
    const n = Math.min(rails[0].length, rails[1].length) - 1;
    [a, b] = [mid(rails[0][0], rails[1][0]), mid(rails[0][n], rails[1][n])];
  } else {
    const sp = o.paths.find((p) => p.nodes.length >= 1);
    if (!sp) return null;
    const pts = flattenSubPath(sp, 0.1);
    [a, b] = [pts[0], sp.closed ? pts[0] : pts[pts.length - 1]];
  }
  if ((o.stitch as { reverse?: boolean }).reverse) [a, b] = [b, a];
  return [o.start ?? a, o.end ?? b];
}

/** Where an object begins and ends sewing. */
export type EndsOf = typeof endsOf;

/** NOVAstitch (module 0, B152, rev 2597): endsOf, and for a line sewn there and back (comesBack) the end where it begins
 *  and ends, whatever its end says: as the engine sews it. */
export const realEndsOf: EndsOf = (o) => {
  const drawn = comesBack(o) && endsOf({ ...o, start: undefined, end: undefined } as DesignObject);
  if (!drawn) return endsOf(o);
  const home = homeEnd(o, drawn[0], drawn[1]);
  return [home, home];
};

/** The glyph's start and end as it is sewn left to right: its first object's start, its last's end. */
export function glyphEnds(objs: DesignObject[], ends: EndsOf = endsOf): { start: Vec2; end: Vec2 } | null {
  const sewn = objs.filter((o) => o.visible !== false && ends(o));
  if (!sewn.length) return null;
  return { start: ends(sewn[0])![0], end: ends(sewn[sewn.length - 1])![1] };
}

type Band = "top" | "middle" | "bottom";

/** The letter, for the mirror: its objects' ink, its box, its bands. */
class Letter {
  readonly inks: Ink[];
  readonly box: Box;
  constructor(readonly objs: DesignObject[], box: Box) {
    this.inks = objs.map(inkOf);
    this.box = box;
  }
  /** The band of a height (y grows downwards): the highest quarter, the lowest, the rest. */
  band(y: number): Band {
    const q = this.box.h / 4;
    if (y <= this.box.y + q) return "top";
    if (y >= this.box.y + this.box.h - q) return "bottom";
    return "middle";
  }
  range(b: Band): [number, number] {
    const q = this.box.h / 4;
    const top = this.box.y;
    return b === "top" ? [top, top + q] : b === "bottom" ? [top + 3 * q, top + 4 * q] : [top + q, top + 3 * q];
  }
  holds(q: Vec2): boolean {
    return this.inks.some((k) => holds(k, q));
  }
  /** The object holding q (else the nearest). */
  objectAt(q: Vec2, among: number[] = this.objs.map((_, i) => i)): number {
    const at = among.filter((i) => holds(this.inks[i], q));
    const pool = at.length ? at : among;
    // not Math.min(...): the ink of a large letter has more points than a call takes (B98)
    const d = (i: number) => inkPoints(this.inks[i]).reduce((m, p) => Math.min(m, len(sub(p, q))), Infinity);
    return pool.reduce((p, i) => (d(i) < d(p) ? i : p), pool[0]);
  }
  /** The letter along the vertical at x in a band: the middle of the stretch nearest y. */
  across(x: number, b: Band, y: number): Vec2 | null {
    const [y0, y1] = this.range(b);
    const runs: [number, number][] = [];
    let open: number | null = null;
    const step = 0.02;
    for (let v = y0; v <= y1 + 1e-9; v += step) {
      const inside = this.holds([x, v]);
      if (inside && open === null) open = v;
      if (!inside && open !== null) runs.push([open, v - step]), (open = null);
    }
    if (open !== null) runs.push([open, y1]);
    if (!runs.length) return null;
    const dist = ([a, c]: [number, number]) => (y < a ? a - y : y > c ? y - c : 0);
    const r = runs.reduce((p, q) => (dist(q) < dist(p) ? q : p));
    return [x, (r[0] + r[1]) / 2];
  }
  /** The letter's nearest point to q, in a band (null: none there), or anywhere. */
  nearest(q: Vec2, b: Band | null): Vec2 | null {
    let best: Vec2 | null = null;
    for (const p of this.inks.flatMap(inkPoints)) if ((!b || this.band(p[1]) === b) && (!best || len(sub(p, q)) < len(sub(best, q)))) best = p;
    return best;
  }
}

/** The mirrored point, by the rule of the bands. */
export function mirrorPoint(letter: Letter, axis: number, p: Vec2): Vec2 {
  const m: Vec2 = [2 * axis - p[0], p[1]];
  if (letter.holds(m)) return m;
  const b = letter.band(m[1]);
  const others: Band[] = b === "top" ? ["bottom"] : b === "bottom" ? ["top"] : ["top", "bottom"];
  const found = others.map((o) => letter.across(m[0], o, m[1])).filter((q): q is Vec2 => !!q);
  if (found.length) return found.reduce((p2, q) => (len(sub(q, m)) < len(sub(p2, m)) ? q : p2));
  return letter.nearest(m, b) ?? letter.nearest(m, null) ?? m;
}

/** The glyph's right-to-left start and end: its left-to-right ones mirrored across the cell's middle. */
export function rtlEnds(objs: DesignObject[], margins: { left: number; right: number }): { start: Vec2; end: Vec2; axis: number } | null {
  const sewn = objs.filter((o) => o.visible !== false);
  const ends = glyphEnds(sewn);
  const boxes = sewn.map((o) => objectBoundsCached(o)).filter((b): b is Box => !!b);
  if (!ends || !boxes.length) return null;
  const x0 = Math.min(...boxes.map((b) => b.x));
  const y0 = Math.min(...boxes.map((b) => b.y));
  const box: Box = { x: x0, y: y0, w: Math.max(...boxes.map((b) => b.x + b.w)) - x0, h: Math.max(...boxes.map((b) => b.y + b.h)) - y0 };
  const axis = box.x - margins.left + (margins.left + box.w + margins.right) / 2;
  const letter = new Letter(sewn, box);
  return { start: mirrorPoint(letter, axis, ends.start), end: mirrorPoint(letter, axis, ends.end), axis };
}

// --- the sewing ---------------------------------------------------------------------

const link = (from: DesignObject, n: number, pts: Vec2[], tag: string): DesignObject =>
  ({
    id: `${from.id}-${tag}${n}`,
    name: `${from.name} – ${t("k.rtl.link")} ${n}`,
    thread: from.thread,
    visible: true,
    locked: false,
    paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }],
    stitch: { ...defaultStitch("running"), length: 2 } as StitchParams,
    trimAfter: false,
    stopAfter: false,
  }) as DesignObject;

/** A satin parted at its stitch nearest q: two satins, the first up to that stitch. */
function partAt(o: DesignObject, rails: [Vec2[], Vec2[]], q: Vec2): [DesignObject, DesignObject] | null {
  const n = Math.min(rails[0].length, rails[1].length);
  let k = -1;
  let best = Infinity;
  for (let i = 1; i < n - 1; i++) {
    const d = len(sub(nearestOnSeg(rails[0][i], rails[1][i], q), q));
    if (d < best) (best = d), (k = i);
  }
  if (k < 0) return null;
  const path = (r: Vec2[]) => ({ closed: false, nodes: r.map((p) => ({ p })) });
  const { start: _s, end: _e, ...rest } = o;
  void _s;
  void _e;
  return [
    { ...rest, id: `${o.id}-a`, paths: [path(rails[0].slice(0, k + 1)), path(rails[1].slice(0, k + 1))] } as DesignObject,
    { ...rest, id: `${o.id}-b`, paths: [path(rails[0].slice(k)), path(rails[1].slice(k))] } as DesignObject,
  ];
}

/** How far a point is from a column's sewing. */
export const distToRails = ([a, b]: [Vec2[], Vec2[]], q: Vec2) => a.slice(0, b.length).reduce((m, p, i) => Math.min(m, len(sub(nearestOnSeg(p, b[i], q), q))), Infinity);

/** How far into the body the thread goes in before it goes to the letter's sign (mm). */
const FOOT = 0.8;

/** The end of a column nearest S, reached from inside it: where the thread comes in before it goes to a sign. */
function footAt(rails: [Vec2[], Vec2[]], S: Vec2): Vec2[] {
  const n = Math.min(rails[0].length, rails[1].length);
  const mids = Array.from({ length: n }, (_, i) => mid(rails[0][i], rails[1][i]));
  if (len(sub(mids[n - 1], S)) < len(sub(mids[0], S))) mids.reverse();
  for (let i = 1, mm = 0; i < n; i++) {
    const d = len(sub(mids[i], mids[i - 1]));
    if (mm + d >= FOOT || i === n - 1) {
      const t = Math.min(1, (FOOT - mm) / (d || 1));
      const [a, b] = [mids[i - 1], mids[i]];
      return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], mids[0]];
    }
    mm += d;
  }
  return [];
}

/** Whether a jump that leaves the body for a sign goes over the body: through the column it leaves for more than a thread may lie
 *  over the sewing (1 mm, human decision-maker, rev 1978), or out of it and over it again (the eye of the «e», its arc). */
function comesBackOver(steps: Step[], rails: [Vec2[], Vec2[]][], ids: string[], signs: number[]): boolean {
  const outline = rails.map(([a, b]) => [...a, ...[...b].reverse()]);
  return steps.some((x, k) => {
    if (x.kind !== "jump" || !k) return false;
    const next = steps.slice(k).find((y) => y.kind === "satin"), was = steps[k - 1];
    // (in the sequence, the sign it began in is the last satin)
    if (next?.kind !== "satin" || !signs[ids.indexOf(next.id)] || was.kind === "jump") return false;
    const sat = was.kind === "satin" ? rails[ids.indexOf(was.id)] : null, n = sat ? Math.min(sat[0].length, sat[1].length) - 1 : 0;
    const from = was.kind === "run" ? was.path.at(-1)! : was.reverse ? mid(sat![0][0], sat![1][0]) : mid(sat![0][n], sat![1][n]);
    const mm = len(sub(x.to, from)), N = Math.max(1, Math.ceil(mm / 0.05));
    let over = 0, left = false;
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) / N, q: Vec2 = [from[0] + (x.to[0] - from[0]) * t, from[1] + (x.to[1] - from[1]) * t];
      if (!outline.some((o, j) => !signs[j] && insideRings([o], q))) left = true;
      else if (left) return true;
      else over += mm / N;
    }
    return isOver(over, OVER_MAX);
  });
}

/** Two points nearer than this are one, but for the rounding (mm). */
const SAME_POINT = 0.01;

/** A glyph of satin columns, sewn from S to E as a group of module m. */
function sewnSatins(objs: DesignObject[], S: Vec2, E: Vec2, tag: string, bodyFirst: number | undefined): DesignObject[] {
  let satins = objs.map((o) => ({ o, rails: satinRails(o)! }));
  // E in the middle of a piece: the piece parted there, so E is at a testata (module m does the same)
  const atTestata = satins.some(({ rails }) => {
    const n = Math.min(rails[0].length, rails[1].length) - 1;
    return [0, n].some((i) => len(sub(nearestOnSeg(rails[0][i], rails[1][i], E), E)) <= 0.6);
  });
  if (!atTestata) {
    const letter = new Letter(objs, objectBoundsCached(objs[0])!);
    const i = letter.objectAt(E);
    const parts = partAt(satins[i].o, satins[i].rails, E);
    if (parts) satins = [...satins.slice(0, i), ...parts.map((o) => ({ o, rails: satinRails(o)! })), ...satins.slice(i + 1)];
  }
  const pieces: Piece[] = satins.map(({ o, rails }) => ({ id: o.id, rails }));
  const byId = new Map(satins.map((x) => [x.o.id, x]));
  /** The end of a column that ends elsewhere than at its last corner. */
  const endsIn = new Map<string, Vec2>();
  let steps = sequence(pieces, S, E, { exactEnd: true });
  // NOVAstitch (module q, data, Architect, rev 2798, 2923): the letter begins in its accent or its dot (the font has it first).
  // From there the body was the part standing apart: sewn whole, and the thread came back from wherever it ended, over it.
  // It begins in the body, where it is nearest the sign: there and back from under the column sewn after
  if (steps.some((x) => x.kind === "jump")) {
    const signs = signsOf(satins.map((x) => x.o));
    const at = satins.reduce((a, x, i) => (distToRails(x.rails, S) < distToRails(satins[a].rails, S) ? i : a), 0);
    if (signs[at] && comesBackOver(steps, satins.map((x) => x.rails), satins.map((x) => x.o.id), signs)) {
      const mids = satins.flatMap(({ rails: [a, b] }, i) => (signs[i] ? [] : a.slice(0, b.length).map((p, k) => mid(p, b[k]))));
      const from = satins.filter((_, i) => signs[i] === signs[at]).flatMap(({ rails: [a, b] }) => a.slice(0, b.length).map((p, k) => mid(p, b[k])));
      let best = Infinity;
      for (const q of mids) for (const p of from) if (len(sub(p, q)) < best) (best = len(sub(p, q))), (S = q);
      if (best < Infinity) {
        steps = sequence(pieces, S, E, { exactEnd: true });
        // it reaches the sign at its point nearest the body, and leaves it from there: not at whichever corner its column ends
        const nearest = (r: [Vec2[], Vec2[]], q: Vec2) => r[0].slice(0, r[1].length).map((p, n) => nearestOnSeg(p, r[1][n], q)).reduce((p, x) => (len(sub(x, q)) < len(sub(p, q)) ? x : p));
        steps = steps.map((x, k): Step => {
          const [was, next] = [steps[k - 1], steps[k + 1]];
          if (x.kind === "satin" && next?.kind === "jump" && signs[satins.findIndex((c) => c.o.id === x.id)]) endsIn.set(x.id, nearest(byId.get(x.id)!.rails, next.to));
          if (x.kind !== "run" || was?.kind !== "jump") return x;
          const to = steps.slice(k).find((y) => y.kind === "satin"), sat = to?.kind === "satin" ? satins.findIndex((c) => c.o.id === to.id) : -1;
          const before = steps[k - 2], from = before?.kind === "run" ? before.path.at(-1)! : S;
          return sat >= 0 && signs[sat] ? { kind: "run", path: [nearest(satins[sat].rails, from), ...x.path] } : x;
        });
        const [last, run] = [steps.at(-2), steps.at(-1)];
        if (last?.kind === "satin" && run?.kind === "run") {
          // its last run only crosses the end of the column just sewn: the column ends there itself, and nothing lies over it
          const r = byId.get(last.id)!.rails, k = last.reverse ? 0 : Math.min(r[0].length, r[1].length) - 1;
          if (run.path.every((q) => len(sub(nearestOnSeg(r[0][k], r[1][k], q), q)) < 0.05)) (steps = steps.slice(0, -1)), endsIn.set(last.id, run.path.at(-1)!);
        }
      }
    }
  }
  // S right on a testata: the satin starts at its first rail's corner; a short stitch along its first stitch from S to there
  const first = steps[0];
  if (first?.kind === "satin") {
    const r = byId.get(first.id)!.rails[0];
    const corner = first.reverse ? r[r.length - 1] : r[0];
    if (len(sub(corner, S)) > 1e-6) steps.unshift({ kind: "run", path: [S, corner] });
  }
  const userTrims = objs.some((o) => o.trimAfter);
  // NOVAstitch (module q, data, Architect, B173), `bodyFirst`: never to the sign (the dot of an i, an accent) before the body: when the
  // sequence goes there first, with nothing sewn, the thread comes in at the body, goes to the sign and comes back
  const early = steps.findIndex((x) => x.kind === "jump");
  const to = bodyFirst === undefined || early < 0 || steps.slice(0, early).some((x) => x.kind === "satin") ? undefined : steps.slice(early).find((x) => x.kind === "satin");
  /** The jumps that are sewn: to the sign and back. */
  let near = 0;
  if (to?.kind === "satin") {
    const body = satins.filter((x) => x.o.id !== to.id).reduce((a, b) => (distToRails(b.rails, S) < distToRails(a.rails, S) ? b : a), satins.find((x) => x.o.id !== to.id)!);
    const foot = body ? footAt(body.rails, S) : [];
    const sign = byId.get(to.id)!.rails;
    if (foot.length > 1 && !isOver(distToRails(sign, foot[1]), bodyFirst!)) near = 2;
    if (near) steps.splice(0, early, { kind: "run", path: foot });
  }
  // the runs and satins in order; each run named after the satin covering it (the next one; the last run, the one before)
  type Entry = { run: Vec2[]; jump?: boolean } | { o: DesignObject };
  const seq: Entry[] = [];
  let run: Vec2[] = [];
  // NOVAstitch (module 0, B41–B42, B46, rev 2418–2422): a run shorter than 0.3 mm is left out, the first of the letter
  // too (it was kept: S 0.02–0.06 mm from a column's corner made an object of its own, sewn after a trim and a jump
  // with its own lock, four needle drops in one hole); the letter starts on the column's corner. The last stays (keep):
  // it takes the needle to E, across the column's end, towards the next letter
  const flush = (keep: boolean) => {
    const pts = run.filter((q, i) => i === 0 || len(sub(q, run[i - 1])) > 1e-6);
    run = [];
    const mm = pts.slice(1).reduce((l, q, i) => l + len(sub(q, pts[i])), 0);
    // module q (B201): the last one too when it goes nowhere (the same point but for the rounding): it had a lock of its own,
    // sewn back and forth over the column just finished
    if (pts.length < 2 || mm < SAME_POINT || (!keep && mm < 0.3)) return;
    seq.push({ run: pts });
  };
  for (const st of steps) {
    if (st.kind === "run") run.push(...(run.length ? st.path.slice(1) : st.path));
    else if (st.kind === "jump") {
      flush(false);
      // a part standing apart (the dot of an i): a jump, trimmed where the user had trims between pieces
      const e = seq[seq.length - 1];
      if (near) {
        near--;
        continue;
      }
      if (e && "o" in e) seq[seq.length - 1] = { o: { ...e.o, link: "jump", ...(userTrims ? { trimAfter: true } : {}) } };
      else if (e) seq[seq.length - 1] = { ...e, jump: true };
    } else {
      flush(false);
      const x = byId.get(st.id)!;
      byId.delete(st.id);
      const { start: _s, end: _e, link: _l, trimAfter: _t, ...rest } = x.o;
      void _s, void _e, void _l, void _t;
      seq.push({ o: { ...rest, trimAfter: false, ...(endsIn.has(st.id) ? { end: endsIn.get(st.id) } : {}), stitch: { ...x.o.stitch, reverse: st.reverse } as StitchParams } as DesignObject });
    }
  }
  flush(true);
  for (const x of byId.values()) seq.push({ o: x.o });
  let n = 0;
  const out: DesignObject[] = seq.map((e, k) => {
    if ("o" in e) return e.o;
    const cover = (seq.slice(k + 1).find((x) => "o" in x) ?? [...seq.slice(0, k)].reverse().find((x) => "o" in x)) as { o: DesignObject };
    const l = link(cover.o, ++n, e.run, tag);
    return e.jump ? ({ ...l, link: "jump", ...(userTrims ? { trimAfter: true } : {}) } as DesignObject) : l;
  });
  // inside the letter the thread is never cut: each object joins the next, but where it jumps
  return out.map((o, k) => {
    const { link: l, ...rest } = o;
    // the first and the last run sewn from their first point to their last (as module m's last run)
    const pts = o.paths[0].nodes.map((x) => x.p);
    const ends = o.stitch.type !== "satin" && (k === 0 || k === out.length - 1) ? { start: pts[0], end: pts[pts.length - 1] } : {};
    if (k === out.length - 1) return { ...rest, ...ends } as DesignObject;
    return { ...rest, ...ends, link: l === "jump" ? "jump" : "join" } as DesignObject;
  });
}

/** Any other glyph: the object holding S first, the one holding E last, the rest reversed. */
function reordered(objs: DesignObject[], S: Vec2, E: Vec2, ends: EndsOf): DesignObject[] {
  const letter = new Letter(objs, objectBoundsCached(objs[0])!);
  const all = objs.map((_, i) => i);
  const i0 = letter.objectAt(S);
  const rest0 = all.filter((i) => i !== i0);
  const i1 = rest0.length ? letter.objectAt(E, rest0) : i0;
  // each sewn the other way: from its end to its start
  const swap = (o: DesignObject): DesignObject => {
    const e = ends(o);
    const { start: _s, end: _e, link: _l, ...rest } = o;
    void _s, void _e, void _l;
    return { ...rest, ...(e ? { start: e[1], end: e[0] } : {}) } as DesignObject;
  };
  const order = i0 === i1 ? [{ ...objs[i0], start: S, end: E }] : [{ ...swap(objs[i0]), start: S }, ...all.filter((i) => i !== i0 && i !== i1).reverse().map((i) => swap(objs[i])), { ...swap(objs[i1]), end: E }];
  // one after the other without cutting the thread, but where the user had trims between pieces
  return order.map((o, k) => (k === order.length - 1 || o.trimAfter ? o : ({ ...o, link: "join" } as DesignObject)));
}

/**
 * A glyph sewn from S to E without jumps (but for parts standing apart): satin columns as a group
 * of module m, any other glyph reordered (the right-to-left version, and the lettering «a rami»).
 * tag: the links' ids, after the column they lie under.
 */
export function sewGlyph(objs: DesignObject[], S: Vec2, E: Vec2, tag = "rtl", ends: EndsOf = endsOf, bodyFirst?: number): DesignObject[] {
  const sewn = objs.filter((o) => o.visible !== false);
  const hidden = objs.filter((o) => o.visible === false);
  if (!sewn.length) return objs.map((o) => ({ ...o }));
  const allSatin = sewn.every((o) => satinRails(o));
  return [...(allSatin ? sewnSatins(sewn, S, E, tag, bodyFirst) : reordered(sewn, S, E, ends)), ...hidden];
}

/** A glyph's right-to-left version: start and end mirrored, sewn from the one to the other. */
export function rtlGlyph(objs: DesignObject[], margins: { left: number; right: number }): DesignObject[] {
  const ends = rtlEnds(objs, margins);
  if (!ends) return objs.map((o) => ({ ...o }));
  return sewGlyph(objs, ends.start, ends.end);
}
