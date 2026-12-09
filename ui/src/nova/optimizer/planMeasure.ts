// Module r: the measure of a sewing plan, the one of module b's test bench (banco di prova dei
// percorsi, codice/misura.mjs, 07/12), ported line by line. Contract rev 1902: every choice of the
// optimizer is judged on the engine's real plan with this measure, never on a model of its own.
//
// - Trims: the plan's trim commands (the last one included).
// - Jumps: moves without a trim, each with its length.
// - Straight stitch that moves: the stitches of running objects that belong to a lettering or to a
//   group (and the optimizer's passages -rpN), and the stitches the engine marks as travel. Running
//   lines drawn as objects of their own do not count.
// - Each stretch is tried at 5 points: covered if inside a satin column («trifilo», rev 1927: the triangles
//   between its needle points and 0.2 mm around them, whole or visit) or a fill that has stitches
//   after it; in sight otherwise; «over columns already sewn» if in sight and inside a column or a fill
//   already finished. On a shape's edge (within 0.05 mm) a point counts as inside. A point over only
//   the column just finished, on a piece of the stretch under 0.1 mm inside it, is not «over» (the
//   bench's metro.mjs, rev 1906: the bit where a stitch leaves the column it just finished).

import { FLAG, type DesignObject, type PlanData, type Vec2 } from "../../types";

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
  /** The longest straight stitch in sight in one go (mm): consecutive stitches in sight, end to end. */
  longestSight: number;
  /** The stretches, for the pictures. */
  segments: { a: Vec2; b: Vec2; sight: boolean; over: boolean }[];
  /**
   * The continuous pieces over columns or fills already sewn (rev 1928, Signor Poletti: each measured on its own,
   * allowed up to 1 mm): length tried every 0.01 mm; a piece goes on into the next stretch when the two follow each
   * other (the same needle point, no command between). The bench's metro.mjs 3c3ad03.
   */
  pieces: { length: number; parts: [Vec2, Vec2][] }[];
  /**
   * The over (tried at 5 points, as `over`) split by the pieces (rev 1928, b's metro 3613a46): a stretch over the
   * sewing is not allowed when it lies in a piece longer than OVER_PIECE; allowed otherwise.
   */
  overAllowed: number;
  overNotAllowed: number;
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
}

const TOL = 0.05;
/** «Trifilo» (rev 1927): a satin covers the triangles between its needle points and 0.2 mm around them (thread 40). */
const FILO = 0.2;
/** A bit under this long on the edge of the column just finished is not «over» (the bench, rev 1906). */
const BIT = 0.1;
const STEP = 0.001;
/** A piece over the sewing up to this long is allowed (rev 1928, Signor Poletti; the bench's SOGLIA_SOPRA). */
const OVER_PIECE = 1.0;
const CMD = FLAG.COMMANDS;
/** The satin test's grid (module s, step A): cells of G mm; a triangle over more than WIDE cells is tried apart. */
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
const nearPoly = (q: Vec2, poly: Vec2[]) =>
  poly.some((a, i) => segD(q, a, poly[(i + 1) % poly.length]) <= TOL);
function inPoly0(q: Vec2, poly: Vec2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (
      yi > q[1] !== yj > q[1] &&
      q[0] < ((xj - xi) * (q[1] - yi)) / (yj - yi) + xi
    )
      c = !c;
  }
  return c;
}

/** The shapes that cover: a satin (its two longest rails) and a fill (its rings, even-odd). */
interface Shape {
  k: number;
  /** A column (satin, layered3d), not a fill. */
  col: boolean;
  test: (q: Vec2) => boolean;
}

function inTri(q: Vec2, a: Vec2, b: Vec2, c: Vec2): boolean {
  const s1 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  const s2 = (c[0] - b[0]) * (q[1] - b[1]) - (c[1] - b[1]) * (q[0] - b[0]);
  const s3 = (a[0] - c[0]) * (q[1] - c[1]) - (a[1] - c[1]) * (q[0] - c[0]);
  return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
}

function shapesOf(objects: readonly DesignObject[], plan: PlanData): Shape[] {
  const shapes: Shape[] = [];
  // a satin, whole or a visit of it (object with span), covers what it really sews: the triangles between three
  // consecutive top stitches of the plan with that object, and FILO around them («trifilo», Signor Poletti rev 1927:
  // one measure for whole columns and visits; the bench's metro-var.mjs, VAR=trifilo)
  const stitchesOf = new Map<number, Vec2[]>();
  for (let i = 0; i < plan.flags.length; i++) {
    if (plan.flags[i] & (CMD | FLAG.UNDERLAY | FLAG.TRAVEL)) continue;
    const k = plan.objects[i];
    const st = stitchesOf.get(k) ?? [];
    st.push([plan.coords[2 * i], plan.coords[2 * i + 1]]);
    stitchesOf.set(k, st);
  }
  objects.forEach((o, k) => {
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
            Math.min(...xs) - FILO,
            Math.min(...ys) - FILO,
            Math.max(...xs) + FILO,
            Math.max(...ys) + FILO,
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
      const hits = (q: Vec2) => (tr: (typeof tris)[number]) => {
        const { t, box } = tr;
        return (
          q[0] >= box[0] &&
          q[0] <= box[2] &&
          q[1] >= box[1] &&
          q[1] <= box[3] &&
          (inTri(q, ...t) ||
            segD(q, t[0], t[1]) <= FILO ||
            segD(q, t[1], t[2]) <= FILO ||
            segD(q, t[2], t[0]) <= FILO)
        );
      };
      shapes.push({
        k,
        col: true,
        test: (q) => {
          const h = hits(q);
          return (grid.get(cell(Math.floor(q[0] / G), Math.floor(q[1] / G)))?.some(h) ?? false) || wide.some(h);
        },
      });
      return;
    }
    if (type === "fill") {
      const rings = o.paths.map((sp) => sp.nodes.map((n) => n.p));
      shapes.push({
        k,
        col: false,
        test: (q) =>
          rings.reduce((c, ring) => c !== inPoly0(q, ring), false) ||
          rings.some((ring) => nearPoly(q, ring)),
      });
    }
  });
  return shapes;
}

/** Running stitch that moves the thread: part of a lettering or a group, or a passage of the optimizer. */
const travelObject = (o: DesignObject | undefined) =>
  !!o &&
  o.stitch.type === "running" &&
  !!(o.group || o.text || /-rp\d+$/.test(o.id));

/** The measure of `plan`, the engine's plan of a design whose objects are `objects`. */
export function measurePlan(
  objects: readonly DesignObject[],
  plan: PlanData,
): PlanMeasure {
  const n = plan.flags.length;
  const X = (i: number) => plan.coords[2 * i];
  const Y = (i: number) => plan.coords[2 * i + 1];
  const shapes = shapesOf(objects, plan);
  // first and last top stitch (no underlay, no travel) of every object
  const last = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const f = plan.flags[i];
    if (f & (CMD | FLAG.UNDERLAY | FLAG.TRAVEL)) continue;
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
  // the length of the piece of the stretch a→b, around t, that lies in the shape (inside or on its edge)
  const piece = (s: Shape, a: Vec2, b: Vec2, t: number, L: number) => {
    if (L <= 0) return 0;
    const at = (u: number): Vec2 => [
      a[0] + (b[0] - a[0]) * u,
      a[1] + (b[1] - a[1]) * u,
    ];
    const du = STEP / L;
    let u0 = t;
    let u1 = t;
    while (u0 - du >= 0 && s.test(at(u0 - du))) u0 -= du;
    while (u1 + du <= 1 && s.test(at(u1 + du))) u1 += du;
    return (u1 - u0) * L + STEP;
  };
  const isTravel = (i: number) =>
    !!(plan.flags[i] & FLAG.TRAVEL) || travelObject(objects[plan.objects[i]]);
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
  const isEmpty = (i: number) => isTravel(i) && !isUnder(i) && !inner[i];
  const out: PlanMeasure = {
    trims: 0,
    jumps: [],
    sight: 0,
    over: 0,
    covered: 0,
    stitches: plan.stats.stitches,
    runs: 0,
    longestSight: 0,
    segments: [],
    pieces: [],
    overAllowed: 0,
    overNotAllowed: 0,
    emptyWithThread: 0,
    emptyPassages: 0,
    emptyLast: 0,
    emptyJumps: 0,
    afterTrim: 0,
    sightUnderlay: 0,
  };
  const PIECE_STEP = 0.01; // mm
  let lastSegEnd: number | null = null;
  let cur: { length: number; parts: [Vec2, Vec2][]; seg: number; segs: Set<number> } | null = null;
  // per stretch, its over length (5 points); the stretches in a piece over the limit
  const onL: number[] = [];
  const notAllowed = new Set<number>();
  const closePiece = () => {
    if (cur) {
      out.pieces.push({ length: cur.length, parts: cur.parts });
      if (cur.length > OVER_PIECE) for (const k of cur.segs) notAllowed.add(k);
    }
    cur = null;
  };
  let chain = 0;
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
      if (isEmpty(i)) { out.emptyWithThread += L; out.emptyPassages += L; }
      else if (isEmpty(lastI)) { out.emptyWithThread += L; out.emptyPassages += L; out.emptyLast += L; }
    }
    if (lastI === null || pend?.trim || pend?.other) {
      if (open) out.runs++;
      open = true;
    } else if (!pend?.jump && isTravel(i)) {
      const a: Vec2 = [X(lastI), Y(lastI)];
      const L = d2(a, p);
      let vis = 0;
      let on = 0;
      for (let t = 0.1; t < 1; t += 0.2) {
        const q: Vec2 = [a[0] + (p[0] - a[0]) * t, a[1] + (p[1] - a[1]) * t];
        const hit = shapes.filter((s) => s.test(q));
        if (hit.some((s) => (last.get(s.k) ?? -1) > i)) continue;
        vis += L / 5;
        const af = justFinished(i);
        if (
          hit.some(
            (s) =>
              (last.get(s.k) ?? Infinity) < i &&
              !(s === af && piece(s, a, p, t, L) < BIT),
          )
        )
          on += L / 5;
      }
      out.sight += vis;
      // rev 1939: only the stretches with both ends in the underlay
      if (isUnder(i) && isUnder(lastI)) out.sightUnderlay += vis;
      out.over += on;
      out.covered += L - vis;
      out.segments.push({ a, b: p, sight: vis > 1e-9, over: on > 1e-9 });
      onL.push(on);
      // the continuous pieces over what is already sewn, tried every PIECE_STEP mm along the stretch
      const segNo = out.segments.length - 1;
      if (lastSegEnd !== lastI) closePiece();
      const N = Math.max(1, Math.ceil(L / PIECE_STEP));
      const af = justFinished(i);
      for (let m = 0; m < N; m++) {
        const t = (m + 0.5) / N;
        const q: Vec2 = [a[0] + (p[0] - a[0]) * t, a[1] + (p[1] - a[1]) * t];
        const hit = shapes.filter((s) => s.test(q));
        const overHere =
          !hit.some((s) => (last.get(s.k) ?? -1) > i) &&
          hit.some((s) => (last.get(s.k) ?? Infinity) < i && !(s === af && piece(s, a, p, t, L) < BIT));
        if (!overHere) {
          closePiece();
          continue;
        }
        const q0: Vec2 = [a[0] + ((p[0] - a[0]) * m) / N, a[1] + ((p[1] - a[1]) * m) / N];
        const q1: Vec2 = [a[0] + ((p[0] - a[0]) * (m + 1)) / N, a[1] + ((p[1] - a[1]) * (m + 1)) / N];
        if (!cur) cur = { length: 0, parts: [], seg: -1, segs: new Set() };
        cur.length += L / N;
        cur.segs.add(segNo);
        if (cur.seg === segNo) cur.parts[cur.parts.length - 1][1] = q1;
        else cur.parts.push([q0, q1]);
        cur.seg = segNo;
      }
      lastSegEnd = i;
      chain = vis > 1e-9 ? chain + vis : 0;
      out.longestSight = Math.max(out.longestSight, chain);
    } else chain = 0;
    pend = null;
    lastI = i;
  }
  if (open) out.runs++;
  closePiece();
  out.segments.forEach((sg, k) => {
    if (!sg.over) return;
    if (notAllowed.has(k)) out.overNotAllowed += onL[k];
    else out.overAllowed += onL[k];
  });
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
  sewThrough = 3,
): boolean =>
  comparePlans(a, b) < 0 &&
  a.over <= b.over + 0.05 &&
  a.longestSight <= Math.max(sewThrough, b.longestSight) + 0.05;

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
  punti: m.stitches,
  tratti: m.runs,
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

/**
 * The columns not sewn whole (08/12, the O of HOTEL left out): every satin column of the design as it was, sewn
 * alone, has its rows (the middle of two top stitches one after the other, no ties); after, each of those rows must
 * be crossed, within `tol` mm, by a top stitch of the column or of its visits. A column with no visit, or with rows
 * no stitch crosses, is listed.
 */
export function unsewn(
  before: { objects: readonly DesignObject[]; plan: PlanData },
  after: { objects: readonly DesignObject[]; plan: PlanData },
  tol = 0.5,
): { id: string; name: string; visits: number; rows: number; open: number }[] {
  const cols = before.objects.filter((o) => o.stitch.type === "satin" && o.visible !== false);
  const ids = new Set(cols.map((o) => o.id));
  const of = (o: DesignObject | undefined) => {
    if (!o || o.stitch.type !== "satin") return null;
    const id = (o as { visitOf?: string }).visitOf ?? o.id;
    return ids.has(id) ? id : null;
  };
  const top = (x: { objects: readonly DesignObject[]; plan: PlanData }) => {
    const m = new Map<string, [Vec2, Vec2][]>();
    let prev: { id: string; q: Vec2 } | null = null;
    for (let i = 0; i < x.plan.flags.length; i++) {
      const id = x.plan.flags[i] & (CMD | FLAG.TIE | FLAG.UNDERLAY | FLAG.TRAVEL) ? null : of(x.objects[x.plan.objects[i]]);
      if (!id) { prev = null; continue; }
      const q: Vec2 = [x.plan.coords[2 * i], x.plan.coords[2 * i + 1]];
      if (prev && prev.id === id) m.set(id, [...(m.get(id) ?? []), [prev.q, q]]);
      prev = { id, q };
    }
    return m;
  };
  const A = top(before), B = top(after);
  const visits = new Map<string, number>();
  for (const o of after.objects) { const id = of(o); if (id) visits.set(id, (visits.get(id) ?? 0) + 1); }
  const dist = (p: Vec2, a: Vec2, b: Vec2) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    const u = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
    return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy);
  };
  const out: { id: string; name: string; visits: number; rows: number; open: number }[] = [];
  for (const o of cols) {
    const rows = (A.get(o.id) ?? []).map(([p, q]): Vec2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
    const segs = B.get(o.id) ?? [];
    const open = rows.filter((p) => !segs.some(([a, b]) => dist(p, a, b) < tol)).length;
    if (open || !visits.get(o.id)) out.push({ id: o.id, name: o.name, visits: visits.get(o.id) ?? 0, rows: rows.length, open });
  }
  return out;
}
