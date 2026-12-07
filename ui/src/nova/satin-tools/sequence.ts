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
// Branching (Signor Poletti, 04/12): the trunk goes from junction to junction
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
    return this.nearBox(q, tol) && (this.contains(q) || distToPoly(this.outline, q) <= tol);
  }
}

/** Where two pieces meet: the middle of an end rung of one lying in the other. */
interface Touch {
  a: number;
  b: number;
  at: Vec2;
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

  // pieces that touch: an end of one inside the other; or, where a piece meets another
  // along its side, the outlines overlapping across the cut (a corner of one inside the other)
  const touches: Touch[] = [];
  for (let i = 0; i < n; i++)
    for (const e of [cols[i].mids[0], cols[i].mids[cols[i].mids.length - 1]])
      for (let j = 0; j < n; j++) if (j !== i && cols[j].holds(e)) touches.push({ a: i, b: j, at: e });
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      if (touches.some((t) => (t.a === i && t.b === j) || (t.a === j && t.b === i))) continue;
      const shared = cols[i].outline.filter((q) => cols[j].nearBox(q) && cols[j].contains(q));
      if (!shared.length) continue;
      // the shared corner nearest their middle: inside both
      const c: Vec2 = [shared.reduce((x, q) => x + q[0], 0) / shared.length, shared.reduce((y, q) => y + q[1], 0) / shared.length];
      touches.push({ a: i, b: j, at: shared.reduce((p, q) => (len(sub(q, c)) < len(sub(p, c)) ? q : p)) });
    }
  const neighbours = (i: number) => [...new Set(touches.flatMap((t) => (t.a === i ? [t.b] : t.b === i ? [t.a] : [])))];
  const touchPoints = (i: number, j: number) => touches.filter((t) => (t.a === i && t.b === j) || (t.a === j && t.b === i)).map((t) => t.at);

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
  const nearEnd = (i: number, q: Vec2): boolean => {
    const [a, b] = cols[i].piece.rails;
    const last = Math.min(a.length, b.length) - 1;
    return [0, last].some((k) => len(sub(q, mid(a[k], b[k]))) <= len(sub(a[k], b[k])) / 2 + 0.6);
  };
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
    return touchPoints(i, j).some((q) => len(sub(q, endPt)) <= reach);
  };

  const steps: Step[] = [];
  /** The pieces sewn so far. */
  const sewn = new Set<number>();
  let pos: Vec2 = S;
  /** The last stitch of the satin just sewn (a link may run along it). */
  let lastRung: [Vec2, Vec2] | null = null;
  const runTo = (path: Vec2[]) => {
    const raw = [pos, ...path].filter((q, i, arr) => i === 0 || len(sub(q, arr[i - 1])) > 1e-6);
    // a stretch that would leave the pieces (across a counter's corner, a curved edge near a
    // tip): a way through them instead (07/12, the links pass under)
    const pts: Vec2[] = raw.slice(0, 1);
    for (let i = 1; i < raw.length; i++) {
      const [a, b] = [raw[i - 1], raw[i]];
      const way = inPieces(a, b) ? null : routeTo(a, b, (x) => len(sub(x, b)) <= 0.3);
      if (way) pts.push(...way.slice(0, -1).filter((x) => len(sub(x, b)) > 1e-6));
      pts.push(b);
    }
    if (pts.length > 1) steps.push({ kind: "run", path: pts });
    pos = pts[pts.length - 1];
  };

  /**
   * Sew piece i: enter at `entry` (arc length on its middle line), visit what
   * hangs off it (inside it, which its satin covers), then sew it in satin
   * ending at the end nearest `target`. Returns where the satin ended.
   */
  const sew = (i: number, entry: number, target: number, next: number | null = null, back: number | null = null): number => {
    const c = cols[i];
    let N = Math.abs(target) <= Math.abs(c.L - target) ? 0 : c.L;
    // the thread goes on from the satin's end to the next piece, or back to the piece this one
    // hangs from: the satin ends where that way lies in the pieces, not across the fabric
    // (Signor Poletti, 07/12: the links pass under, no excuses)
    const after = next ?? back;
    if (after !== null && !clearTo(c.at(N), after) && clearTo(c.at(N === 0 ? c.L : 0), after)) N = N === 0 ? c.L : 0;
    const F = N === 0 ? c.L : 0;
    // where each child hangs on this piece
    const hung = children.get(i)!.map((ch) => {
      if (ch.kind === "apart") return { ch, at: c.project(ch.here) };
      const pts = touchPoints(i, ch.piece);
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
        branch(j, cols[j].project(h.ch.there));
        steps.push({ kind: "jump", to: c.at(h.at) });
        pos = c.at(h.at);
      } else {
        const j = h.ch.piece;
        const cj = cols[j];
        const entryJ = cj.project(c.at(h.at));
        runTo([cj.at(entryJ)]);
        branch(j, entryJ, i);
        // back into this piece from where the branch ended (along its last stitch where it leads there)
        here = enter(i);
      }
    };
    for (const h of towardN) visit(h);
    for (const h of towardF) visit(h);
    go(F);
    steps.push({ kind: "satin", id: c.piece.id, reverse: F !== 0 });
    sewn.add(i);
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
      branch(j, enter(j), i);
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
    // where the straight way leaves the pieces: a way through them (07/12, the links pass under)
    if (!clearTo(pos, j)) {
      const way = route(pos, j);
      if (way) {
        const d = cj.project(way[way.length - 1]);
        runTo([...way, cj.at(d)]);
        return d;
      }
    }
    const edge = nearestOn(cj.outline, pos);
    const d = cj.project(edge);
    runTo([edge, cj.at(d)]);
    return d;
  };
  /** A branch: reached inside itself at `entry`, sewn in satin back towards where it was entered. */
  const branch = (j: number, entry: number, from: number | null = null): number => sew(j, entry, entry, null, from);
  /**
   * A way from q into piece j through the pieces (a grid of quarter millimetres): through
   * pieces still to be sewn (their satin will cover it) wherever it can, over a satin already
   * sewn only where there is no other, never across the fabric. Null: none.
   */
  const route = (q: Vec2, j: number): Vec2[] | null => routeTo(q, nearestOn(cols[j].outline, q), (x) => cols[j].holds(x, 0));
  /** A way from q through the pieces to a point where `reached` holds (near `goal`). */
  const routeTo = (q: Vec2, goal: Vec2, reached: (x: Vec2) => boolean): Vec2[] | null => {
    const R = 0.25;
    for (const margin of [6, 40]) {
      const x0 = Math.min(q[0], goal[0]) - margin;
      const y0 = Math.min(q[1], goal[1]) - margin;
      const W = Math.ceil((Math.max(q[0], goal[0]) + margin - x0) / R) + 1;
      const H = Math.ceil((Math.max(q[1], goal[1]) + margin - y0) / R) + 1;
      const centre = (k: number): Vec2 => [x0 + (k % W) * R, y0 + Math.floor(k / W) * R];
      // 1 in a piece still to be sewn, 6 over a satin sewn, Infinity outside
      const costs = new Float64Array(W * H).fill(-1);
      const cost = (k: number) => {
        if (costs[k] < 0) costs[k] = costAt(centre(k));
        return costs[k];
      };
      // (a way kept 0.35 mm from the outline where it can: the running stitches cut its corners)
      const held = (x: Vec2) => cols.some((c) => c.holds(x, 0));
      const costAt = (x: Vec2) => {
        const by = cols.map((c, i) => (c.holds(x, 0) ? i : -1)).filter((i) => i >= 0);
        if (!by.length) return Infinity;
        const base = by.some((i) => !sewn.has(i)) ? 1 : 6;
        const clear = [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]].every(([dx, dy]) => held([x[0] + dx, x[1] + dy]));
        return clear ? base : base * 8;
      };
      const cellOf = (x: Vec2) => Math.round((x[1] - y0) / R) * W + Math.round((x[0] - x0) / R);
      const s0 = cellOf(q);
      const dist = new Float64Array(W * H).fill(Infinity);
      const from = new Int32Array(W * H).fill(-1);
      dist[s0] = 0;
      // a binary heap of [distance, cell]
      const heap: [number, number][] = [[0, s0]];
      const push = (e: [number, number]) => {
        heap.push(e);
        for (let i = heap.length - 1; i > 0; ) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      };
      const pop = (): [number, number] => {
        const top = heap[0];
        const last = heap.pop()!;
        if (heap.length) {
          heap[0] = last;
          for (let i = 0; ; ) {
            const l = 2 * i + 1;
            const r = l + 1;
            let m = i;
            if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
            if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
            if (m === i) break;
            [heap[m], heap[i]] = [heap[i], heap[m]];
            i = m;
          }
        }
        return top;
      };
      let end = -1;
      while (heap.length) {
        const [d, k] = pop();
        if (d > dist[k]) continue;
        if (k !== s0 && reached(centre(k))) {
          end = k;
          break;
        }
        const cx = k % W;
        const cy = Math.floor(k / W);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if ((!dx && !dy) || cx + dx < 0 || cx + dx >= W || cy + dy < 0 || cy + dy >= H) continue;
            const m = k + dy * W + dx;
            const c = cost(m);
            if (c === Infinity) continue;
            const nd = d + c * Math.hypot(dx, dy);
            if (nd < dist[m]) {
              dist[m] = nd;
              from[m] = k;
              push([nd, m]);
            }
          }
      }
      if (end < 0) continue;
      const cells: number[] = [];
      for (let k = end; k >= 0; k = from[k]) cells.unshift(k);
      const pts: Vec2[] = [q, ...cells.slice(1).map(centre)];
      // straightened: as far at a time as the way keeps to what it went through
      const ok = (a: Vec2, b: Vec2, worst: number) => {
        const n = Math.max(1, Math.ceil(len(sub(b, a)) / 0.1));
        for (let k = 1; k < n; k++) if (costAt(add(a, mul(sub(b, a), k / n))) > worst) return false;
        return true;
      };
      const out: Vec2[] = [];
      for (let i = 0; i < pts.length - 1; ) {
        let k = pts.length - 1;
        const worst = (to: number) => Math.max(...cells.slice(Math.max(0, i - 1), to).map(cost));
        while (k > i + 1 && !ok(pts[i], pts[k], worst(k))) k--;
        out.push(pts[k]);
        i = k;
      }
      return out;
    }
    return null;
  };
  /** Whether the straight way from a to b lies in the pieces (its ends aside). */
  const inPieces = (a: Vec2, b: Vec2): boolean => {
    const n = Math.max(1, Math.ceil(len(sub(b, a)) / 0.1));
    for (let k = 1; k < n; k++) {
      const x = add(a, mul(sub(b, a), k / n));
      if (!cols.some((c) => c.holds(x, 0))) return false;
    }
    return true;
  };
  /** Whether the straight way from q into piece j (to its outline's nearest point) lies in the pieces. */
  const clearTo = (q: Vec2, j: number): boolean => {
    const e = nearestOn(cols[j].outline, q);
    const n = Math.max(1, Math.ceil(len(sub(e, q)) / 0.1));
    for (let k = 1; k < n; k++) {
      const x = add(q, mul(sub(e, q), k / n));
      if (!cols.some((c) => c.holds(x))) return false;
    }
    return true;
  };

  // the trunk, forward from the start to the end
  let entry = cols[trunk[0]].project(S);
  for (let k = 0; k < trunk.length; k++) {
    const i = trunk[k];
    const c = cols[i];
    const next = trunk[k + 1];
    let target: number;
    if (next === undefined) target = c.project(E);
    else {
      const pts = touchPoints(i, next);
      target = pts.length ? c.project(pts[0]) : c.project(cols[next].mids[0]);
    }
    // the last piece ends the group: what hangs off it is sewn before it
    sew(i, entry, target, next ?? null);
    // into the next piece from where the thread is (the end of this satin, or of the last branch sewn there)
    if (next !== undefined) entry = enter(next);
  }
  // the group ends exactly on E (Signor Poletti, 04/12): along the last stitch of the satin
  // that ends there (E within half a millimetre of a testata: a short stitch onto it)
  if (opts.exactEnd && lastRung && distToPoly(lastRung, E) <= 0.6) {
    // (from the rung's corner when the satin ends right on E: its last stitch is on a rail)
    if (len(sub(pos, E)) <= 1e-6) pos = lastRung[0];
    runTo([E]);
  }
  return steps;
}
