// Module m, part 2 — the sewing sequence of a «Dividi e dirigi» group (26/11,
// Architect's correction of 30/11): the program chooses the order of the
// pieces and the way each is sewn, from the group's start to its end, so the
// thread is never cut and never jumps inside a joined shape.
//
// The pieces touch along the cuts, so they form a graph; from the start piece
// to the end piece runs the trunk, sewn in satin going forward. Every branch
// leaving it is reached with running stitches inside the branch itself and
// sewn in satin coming back, so every link ends up under a satin. Inside a
// piece, the links run along its middle line, which its satin covers. A part
// of the shape standing apart (the dot of an «i») is a branch too: reached
// from the nearest point of a piece sewn after it, with two jumps (there and
// back); whether a jump is trimmed is the machine's setting.
//
// Branching (the human decision-maker, 04/12): the trunk goes from junction to junction
// (a step onto the side of a piece counts more); on the trunk, the branches
// hanging at the junction a satin ends on are reached after it, from there, so
// nothing runs back over a satin just sewn; links into and out of a piece go along
// the last stitch of the satin just sewn where it leads there. Where a link would
// still cross a satin already sewn, planSplit parts the column at the joint.
//
// After Ink/Stitch's «Auto-route satin columns» (lib/stitches/auto_satin.py,
// GPL-3, credited in NOTICE): a walk from the start to the end that visits every
// satin, going down side branches with running stitches and sewing them on the
// way back. Pure functions: the command m.split.apply calls them.

import type { Vec2 } from "../../types";
import type { PieceGraph } from "./pieceGraph";

/** A piece: its two rails, node by node (each pair a rung), from end 0 to end 1. */
export interface Piece {
  id: string;
  rails: [Vec2[], Vec2[]];
}

/** One step of the sequence: a satin (reverse: sewn from end 1 to end 0), a running link, or a jump to a point. */
export type Step = { kind: "satin"; id: string; reverse: boolean } | { kind: "run"; path: Vec2[] } | { kind: "jump"; to: Vec2 };

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
const mul = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const mid = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

function inside(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [p, t] = [poly[i], poly[j]];
    if (p[1] > q[1] !== t[1] > q[1] && q[0] < ((t[0] - p[0]) * (q[1] - p[1])) / (t[1] - p[1]) + p[0]) c = !c;
  }
  return c;
}
function distToPoly(poly: Vec2[], q: Vec2): number {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const e = sub(poly[(i + 1) % poly.length], a);
    const l2 = dot(e, e);
    const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(q, a), e) / l2));
    best = Math.min(best, len(sub(q, add(a, mul(e, t)))));
  }
  return best;
}

/** The point of a closed outline nearest q. */
function nearestOn(poly: Vec2[], q: Vec2): Vec2 {
  if (inside(poly, q)) return q;
  let best: Vec2 = poly[0];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const e = sub(poly[(i + 1) % poly.length], a);
    const l2 = dot(e, e);
    const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(q, a), e) / l2));
    const p = add(a, mul(e, t));
    if (len(sub(p, q)) < len(sub(best, q))) best = p;
  }
  return best;
}

/** A piece's middle line (the middles of its rungs) walked by length, and its outline. */
/** How far apart two boxes are (0 where they meet), a little less to be safe. */
function boxGap(a: [number, number, number, number], b: [number, number, number, number]): number {
  const dx = Math.max(0, a[0] - b[2], b[0] - a[2]);
  const dy = Math.max(0, a[1] - b[3], b[1] - a[3]);
  return Math.hypot(dx, dy) - 1e-9;
}

class Column {
  readonly mids: Vec2[];
  readonly c: number[];
  readonly L: number;
  readonly outline: Vec2[];
  /** The middle line's box. */
  readonly midBox: [number, number, number, number];
  /** The outline's box: a point outside it is outside the piece (a quick look before the exact one). */
  readonly box: [number, number, number, number];
  constructor(readonly piece: Piece) {
    const [a, b] = piece.rails;
    const raw = a.map((p, i) => mid(p, b[i]));
    this.mids = raw.filter((q, i) => i === 0 || len(sub(q, raw[i - 1])) > 1e-9);
    if (this.mids.length === 1) this.mids.push(this.mids[0]);
    this.c = [0];
    for (let i = 1; i < this.mids.length; i++) this.c.push(this.c[i - 1] + len(sub(this.mids[i], this.mids[i - 1])));
    this.L = this.c[this.c.length - 1];
    this.outline = [...a, ...[...b].reverse()];
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of this.outline) (x0 = Math.min(x0, p[0])), (y0 = Math.min(y0, p[1])), (x1 = Math.max(x1, p[0])), (y1 = Math.max(y1, p[1]));
    this.box = [x0, y0, x1, y1];
    [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of this.mids) (x0 = Math.min(x0, p[0])), (y0 = Math.min(y0, p[1])), (x1 = Math.max(x1, p[0])), (y1 = Math.max(y1, p[1]));
    this.midBox = [x0, y0, x1, y1];
  }
  /** Whether q is within m of the outline's box. */
  nearBox(q: Vec2, m = 0): boolean {
    const [x0, y0, x1, y1] = this.box;
    return q[0] >= x0 - m && q[0] <= x1 + m && q[1] >= y0 - m && q[1] <= y1 + m;
  }
  /** The point at arc length d along the middle line. */
  at(d: number): Vec2 {
    const x = Math.max(0, Math.min(this.L, d));
    let i = 1;
    while (i < this.c.length - 1 && this.c[i] < x) i++;
    const seg = this.c[i] - this.c[i - 1];
    return seg < 1e-12 ? this.mids[i] : add(this.mids[i - 1], mul(sub(this.mids[i], this.mids[i - 1]), (x - this.c[i - 1]) / seg));
  }
  /** Arc length of the middle line's point nearest q. */
  /** Points already projected (the same point asks again and again while the order is worked out). */
  private readonly projected = new WeakMap<Vec2, number>();
  project(q: Vec2): number {
    const known = this.projected.get(q);
    if (known !== undefined) return known;
    const at = this.workProject(q);
    this.projected.set(q, at);
    return at;
  }
  private workProject(q: Vec2): number {
    let best = Infinity;
    let at = 0;
    // the same sums as with sub/dot/len, written out (no small arrays: it runs very often)
    for (let i = 1; i < this.mids.length; i++) {
      const a = this.mids[i - 1];
      const b = this.mids[i];
      const ex = b[0] - a[0];
      const ey = b[1] - a[1];
      const l2 = ex * ex + ey * ey;
      const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * ex + (q[1] - a[1]) * ey) / l2));
      const d = Math.hypot(q[0] - (a[0] + ex * t), q[1] - (a[1] + ey * t));
      if (d < best) (best = d), (at = this.c[i - 1] + t * (this.c[i] - this.c[i - 1]));
    }
    return at;
  }
  /** The middle line from arc length d0 to d1 (either way), with its corners. */
  along(d0: number, d1: number): Vec2[] {
    const out: Vec2[] = [this.at(d0)];
    const lo = Math.min(d0, d1);
    const hi = Math.max(d0, d1);
    const inner = this.c.map((d, i) => [d, i] as const).filter(([d]) => d > lo + 1e-9 && d < hi - 1e-9);
    if (d1 < d0) inner.reverse();
    for (const [, i] of inner) out.push(this.mids[i]);
    out.push(this.at(d1));
    return out;
  }
  /** The outline's edges by bands of height: a point's ray meets only the edges of its band. */
  private rows: { y0: number; h: number; rows: [Vec2, Vec2][][] } | null = null;
  /** Whether q is inside the outline: the same test as inside(), on the edges of q's band only. */
  contains(q: Vec2): boolean {
    if (!this.rows) {
      const o = this.outline;
      const [y0, y1] = [this.box[1], this.box[3]];
      const n = Math.max(1, Math.min(256, Math.ceil(Math.sqrt(o.length) * 2)));
      const h = Math.max((y1 - y0) / n, 1e-12);
      const row = (y: number) => Math.max(0, Math.min(n - 1, Math.floor((y - y0) / h)));
      const rows: [Vec2, Vec2][][] = Array.from({ length: n }, () => []);
      for (let i = 0, j = o.length - 1; i < o.length; j = i++)
        for (let k = row(Math.min(o[i][1], o[j][1])); k <= row(Math.max(o[i][1], o[j][1])); k++) rows[k].push([o[i], o[j]]);
      this.rows = { y0, h, rows };
    }
    const b = this.rows;
    if (q[1] < this.box[1] || q[1] > this.box[3]) return false;
    let c = false;
    for (const [p, t] of b.rows[Math.max(0, Math.min(b.rows.length - 1, Math.floor((q[1] - b.y0) / b.h)))])
      if (p[1] > q[1] !== t[1] > q[1] && q[0] < ((t[0] - p[0]) * (q[1] - p[1])) / (t[1] - p[1]) + p[0]) c = !c;
    return c;
  }
  holds(q: Vec2, tol = 0.05): boolean {
    return this.nearBox(q, tol) && (this.contains(q) || this.nearOutline(q, tol));
  }
  /** The outline's edges by the 1 mm cells their boxes cover (08/12: touchesOf asks for every corner of the other piece). */
  private cells: Map<string, number[]> | null = null;
  /**
   * Whether q is within tol of the outline: the same distance as distToPoly, on the edges of q's
   * cell and the next ones only (an edge within tol ≤ 1 mm of q has its box in one of them).
   */
  nearOutline(q: Vec2, tol: number): boolean {
    if (tol > 1) return distToPoly(this.outline, q) <= tol;
    const o = this.outline;
    if (!this.cells) {
      const cells = new Map<string, number[]>();
      for (let i = 0; i < o.length; i++) {
        const [a, b] = [o[i], o[(i + 1) % o.length]];
        for (let x = Math.floor(Math.min(a[0], b[0])); x <= Math.floor(Math.max(a[0], b[0])); x++)
          for (let y = Math.floor(Math.min(a[1], b[1])); y <= Math.floor(Math.max(a[1], b[1])); y++) {
            const k = `${x},${y}`;
            const list = cells.get(k);
            if (list) list.push(i);
            else cells.set(k, [i]);
          }
      }
      this.cells = cells;
    }
    const [cx, cy] = [Math.floor(q[0]), Math.floor(q[1])];
    for (let x = cx - 1; x <= cx + 1; x++)
      for (let y = cy - 1; y <= cy + 1; y++)
        for (const i of this.cells.get(`${x},${y}`) ?? []) {
          const a = o[i];
          const e = sub(o[(i + 1) % o.length], a);
          const l2 = dot(e, e);
          const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, dot(sub(q, a), e) / l2));
          if (len(sub(q, add(a, mul(e, t)))) <= tol) return true;
        }
    return false;
  }
}

/** Where two pieces meet: the middle of an end rung of one lying in the other (byEnd), or a corner of their outlines' overlap. */
interface Touch {
  a: number;
  b: number;
  at: Vec2;
  byEnd: boolean;
  /** The outlines meet at one point only (a contact no longer than CORNER_SPAN): the graph's «corner». */
  corner?: boolean;
  /** Found by the rule before 08/12 (a corner of the first piece strictly inside the second): sequence() goes through it as it did. */
  before?: boolean;
  /**
   * Where the rule before 08/12 put the contact (the corner of the first piece strictly inside the second
   * nearest their middle): the links go by it, as before (rev 2156). Missing: a contact that rule did not see.
   */
  atBefore?: Vec2;
}

/** How near counts as touching (Column.holds), mm. */
const TOUCH_TOL = 0.05;

/** A contact no longer than this, mm, is a corner alone (two outlines meeting at one point). */
const CORNER_SPAN = 0.3;

/**
 * The pieces that touch: an end of one inside the other; or, where a piece meets another
 * along its side, the outlines overlapping across the cut (a corner of one inside the other).
 * sequence() and pieceGraph() go by these, in this order.
 */
function touchesOf(cols: Column[]): Touch[] {
  const n = cols.length;
  const touches: Touch[] = [];
  for (let i = 0; i < n; i++)
    for (const e of [cols[i].mids[0], cols[i].mids[cols[i].mids.length - 1]])
      for (let j = 0; j < n; j++) if (j !== i && cols[j].holds(e, TOUCH_TOL)) touches.push({ a: i, b: j, at: e, byEnd: true });
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      if (touches.some((t) => (t.a === i && t.b === j) || (t.a === j && t.b === i))) continue;
      // the corners of each outline in the other, or on its edge within the tolerance: both ways
      // (the human decision-maker, 08/12: a piece lying along another's side has its corners on the
      // other's edge, the other's corners inside it)
      // boxes apart by more than the tolerance: no contact
      const [A, B] = [cols[i].box, cols[j].box];
      if (A[0] > B[2] + TOUCH_TOL || B[0] > A[2] + TOUCH_TOL || A[1] > B[3] + TOUCH_TOL || B[1] > A[3] + TOUCH_TOL) continue;
      const shared = [...cols[i].outline.filter((q) => cols[j].holds(q, TOUCH_TOL)), ...cols[j].outline.filter((q) => cols[i].holds(q, TOUCH_TOL))];
      const inside = cols[i].outline.filter((q) => cols[j].nearBox(q) && cols[j].contains(q));
      const before = inside.length > 0;
      if (!shared.length) continue;
      // the shared corner nearest their middle: in both
      const c: Vec2 = [shared.reduce((x, q) => x + q[0], 0) / shared.length, shared.reduce((y, q) => y + q[1], 0) / shared.length];
      const xs = shared.map((q) => q[0]);
      const ys = shared.map((q) => q[1]);
      const span = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      const ci: Vec2 = before ? [inside.reduce((x, q) => x + q[0], 0) / inside.length, inside.reduce((y, q) => y + q[1], 0) / inside.length] : c;
      const atBefore = before ? inside.reduce((p, q) => (len(sub(q, ci)) < len(sub(p, ci)) ? q : p)) : undefined;
      touches.push({ a: i, b: j, at: shared.reduce((p, q) => (len(sub(q, c)) < len(sub(p, c)) ? q : p)), byEnd: false, corner: span <= CORNER_SPAN, before, atBefore });
    }
  return touches;
}

/** Whether q is at an end of the column: within half its end rung (and 0.6 mm) of the rung's middle. */
function nearAnEnd(col: Column, q: Vec2): boolean {
  const [a, b] = col.piece.rails;
  const last = Math.min(a.length, b.length) - 1;
  return [0, last].some((k) => len(sub(q, mid(a[k], b[k]))) <= len(sub(a[k], b[k])) / 2 + 0.6);
}

/**
 * The graph of the pieces (contract rev 1888, for module r): each piece with its rails and
 * middle line, the joints sequence() goes by, the parts standing apart. Pure.
 */
export function pieceGraph(pieces: Piece[]): PieceGraph {
  const cols = pieces.map((p) => new Column(p));
  const touches = touchesOf(cols);
  const part = cols.map((_, i) => i);
  const root = (i: number): number => (part[i] === i ? i : (part[i] = root(part[i])));
  for (const t of touches) {
    const [x, y] = [root(t.a), root(t.b)];
    // the part goes by its first piece
    if (x !== y) part[Math.max(x, y)] = Math.min(x, y);
  }
  const parts: string[][] = [];
  const at = new Map<number, string[]>();
  cols.forEach((c, i) => {
    const r = root(i);
    if (!at.has(r)) at.set(r, parts[parts.push([]) - 1]);
    at.get(r)!.push(c.piece.id);
  });
  return {
    pieces: cols.map((c) => ({ id: c.piece.id, kind: "satin", rails: c.piece.rails, middle: c.mids, length: c.L, outline: c.outline })),
    joints: touches.map((t) => ({
      a: cols[t.a].piece.id,
      b: cols[t.b].piece.id,
      at: t.at,
      atA: cols[t.a].project(t.at),
      atB: cols[t.b].project(t.at),
      kind: t.corner ? "corner" : nearAnEnd(cols[t.a], t.at) && nearAnEnd(cols[t.b], t.at) ? "end-end" : t.byEnd ? "end-side" : "cross",
    })),
    parts,
    tol: TOUCH_TOL,
  };
}

/**
 * The sewing sequence of the pieces from `start` to `end` (null: the
 * leftmost and the rightmost end of the pieces, as Ink/Stitch does).
 */
export function sequence(pieces: Piece[], start: Vec2 | null, end: Vec2 | null, opts: { exactEnd?: boolean } = {}): Step[] {
  const cols = pieces.map((p) => new Column(p));
  const n = cols.length;
  if (!n) return [];
  const ends = cols.flatMap((c) => [c.mids[0], c.mids[c.mids.length - 1]]);
  const S = start ?? ends.reduce((p, q) => (q[0] < p[0] ? q : p));
  const E = end ?? ends.reduce((p, q) => (q[0] > p[0] ? q : p));

  // today's order changes only where there is a true new contact (the human decision-maker, 08/12): a
  // corner alone is gone through only where the rule before 08/12 found it; the graph shows
  // every corner (kind «corner») and r decides
  const touches = touchesOf(cols).filter((t) => !t.corner || t.before);
  const neighbours = (i: number) => [...new Set(touches.flatMap((t) => (t.a === i ? [t.b] : t.b === i ? [t.a] : [])))];
  const touchPoints = (i: number, j: number) => touches.filter((t) => (t.a === i && t.b === j) || (t.a === j && t.b === i)).map((t) => t.at);
  // the way of the links between two pieces: through the contact as the rule before 08/12 put it, where that
  // rule saw it (rev 2156: the «corner» rule stays for r's graph and the order, the links go as before)
  const wayPoints = (i: number, j: number) => touches.filter((t) => (t.a === i && t.b === j) || (t.a === j && t.b === i)).map((t) => t.atBefore ?? t.at);

  // the piece a point lies in (else the nearest)
  const pieceAt = (q: Vec2, among: number[] = cols.map((_, i) => i)) => {
    const hold = among.filter((i) => cols[i].holds(q, 0));
    const pool = hold.length ? hold : among;
    return pool.reduce((p, i) => (distToPoly(cols[i].outline, q) < distToPoly(cols[p].outline, q) ? i : p), pool[0]);
  };

  // the parts of the shape: pieces joined through touches
  const part = cols.map((_, i) => i);
  const root = (i: number): number => (part[i] === i ? i : (part[i] = root(part[i])));
  for (const t of touches) part[root(t.a)] = root(t.b);
  const s0 = pieceAt(S);
  const main = cols.map((_, i) => i).filter((i) => root(i) === root(s0));

  // a tree over the joined pieces from the start piece: the fewest steps, a step where
  // one piece joins the side of another (not at a junction of their ends) counting
  // more, so the trunk goes from end to end and the side branches hang off it
  const nearEnd = (i: number, q: Vec2): boolean => nearAnEnd(cols[i], q);
  const stepCost = (i: number, j: number) => (touchPoints(i, j).some((q) => nearEnd(i, q) && nearEnd(j, q)) ? 1 : 3);
  const parent = new Map<number, number>([[s0, -1]]);
  const dist = new Map<number, number>([[s0, 0]]);
  {
    const done = new Set<number>();
    for (;;) {
      let i = -1;
      for (const [k, d] of dist) if (!done.has(k) && (i < 0 || d < dist.get(i)! || (d === dist.get(i)! && k < i))) i = k;
      if (i < 0) break;
      done.add(i);
      for (const j of neighbours(i)) {
        if (done.has(j)) continue;
        const d = dist.get(i)! + stepCost(i, j);
        if (!dist.has(j) || d < dist.get(j)!) {
          dist.set(j, d);
          parent.set(j, i);
        }
      }
    }
  }
  // the piece the group ends in: where E lies on the joint of two (a piece cut at E),
  // the one farther from the start, so the other is sewn on the way to it
  const holdE = main.filter((i) => cols[i].holds(E));
  const e0 = holdE.length > 1 ? holdE.reduce((p, i) => ((dist.get(i) ?? 0) > (dist.get(p) ?? 0) ? i : p)) : pieceAt(E, main);
  const trunk: number[] = [];
  for (let i = e0; i !== -1; i = parent.get(i)!) trunk.unshift(i);

  // what hangs off each piece: joined children, and parts standing apart (reached by a jump)
  type Child = { kind: "joined"; piece: number } | { kind: "apart"; piece: number; here: Vec2; there: Vec2; tree: Map<number, number> };
  const children = new Map<number, Child[]>(cols.map((_, i) => [i, []]));
  for (const [j, i] of parent) if (i >= 0 && !(trunk.includes(j) && trunk.includes(i))) children.get(i)!.push({ kind: "joined", piece: j });
  // a part standing apart hangs off the nearest point of a piece of the joined part
  const placed = new Set(main);
  for (let guard = 0; guard < n && placed.size < n; guard++) {
    let best: { from: number; to: number; here: Vec2; there: Vec2; d: number } | null = null;
    for (const j of cols.map((_, k) => k).filter((k) => !placed.has(k)))
      for (const i of placed) {
        // the two middle lines' boxes are at least this far apart: no nearer pair there (a quick look, the same answer)
        if (best && boxGap(cols[i].midBox, cols[j].midBox) >= best.d) continue;
        for (const q of cols[j].mids) {
          const d0 = cols[i].project(q);
          const here = cols[i].at(d0);
          const there = cols[j].at(cols[j].project(here));
          const d = len(sub(here, there));
          if (!best || d < best.d) best = { from: i, to: j, here, there, d };
        }
      }
    if (!best) break;
    // the part's own tree, from the piece reached
    const tree = new Map<number, number>([[best.to, -1]]);
    const q2 = [best.to];
    while (q2.length) {
      const i = q2.shift()!;
      for (const j of neighbours(i))
        if (!tree.has(j)) {
          tree.set(j, i);
          q2.push(j);
        }
    }
    for (const [j, i] of tree) {
      placed.add(j);
      if (i >= 0) children.get(i)!.push({ kind: "joined", piece: j });
    }
    children.get(best.from)!.push({ kind: "apart", piece: best.to, here: best.here, there: best.there, tree });
  }

  /** Whether piece j joins piece i at i's end N (the middle of its end rung, within half its width and a little more). */
  const atEnd = (i: number, j: number, N: number): boolean => {
    const c = cols[i];
    const [a, b] = c.piece.rails;
    const k = N === 0 ? 0 : Math.min(a.length, b.length) - 1;
    const reach = len(sub(a[k], b[k])) / 2 + 0.6;
    const endPt = c.at(N);
    return wayPoints(i, j).some((q) => len(sub(q, endPt)) <= reach);
  };

  const steps: Step[] = [];
  let pos: Vec2 = S;
  /** The last stitch of the satin just sewn (a link may run along it). */
  let lastRung: [Vec2, Vec2] | null = null;
  const runTo = (path: Vec2[]) => {
    const pts = [pos, ...path].filter((q, i, arr) => i === 0 || len(sub(q, arr[i - 1])) > 1e-6);
    if (pts.length > 1) steps.push({ kind: "run", path: pts });
    pos = pts[pts.length - 1];
  };

  /**
   * Sew piece i: enter at `entry` (arc length on its middle line), visit what
   * hangs off it (inside it, which its satin covers), then sew it in satin
   * ending at the end nearest `target`. Returns where the satin ended.
   */
  const sew = (i: number, entry: number, target: number, next: number | null = null): number => {
    const c = cols[i];
    const N = Math.abs(target) <= Math.abs(c.L - target) ? 0 : c.L;
    const F = N === 0 ? c.L : 0;
    // where each child hangs on this piece
    const hung = children.get(i)!.map((ch) => {
      if (ch.kind === "apart") return { ch, at: c.project(ch.here) };
      const pts = wayPoints(i, ch.piece);
      const at = pts.length ? c.project(pts.reduce((p, q) => (Math.abs(c.project(q) - entry) < Math.abs(c.project(p) - entry) ? q : p))) : c.project(cols[ch.piece].mids[0]);
      return { ch, at };
    });
    // on the trunk, a branch hanging at the end the satin goes to is reached after it, from
    // that end (the junction): nothing runs back over the satin just sewn
    // (only where the trunk goes on from that junction too)
    const atExit = next !== null && atEnd(i, next, N) ? hung.filter((h) => h.ch.kind === "joined" && atEnd(i, h.ch.piece, N)) : [];
    const before = hung.filter((h) => !atExit.includes(h));
    const towardN = before.filter((h) => (N === 0 ? h.at < entry : h.at > entry)).sort((p, q) => Math.abs(p.at - entry) - Math.abs(q.at - entry));
    const towardF = before.filter((h) => !towardN.includes(h)).sort((p, q) => Math.abs(p.at - entry) - Math.abs(q.at - entry));
    let here = entry;
    const go = (d: number) => {
      runTo(c.along(here, d));
      here = d;
    };
    const visit = (h: { ch: Child; at: number }) => {
      go(h.at);
      if (h.ch.kind === "apart") {
        // a jump there, the part sewn as a branch, a jump back
        steps.push({ kind: "jump", to: h.ch.there });
        pos = h.ch.there;
        const j = h.ch.piece;
        const back = branch(j, cols[j].project(h.ch.there));
        void back;
        steps.push({ kind: "jump", to: c.at(h.at) });
        pos = c.at(h.at);
      } else {
        const j = h.ch.piece;
        const cj = cols[j];
        const entryJ = cj.project(c.at(h.at));
        runTo([cj.at(entryJ)]);
        branch(j, entryJ);
        // back into this piece from where the branch ended (along its last stitch where it leads there)
        here = enter(i);
      }
    };
    for (const h of towardN) visit(h);
    for (const h of towardF) visit(h);
    go(F);
    steps.push({ kind: "satin", id: c.piece.id, reverse: F !== 0 });
    pos = c.at(N);
    {
      const [a, b] = c.piece.rails;
      const k = N === 0 ? 0 : Math.min(a.length, b.length) - 1;
      lastRung = [a[k], b[k]];
    }
    // the branches at the junction the satin ended on: each reached with running stitches
    // along its middle and sewn coming back, covering them
    for (const h of atExit) {
      const j = (h.ch as { piece: number }).piece;
      branch(j, enter(j));
    }
    return N;
  };
  /** Into piece j from where the thread is: straight to its outline, then to its middle line (inside it). */
  const enter = (j: number): number => {
    const cj = cols[j];
    // along the last stitch of the satin just sewn, when it leads into the piece (the stitch covers it)
    if (lastRung && distToPoly([lastRung[0], lastRung[1]], pos) <= 0.05)
      for (const to of lastRung) {
        const n = Math.max(1, Math.ceil(len(sub(to, pos)) / 0.05));
        for (let k = 0; k <= n; k++) {
          const q = add(pos, mul(sub(to, pos), k / n));
          // (or within a quarter of a millimetre of it, where the piece's end is at the satin's corner)
          if (!cj.holds(q, 0.25)) continue;
          const edge = nearestOn(cj.outline, q);
          const d = cj.project(edge);
          runTo([q, edge, cj.at(d)]);
          return d;
        }
      }
    const edge = nearestOn(cj.outline, pos);
    const d = cj.project(edge);
    runTo([edge, cj.at(d)]);
    return d;
  };
  /** A branch: reached inside itself at `entry`, sewn in satin back towards where it was entered. */
  const branch = (j: number, entry: number): number => sew(j, entry, entry);

  // the trunk, forward from the start to the end
  let entry = cols[trunk[0]].project(S);
  for (let k = 0; k < trunk.length; k++) {
    const i = trunk[k];
    const c = cols[i];
    const next = trunk[k + 1];
    let target: number;
    if (next === undefined) target = c.project(E);
    else {
      const pts = wayPoints(i, next);
      target = pts.length ? c.project(pts[0]) : c.project(cols[next].mids[0]);
    }
    // the last piece ends the group: what hangs off it is sewn before it
    sew(i, entry, target, next ?? null);
    // into the next piece from where the thread is (the end of this satin, or of the last branch sewn there)
    if (next !== undefined) entry = enter(next);
  }
  // the group ends exactly on E (the human decision-maker, 04/12): along the last stitch of the satin
  // that ends there (E within half a millimetre of a testata: a short stitch onto it)
  if (opts.exactEnd && lastRung && distToPoly(lastRung, E) <= 0.6) {
    // (from the rung's corner when the satin ends right on E: its last stitch is on a rail)
    if (len(sub(pos, E)) <= 1e-6) pos = lastRung[0];
    runTo([E]);
  }
  return steps;
}
