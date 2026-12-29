// Module r: the measure of a sewing plan, the one of module b's test bench (banco di prova dei
// percorsi, codice/misura.mjs, 07/12), ported line by line. Contract rev 1902: every choice of the
// optimizer is judged on the engine's real plan with this measure, never on a model of its own.
//
// - Trims: the plan's trim commands (the last one included).
// - Jumps: moves without a trim, each with its length.
// - Straight stitch that moves: the stitches of running objects that belong to a lettering or to a
//   group, the optimizer's passages -rpN whatever their stitch (rev 1965; a passage covers nothing), and the
//   stitches the engine marks as travel. Running lines drawn as objects of their own do not count.
// - Each stretch is tried at 5 points: covered if inside a satin column («trifilo», rev 1927: the triangles
//   between its needle points and 0.2 mm around them, whole or visit) or a fill that has stitches
//   after it; in sight otherwise; «over columns already sewn» if in sight and inside a column or a fill
//   already finished. On a shape's edge (within 0.05 mm) a point counts as inside. A point over only
//   the column just finished, on a piece of the stretch under 0.1 mm inside it, is not «over» (the
//   bench's metro.mjs, rev 1906: the bit where a stitch leaves the column it just finished).
// - Rev 2066 A: the straight connection the machine sews between two objects (plan.links «sew»: from the end of one to
//   the start of the next, with the join stitches between) is a passage too: measured as one, and its stitches cover
//   nothing (before, flag 0 and the object's: not measured, counted as covering). A join set on the object counts the
//   same (the route sets one on every piece it makes: «manual» for the engine), so before and after are measured alike.
// - Rev 2066 B: over the fill of another colour sewn before, a stretch is in sight, not «over the sewing» (the 1 mm
//   limit stays over columns, and over the thread's own fills); allowed up to «Cucitura dritta fino a» (machine.sewThrough,
//   3 mm when the design has none) in one piece: a longer piece is an error, as a piece over the sewing beyond its limit.
// - Rev 2093 (the human decision-maker): the stitches of a sparse passage over a column already sewn (the object «-rzN», 0's engine:
//   all travel) are a measure of their own, «rado sopra colonna» (mm): neither in sight nor over the sewing, and they
//   cover nothing; a piece over the sewing ends there. The stretch into its first stitch and out of its last are
//   measured as any passage.
// - Rev 2202 (the human decision-maker): a passage with Object.along is sewn by the engine in the holes of its line: its stretches
//   on that line (within LINE_TOL) are covered, the line sewn after it or before it; off the line, as any passage.

import { FLAG, type DesignObject, type PlanData, type Vec2 } from "../../types";
import { append, maxOf, minOf } from "./lists";
import { fillBand, fillRings } from "./outline";
import { allowedInGroup, satinStitches, wayUnder } from "./nelVerso";
import { drawnRing } from "./postman";
import { isOver, SEW_STRAIGHT, stretchCounter, type Stretch } from "../core/trattoScoperto";

export interface PlanMeasure {
  trims: number;
  /** The jumps' lengths (mm). */
  jumps: number[];
  /** Straight stitch in sight (mm). */
  sight: number;
  /** Of which over columns or fills already sewn (mm). */
  over: number;
  /** Straight stitch covered (mm). */
  covered: number;
  stitches: number;
  /** Continuous stretches (between trims). */
  runs: number;
  /** The longest stretch in sight in one go (mm): thread on the cloth, end to end. What is sewn later over a point of it ends
   *  it there, and so does the line it runs along (rev 2465, 2588, 2090); what lies on a piece already sewn is not counted:
   *  from border to border. */
  longestSight: number;
  /** Those over `fillMax` («Cucitura dritta fino a»): the points they pass by and the plan's points they go from and to
   *  (boards B243, B244). */
  longStretches: Stretch[];
  /** Every one of them, in sewing order. */
  stretches: Stretch[];
  /** The stretches, for the pictures. */
  segments: { a: Vec2; b: Vec2; sight: boolean; over: boolean }[];
  /**
   * The continuous pieces over columns or fills already sewn (rev 1928, the human decision-maker: each measured on its own,
   * allowed up to 1 mm): length tried every 0.01 mm; a piece goes on into the next stretch when the two follow each
   * other (the same needle point, no command between). The bench's metro.mjs 3c3ad03.
   */
  pieces: { length: number; parts: [Vec2, Vec2][]; partSegs?: number[]; from?: number; to?: number; max?: number; across?: true }[]; // from, to: the plan's points it goes between; max: the longest allowed for it (rev 2368: a join of two visits has its own; rev 2222, 2226–2227: within a divided group, `across` the stitches under it)
  /** Rev 2224 (the fratello's «sopra nel verso», b's quota by stretch): each stretch's over (5 points), by `segments`
   *  index; with limits.bySeg only (and pieces[].partSegs, each part's stretch), the measure as before otherwise. */
  overOn?: number[];
  /**
   * The over (tried at 5 points, as `over`) split by the pieces (rev 1928, b's metro 3613a46): a stretch over the
   * sewing is not allowed when it lies in a piece longer than OVER_PIECE (the design's thresholds.overMax); allowed otherwise.
   */
  overAllowed: number;
  overNotAllowed: number;
  /** Rev 2980 (the human decision-maker): the stitches of ties over a column already sewn (mm), a column's own closing aside: what
   *  a cut leaves there when the next piece starts over it. */
  tiesOver: number;
  /** Rev 2965, 2971 (the human decision-maker): what lies over the sewing and does not count as such (mm): the ties and the last
   *  half stitch. It is in `sight` as the rest over the sewing is, and never on the cloth. */
  overFree: number;
  /** The limit the pieces were judged with (mm): the design's thresholds.overMax, 1 when it has none (rev 1987, 1989). */
  overMax: number;
  /** Rev 2066 B: the continuous pieces in sight over the fill of another colour sewn before (tried as `pieces`). */
  fillPieces: { length: number; parts: [Vec2, Vec2][] }[];
  /** Their limit (mm): the design's machine.sewThrough, 3 when it has none. */
  fillMax: number;
  /** The length of the pieces longer than fillMax (mm): an error. */
  fillNotAllowed: number;
  /**
   * Empty travel (rev 1936, 1938, 1939; the bench's metro.mjs 9a20e08). «With thread» (mm): the straight stitch that
   * moves the thread (connections and hidden passages, in sight or covered), the last stretch of each connection (to
   * the first point of the sewing after it), and the jumps with no trim nor colour change; the underlay (UNDER points
   * and group running objects named «underlay» or «sottopunto») and the engine's travel inside one object are left out.
   */
  emptyWithThread: number;
  /** Of which: the passages (with their last stretches), the last stretches alone, the jumps. */
  emptyPassages: number;
  emptyLast: number;
  emptyJumps: number;
  /** From the point of a trim or a colour change to the first point of the sewing after it (mm). */
  afterTrim: number;
  /** Of the straight stitch in sight, the stretches with both ends in the underlay (mm, rev 1939). */
  sightUnderlay: number;
  /** Rev 2093: sewn sparse over columns already sewn (mm), between two stitches of the same «-rzN». */
  sparse: number;
}

const TOL = 0.05;
/** «Trifilo» (rev 1927): a satin covers the triangles between its needle points and 0.2 mm around them (thread 40). */
const FILO = 0.2;
/** A bit under this long on the edge of the column just finished is not «over» (the bench, rev 1906). */
const BIT = 0.1;
/** Rev 2066 A: a join stitch lies on the straight line of its connection, within this (mm). */
const JOIN_TOL = 0.01;
/** Study rev 2059 (the human decision-maker, rev 2060–2064 point 4): «on the line» of a running sewn after, the machine's resolution. */
const LINE_TOL = 0.1;
const STEP = 0.001;
/** A piece over the sewing up to this long is allowed (rev 1928, the human decision-maker; the bench's SOGLIA_SOPRA). */
const OVER_PIECE = 1.0;
/** Rev 2368 (il decisore umano), «punto di giunta sopra il cucito, fino a»: one stitch alone at the join between two visits of
 *  the same column (the last point of one visit to the first of the next, the same visitOf, both satin), over the satin
 *  already sewn, is allowed up to this long (mm); every other piece keeps OVER_PIECE (or the design's overMax). The one
 *  definition for the metro here and r's judge (stradaA.ts imports it); the engine does not read it. */
export const VISIT_JOIN_OVER_SEWN = 3;
/** Rev 2066 B: «Cucitura dritta fino a» when the design has none (mm, the machine's default). */
const CMD = FLAG.COMMANDS;
/** The satin test's grid (module s, step A): cells of G mm; a triangle over more than WIDE cells is tried apart. */
/** Rev 2031 (with b's metro): a shape's box is this much wider than its widest test (mm). */
const BOX_MARGIN = 0.01;
const G = 1;
const WIDE = 4096;
// two cells with the same key only share a list: each triangle is still tested in full, so the answer is the same
const cell = (x: number, y: number) => x * 1000003 + y;

const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function segD(q: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = dx * dx + dy * dy;
  const t = L
    ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L))
    : 0;
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
}
/** segD(q, a, b) <= r, the same answer without the root (rev 2545): only within a hair of r is the distance itself asked. */
function within(q: Vec2, a: Vec2, b: Vec2, r: number): boolean {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 0;
  const ex = q[0] - a[0] - t * dx, ey = q[1] - a[1] - t * dy, e = ex * ex + ey * ey;
  return e < r * r * (1 - 1e-9) || (e <= r * r * (1 + 1e-9) && Math.hypot(ex, ey) <= r);
}
/** The shapes that cover: a satin (its two longest rails) and a fill (its rings, even-odd). */
interface Shape {
  k: number;
  /** The object's thread (rev 2066 B). */
  th: string;
  /** A column (satin, layered3d), not a fill. */
  col: boolean;
  /** Study rev 2059: a running (or triple) line: it covers a stretch along it (within LINE_TOL) only when sewn after it;
   *  sewn before, it is nothing to be over. */
  line?: boolean;
  /** x0, y0, x1, y1: outside it `test` answers no (rev 2031). */
  box: [number, number, number, number];
  test: (q: Vec2) => boolean;
}

function inTri(q: Vec2, a: Vec2, b: Vec2, c: Vec2): boolean {
  const s1 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  const s2 = (c[0] - b[0]) * (q[1] - b[1]) - (c[1] - b[1]) * (q[0] - b[0]);
  const s3 = (a[0] - c[0]) * (q[1] - c[1]) - (a[1] - c[1]) * (q[0] - c[0]);
  return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
}

function shapesOf(objects: readonly DesignObject[], plan: PlanData, joinPt: Uint8Array, travelObject: (o: DesignObject | undefined) => boolean): Shape[] {
  const shapes: Shape[] = [];
  // a satin, whole or a visit of it (object with span), covers what it really sews: the triangles between three
  // consecutive top stitches of the plan with that object, and FILO around them («trifilo», the human decision-maker rev 1927:
  // one measure for whole columns and visits; the bench's metro-var.mjs, VAR=trifilo)
  const stitchesOf = new Map<number, Vec2[]>();
  for (let i = 0; i < plan.flags.length; i++) {
    if (plan.flags[i] & (CMD | FLAG.UNDERLAY | FLAG.TRAVEL) || joinPt[i]) continue;
    const k = plan.objects[i];
    const st = stitchesOf.get(k) ?? [];
    // NOVAstitch (module q, data, Architect, rev 2985): a column that begins in a point: the underlay's last point is the column's
    // own corner, which the engine writes once, as underlay. The first top stitch leaves from there
    if (!st.length && i && plan.objects[i - 1] === k && plan.flags[i - 1] & FLAG.UNDERLAY && !(plan.flags[i - 1] & CMD)) {
      const q: Vec2 = [plan.coords[2 * i - 2], plan.coords[2 * i - 1]];
      const corners = (objects[k]?.paths ?? []).slice(0, 2).flatMap(({ nodes }) => [nodes[0]?.p, nodes.at(-1)?.p]).filter((x): x is Vec2 => !!x);
      if (corners.some((p) => d2(p, q) <= 0.05)) st.push(q);
    }
    st.push([plan.coords[2 * i], plan.coords[2 * i + 1]]);
    stitchesOf.set(k, st);
  }
  // rev 2202: where the needle is when a line starts (the record before its first, no trim, jump or command between)
  // on the line's own start: the line's first stitch runs from there (case 20: L's first stitch is filed under the passage before it)
  const entryOf = new Map<number, Vec2>();
  for (let i = 1; i < plan.flags.length; i++) {
    const k = plan.objects[i];
    if (plan.objects[i - 1] === k || entryOf.has(k) || plan.flags[i] & CMD || plan.flags[i - 1] & CMD) continue;
    // only where the needle already stands on the line's own start (its path's first or last node, or its S): there the
    // engine leaves that point out and the first stitch is the line's; elsewhere the stretch into it is a connection
    const q: Vec2 = [plan.coords[2 * (i - 1)], plan.coords[2 * (i - 1) + 1]], o = objects[k];
    const ends = [o?.start, o?.paths[0]?.nodes[0]?.p, o?.paths[0]?.nodes[o.paths[0].nodes.length - 1]?.p].filter((x): x is Vec2 => !!x);
    if (ends.some((p) => d2(p, q) <= 0.05)) entryOf.set(k, q);
  }
  objects.forEach((o, k) => {
    if (passage(o)) return; // rev 1965: a passage covers nothing, whatever its stitch
    const type = o.stitch.type as string;
    if (type === "satin" || type === "layered3d") {
      const st = stitchesOf.get(k) ?? [];
      const tris: {
        t: [Vec2, Vec2, Vec2];
        box: [number, number, number, number];
      }[] = [];
      for (let j = 0; j + 2 < st.length; j++) {
        const t: [Vec2, Vec2, Vec2] = [st[j], st[j + 1], st[j + 2]];
        const xs = t.map((p) => p[0]);
        const ys = t.map((p) => p[1]);
        tris.push({
          t,
          box: [
            minOf(xs) - FILO,
            minOf(ys) - FILO,
            maxOf(xs) + FILO,
            maxOf(ys) + FILO,
          ],
        });
      }
      // speed (module s, step A): the triangles in cells of G mm, each in every cell its box meets. A point can pass
      // a triangle's box test only if the box meets the point's cell, so the point's cell holds every triangle that
      // can answer yes: the same answer as scanning them all. A triangle whose box spans more than WIDE cells (or is
      // not finite) is kept apart and always tried.
      const grid = new Map<number, typeof tris>();
      const wide: typeof tris = [];
      for (const tr of tris) {
        const x0 = Math.floor(tr.box[0] / G), x1 = Math.floor(tr.box[2] / G);
        const y0 = Math.floor(tr.box[1] / G), y1 = Math.floor(tr.box[3] / G);
        if (!((x1 - x0 + 1) * (y1 - y0 + 1) <= WIDE)) { wide.push(tr); continue; }
        for (let x = x0; x <= x1; x++)
          for (let y = y0; y <= y1; y++) {
            const key = cell(x, y);
            const l = grid.get(key);
            if (l) l.push(tr); else grid.set(key, [tr]);
          }
      }
      const hits = (q: Vec2, tr: (typeof tris)[number]): boolean => {
        const { t, box } = tr;
        return (
          q[0] >= box[0] &&
          q[0] <= box[2] &&
          q[1] >= box[1] &&
          q[1] <= box[3] &&
          (inTri(q, t[0], t[1], t[2]) ||
            within(q, t[0], t[1], FILO) ||
            within(q, t[1], t[2], FILO) ||
            within(q, t[2], t[0], FILO))
        );
      };
      // rev 2031 (with b): the box of all its triangles' boxes (FILO in them), 0.01 mm wider; a point outside it can
      // meet no triangle, so the answer is the same; inside, the test as before
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      for (const { box } of tris) {
        if (box[0] < bx0) bx0 = box[0];
        if (box[1] < by0) by0 = box[1];
        if (box[2] > bx1) bx1 = box[2];
        if (box[3] > by1) by1 = box[3];
      }
      bx0 -= BOX_MARGIN; by0 -= BOX_MARGIN; bx1 += BOX_MARGIN; by1 += BOX_MARGIN;
      let lately: (typeof tris)[number] | null = null;
      shapes.push({
        k,
        th: o.thread,
        col: true,
        box: [bx0, by0, bx1, by1],
        test: (q) => {
          if (!(q[0] >= bx0 && q[0] <= bx1 && q[1] >= by0 && q[1] <= by1)) return false;
          // rev 2545: the triangle that held the last point first, it often holds the next one
          if (lately && hits(q, lately)) return true;
          const l = grid.get(cell(Math.floor(q[0] / G), Math.floor(q[1] / G)));
          if (l) for (const tr of l) if (hits(q, tr)) return (lately = tr), true;
          for (const tr of wide) if (hits(q, tr)) return (lately = tr), true;
          return false;
        },
      });
      return;
    }
    if ((type === "running" || type === "manual") && !travelObject(o)) {
      // study rev 2059 (the human decision-maker): a stretch that runs on the line of a running or triple stitch sewn after it,
      // within LINE_TOL (0.1 mm, the machine's resolution), is covered, as in the triple: the line is its top stitches
      // in the plan, one after the other
      const e0 = entryOf.get(k), st = [...(e0 ? [e0] : []), ...(stitchesOf.get(k) ?? [])];
      if (st.length < 2) return;
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      for (const p of st) { bx0 = Math.min(bx0, p[0]); by0 = Math.min(by0, p[1]); bx1 = Math.max(bx1, p[0]); by1 = Math.max(by1, p[1]); }
      bx0 -= LINE_TOL + BOX_MARGIN; by0 -= LINE_TOL + BOX_MARGIN; bx1 += LINE_TOL + BOX_MARGIN; by1 += LINE_TOL + BOX_MARGIN;
      shapes.push({
        k,
        th: o.thread,
        col: false,
        line: true,
        box: [bx0, by0, bx1, by1],
        test: (q) => {
          if (!(q[0] >= bx0 && q[0] <= bx1 && q[1] >= by0 && q[1] <= by1)) return false;
          for (let j = 1; j < st.length; j++) if (within(q, st[j - 1], st[j], LINE_TOL)) return true;
          return false;
        },
      });
      return;
    }
    if (type === "fill") {
      const rings = fillRings(o.paths); // rev 2323: the drawn outline with its curves, as the engine flattens it
      // rev 2031 (with b): the box of the outlines' nodes, TOL (nearPoly's) and 0.01 mm wider; inside a ring or
      // within TOL of it is inside the box, so outside it the answer is no, as before
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      for (const ring of rings)
        for (const p of ring) {
          if (p[0] < bx0) bx0 = p[0];
          if (p[1] < by0) by0 = p[1];
          if (p[0] > bx1) bx1 = p[0];
          if (p[1] > by1) by1 = p[1];
        }
      // rev 2709: the rows lengthened by the pull compensation cover up to their own ends
      const band = fillBand(o, rings, TOL), wide = TOL + BOX_MARGIN + (band?.reach ?? 0);
      bx0 -= wide; by0 -= wide; bx1 += wide; by1 += wide;
      // the sides (a, and the node before it b) by the rows of G mm they meet
      const sides = new Map<number, [Vec2, Vec2][]>();
      for (const ring of rings)
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const a = ring[i], b = ring[j];
          const y1 = Math.floor((Math.max(a[1], b[1]) + TOL + BOX_MARGIN) / G);
          for (let y = Math.floor((Math.min(a[1], b[1]) - TOL - BOX_MARGIN) / G); y <= y1; y++) {
            const l = sides.get(y);
            if (l) l.push([a, b]); else sides.set(y, [[a, b]]);
          }
        }
      shapes.push({
        k,
        th: o.thread,
        col: false,
        box: [bx0, by0, bx1, by1],
        test: (q) => {
          if (!(q[0] >= bx0 && q[0] <= bx1 && q[1] >= by0 && q[1] <= by1)) return false;
          // speed (module 0, B155): only the sides that q's row of G mm meets, TOL and 0.01 mm wider, can cross its
          // height or pass within TOL of it: the same answer as asking them all
          if (band?.has(q)) return true;
          const row = sides.get(Math.floor(q[1] / G));
          if (!row) return false;
          let c = false;
          for (const [a, b] of row)
            if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
          return c || row.some(([a, b]) => within(q, b, a, TOL));
        },
      });
    }
  });
  return shapes;
}

/** A passage of the optimizer: the object with id «-rpN», whatever its stitch (the human decision-maker, rev 1965). */
const passage = (o: DesignObject | undefined) => !!o && /-rp\d+$/.test(o.id);
/** Rev 2093: a sparse passage over a column already sewn: the object with id «-rzN». */
const sparseObject = (o: DesignObject | undefined) => !!o && /-rz\d+$/.test(o.id);

/** Stitch that moves the thread: a passage of the optimizer, or running stitch of a lettering or a group that is not a
 *  line drawn there (`drawn`, rev 2544: doc.ts drawnLines; none given: every one moves the thread). */
const movesThread = (drawn?: ReadonlySet<string>) => (o: DesignObject | undefined): boolean =>
  !!o && (passage(o) || (o.stitch.type === "running" && !!(o.group || o.text) && !drawn?.has(o.id)));

/** The measure of `plan`, the engine's plan of a design whose objects are `objects`. */
export function measurePlan(
  objects: readonly DesignObject[],
  plan: PlanData,
  /** The design's values (rev 1987, 1989): a piece over the sewing allowed up to `overMax` mm (thresholds.overMax; absent: 1). */
  limits: { overMax?: number; sewThrough?: number; bySeg?: boolean; visitJoin?: number; drawn?: ReadonlySet<string>; groups?: ReadonlyMap<string, string> } = {},
): PlanMeasure {
  const travelObject = movesThread(limits.drawn);
  const OVER_MAX = limits.overMax ?? OVER_PIECE;
  const JOIN_MAX = Math.max(OVER_MAX, limits.visitJoin ?? VISIT_JOIN_OVER_SEWN);
  const FILL_MAX = limits.sewThrough ?? SEW_STRAIGHT;
  const n = plan.flags.length;
  const X = (i: number) => plan.coords[2 * i];
  const Y = (i: number) => plan.coords[2 * i + 1];
  // rev 2066 A: the machine's own straight connections between two objects (plan.links, sewing order): the join
  // stitches between the two (joinPt: on the straight line from the end of one to the start of the next) and the
  // stretch into the next object's first stitch (joinEnd) are a passage
  const joinPt = new Uint8Array(n), joinEnd = new Uint8Array(n);
  {
    let pos = 1;
    for (const l of plan.links ?? []) {
      if (l.kind !== "sew" || l.from === l.to) continue;
      let i = pos;
      for (; i < n; i++) {
        if (plan.flags[i] & CMD || plan.objects[i] !== l.to) continue;
        let h = i - 1;
        while (h >= 0 && plan.flags[h] & CMD) h--;
        if (h >= 0 && plan.objects[h] === l.from) break;
      }
      if (i >= n) continue;
      pos = i + 1;
      const a: Vec2 = [l.start[0], l.start[1]], b: Vec2 = [l.end[0], l.end[1]];
      if (d2(a, b) < 1e-6) continue;
      joinEnd[i] = 1;
      for (let h = i - 1; h >= 0 && !(plan.flags[h] & CMD); h--) {
        const q: Vec2 = [X(h), Y(h)];
        if (segD(q, a, b) > JOIN_TOL || d2(q, a) <= JOIN_TOL || d2(q, b) <= JOIN_TOL) break;
        joinPt[h] = 1;
      }
    }
  }
  const shapes = shapesOf(objects, plan, joinPt, travelObject);
  const kOf = new Map(objects.map((o, k) => [o.id, k]));
  const thOf = (i: number) => objects[plan.objects[i]]?.thread;
  // rev 2066 B: a shape over which a stretch from stitch i is «over the sewing» once finished: a column, or a fill of
  // the same thread (a fill of another colour sewn before: in sight)
  const overShape = (s: Shape, i: number) => !s.line && (s.col || s.th === thOf(i));
  const fillShape = (s: Shape, i: number) => !s.line && !s.col && s.th !== thOf(i);
  // the last top stitch (no underlay, no travel) of every object. Rev 2074 (the human decision-maker, as b's metro): the join
  // stitches of the machine's connections (joinPt) are not the object's the connection leaves, here either: the column
  // ends where its own sewing ends, and the connection over it after that is over the sewing
  const last = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const f = plan.flags[i];
    if (f & (CMD | FLAG.UNDERLAY | FLAG.TRAVEL) || joinPt[i]) continue;
    last.set(plan.objects[i], i);
  }
  // the column just finished before stitch i: the satin whose last top stitch is the latest before i
  const justFinished = (i: number): Shape | null => {
    let best: Shape | null = null;
    for (const s of shapes) {
      const l = last.get(s.k);
      if (s.col && l !== undefined && l < i && (!best || l > last.get(best.k)!))
        best = s;
    }
    return best;
  };
  // whether the piece of the stretch a→b, around t, that lies in the shape (inside or on its edge) is under BIT long;
  // rev 2545: it stops as soon as the piece is that long (before, it measured the piece whole)
  const underBit = (s: Shape, a: Vec2, b: Vec2, t: number, L: number): boolean => {
    if (L <= 0) return true;
    const at = (u: number): Vec2 => [
      a[0] + (b[0] - a[0]) * u,
      a[1] + (b[1] - a[1]) * u,
    ];
    const du = STEP / L;
    let u0 = t;
    let u1 = t;
    const short = () => (u1 - u0) * L + STEP < BIT;
    while (short() && u0 - du >= 0 && s.test(at(u0 - du))) u0 -= du;
    while (short() && u1 + du <= 1 && s.test(at(u1 + du))) u1 += du;
    return short();
  };
  // rev 2093: the stitch into the first point of a «-rzN» starts where its sparse stretch starts (span.from); rev 2140
  // (as agreed with b): within one row, 0.9 mm, since the engine puts that first point on the rail of «from»
  const atSparseStart = (i: number, j: number | null) => {
    const f = (objects[plan.objects[i]] as { span?: { from?: number[] } } | undefined)?.span?.from;
    return j !== null && !!f && d2([X(j), Y(j)], [f[0], f[1]]) <= 0.9;
  };
  const isTravel = (i: number) =>
    !!(plan.flags[i] & FLAG.TRAVEL) || travelObject(objects[plan.objects[i]]) || !!joinPt[i] || !!joinEnd[i];
  // empty travel without the underlay (rev 1938): UNDER points and group running objects named «underlay» or
  // «sottopunto» (the tribals' and letters' contour underlay)
  const underlayObject = (o: DesignObject | undefined) => /underlay|sottopunto/i.test(o?.name ?? "");
  // rev 1939: the engine's travel inside one object (TRAVEL points between two points of the same object, no command
  // between, e.g. end of a fill's underlay → start of its cover) is that object's sewing
  const inner = new Uint8Array(n);
  for (let i = 0; i < n; ) {
    const tr = (j: number) => !!(plan.flags[j] & FLAG.TRAVEL) && !(plan.flags[j] & CMD);
    if (!tr(i)) { i++; continue; }
    let j = i;
    while (j + 1 < n && tr(j + 1)) j++;
    const k = plan.objects[i];
    const ok = (h: number) => h >= 0 && h < n && !(plan.flags[h] & CMD) && plan.objects[h] === k;
    let same = ok(i - 1) && ok(j + 1);
    for (let h = i; h <= j && same; h++) same = plan.objects[h] === k;
    if (same) for (let h = i; h <= j; h++) inner[h] = 1;
    i = j + 1;
  }
  const isUnder = (i: number) => !!(plan.flags[i] & FLAG.UNDERLAY) || underlayObject(objects[plan.objects[i]]);
  // (joinEnd is the next object's first stitch: the stretch into it is the passage, the one after it is sewing)
  const isEmpty = (i: number) => (!!(plan.flags[i] & FLAG.TRAVEL) || travelObject(objects[plan.objects[i]]) || !!joinPt[i]) && !isUnder(i) && !inner[i];
  const out: PlanMeasure = {
    trims: 0,
    jumps: [],
    sight: 0,
    over: 0,
    covered: 0,
    stitches: plan.stats.stitches,
    runs: 0,
    longestSight: 0,
    longStretches: [],
    stretches: [],
    segments: [],
    pieces: [],
    overMax: OVER_MAX,
    fillPieces: [],
    fillMax: FILL_MAX,
    fillNotAllowed: 0,
    overAllowed: 0,
    overNotAllowed: 0,
    tiesOver: 0,
    overFree: 0,
    emptyWithThread: 0,
    emptyPassages: 0,
    emptyLast: 0,
    emptyJumps: 0,
    afterTrim: 0,
    sightUnderlay: 0,
    sparse: 0,
  };
  const PIECE_STEP = 0.01; // mm
  const ALONG_STEP = 0.25; // mm: a line the thread runs along holds it here too, before or after; one it crosses does not
  let lastSegEnd: number | null = null;
  let cur: { length: number; parts: [Vec2, Vec2][]; partSegs: number[]; seg: number; segs: Set<number>; from: number; to: number } | null = null;
  // rev 2368: every stretch's stitches (the one before, its own), for the join between two visits of a column
  const segAt: [number, number][] = [];
  const joinSeg = (k: number) => {
    const [h, i] = segAt[k] ?? [-1, -1], a = objects[plan.objects[h]], b = objects[plan.objects[i]];
    return h >= 0 && plan.objects[h] !== plan.objects[i] && !!a?.visitOf && a.visitOf === b?.visitOf && a.stitch.type === "satin" && b.stitch.type === "satin";
  };
  // per stretch, its over length (5 points); the stretches in a piece over the limit
  const onL: number[] = [];
  const notAllowed = new Set<number>();
  // rev 2066 B: the pieces over another colour's fill, as the pieces over the sewing
  let fcur: { length: number; parts: [Vec2, Vec2][]; seg: number } | null = null;
  const closeFill = () => {
    if (fcur) {
      out.fillPieces.push({ length: fcur.length, parts: fcur.parts });
      if (isOver(fcur.length, FILL_MAX)) out.fillNotAllowed += fcur.length;
    }
    fcur = null;
  };
  let under: ((q: Vec2) => number | null) | undefined;
  const closePiece = () => {
    if (cur) {
      // rev 2368: a piece of one stretch, the join between two visits of the same column, up to VISIT_JOIN_OVER_SEWN
      let lim = cur.segs.size === 1 && joinSeg([...cur.segs][0]) ? JOIN_MAX : OVER_MAX;
      // within a divided group, along the stitches under it or across them, as the group's own rules allow (nelVerso.ts)
      const [g, h] = cur.length > lim && limits.groups ? [cur.from, cur.to].map((i) => limits.groups!.get(objects[plan.objects[i]]?.id)) : [];
      const inside = g !== undefined && g === h ? allowedInGroup(cur.parts, (under ??= wayUnder(satinStitches(objects, plan)))) : null;
      if (inside) lim = cur.length;
      out.pieces.push({ length: cur.length, parts: cur.parts, ...(limits.bySeg ? { partSegs: cur.partSegs } : {}), from: cur.from, to: cur.to, max: lim, ...(inside === "across" ? { across: true as const } : {}) });
      if (cur.length > lim) for (const k of cur.segs) notAllowed.add(k);
    }
    cur = null;
  };
  /** Whether the stitch to `i` goes from the last needle point of a line with a stem or a motif, beside the line, back to the
   *  line's own end: it stays within the width just sewn, short of its border. */
  const withinLine = (from: number, i: number): boolean => {
    const o = objects[plan.objects[from]], q = o?.stitch.type === "running" && plan.objects[i] !== plan.objects[from] ? o.paths[0]?.nodes : undefined;
    return !!q?.length && [q[0], q[q.length - 1]].some((n) => d2(n.p as Vec2, [X(i), Y(i)]) < 0.01);
  };
  /** Rev 2971 (the human decision-maker): the column's last half stitch before its tie. From the end of the column's last stitch
   *  back along that same stitch, to its middle at most, by an object that is tied there: not thread over the sewing. */
  const lastHalf = (h: number, i: number): boolean => {
    const o = objects[plan.objects[h]], g = h - 1;
    if (o?.stitch.type !== "satin" || o.thread !== thOf(i) || g < 0 || plan.objects[g] !== plan.objects[h] || last.get(plan.objects[h]) !== h) return false;
    if (plan.flags[g] & (CMD | FLAG.UNDERLAY | FLAG.TRAVEL) || plan.objects[i] === plan.objects[h]) return false;
    if (i + 1 >= n || !(plan.flags[i + 1] & FLAG.TIE) || plan.objects[i + 1] !== plan.objects[i]) return false;
    const a: Vec2 = [X(h), Y(h)], b: Vec2 = [X(g), Y(g)], q: Vec2 = [X(i), Y(i)];
    return segD(q, a, b) <= JOIN_TOL && d2(a, q) <= d2(a, b) / 2 + JOIN_TOL;
  };
  const ways = stretchCounter(FILL_MAX, PIECE_STEP), closeWay = ways.end;
  let closed = -1; // the object that closes a column on its last half stitch
  let lastI: number | null = null;
  let pend: { trim?: boolean; jump?: boolean; other?: boolean; cc?: boolean } | null = null;
  let open = false;
  for (let i = 0; i < n; i++) {
    const f = plan.flags[i];
    if (f & FLAG.TRIM) {
      out.trims++;
      pend = { ...(pend ?? {}), trim: true };
      continue;
    }
    if (f & FLAG.JUMP) {
      pend = { ...(pend ?? {}), jump: true };
      continue;
    }
    if (f & CMD) {
      pend = { ...(pend ?? {}), other: true, cc: !!pend?.cc || !!(f & FLAG.COLOR_CHANGE) };
      continue;
    }
    const p: Vec2 = [X(i), Y(i)];
    // rev 1938: after a colour change the machine trims, it is not a jump
    if (lastI !== null && pend && (pend.trim || pend.jump) && !pend.trim && !pend.cc)
      out.jumps.push(d2([X(lastI), Y(lastI)], p));
    // empty travel (rev 1936): from the point of the trim or the colour change to the first point of the sewing after it
    if (lastI !== null && pend && (pend.trim || pend.cc)) out.afterTrim += d2([X(lastI), Y(lastI)], p);
    else if (lastI !== null && pend && pend.jump) {
      const L = d2([X(lastI), Y(lastI)], p);
      out.emptyWithThread += L;
      out.emptyJumps += L;
    } else if (lastI !== null && !pend) {
      // rev 1938: the underlay is sewing, not empty travel
      const L = d2([X(lastI), Y(lastI)], p);
      if (isEmpty(i) || joinEnd[i]) { out.emptyWithThread += L; out.emptyPassages += L; }
      else if (isEmpty(lastI)) { out.emptyWithThread += L; out.emptyPassages += L; out.emptyLast += L; }
    }
    // a jump without a trim that the program wrote between two pieces (`link`): thread left on the cloth, border to border
    // like any stretch, and one with the passages before and after it (board B245.4). One made by a person's «Salto minimo» is theirs
    const left = lastI !== null && !!pend?.jump && !pend.trim && !pend.other && objects[plan.objects[lastI]]?.link === "jump";
    if (left && lastI !== null) {
      const a: Vec2 = [X(lastI), Y(lastI)], L = d2(a, p), N = Math.max(1, Math.ceil(L / PIECE_STEP));
      for (let m = 0; m < N; m++) {
        const at = (t: number): Vec2 => [a[0] + (p[0] - a[0]) * t, a[1] + (p[1] - a[1]) * t], q = at((m + 0.5) / N), on = shapes.filter((s) => !s.line && s.test(q));
        if (on.some((s) => (last.get(s.k) ?? -1) > i)) closeWay();
        else ways.add(at(m / N), at((m + 1) / N), on.length ? 0 : L / N, lastI, i);
      }
    }
    if (lastI === null || pend?.trim || pend?.other) {
      if (open) out.runs++;
      open = true;
      closeWay();
    } else if (!pend?.jump && sparseObject(objects[plan.objects[i]]) && (plan.objects[i] === plan.objects[lastI] || atSparseStart(i, lastI))) {
      // rev 2093: sewn sparse over the column. Its first stitch too when the thread is already at the start of the
      // sparse stretch (span.from): over a narrow column 0's engine crosses it in that one stitch (01 at 3 mm, -rz1:
      // 1.17 mm), which is the sparse satin, not a passage over the sewing
      out.sparse += d2([X(lastI), Y(lastI)], p);
      closePiece();
      closeFill();
      lastSegEnd = null;
      closeWay();
    } else if (!pend?.jump && isTravel(i)) {
      const a: Vec2 = [X(lastI), Y(lastI)];
      const L = d2(a, p);
      let vis = 0;
      let on = 0;
      const al = objects[plan.objects[i]]?.along, alongK = al ? kOf.get(al.line) : undefined;
      // rev 2545: only the shapes whose box meets the stretch's can hold a point of it (a hair wider: a point's rounding),
      // apart by what they say of it: sewn after (covered), sewn before and to be over, another colour's fill before
      const x0 = Math.min(a[0], p[0]) - 1e-6, x1 = Math.max(a[0], p[0]) + 1e-6, y0 = Math.min(a[1], p[1]) - 1e-6, y1 = Math.max(a[1], p[1]) + 1e-6;
      const after: Shape[] = [], under: Shape[] = [], fills: Shape[] = [], sewnLines: Shape[] = [], th = objects[plan.objects[i]]?.thread;
      let ownLine: Shape | undefined;
      for (const s of shapes) {
        if (!(s.box[0] <= x1 && s.box[2] >= x0 && s.box[1] <= y1 && s.box[3] >= y0)) continue;
        if (s.line && s.k === alongK) ownLine = s;
        const l = last.get(s.k);
        if (l === undefined) continue;
        if (l < i && s.line && s.th === th) sewnLines.push(s);
        if (l > i) after.push(s);
        else if (l < i && overShape(s, i)) under.push(s);
        else if (l < i && fillShape(s, i)) fills.push(s);
      }
      // the column just finished last: it asks for the length of its piece too
      const af = justFinished(i), afUnder = !!af && under.includes(af);
      const others = afUnder ? under.filter((s) => s !== af) : under;
      // rev 2965 (the human decision-maker): the stitches of a tie, back and forth where the thread is, are not thread over the
      // sewing; the thread that arrives there from another object is
      const tie = !!(plan.flags[i] & FLAG.TIE), locks = tie && plan.objects[lastI] === plan.objects[i];
      // (over another column than its own it still is)
      const half = afUnder && plan.objects[lastI] === af!.k && lastHalf(lastI, i);
      if (half) closed = plan.objects[i];
      const onOwn = (q: Vec2, t: number) => afUnder && af!.test(q) && !underBit(af!, a, p, t, L);
      const overAt = (q: Vec2, t: number) => others.some((s) => s.test(q)) || (!half && onOwn(q, t));
      for (let t = 0.1; t < 1; t += 0.2) {
        const q: Vec2 = [a[0] + (p[0] - a[0]) * t, a[1] + (p[1] - a[1]) * t];
        if (after.some((s) => s.test(q))) continue;
        // rev 2202: in the holes of its own line (Object.along), whenever the line is sewn
        if (ownLine?.test(q)) continue;
        vis += L / 5;
        const over = overAt(q, t);
        if (over && !locks) on += L / 5;
        else if (over || (half && onOwn(q, t))) out.overFree += L / 5;
        if (over && locks && plan.objects[i] !== closed) out.tiesOver += L / 5;
      }
      out.sight += vis;
      // rev 1939: only the stretches with both ends in the underlay
      if (isUnder(i) && isUnder(lastI)) out.sightUnderlay += vis;
      out.over += on;
      out.covered += L - vis;
      out.segments.push({ a, b: p, sight: vis > 1e-9, over: on > 1e-9 });
      segAt[out.segments.length - 1] = [lastI, i];
      onL.push(on);
      // the continuous pieces over what is already sewn, tried every PIECE_STEP mm along the stretch
      const segNo = out.segments.length - 1;
      if (lastSegEnd !== lastI) { closePiece(); closeFill(); }
      const N = Math.max(1, Math.ceil(L / PIECE_STEP)), inLine = withinLine(lastI, i);
      const [ux, uy] = L > 1e-9 ? [((p[0] - a[0]) / L) * ALONG_STEP, ((p[1] - a[1]) / L) * ALONG_STEP] : [0, 0];
      const alongIt = (s: Shape, q: Vec2) => s.test([q[0] + ux, q[1] + uy]) || s.test([q[0] - ux, q[1] - uy]);
      for (let m = 0; m < N; m++) {
        const t = (m + 0.5) / N;
        const q: Vec2 = [a[0] + (p[0] - a[0]) * t, a[1] + (p[1] - a[1]) * t];
        const seen = !after.some((s) => s.test(q));
        const overHere = seen && overAt(q, t);
        const q0f: Vec2 = [a[0] + ((p[0] - a[0]) * m) / N, a[1] + ((p[1] - a[1]) * m) / N];
        const q1f: Vec2 = [a[0] + ((p[0] - a[0]) * (m + 1)) / N, a[1] + ((p[1] - a[1]) * (m + 1)) / N];
        // a line sewn later hides the thread that runs along it, not the one that crosses it or ends on it
        const near = after.find((s) => s.test(q)), bare = !near || (!!near.line && !after.some((s) => s.test(q) && (!s.line || alongIt(s, q))));
        // rev 2588: exactly along a line of its thread already sewn, it is that line sewn twice
        const again = bare && sewnLines.some((s) => s.test(q) && alongIt(s, q));
        if (bare && !again && !ownLine?.test(q)) {
          ways.add(q0f, q1f, overHere || inLine || tie ? 0 : L / N, lastI, i);
        } else closeWay();
        if (seen && !overHere && fills.some((s) => s.test(q))) {
          if (!fcur) fcur = { length: 0, parts: [], seg: -1 };
          fcur.length += L / N;
          if (fcur.seg === segNo) fcur.parts[fcur.parts.length - 1][1] = q1f;
          else fcur.parts.push([q0f, q1f]);
          fcur.seg = segNo;
        } else closeFill();
        if (!overHere) {
          closePiece();
          continue;
        }
        if (locks) continue; // (the piece stays open: what arrives and what leaves are one)
        const q0: Vec2 = [a[0] + ((p[0] - a[0]) * m) / N, a[1] + ((p[1] - a[1]) * m) / N];
        const q1: Vec2 = [a[0] + ((p[0] - a[0]) * (m + 1)) / N, a[1] + ((p[1] - a[1]) * (m + 1)) / N];
        if (!cur) cur = { length: 0, parts: [], partSegs: [], seg: -1, segs: new Set(), from: lastI, to: i };
        cur.length += L / N;
        cur.to = i;
        cur.segs.add(segNo);
        if (cur.seg === segNo) cur.parts[cur.parts.length - 1][1] = q1;
        else cur.parts.push([q0, q1]), cur.partSegs.push(segNo);
        cur.seg = segNo;
      }
      lastSegEnd = i;
    } else if (!left) closeWay();
    pend = null;
    lastI = i;
  }
  if (open) out.runs++;
  closeWay();
  closePiece();
  closeFill();
  if (limits.bySeg) out.overOn = onL;
  out.segments.forEach((sg, k) => {
    if (!sg.over) return;
    if (notAllowed.has(k)) out.overNotAllowed += onL[k];
    else out.overAllowed += onL[k];
  });
  out.stretches = ways.list;
  out.longStretches = ways.list.filter((s) => s.over);
  out.longestSight = ways.longest();
  return out;
}

/**
 * The criterion, in its order (contract «Percorsi ottimizzati»: trims, jumps, straight stitch in
 * sight): <0 when a is better. Stitch over columns already sewn is a bound of its own (better()).
 */
export function comparePlans(a: PlanMeasure, b: PlanMeasure): number {
  const keys: ((m: PlanMeasure) => number)[] = [
    (m) => m.trims,
    (m) => m.jumps.length,
    (m) => m.sight,
  ];
  for (const k of keys) {
    const d = k(a) - k(b);
    if (Math.abs(d) > 0.05) return d;
  }
  return 0;
}

/**
 * Whether `a` is kept over `b`: better by the criterion, never more over columns already sewn (rule
 * of zero, rev 1898), and no straight stitch in sight in one go longer than «Cucitura dritta fino a»
 * (`sewThrough`) unless today's plan has one as long (rev 1891: in sight beyond it, a trim).
 */
export const better = (
  a: PlanMeasure,
  b: PlanMeasure,
  sewThrough = SEW_STRAIGHT,
): boolean =>
  comparePlans(a, b) < 0 &&
  a.over <= b.over + 0.05 &&
  !isOver(a.longestSight, sewThrough);

/** Rounded as the bench reports it. */
export const benchNumbers = (m: PlanMeasure) => ({
  rasafili: m.trims,
  salti: m.jumps.map((v) => +v.toFixed(1)),
  vista: +m.sight.toFixed(1),
  sopra: +m.over.toFixed(1),
  // rev 1955: as the bench's metro (3613a46): the over allowed and not, and every piece over the sewing, longest first
  sopraAmmesso: +m.overAllowed.toFixed(1),
  sopraNonAmmesso: +m.overNotAllowed.toFixed(1),
  linee: m.pieces.map((x) => x.length).sort((a, b) => b - a).map((v) => +v.toFixed(2)),
  coperto: +m.covered.toFixed(1),
  // rev 2066 B: the pieces in sight over another colour's fill, longest first, and the length of those beyond sewThrough
  riempimentoAltri: m.fillPieces.map((x) => x.length).sort((a, b) => b - a).map((v) => +v.toFixed(2)),
  riempimentoNonAmmesso: +m.fillNotAllowed.toFixed(1),
  punti: m.stitches,
  tratti: m.runs,
  // rev 2093: sewn sparse over columns already sewn (only where there is some: the numbers written before stay as they are)
  ...(m.sparse > 1e-9 ? { rado: +m.sparse.toFixed(1) } : {}),
});

/** The empty travel and the underlay in sight, rounded as the bench reports them (metro.mjs 9a20e08). */
export const emptyNumbers = (m: PlanMeasure) => ({
  stradaConFilo: +m.emptyWithThread.toFixed(2),
  stradaPassaggi: +m.emptyPassages.toFixed(2),
  stradaUltimi: +m.emptyLast.toFixed(2),
  stradaSalti: +m.emptyJumps.toFixed(2),
  dopoRasafilo: +m.afterTrim.toFixed(2),
  vistaSottopunto: +m.sightUnderlay.toFixed(2),
});

/** Rev 1965 (the human decision-maker): a needle point of a column as it was is found again within this (mm) (b's RAGGIO_RITROVATI). */
export const FOUND_RADIUS = 0.6;
/** Rev 1966 (the human decision-maker): a column is missing (red) from this many points not found again; one alone is yellow (b's MIN_MANCA). */
export const MIN_MISSING = 2;
/** Rev 1948: a visit's needle point just before or after it counts with it when on the column, inside or this near (mm). */
const NEXT_TOL = 0.2;

/**
 * What is missing after (b's controllaCucito, rev 1940/1965, the «manca» part), on the engine's plans before and after.
 * Sewing objects: all but passages -rpN and the running stitch that moves of a lettering or a group (not its underlay).
 * - An object with points before and none after, itself or a visit of it (`visitOf`), is missing whole (visits 0).
 * - A satin column: every needle point of its top stitches before (no commands, underlay, travel or ties: rev
 *   1963/1965, b's metro c73c91c) on the column (board B89: on it, or its thread across it; not the engine's way to the next object) must have, within `radius`, a needle point after of the column on its visits: their
 *   top stitches but the ties, and the needle point just before and just after each visit (the whole visit, underlay
 *   and travel in: b's correction of 10/12, rev 1948) when it is no command or tie and lies on the column (inside its
 *   drawn outline or within 0.2 mm); or, rev 2045 (the human decision-maker), within `radius` of the visit's thread: a stretch
 *   between two consecutive points of the plan, both of the visit, both top stitches (no command, underlay, travel or
 *   tie). Other objects' needle points and threads do not count. `lost` are those not found again. Rev 1966: `missing` (red) from MIN_MISSING points lost in a column; a single
 *   point lost is listed with `missing` false (yellow, «un punto non ritrovato»: to look at).
 */
export function unsewn(
  before: { objects: readonly DesignObject[]; plan: PlanData },
  after: { objects: readonly DesignObject[]; plan: PlanData },
  radius = FOUND_RADIUS,
  drawn?: ReadonlySet<string>,
): { id: string; name: string; visits: number; points: number; lost: Vec2[]; missing: boolean }[] {
  const travelObject = movesThread(drawn);
  const moves = (o: DesignObject) => passage(o) || (travelObject(o) && !/underlay|sottopunto/i.test(o.name ?? ""));
  const isCol = (o: DesignObject) => (o.stitch.type as string) === "satin" || (o.stitch.type as string) === "layered3d";
  const all = (x: { plan: PlanData }) => {
    const m = new Map<number, number>();
    for (let i = 0; i < x.plan.flags.length; i++) if (!(x.plan.flags[i] & CMD)) m.set(x.plan.objects[i], (m.get(x.plan.objects[i]) ?? 0) + 1);
    return m;
  };
  const tops = (x: { plan: PlanData }) => {
    const m = new Map<number, number[]>();
    for (let i = 0; i < x.plan.flags.length; i++) {
      if (x.plan.flags[i] & (CMD | FLAG.UNDERLAY | FLAG.TRAVEL)) continue;
      const k = x.plan.objects[i];
      m.set(k, [...(m.get(k) ?? []), i]);
    }
    return m;
  };
  const at = (x: { plan: PlanData }, i: number): Vec2 => [x.plan.coords[2 * i], x.plan.coords[2 * i + 1]];
  const d = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const segD = (q: Vec2, a: Vec2, b: Vec2) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 0;
    return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
  };
  // the drawn outline: the two longest rails, the second turned to follow the first
  // rev 2323: the drawn outline, rails picked as the engine does and their curves flattened as it does (outline.ts)
  const outline = (o: DesignObject): Vec2[] | null => drawnRing(o);
  const inside = (q: Vec2, pl: Vec2[]) => {
    let c = false;
    for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) {
      const [xi, yi] = pl[i], [xj, yj] = pl[j];
      if (yi > q[1] !== yj > q[1] && q[0] < ((xj - xi) * (q[1] - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const mid = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const onCol = (q: Vec2, pl: Vec2[]) => inside(q, pl) || pl.some((a, i) => segD(q, a, pl[(i + 1) % pl.length]) <= NEXT_TOL);
  const nB = all(before), nA = all(after), tB = tops(before), tA = tops(after);
  const span = new Map<number, [number, number]>();
  const out: { id: string; name: string; visits: number; points: number; lost: Vec2[]; missing: boolean }[] = [];
  before.objects.forEach((o, k) => {
    if (moves(o) || !nB.has(k)) return;
    const pts = (tB.get(k) ?? []).map((i) => at(before, i));
    const tie = (x: { plan: PlanData }, i: number) => !!(x.plan.flags[i] & FLAG.TIE);
    const ks = after.objects.flatMap((v, j) => ((v.id === o.id || (v as { visitOf?: string }).visitOf === o.id) && nA.has(j) ? [j] : []));
    if (!ks.length) { out.push({ id: o.id, name: o.name, visits: 0, points: pts.length, lost: pts, missing: true }); return; }
    if (!isCol(o)) return;
    const pl = outline(o);
    const found: Vec2[] = [];
    const thread: [Vec2, Vec2][] = [];
    const n = after.plan.flags.length;
    // every visit's first and last point but commands (b's `vis`), underlay and travel in
    if (!span.size) for (let i = 0; i < n; i++) if (!(after.plan.flags[i] & CMD)) { const j = after.plan.objects[i], v = span.get(j); if (v) v[1] = i; else span.set(j, [i, i]); }
    const top = (i: number) => !(after.plan.flags[i] & (CMD | FLAG.UNDERLAY | FLAG.TRAVEL | FLAG.TIE));
    for (const j of ks) {
      const idx = tA.get(j);
      if (!idx) continue;
      append(found, idx.filter((i) => !tie(after, i)).map((i) => at(after, i)));
      // rev 2045: the visit's thread
      for (let x = 1; x < idx.length; x++) if (idx[x] === idx[x - 1] + 1 && top(idx[x]) && top(idx[x - 1])) thread.push([at(after, idx[x - 1]), at(after, idx[x])]);
      if (!pl) continue;
      // rev 1948 (b, 10/12): just before and just after the whole visit, not its first and last top stitch
      const [first, last] = span.get(j)!;
      for (const i of [first - 1, last + 1])
        if (i >= 0 && i < n && !(after.plan.flags[i] & (CMD | FLAG.TIE)) && onCol(at(after, i), pl)) found.push(at(after, i));
    }
    // board B89: the engine's way to the next object, written as the column's own top stitches, is no point of it. A point
    // counts on the column (as after), or when the thread to the point before it or after it goes across: with the pull
    // compensation every point of a column lies off its drawn outline, by more than 0.2 mm
    const mine = tB.get(k) ?? [], across = (x: number) => x > 0 && x < mine.length && mine[x] === mine[x - 1] + 1 && inside(mid(at(before, mine[x - 1]), at(before, mine[x])), pl!);
    const own = mine.filter((i, x) => !tie(before, i) && (!pl || onCol(at(before, i), pl) || across(x) || across(x + 1))).map((i) => at(before, i));
    const lost = own.filter((q) => !found.some((p) => d(p, q) <= radius + 1e-9) && !thread.some(([a, b]) => segD(q, a, b) <= radius + 1e-9));
    if (lost.length) out.push({ id: o.id, name: o.name, visits: ks.length, points: own.length, lost, missing: lost.length >= MIN_MISSING });
  });
  return out;
}

const inRing = (q: Vec2, r: Vec2[]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > q[1] !== r[j][1] > q[1] && q[0] < ((r[j][0] - r[i][0]) * (q[1] - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const edgeD = (q: Vec2, r: Vec2[]) => { let m = Infinity; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 0; m = Math.min(m, Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy)); } return m; };
/** Inside closed paths, even-odd, farther than FILO from their edges: buried() and buriedByColour(). */
const wellInside = (q: Vec2, rings: Vec2[][]) => rings.reduce((c, r) => c !== inRing(q, r), false) && !rings.some((r) => edgeD(q, r) <= FILO);

/**
 * Contract rev 2186 (the human decision-maker): a column buried under a fill sewn after it, a red of the net «mai peggio» (the
 * same definition in b's metro). On the engine's plan after: a needle point of a column's top stitches (satin or 3D in
 * layers, its visits -vN in; no command, underlay, travel or tie) inside the outline of a fill of the same thread
 * (its closed paths, even-odd, farther than FILO 0.2 mm from their edges), the fill drawn before the column in the
 * design as it was (`drawn`, the objects before), the fill's first needle point in the plan after that point. A column
 * with MIN_MISSING (2) such points is red; one alone is listed, not red (as the points not found again). The sparse
 * copies -rzN and the passages -rpN are not the column (passages, the sparse satin's judge decides them, rev 2123).
 */
export function buried(
  drawn: readonly DesignObject[],
  after: { objects: readonly DesignObject[]; plan: PlanData },
): { id: string; name: string; fill: string; points: number; red: boolean }[] {
  const order = new Map(drawn.map((o, i) => [o.id, i]));
  const base = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id.replace(/-v\d+$/, "");
  const isCol = (o: DesignObject) => (o.stitch.type as string) === "satin" || (o.stitch.type as string) === "layered3d";
  const P = after.plan, objs = after.objects;
  const first = new Map<number, number>();
  for (let i = 0; i < P.flags.length; i++) if (!(P.flags[i] & CMD) && !first.has(P.objects[i])) first.set(P.objects[i], i);
  const fills = objs.flatMap((o, k) => {
    if (o.stitch.type !== "fill" || !first.has(k) || order.get(o.id) === undefined) return [];
    const rings = fillRings(o.paths);
    return rings.length ? [{ o, k, rings, at: first.get(k)! }] : [];
  });
  const out = new Map<string, { id: string; name: string; fill: string; points: number; red: boolean }>();
  if (!fills.length) return [];
  for (let i = 0; i < P.flags.length; i++) {
    if (P.flags[i] & (CMD | FLAG.UNDERLAY | FLAG.TRAVEL | FLAG.TIE)) continue;
    const o = objs[P.objects[i]];
    if (!o || !isCol(o) || /-r[zp]\d+$/.test(o.id)) continue;
    const id = base(o), dc = order.get(id);
    if (dc === undefined) continue;
    const q: Vec2 = [P.coords[2 * i], P.coords[2 * i + 1]];
    for (const f of fills) {
      if (f.o.thread !== o.thread || f.at < i || order.get(f.o.id)! >= dc) continue;
      if (!wellInside(q, f.rings)) continue;
      const key = `${id}|${f.o.id}`, x = out.get(key) ?? out.set(key, { id, name: drawn[dc].name ?? id, fill: f.o.id, points: 0, red: false }).get(key)!;
      x.points++;
    }
  }
  for (const x of out.values()) x.red = x.points >= MIN_MISSING;
  return [...out.values()];
}

/**
 * Board B82: an object buried under another colour, a red of the net «mai peggio». On the engine's plan after: a needle point
 * of an object (its visits in; no command, underlay, travel or tie; passages and sparse copies are not the object) inside
 * what an object of another thread covers (a fill's closed paths, a satin's outline), farther than FILO from its edges,
 * that object drawn before it in the design as it was (`drawn`) and sewn after that point. MIN_MISSING points are a red, as
 * in buried(). `under`: the object that covers it.
 */
export function buriedByColour(
  drawn: readonly DesignObject[],
  after: { objects: readonly DesignObject[]; plan: PlanData },
): { id: string; name: string; under: string; points: number; red: boolean }[] {
  const order = new Map(drawn.map((o, i) => [o.id, i]));
  const base = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id;
  const P = after.plan, objs = after.objects;
  const first = new Map<number, number>();
  for (let i = 0; i < P.flags.length; i++) if (!(P.flags[i] & CMD) && !first.has(P.objects[i])) first.set(P.objects[i], i);
  const covers = objs.flatMap((o, k) => {
    const at = first.get(k), was = order.get(base(o));
    if (at === undefined || was === undefined || /-r[zp]\d+$/.test(o.id)) return [];
    const ring = o.stitch.type === "satin" ? drawnRing(o) : null;
    const rings = o.stitch.type === "fill" ? fillRings(o.paths) : ring ? [ring] : [];
    if (!rings.length) return [];
    const X = rings.flat().map((q) => q[0]), Y = rings.flat().map((q) => q[1]);
    return [{ thread: o.thread, id: base(o), at, was, rings, bb: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] }];
  });
  const out = new Map<string, { id: string; name: string; under: string; points: number; red: boolean }>();
  for (let i = 0; i < P.flags.length; i++) {
    if (P.flags[i] & (CMD | FLAG.UNDERLAY | FLAG.TRAVEL | FLAG.TIE)) continue;
    const o = objs[P.objects[i]], was = o && !/-r[zp]\d+$/.test(o.id) ? order.get(base(o)) : undefined;
    if (was === undefined) continue;
    const q: Vec2 = [P.coords[2 * i], P.coords[2 * i + 1]];
    for (const c of covers) {
      if (c.thread === o.thread || c.at < i || c.was >= was || q[0] < c.bb[0] || q[1] < c.bb[1] || q[0] > c.bb[2] || q[1] > c.bb[3]) continue;
      if (!wellInside(q, c.rings)) continue;
      const key = `${base(o)}|${c.id}`, x = out.get(key) ?? out.set(key, { id: base(o), name: drawn[was].name ?? base(o), under: c.id, points: 0, red: false }).get(key)!;
      x.points++;
    }
  }
  for (const x of out.values()) x.red = x.points >= MIN_MISSING;
  return [...out.values()];
}
