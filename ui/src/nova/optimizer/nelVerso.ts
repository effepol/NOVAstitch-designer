// Module r, «fratello minore» only (contract rev 2222, strada P): over the sewing allowed only along the stitches of the
// satin under it, within ±angle° (20), up to `length` mm (5) a passage. «Ottimizza disegno» does not use this.
// The judge reads it as m's tests and b's metro (key «sopra nel verso», agreed rev 2222):
// - the passages: measurePlan's pieces over the sewing, split where the run turns back (more than 90° from the part before);
// - the way under a point: the nearest cover stitch of a satin (no underlay, tie, travel or command) within REACH mm and
//   its nearer neighbour of the same column (a stitch there and back), their lines averaged, without way (0–180°);
// - a passage is along when it is at most `length` mm and at every point tried (every STEP mm, 0.01 as b's metro) the way under is within
//   ±angle° of the run; within EDGE mm of the satin's side (no stitch there) the angle of the point before counts; off
//   the satin it is not along;
// - in mm of the over (the net's 5 points a stretch), stretch by stretch for the share of its tried points along (b's
//   quota, tried every 0.01 mm, rev 2224).

import { FLAG, type DesignObject, type PlanData, type StitchDocument, type Vec2 } from "../../types";
import type { PlanMeasure } from "./planMeasure";
import type { NetSide } from "./maiPeggio";

export interface AlongRule { angle: number; length: number }
/** Rev 2222 (the human decision-maker): ±20°, 5 mm a passage. */
export const ALONG: AlongRule = { angle: 20, length: 5 };
/** Rev 2227 (the human decision-maker): a passage over the sewing across, at most this long (mm); longer, another way. */
export const ACROSS_MAX = 2.5;
const REACH = 0.3, EDGE = 0.2, STEP = 0.01, CELL = 1;

/** The cover stitches of the satins in a plan: [x0, y0, x1, y1, object]. */
export function satinStitches(objects: readonly DesignObject[], plan: PlanData): number[][] {
  const out: number[][] = [];
  const skip = FLAG.COMMANDS | FLAG.UNDERLAY | FLAG.TIE | FLAG.TRAVEL;
  for (let i = 1; i < plan.flags.length; i++) {
    if (plan.flags[i] & skip || plan.flags[i - 1] & FLAG.COMMANDS || plan.objects[i] !== plan.objects[i - 1]) continue;
    if (objects[plan.objects[i]]?.stitch.type !== "satin") continue;
    out.push([plan.coords[2 * i - 2], plan.coords[2 * i - 1], plan.coords[2 * i], plan.coords[2 * i + 1], plan.objects[i]]);
  }
  return out;
}

const segDist = (q: Vec2, s: number[]) => {
  const dx = s[2] - s[0], dy = s[3] - s[1], L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((q[0] - s[0]) * dx + (q[1] - s[1]) * dy) / L2)) : 0;
  return Math.hypot(q[0] - s[0] - t * dx, q[1] - s[1] - t * dy);
};
/** A line's angle without its way, 0–180°. */
const lineAng = (s: number[]) => ((Math.atan2(s[3] - s[1], s[2] - s[0]) * 180) / Math.PI + 360) % 180;
const apart = (x: number, y: number) => { const d = Math.abs(x - y) % 180; return Math.min(d, 180 - d); };
const meanAng = (x: number, y: number) => {
  const a = (x * Math.PI) / 90, b = (y * Math.PI) / 90;
  return ((Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b)) * 90) / Math.PI + 180) % 180;
};

/** The way of the satin under a point (null off the satin), the stitches in cells of CELL mm. */
export function wayUnder(st: number[][]): (q: Vec2) => number | null {
  const grid = new Map<number, number[]>(), key = (x: number, y: number) => x * 100003 + y;
  st.forEach((s, i) => {
    for (let x = Math.floor((Math.min(s[0], s[2]) - REACH) / CELL); x <= Math.floor((Math.max(s[0], s[2]) + REACH) / CELL); x++)
      for (let y = Math.floor((Math.min(s[1], s[3]) - REACH) / CELL); y <= Math.floor((Math.max(s[1], s[3]) + REACH) / CELL); y++) {
        const k = key(x, y);
        (grid.get(k) ?? grid.set(k, []).get(k)!).push(i);
      }
  });
  return (q) => {
    let j = -1, best = Infinity;
    for (const k of grid.get(key(Math.floor(q[0] / CELL), Math.floor(q[1] / CELL))) ?? []) {
      const d = segDist(q, st[k]);
      if (d < best || (d === best && k < j)) (best = d), (j = k);
    }
    if (j < 0 || best > REACH) return null;
    const da = j > 0 && st[j - 1][4] === st[j][4] ? segDist(q, st[j - 1]) : Infinity;
    const db = j + 1 < st.length && st[j + 1][4] === st[j][4] ? segDist(q, st[j + 1]) : Infinity;
    if (!Number.isFinite(da) && !Number.isFinite(db)) return lineAng(st[j]);
    return meanAng(lineAng(st[j]), lineAng(da <= db ? st[j - 1] : st[j + 1]));
  };
}

/** A passage (its parts, one after the other) runs along the satin under it. */
export function runsAlong(parts: readonly (readonly [Vec2, Vec2])[], way: (q: Vec2) => number | null, angle: number): boolean {
  let before: number | null = null;
  for (const [a, b] of parts) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const run = lineAng([a[0], a[1], b[0], b[1]]);
    const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    const N = Math.max(1, Math.ceil(L / STEP));
    for (let m = 0; m < N; m++) {
      const t = (m + 0.5) / N;
      const q: Vec2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const w = way(q);
      const edge = [-1, 1].some((k) => way([q[0] + k * nx * EDGE, q[1] + k * ny * EDGE]) === null);
      let off = w === null ? 90 : apart(run, w);
      if ((edge || w === null) && before !== null) off = before;
      if (w === null && before === null) return false;
      before = off;
      if (off > angle + 1e-9) return false;
    }
  }
  return true;
}

/** The divided group («Dividi e dirigi») each of its pieces and links belongs to, by id; undefined: no group in the design. */
export function groupOfEach(doc: StitchDocument): ReadonlyMap<string, string> | undefined {
  const groups = doc.nova?.splitGroups ?? [];
  return groups.length ? new Map(groups.flatMap((g) => [...g.pieceIds, ...g.linkIds].map((id) => [id, g.id] as const))) : undefined;
}

/** A piece over the sewing within a divided group: «along» the stitches under it (rev 2222), «across» them for at most ACROSS_MAX
 *  (rev 2226–2227: only where the other way is a trim), null not allowed. Split where it turns back, as overAlong. */
export function allowedInGroup(parts: readonly (readonly [Vec2, Vec2])[], way: (q: Vec2) => number | null, rule: AlongRule = ALONG): "along" | "across" | null {
  let across = false;
  for (const run of runsOf(parts)) {
    const len = run.reduce((t, [a, b]) => t + Math.hypot(b[0] - a[0], b[1] - a[1]), 0);
    if (len <= rule.length + 1e-9 && runsAlong(run, way, rule.angle)) continue;
    if (len > ACROSS_MAX + 1e-9) return null;
    across = true;
  }
  return across ? "across" : "along";
}
/** A piece's parts, a run for each time it does not turn back (more than 90° from the part before). */
function runsOf(parts: readonly (readonly [Vec2, Vec2])[]): (readonly [Vec2, Vec2])[][] {
  const out: (readonly [Vec2, Vec2])[][] = [];
  for (const p of parts) {
    const run = out[out.length - 1], q = run?.[run.length - 1];
    if (q && (q[1][0] - q[0][0]) * (p[1][0] - p[0][0]) + (q[1][1] - q[0][1]) * (p[1][1] - p[0][1]) >= 0) run.push(p);
    else out.push([p]);
  }
  return out;
}

export interface OverAlong {
  /** The over along the satin under it (mm, the net's way: each passage for its share of the over), with the ties and the last
   *  half stitch over it, which never count (rev 2965, 2971). */
  overAlong: number;
  /** The passages along. */
  overAlongPieces: number;
  /** Rev 2226: each passage over the sewing not along (across the satin under it, or longer than the rule), its
   *  length (mm, tried every 0.01 mm), longest first; the human decision-maker fixes the longest allowed from these. */
  across: number[];
  /** The rest of the over (mm): not allowed in the rule of zero with P. */
  other: number;
}

/** The over of a measure split into along and other (rule `rule`), the passages read on `plan`. b's quota (rev 2224):
 *  stretch by stretch, the stretch's over (5 points) × the part of its tried points (every 0.01 mm, measurePlan's
 *  pieces) in passages along; summed over the group. */
export function overAlong(objects: readonly DesignObject[], plan: PlanData, m: PlanMeasure, n: NetSide, rule: AlongRule = ALONG): OverAlong {
  const way = wayUnder(satinStitches(objects, plan));
  const seg = new Map<number, { all: number; along: number }>();
  let pieces = 0;
  const across: number[] = [];
  const lenOf = (q: readonly [Vec2, Vec2]) => Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]);
  for (const pc of m.pieces) {
    let run: [Vec2, Vec2][] = [], ks: number[] = [];
    const close = () => {
      if (!run.length) return;
      const len = run.reduce((t, q) => t + lenOf(q), 0), ok = len <= rule.length + 1e-9 && runsAlong(run, way, rule.angle);
      if (ok) pieces++;
      else across.push(len);
      run.forEach((q, i) => { const e = seg.get(ks[i]) ?? seg.set(ks[i], { all: 0, along: 0 }).get(ks[i])!; e.all += lenOf(q); if (ok) e.along += lenOf(q); });
      run = [];
      ks = [];
    };
    (pc.parts as [Vec2, Vec2][]).forEach((p, i) => {
      const q = run[run.length - 1];
      if (q && (q[1][0] - q[0][0]) * (p[1][0] - p[0][0]) + (q[1][1] - q[0][1]) * (p[1][1] - p[0][1]) < 0) close();
      run.push(p);
      ks.push(pc.partSegs?.[i] ?? -1);
    });
    close();
  }
  const over = n.piecesLen + n.overOk;
  let a = 0;
  if (m.overOn) { for (const [k, e] of seg) if (k >= 0 && e.all > 1e-12) a += (m.overOn[k] ?? 0) * (e.along / e.all); }
  else { let al = 0, all = 0; for (const e of seg.values()) (al += e.along), (all += e.all); a = all > 1e-9 ? (over * al) / all : 0; }
  return { overAlong: Math.min(a, over) + (m.overFree ?? 0), overAlongPieces: pieces, other: Math.max(0, over - a), across: across.sort((x, y) => y - x) };
}
