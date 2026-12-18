// Module r: «Ottimizza disegno» on strada A (contract rev 1919-1920, stage 1 of the porting): the study model of
// module b's bench (studi/percorsi-ottimizzati/r/strada-A/codice/ottimizza.mjs) in the program, on any design.
//
// The map: every satin column of the design is a road to sew, cut into pieces of ~1 mm along its centre line
// (the middle of its two rails, 24 points, as postman.ts draws it); its ends meet where they coincide (0.01 mm),
// and a column's end on another column's middle cuts that one there (0.9 mm); where two columns touch (m's group
// graph, k's letter map: head on head, head on side, crossings) both are cut there and joined by a move inside
// both. A route with a fixed start (m's contour underlay sewn first) starts there. Between any two points up to 3 mm
// apart a straight move: covered when columns lie all along it (free if they are sewn after it), in sight
// otherwise; between two columns the 3 mm are measured on their rails, where the needle leaves and enters (rev 1980);
// farther, only between column ends, with a trim. A column may be walked more than once: the walks
// before the last are hidden runs under it, the last sews it; so a column can be sewn in several visits.
//
// The calculation (the postman's, as in the study):
// 1. the pieces joined with the cheapest walks (a tree), then the odd nodes paired exactly (blossom.ts, the same
//    matching as NetworkX), two of them left open: the start and the end;
// 2. Euler walks from either end, the choices shuffled with a fixed seed; the walk with the fewest «late» moves
//    is kept: a covered move whose cover is sewn before it, or a continuous piece over columns already sewn
//    (outline and 0.2 mm, «trifilo») longer than OVER (Signor Poletti: piece by piece, each within 1 mm);
// 3. the late moves priced again as in sight, and solved again (rounds), the best by the criterion kept.
// The route comes out in the study's format (Route), and postman.ts makes it visits and passages.

import { FLAG, type DesignObject, type PlanData, type StitchDocument, type Vec2 } from "../../types";
import { COVER_TRIES, coverTests, measurePlan, triesInSight, type PlanMeasure } from "./planMeasure";
import { Graph, minWeightMatching } from "./blossom";
import { linksOf, machineOf, overMaxOf, paramsOf } from "./doc";
import { lettersMaps } from "../font-creator/letterMap";
import { groupGraph } from "../satin-tools/group";
import { groupIds } from "../satin-tools/split";
import { asStretches, centre, engineCentres, passageLength, rails, rowSnap, translate, type Centres, type EngineCentre, type Route, type RouteItem } from "./postman";
import { append } from "./lists";
import { repairWalk } from "./riordino";
import { NET_KEYS, NET_TOL, netSide } from "./maiPeggio";
import { ends } from "./engineLoop";
import { overAlong } from "./nelVerso";

export interface StradaAParams {
  /** Contract rev 2191 (rev 2081): the length of the passages' stitches (mm), as postman writes them (passageLength of the
   *  design: its first plain straight stitch, else the base); the judge cuts every passage so. Without it: the base. */
  runLength?: number;
  /** Rounds of «solve, price the late moves again» (the study ran up to 200). */
  rounds?: number;
  /** Euler walks tried per round. */
  tries?: number;
  /** Straight stitch over columns already sewn allowed up to this, in one line (mm); optimizeDesignA: the design's thresholds.overMax. */
  over?: number;
  /**
   * Under a fill sewn after it, a passage counts as covered only at least this far inside (mm); optimizeDesignA: the
   * design's fillMargin (rev 1986: prudence of strada A alone, the metro counts covered up to the border). Absent: FILL_MARGIN_BASE (1).
   */
  fillMargin?: number;
  /**
   * «Cucitura dritta fino a» (mm): a move up to this is sewn straight, a longer one is a trim; optimizeDesignA: the
   * design's machine.sewThrough (rev 1999). Absent: TRIM_BASE (3).
   */
  sewThrough?: number;
  /** Study rev 2058–2059 (option «Ottimizza anche punto dritto e triplo», rev 1981): the running and triple lines in the
   *  route. Absent: the design's nova.optimizer.optimizeRuns, else true (on by default). */
  runs?: boolean;
  /** Rev 2095–2096 (option «Passaggi nascosti lungo le linee»): a passage hidden along a running or triple line of this
   *  thread, sewn over it later (case 2b: an open line walked hidden, or a ring's way from vertex to vertex before it is
   *  sewn), may be longer than «Cucitura dritta fino a». Absent: the design's nova.optimizer.hiddenAlongLines, else true.
   *  false: such a way up to sewThrough; a longer one is a trim. */
  alongLines?: boolean;
  /** Rev 2091–2092, 2095–2096 (the second option, under the first): a move hidden along a running or triple line of a
   *  thread of another colour sewn later (case 1b) may be longer than «Cucitura dritta fino a». Only with alongLines on.
   *  Absent: the design's nova.optimizer.hiddenAlongOtherLines, else true. false: along those lines only up to
   *  sewThrough, as any move. */
  alongOtherLines?: boolean;
  /** Rev 2093, 2113 (Signor Poletti, with 0's engine): a piece of a move running ALONG a column of this thread already sewn, at least
   *  SPARSE_MIN long, is sewn as a sparse satin over the column (a copy «<column>-rzN» with span.sparse), priced between
   *  covered and in sight. Default true; false: those pieces as before (over the sewing, within OVER). */
  sparse?: boolean;
  /** Rev 2071: the first visit of a column (span.underlay «column») starts on span.from, on the centre, and the judge
   *  measures the move into it to the node (default); the other visits start on their first cover stitch, and every
   *  visit ends on its last cover stitch, on the rails (rev 2016, case 9). false: the rails for every visit, as before. */
  centreEnds?: boolean;
  /** Rev 2208–2209 (agreed with module 0): how far «Ottimizza disegno» has gone, for 0's «Ottimizzazione in corso»
   *  window: at every change of phase and at most every 100 ms inside one. Total 0–0.98 (0 signals «apply»). */
  onProgress?: (p: StradaAProgress) => void;
  /** Inside strada A: the rounds' share done (0–1) of this call, for the progress of the «order» phase. */
  roundsDone?: (f: number) => void;
  /** Contract rev 2197, defect 3 (plan a, after rev 2211): the engine's own ends of the visits: for each visit asked
   *  (a piece of a column, one way, with the column's underlay or none), where its first cover stitch lands (the entry)
   *  and its last row (the exit is the point of it nearest what follows, as the engine's end_on_last_row). One plan
   *  per thread with all the visits asked; null where the engine sewed nothing. Absent: the rules of rev 2016/2071. */
  endsOf?: (asks: VisitAsk[]) => (VisitEnds | null)[];
  /**
   * Where two columns touch (m's group graph, k's letter map): a node on each column's centre line where `at` falls,
   * the column cut there (a visit may stop there), and the move between the two nodes, inside both columns.
   */
  joints?: { a: string; b: string; at: Vec2; corner?: boolean }[];
  /** Rounds a move judged late keeps its price (1: only the round after; the study, after rev 1928). */
  memory?: number;
  /** Rounds with no better walk after which the search ends. */
  stall?: number;
  /**
   * Walks judged at most, per round, by the repair of the round's best walk (rev 2000, the spur of GRAND's D): a loop
   * sewn before a move that lies too long over it, moved later on the same edges. 0: no repair. Absent: REPAIR_BASE.
   */
  repair?: number;
  /** How many of the best walks (one per round, different) to give for the check on the real plan. */
  candidates?: number;
  /** Where the route must start (the end of m's contour underlay, sewn first): absent, where the walk is cheapest. */
  start?: Vec2;
  /** Contract rev 2219 (m's «fratello minore»): where the route must end, the same meaning as `start`. */
  end?: Vec2;
  /**
   * Contract rev 2219 (m's «fratello minore»): whole pieces. Every column is one piece from end to end, sewn once, whole,
   * the way that suits: no visits (no node inside it, no cut at T junctions, contacts or where columns come near), no
   * sparse satin; `start` and `end` at the nearest end of a piece. Absent or false: as «Ottimizza disegno».
   */
  whole?: boolean;
  /**
   * Contract rev 2221–2222 (m's «fratello minore», strada P): the map reduced. A column has nodes only where it may be
   * cut: its ends, the T junctions, the joints, the contacts (where two columns' rails come within «Cucitura dritta»,
   * rev 2046), the start and the end; not every STEP. Absent or false: as «Ottimizza disegno».
   */
  reduced?: boolean;
  /**
   * Contract rev 2221 (m's «fratello minore»): at most this many visits per column (the sewn passes of its pieces, each
   * a run of pieces one after the other). A walk with more is worse than any without, right after the order rule.
   * Absent: no limit, as «Ottimizza disegno».
   */
  passes?: number;
  /**
   * Contract rev 2222 (Signor Poletti, strada P, m's «fratello minore» only): a run over a column of ours already sewn
   * is allowed when it goes along the column's stitches (the rung between its rails there, within ±angle°) and is at
   * most `length` mm; the candidates on the real plan judged the same way (nelVerso.ts). Absent: as «Ottimizza disegno».
   */
  along?: { angle: number; length: number };
  /**
   * Contract rev 2224 (Signor Poletti, the spare trim, m's «fratello minore» only): the part of the group each column
   * is in (columns whose outlines touch, gruppo.ts groupParts). Between two parts a move is a spare trim, at any
   * distance: cheaper than thread in sight, not counted among the trims; on the real plan the same. Absent: as «Ottimizza disegno».
   */
  parts?: ReadonlyMap<string, number>;
  /** Rev 2226 (m's «fratello minore»): mm between nodes along a column in the full map (absent: STEP, 1). */
  step?: number;
  /**
   * Rev 2222 (m's «fratello minore»: judge and metro read the same thing): what each column really covers, the
   * triangles between three consecutive top stitches of the engine's plan (underlay and travel left out), as the
   * metro's «trifilo» (FILO around them). Given for a column, «covered» and «over» are read on these instead of its
   * rails (at a pointed end the top stitches start inside the rails: a move there was hidden for the model, in sight
   * on the real plan). Absent: the rails, as «Ottimizza disegno».
   */
  cover?: Readonly<Record<string, (q: Vec2) => boolean>>;
  /** The columns' centre lines (the engine's, from optimizeDesignA with the engine): absent, the study's. */
  centres?: Centres;
  /**
   * The thread's fills (rev 1922): each sewn whole, once, the last time the route passes it, entering where the route
   * arrives and leaving where it goes on; before that the route may pass under it (hidden, at least fillMargin inside).
   */
  fills?: readonly DesignObject[];
  /**
   * Contract rev 2186 (Signor Poletti): the place of each object in the design (its index), for the order rule: a
   * stretch of a column (a visit) lying on a fill of its thread drawn before the column is sewn after that fill.
   * Absent: no such rule (the tests that give none).
   */
  drawn?: Readonly<Record<string, number>>;
  /**
   * Study rev 2058–2059 (r, not in the contract yet): the thread's running and triple lines the route sews, each whole
   * and once: an open one as a piece between its two ends (either way), a closed one as a ring opened at one of its
   * vertices; before that the route may pass along its line (covered: the line is sewn over it, rev 2059).
   */
  lines?: readonly DesignObject[];
  /**
   * Rev 2166–2168 (module 0's PR B): the layered 3D pieces among `lines` that end at the head they are entered from
   * (the engine's plan: an odd number of layers, a layer too narrow left out changes it). Such a piece leaves by the
   * other head with the sparse satin back over it (a copy «-rzN», span.sparse): its pass costs that way too.
   * Absent: the others end at the other head.
   */
  pieceSame?: ReadonlySet<string>;
  /**
   * What the threads sewn after this one lay down (rev 1904, 1905, 1923): a passage under them is covered, whatever
   * their colour; running and triple running cover nothing. `fill`: rings of a fill (the margin kept), else a column.
   */
  later?: { rings: Vec2[][]; fill: boolean; centre?: Vec2[]; rails?: [Vec2[], Vec2[]]; id?: string; line?: Vec2[] }[];
  /** Rev 2062, 2066: what is sewn before this route (the threads before, this thread's segments before). A move over
   *  it, not covered later, is over the sewing, judged with the same limit (OVER) as over the thread's own columns;
   *  `sight` (rev 2066 B: the fill of another colour): in sight instead, up to sewThrough in one go, farther a trim. */
  before?: { rings: Vec2[][]; fill: boolean; sight?: boolean }[];
}

export interface StradaAResult {
  route: Route;
  /** The model's numbers of the route kept. */
  tot: Record<string, number>;
  /** Milliseconds per phase, and rounds run. */
  timing: Record<string, number>;
  /** Map size. */
  nodes: number;
  /** Per round: the try its walk came from, its criterion, and whether it was the best so far (for s). */
  roundsLog?: { round: number; try: number; key: number[]; best: boolean }[];
  /** The moves between pieces with the model's own kind (trim, sight, covered, overOk, overNo), for the report. */
  moves: { kind: string; w: number; a: Vec2; b: Vec2 }[];
  /**
   * The moves through a corner contact (m's «corner» joint, the two outlines meeting at one point) that the route
   * uses: allowed only where the measure on the real plan gives them covered (optimizeDesignA checks them).
   */
  corners: { id: string; line: Vec2[] }[];
  /** The best walks of the rounds, different from each other, best first (the first is the one above). */
  candidates: StradaACandidate[];
}

export interface StradaACandidate { route: Route; tot: Record<string, number>; moves: StradaAResult["moves"]; corners: StradaAResult["corners"] }

/** A joint's name, for the corner contacts the real plan forbids. */
export const jointId = (j: { a: string; b: string; at: Vec2 }) => `${j.a}|${j.b}|${j.at[0].toFixed(3)},${j.at[1].toFixed(3)}`;

const STEP = 1; // mm between nodes along a column
const SNAP_REDUCED = 0.5; // rev 2222: the reduced map takes a node of the column this near for a joint, the start or the end
const MOVE_NEAR = 0.3; // rev 1980/2016 (cases 7–11): a cut this near a node of the column moves the node instead
// mm: «Cucitura dritta fino a» (machine.sewThrough) when the design has none (rev 1999: stradaA reads the design's, p.sewThrough)
const TRIM_BASE = 3;
/** Without them in the parameters: rounds, walks per round, rounds without a better one before stopping, candidates
 *  checked on the real plan (the technical report says the ones used, rev 2018). */
export const ROUNDS_BASE = 30, TRIES_BASE = 40, STALL_BASE = 20, CANDIDATES_BASE = 12;
export const NODE_TOL = 0.01; // column ends this close are one node
const TOL = 0.9; // a column's end this close to another's middle cuts it there
const JOINT = 0.35; // at a joint the visit sewn first reaches one row past it
/** Defect 3 (rev 2283 point 3): the tolerance added around the sewn shape (b's test:SEWN_SHAPE_0_3 uses 0.3). */
const SEWN_TOLL = +((globalThis as any).process?.env?.D3TOLL ?? 0);
/** Rev 2289 (way i, human decision-maker): the judge reads which piece covers a point from the visits' real stitches. */
const REAL_PIECES = !(globalThis as any).process?.env?.D3NOI;
/** b's JOIN_TOL (rev 2280): a point within this of a join's line, and not at its ends, is a join stitch. */
const SEWN_JOIN_TOL = 0.01;
const FILO = 0.2; // mm: a sewn column covers its outline and the thread's thickness around it (metro «trifilo», rev 1927)
const W = { trim: 1e5, jump: 1e3, sight: 100, sparse: 50, over: 1e7 };
/** Defect 3 (rev 2261): the step (mm) the cover of a move between two columns is read at, as a band along it. */
const BAND_STEP = 0.2;
/** Rev 2093: under this length (mm) a piece over a column already sewn stays straight stitch (within OVER). */
const SPARSE_MIN = 1;
const REPAIR_BASE = 400; // walks judged at most per round by the repair (a number, never a time: rev 1995)
/**
 * Under a fill sewn after it, a passage counts as covered only at least this far inside the fill's outline (mm).
 * Signor Poletti, rev 1951 (the contract's «margine nei riempimenti», preset 1 mm). The base: the design's fillMargin
 * comes as `fillMargin` (rev 1987).
 */
const FILL_MARGIN_BASE = 1;
const FILL_SE = 0.3; // mm: a fill's S and E this far inside its outline (PERCORSI-DI-CUCITURA §4)
const ALWAYS = -2; // a cover sewn after the whole thread (a later colour's object)

const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const plen = (pl: Vec2[]) => pl.slice(1).reduce((s, p, i) => s + d2(p, pl[i]), 0);
/** The point s mm along a line (its last point past the end). */
const pointAt = (pl: Vec2[], s: number): Vec2 => {
  for (let i = 1; i < pl.length; i++) {
    const L = d2(pl[i - 1], pl[i]);
    if (s <= L + 1e-12 || i === pl.length - 1) { const f = L > 0 ? Math.max(0, Math.min(1, s / L)) : 0; return [pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * f, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * f]; }
    s -= L;
  }
  return pl[pl.length - 1];
};

interface Node { p: Vec2; junction?: boolean }
/** A piece to sew: a stretch of a column, or (`fill`) a whole fill, a loop on its own node (the fill's «hub»). */
interface Seg {
  sid: number; u: number; v: number; w: number; pl: Vec2[]; col: string; kind: "satin"; fill?: boolean;
  /** Study rev 2058–2059: a running (or triple) line sewn whole in one go: `line` an open one (this piece, either way),
   *  `ring` a closed one (a loop on its own hub, like a fill, opened at the vertex where the route leaves it). */
  line?: boolean; ring?: boolean;
  /** Rev 2166–2168: a layered 3D piece sewn whole from one head (`line` too); `back` the length of the sparse satin
   *  back over it to the other head, when the piece ends at the head it was entered from (0 when it ends at the other). */
  piece?: boolean; back?: number;
}
interface Conn {
  u: number; v: number; w: number; key: string; pl: Vec2[];
  kind: "trim" | "same" | "covered" | "sight" | "overNo" | "overOk" | "sparse";
  cost: number; cov: number[][] | null; gap?: boolean; id: number;
  /** Rev 2193–2194 (case 20): a way along the thread's own line, sewn by the engine in the line's holes (Object.along):
   *  the line, where the way joins and leaves it, and its length off the line (in sight). */
  on?: { line: string; from: Vec2; to: Vec2; vis: number };
  /** Rev 2224: a spare trim (between two parts of the group, StradaAParams.parts). */
  spare?: boolean;
  /** Defect 3 (rev 2283 point 2): the mm of a covered move in sight, on the line the needle sews (bandVis). */
  vis?: number;
}
type Edge = Seg | Conn;
interface Item {
  e: Edge; from: number; to: number; line: Vec2[];
  kind: string; hidden?: boolean; exit?: Vec2; key?: string; w: number;
  /** Defect 3 (rev 2261): the move written, from the engine's real exit (set by the judge). */
  real?: Vec2[]; sid?: number;
  /** Defect 3 (rev 2283): the mm of this move in sight on its real line (set by the judge). */
  vis?: number; col?: string; cov?: number[][] | null;
  /** Defect 3 (rev 2300 a): of `vis`, the mm whose cover is sewn before the move (the metro: in sight, over the sewing). */
  vb?: number;
  /** Rev 2093: the pieces of this move sewn sparse over a column already sewn, in the move's order: the column and the
   *  two points on the line the judge read (the exit and entry rails in place of its ends), set by the judge. */
  sparse?: { col: string; a: Vec2; b: Vec2 }[];
  /** Rev 2122: the thread its sparse satin lays, as the engine sews it (sparseAsSewn), set by the judge. */
  sparseLen?: number;
}
/** An outline that covers: a column (its rails), or a fill (`rings`, even-odd; `poly` its first ring). */
interface Sat { id: string; x: Vec2[]; y: Vec2[]; poly: Vec2[]; bb: [number, number, number, number]; segs: number[]; rings?: Vec2[][]; tri?: (q: Vec2) => boolean }
const inTri = (q: Vec2, a: Vec2, b: Vec2, c: Vec2): boolean => {
  const s1 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  const s2 = (c[0] - b[0]) * (q[1] - b[1]) - (c[1] - b[1]) * (q[0] - b[0]);
  const s3 = (a[0] - c[0]) * (q[1] - c[1]) - (a[1] - c[1]) * (q[0] - c[0]);
  return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
};
/**
 * Defect 3 (rev 2300 a): the stitches the engine sews a passage line with, as the judge foresees them: the line cut at its
 * corners over 45° (path_to_curves), each piece in even stitches of `len` along it (stitch_curve_evenly; its tolerance
 * cut of small bends left out).
 */
export function passageStitches(l: readonly Vec2[], len: number): [Vec2, Vec2][] {
  const out: [Vec2, Vec2][] = [];
  if (l.length < 2) return out;
  const cuts = [0];
  for (let i = 1; i + 1 < l.length; i++) {
    const ax = l[i][0] - l[i - 1][0], ay = l[i][1] - l[i - 1][1], bx = l[i + 1][0] - l[i][0], by = l[i + 1][1] - l[i][1];
    const na = Math.hypot(ax, ay), nb = Math.hypot(bx, by);
    if (na < 1e-9 || nb < 1e-9) continue;
    if ((ax * bx + ay * by) / (na * nb) < Math.SQRT1_2) cuts.push(i);
  }
  cuts.push(l.length - 1);
  for (let c = 0; c + 1 < cuts.length; c++) {
    const pl = l.slice(cuts[c], cuts[c + 1] + 1) as Vec2[];
    const A = plen(pl);
    if (A < 1e-9) continue;
    const n = Math.max(1, Math.ceil(A / len - 1e-9));
    let prev = pl[0];
    for (let k = 1; k <= n; k++) { const q = alongAt(pl, (A * k) / n); out.push([prev, q]); prev = q; }
  }
  return out;
}
const alongAt = (pl: readonly Vec2[], s: number): Vec2 => {
  for (let i = 1; i < pl.length; i++) {
    const L = d2(pl[i - 1], pl[i]);
    if (s <= L || i === pl.length - 1) { const t = L < 1e-12 ? 0 : Math.min(1, s / L); return [pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * t, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * t]; }
    s -= L;
  }
  return pl[pl.length - 1] as Vec2;
};
/** Rev 2222: a test «within FILO of one of these triangles» (the metro's trifilo), the triangles in cells of 1 mm. */
export function trifiloTest(tris: readonly [Vec2, Vec2, Vec2][], r = FILO + SEWN_TOLL): (q: Vec2) => boolean {
  const grid = new Map<number, number[]>(), key = (x: number, y: number) => x * 100003 + y;
  tris.forEach((t, i) => {
    const xs = t.map((q) => q[0]), ys = t.map((q) => q[1]);
    for (let x = Math.floor(Math.min(...xs) - r); x <= Math.floor(Math.max(...xs) + r); x++)
      for (let y = Math.floor(Math.min(...ys) - r); y <= Math.floor(Math.max(...ys) + r); y++) (grid.get(key(x, y)) ?? grid.set(key(x, y), []).get(key(x, y))!).push(i);
  });
  const near = (q: Vec2, a: Vec2, b: Vec2) => segDist(q, a, b) <= r;
  return (q) => (grid.get(key(Math.floor(q[0]), Math.floor(q[1]))) ?? []).some((i) => { const [a, b, c] = tris[i]; return inTri(q, a, b, c) || near(q, a, b) || near(q, b, c) || near(q, c, a); });
}

/** Rev 2117, 2120: a run going along the column less than a row (mm) stays a normal move (the head is left to the engine). */
const SPARSE_ROW = 0.9;
/** Rev 2120 (0's engine, #388): the sparse satin stays this far (mm) inside each head of the column. */
const SPARSE_IN = 0.45;
/** Rev 2122 (Signor Poletti, strada B): the sparse satin as 0's engine sews it over column c, for the stretch the judge
 *  read from a to z: rows across the column every SPARSE_ROW from the column's start head (quota 0), only those at least
 *  SPARSE_IN inside both heads (one row in the middle when none is), from a's side to z's; every row from the rail
 *  nearest a to the other (rev 2120); under 1 mm wide, along the centre. first and last: its first and last stitch
 *  points; len: the thread it lays from a (the first stitch from a, as the metro counts it, rev 2093). */
function sparseAsSewn(c: Sat, a: Vec2, z: Vec2): { first: Vec2; last: Vec2; len: number } {
  const lx = plen(c.x), ly = plen(c.y), Lc = (lx + ly) / 2;
  const uOf = (q: Vec2, r: Vec2[], L: number) => { let bd = Infinity, bs = 0, acc = 0; for (let k = 1; k < r.length; k++) { const p0 = r[k - 1], p1 = r[k], dx = p1[0] - p0[0], dy = p1[1] - p0[1], l2 = dx * dx + dy * dy, sl = Math.sqrt(l2), u = l2 ? Math.max(0, Math.min(1, ((q[0] - p0[0]) * dx + (q[1] - p0[1]) * dy) / l2)) : 0, dd = Math.hypot(q[0] - p0[0] - u * dx, q[1] - p0[1] - u * dy); if (dd < bd) (bd = dd), (bs = acc + u * sl); acc += sl; } return L > 0 ? bs / L : 0; };
  const qOf = (q: Vec2) => ((uOf(q, c.x, lx) + uOf(q, c.y, ly)) / 2) * Lc;
  const qa = qOf(a), qz = qOf(z), lo = Math.max(Math.min(qa, qz), SPARSE_IN), hi = Math.min(Math.max(qa, qz), Lc - SPARSE_IN);
  let rows: number[] = [];
  for (let k = Math.ceil((lo - 1e-9) / SPARSE_ROW); k * SPARSE_ROW <= hi + 1e-9; k++) rows.push(k * SPARSE_ROW);
  if (!rows.length) rows = [lo <= hi ? (lo + hi) / 2 : Lc / 2];
  if (qa > qz) rows.reverse();
  const at = (r: Vec2[], L: number, q: number) => pointAt(r, (q / Lc) * L);
  const near = d2(a, proj(a, c.x)) <= d2(a, proj(a, c.y)), R1 = near ? c.x : c.y, L1 = near ? lx : ly, R2 = near ? c.y : c.x, L2 = near ? ly : lx;
  const mid = rows[Math.floor(rows.length / 2)], narrow = d2(at(R1, L1, mid), at(R2, L2, mid)) < 1;
  const pts: Vec2[] = [];
  for (const q of rows) {
    const p = at(R1, L1, q), o = at(R2, L2, q);
    if (narrow) pts.push([(p[0] + o[0]) / 2, (p[1] + o[1]) / 2]); else pts.push(p, o);
  }
  return { first: pts[0], last: pts[pts.length - 1], len: d2(a, pts[0]) + plen(pts) };
}
/** Rev 2113: a run over a column is sparse only if its stretch along the column is at least this part of it. */
const ALONG_PART = 0.5;
/** Rev 2113: the column's direction near q: the unit vector of the rail side nearest q (either rail). */
function colDir(c: Sat, q: Vec2): Vec2 | null {
  let bd = Infinity, best: Vec2 | null = null;
  for (const r of [c.x, c.y])
    for (let k = 1; k < r.length; k++) {
      const a = r[k - 1], b = r[k], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
      if (l2 < 1e-18) continue;
      const u = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)), d = Math.hypot(a[0] + dx * u - q[0], a[1] + dy * u - q[1]);
      if (d < bd) { bd = d; const l = Math.sqrt(l2); best = [dx / l, dy / l]; }
    }
  return best;
}
/** Rev 2222 (strada P): the column's rung at q, the line between the nearest points of its two rails (unit), null when
 *  they meet. */
function rungAt(c: Sat, q: Vec2): Vec2 | null {
  const near = (r: Vec2[]) => { let bd = Infinity, best: Vec2 = r[0]; for (let k = 1; k < r.length; k++) { const p = proj(q, [r[k - 1], r[k]]), d = d2(p, q); if (d < bd) (bd = d), (best = p); } return best; };
  const a = near(c.x), b = near(c.y), l = d2(a, b);
  return l < 1e-6 ? null : [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
const insideRings = (q: Vec2, rings: Vec2[][]) => rings.reduce((c, r) => c !== inside(q, r), false);
/** Rev 2090: an open line's points this near its ends (mm, along it) are not «over another object» (prova 1a). */
const LINE_END = 0.5;
/** Rule rev 2059 (Signor Poletti): «on the line» of a running or triple stitch, the machine's resolution (mm), as the metro. */
const LINE_COVER = 0.1;
/** Distance from q to the nearest side of the rings, the nearest point there and the side's inward normal. */
function ringNear(q: Vec2, rings: Vec2[][]): { d: number; p: Vec2; n: Vec2 } {
  let best = { d: Infinity, p: q, n: [0, 0] as Vec2 };
  for (const r of rings)
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
      if (!l) continue;
      const u = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l));
      const p: Vec2 = [a[0] + u * dx, a[1] + u * dy], dd = d2(q, p);
      if (dd < best.d) {
        const L = Math.sqrt(l), n: Vec2 = [-dy / L, dx / L];
        // the normal pointing inside, tried at the side's middle (at a corner the point is on the next side too)
        const t: Vec2 = [(a[0] + b[0]) / 2 + n[0] * 0.01, (a[1] + b[1]) / 2 + n[1] * 0.01];
        best = { d: dd, p, n: insideRings(t, rings) ? n : [-n[0], -n[1]] };
      }
    }
  return best;
}
/** Where a fill is entered from q (or left toward q): q itself if it lies FILL_SE inside, else FILL_SE inside its nearest side. */
function entryOf(q: Vec2, rings: Vec2[][], depth = FILL_SE): Vec2 {
  const r = ringNear(q, rings);
  if (insideRings(q, rings) && r.d >= depth) return q;
  // depth inside the nearest side; near a corner the other side is nearer then: stepped in from it too
  let c: Vec2 = [r.p[0] + r.n[0] * depth, r.p[1] + r.n[1] * depth];
  for (let k = 0; k < 8; k++) {
    const m = ringNear(c, rings), ins = insideRings(c, rings);
    if (ins && m.d >= depth - 1e-6) break;
    const step = ins ? depth - m.d : depth + m.d;
    c = [c[0] + m.n[0] * step, c[1] + m.n[1] * step];
  }
  return c;
}
/** Inside a fill and at least `m` from its outline. */
const deepIn = (q: Vec2, rings: Vec2[][], m: number) => insideRings(q, rings) && ringNear(q, rings).d >= m;

const inside = (q: Vec2, poly: Vec2[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > q[1] !== yj > q[1] && q[0] < ((xj - xi) * (q[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
function nearEdge(q: Vec2, poly: Vec2[]): boolean {
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i], p1 = poly[(i + 1) % poly.length], dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = dx * dx + dy * dy;
    const u = l ? Math.max(0, Math.min(1, ((q[0] - p0[0]) * dx + (q[1] - p0[1]) * dy) / l)) : 0;
    if (Math.hypot(q[0] - p0[0] - u * dx, q[1] - p0[1] - u * dy) <= FILO) return true;
  }
  return false;
}
function proj(q: Vec2, pl: Vec2[]): Vec2 {
  let best = pl[0], bd = Infinity;
  for (let i = 1; i < pl.length; i++) {
    const p0 = pl[i - 1], p1 = pl[i], dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = dx * dx + dy * dy;
    const u = l ? Math.max(0, Math.min(1, ((q[0] - p0[0]) * dx + (q[1] - p0[1]) * dy) / l)) : 0;
    const r: Vec2 = [p0[0] + u * dx, p0[1] + u * dy], dd = d2(q, r);
    if (dd < bd) (bd = dd), (best = r);
  }
  return best;
}
/** The stretch of polyline P within h (arc length) each way of the point nearest q (a closed P wraps). Rev 2015. */
function around(P: Vec2[], q: Vec2, h: number): Vec2[] {
  let bi = 1, br = P[0], bd = Infinity;
  for (let i = 1; i < P.length; i++) { const r = proj(q, [P[i - 1], P[i]]), dd = d2(q, r); if (dd < bd) (bd = dd), (br = r), (bi = i); }
  const closed = P.length > 2 && d2(P[0], P[P.length - 1]) < 1e-6, n = P.length;
  const walk = (k: number, dir: number) => {
    const out: Vec2[] = []; let cur = br, left = h;
    for (let guard = 0; left > 1e-9 && guard < 4 * n; guard++) {
      if (k < 0 || k >= n) { if (!closed) break; k = dir < 0 ? n - 2 : 1; }
      const v = P[k], L = d2(cur, v);
      if (L >= left) { out.push([cur[0] + ((v[0] - cur[0]) * left) / L, cur[1] + ((v[1] - cur[1]) * left) / L]); break; }
      out.push(v); left -= L; cur = v; k += dir;
    }
    return out;
  };
  return [...walk(bi - 1, -1).reverse(), br, ...walk(bi, 1)];
}
/** The least distance between two polylines. Rev 2015. */
function plDist(P: Vec2[], Q: Vec2[]): number {
  let m = Infinity;
  for (let i = 1; i < P.length; i++) for (let j = 1; j < Q.length; j++) m = Math.min(m, segSeg(P[i - 1], P[i], Q[j - 1], Q[j]));
  if (P.length === 1) for (let j = 1; j < Q.length; j++) m = Math.min(m, segDist(P[0], Q[j - 1], Q[j]));
  return m;
}
function segSeg(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  const cr = (p: Vec2, q: Vec2, r: Vec2) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0) return 0;
  return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
}

/** A small binary heap of (cost, node). */
/** A binary min-heap of (cost, node) in typed arrays: the shortest paths are most of a round's time. */
class Heap {
  private c = new Float64Array(1024);
  private n = new Int32Array(1024);
  size = 0;
  push(c: number, n: number) {
    if (this.size === this.c.length) {
      const c2 = new Float64Array(this.size * 2), n2 = new Int32Array(this.size * 2);
      c2.set(this.c); n2.set(this.n); this.c = c2; this.n = n2;
    }
    const C = this.c, M = this.n;
    let i = this.size++;
    while (i > 0) { const p = (i - 1) >> 1; if (C[p] <= c) break; C[i] = C[p]; M[i] = M[p]; i = p; }
    C[i] = c; M[i] = n;
  }
  /** Pops the top; its cost and node are then in topCost and topNode. */
  topCost = 0;
  topNode = 0;
  pop() {
    const C = this.c, M = this.n;
    this.topCost = C[0]; this.topNode = M[0];
    const k = --this.size;
    if (k > 0) {
      const c = C[k], n = M[k];
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i, mc = c;
        if (l < k && C[l] < mc) { m = l; mc = C[l]; }
        if (r < k && C[r] < mc) { m = r; mc = C[r]; }
        if (m === i) break;
        C[i] = C[m]; M[i] = M[m]; i = m;
      }
      C[i] = c; M[i] = n;
    }
  }
}

/** The strada A route of a design's satin columns (one thread; the columns in the order given). */
/**
 * A running line's points as the engine sews it (contract rev 2164–2165, the curved running line): its nodes, and on a
 * segment with handles the cubic cut into equal steps of its parameter, as many as keep it within 0.02 mm of the curve
 * (the engine flattens a running path at 0.02 mm, stitches/mod.rs): the bound of a cubic's second derivative,
 * 6·max(|P0 − 2P1 + P2|, |P1 − 2P2 + P3|), over 8·N² within the tolerance. Straight sides: the nodes, as before.
 */
export function linePoints(q: { closed: boolean; nodes: { p: number[]; i?: number[]; o?: number[] }[] }): Vec2[] {
  const n = q.nodes.length, out: Vec2[] = [];
  if (!n) return out;
  out.push([q.nodes[0].p[0], q.nodes[0].p[1]]);
  const segs = q.closed ? n : n - 1;
  for (let s = 0; s < segs; s++) {
    const a = q.nodes[s], b = q.nodes[(s + 1) % n];
    if (!a.o && !b.i) { out.push([b.p[0], b.p[1]]); continue; }
    const P0 = a.p, P1 = a.o ?? a.p, P2 = b.i ?? b.p, P3 = b.p;
    const dd = Math.max(Math.hypot(P0[0] - 2 * P1[0] + P2[0], P0[1] - 2 * P1[1] + P2[1]), Math.hypot(P1[0] - 2 * P2[0] + P3[0], P1[1] - 2 * P2[1] + P3[1]));
    const N = Math.max(1, Math.ceil(Math.sqrt((6 * dd) / (8 * 0.02))));
    for (let k = 1; k <= N; k++) {
      const t = k / N, u = 1 - t;
      out.push([u * u * u * P0[0] + 3 * u * u * t * P1[0] + 3 * u * t * t * P2[0] + t * t * t * P3[0], u * u * u * P0[1] + 3 * u * u * t * P1[1] + 3 * u * t * t * P2[1] + t * t * t * P3[1]]);
    }
  }
  // a closed path: its first point repeated at the end by the segment back to it; the callers drop it as before
  return q.closed && out.length > 1 ? out.slice(0, -1) : out;
}

/** Rev 2209: the phases of «Ottimizza disegno» (module 0 signals «apply»). */
export type StradaAPhase = "read" | "order" | "links" | "check" | "apply";
/** Rev 2209: the progress: the phase, its share done (0–1), the whole share done (0–1, never back), the thread. */
export interface StradaAProgress {
  phase: StradaAPhase;
  done: number;
  total: number;
  /** The thread being worked on, 1-based, when the phase goes thread by thread (order, check). */
  thread?: { index: number; of: number };
}
/** Rev 2209: each phase's share of the whole (read 0–5 %, order 5–75 %, links 75–85 %, check 85–98 %, apply 98–100 %). */
export const PROGRESS_SPAN: Record<StradaAPhase, [number, number]> = { read: [0, 0.05], order: [0.05, 0.75], links: [0.75, 0.85], check: [0.85, 0.98], apply: [0.98, 1] };
/** The progress sender: the whole share never goes back; inside the same phase at most one every `every` ms, a new
 *  phase (or `force`) always. Without `on`, nothing. */
export function progressSender(on?: (p: StradaAProgress) => void, every = 100, now: () => number = () => Date.now()) {
  let last = -Infinity, phase: StradaAPhase | null = null, top = 0;
  return (ph: StradaAPhase, done: number, thread?: { index: number; of: number }, force = false) => {
    if (!on) return;
    const d = Math.max(0, Math.min(1, Number.isFinite(done) ? done : 0)), [a, b] = PROGRESS_SPAN[ph], t = now();
    if (!force && ph === phase && t - last < every) return;
    top = Math.max(top, a + (b - a) * d);
    phase = ph;
    last = t;
    on({ phase: ph, done: d, total: top, ...(thread ? { thread } : {}) });
  };
}
export type ProgressSend = ReturnType<typeof progressSender>;

/** Rev 2197 (defect 4): a candidate's numbers on the real plan, the net's (maiPeggio NET_KEYS), in its order. */
export const candidateScore = (m: PlanMeasure): number[] => { const n = netSide(m); return NET_KEYS.map(({ key }) => n[key] ?? 0); };
/** The net's rule for equals (rev 1970, 2119): lengths within NET_TOL are equal, counts as they are; the first that differs. */
export const candidateLess = (a: readonly number[], b: readonly number[]): boolean => {
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > (NET_KEYS[i].len ? NET_TOL : 0) + 1e-9) return a[i] < b[i];
  return false;
};

/** A move's kind and price in a round, from the late moves the round before found (LATE: «key» late, «l:key» over the
 *  sewing beyond OVER, «r:key» sewn sparse, «o:key» against the order rule). */
export function priceMove(b: { key: string; w: number; cov: unknown; trim?: boolean; spare?: boolean; inner?: number; on?: { vis: number }; vis?: number }, LATE: ReadonlySet<string>, OVER: number): { kind: Conn["kind"]; cost: number } {
  // rev 2224: a spare trim between two parts of the group, cheaper than thread in sight
  if (b.spare) return { kind: "trim", cost: W.sight / 2 + b.w + (b.inner ?? 0) };
  // rev 2186: a move into a fill after a piece that lies on it (the order rule broken in a round before) costs a trim:
  // the next walks reach the fill another way
  const inner = (b.inner ?? 0) + (LATE.has(`o:${b.key}`) ? W.trim : 0);
  if (b.trim) return { kind: "trim", cost: W.trim + b.w + inner };
  if (b.w < 1e-6) return { kind: "same", cost: inner };
  // rev 2197 (defect 2): W.over only for a move the judge found over the sewing beyond OVER («l:», long); a move late
  // only because its cover was sewn before it («under») is in sight, not over (before: W.over for both)
  const over = LATE.has(b.key) || LATE.has(`l:${b.key}`);
  if (LATE.has(`l:${b.key}`) && b.w > OVER) return { kind: "overNo", cost: W.over + b.w + inner };
  // rev 2093: a move the judge found with a piece sewn sparse over a column: between covered and in sight
  if (!over && LATE.has(`r:${b.key}`)) return { kind: "sparse", cost: W.sparse + b.w + inner };
  const ok = !!b.cov && !over;
  // rev 2193–2194 (case 20), 2202: a way along the thread's own line is sewn by the engine in the line's own holes
  // (0's Object.along), the line sewn after it or before it: in the line it is hidden (1 per mm); its stretches off the line are thread in sight,
  // W.sight per mm as the criterion counts them (before: W.sight once for the whole way, every mm at 1, so two
  // diagonals that shorten the way under the line won over two short verticals)
  if (ok && b.on) { const vis = Math.min(b.on.vis, b.w); return { kind: "covered", cost: W.sight * vis + (b.w - vis) + inner }; }
  // defect 3 (rev 2283 point 2): a move covered but for a stretch, that stretch in sight, per mm as the criterion counts
  // it (as the way along a line above); never more than the whole move in sight
  if (ok && b.vis) { const vis = Math.min(b.vis, b.w), part = W.sight * vis + (b.w - vis); return part < W.sight + b.w ? { kind: "covered", cost: part + inner } : { kind: "sight", cost: W.sight + b.w + inner }; }
  return { kind: ok ? "covered" : "sight", cost: (ok ? b.w : W.sight + b.w) + inner };
}

/** Rev 2197 (defect 1): try k of the walks: an Euler walk (even k) from the other end E when the start is free, every
 *  other one of the shuffled ones (k = 2, 6, 10, …); the odd tries are the ordered walks. */
export const eulerFromEnd = (k: number, free: boolean): boolean => free && k % 4 === 2;

/** A visit asked of the engine (defect 3): the column, its ends on the centre, the underlay; whether each end is the column's. */
export interface VisitAsk { col: string; from: Vec2; to: Vec2; underlay: "column" | "none"; fromEnd: boolean; toEnd: boolean }
/** Where the engine enters a visit (its first cover or underlay stitch) and its last row (the two points). */
/** Rev 2289 (way i): `cover`, what this visit really covers, read with the metro's shapes (rev 2300 a: coverTests). */
export interface VisitEnds { entry: Vec2; row: [Vec2, Vec2]; cover?: (q: Vec2) => boolean; turned?: { entry: Vec2; row: [Vec2, Vec2]; cover?: (q: Vec2) => boolean } }
/** The point of segment a–b nearest q. */
const onSeg = (q: Vec2, a: Vec2, b: Vec2): Vec2 => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, u = L > 1e-12 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 1;
  return [a[0] + u * dx, a[1] + u * dy];
};

export function stradaA(satins: readonly DesignObject[], p: StradaAParams = {}): StradaAResult | null {
  const t0 = Date.now();
  // rev 1928: every continuous piece over the sewing within 1 mm (was 0.8 here, a margin: the real plan decides now)
  const OVER = p.over ?? 1;
  const SAME = p.alongLines ?? true;
  const SPARSE = p.whole ? false : (p.sparse ?? true);
  // rev 2071: a column's first visit enters on span.from, on the centre (0's engine, where its underlay starts); the others
  // enter on the rails, and every visit leaves from the rails; false: on the rails, as before
  const CENTRE_ENDS = p.centreEnds ?? true;
  const FILL_MARGIN = p.fillMargin ?? FILL_MARGIN_BASE;
  const TRIM = p.sewThrough ?? TRIM_BASE;
  const REPAIR = p.repair ?? REPAIR_BASE;
  const RUN = p.runLength ?? passageLength([]);
  const timing: Record<string, number> = {};
  // --- 1. the map ---------------------------------------------------------------------------------
  // pl: the centre line the map is made on (the engine's where given); st: the study's, where the T junctions are found
  // as before (two of its 24 points away from the ends), then pl is cut at its point nearest the study's cut
  type Col = { pl: Vec2[]; st: Vec2[]; id: string; u?: number; v?: number; w?: number };
  let edges: Col[] = [];
  const centreOf = p.centres ?? centre;
  for (const o of satins) {
    const st = centre(o), c = centreOf(o);
    if (st && c) edges.push({ pl: c, st, id: o.id });
  }
  const fillObjs = (p.fills ?? []).map((o) => ({ o, rings: o.paths.filter((q) => q.closed && q.nodes.length >= 3).map((q) => q.nodes.map((n) => n.p as Vec2)) })).filter((f) => f.rings.length);
  // rev 2166–2168: a layered 3D piece (two rails) enters as an open line along its centre, from head to head
  const lineObjs = (p.lines ?? []).filter((o) => isPiece3d(o) ? centre(o) !== null : o.paths.length === 1 && o.paths[0].nodes.length >= 2);
  if (!edges.length && !fillObjs.length && !lineObjs.length) return null;
  // defect 3: each column's own ends (its whole centre line's, none for a ring), before the T junctions cut it: the
  // engine sews a visit's end there at the column's own end (postman's rowSnap), elsewhere between two rows
  const wholeEnds = new Map(edges.filter((e) => d2(e.pl[0], e.pl[e.pl.length - 1]) > 0.01).map((e) => [e.id, [e.pl[0], e.pl[e.pl.length - 1]]]));
  // T junctions: a column's end on another column's middle splits that one there
  for (let pass = 0; pass < (p.whole ? 0 : 3); pass++) {
    const next: Col[] = [];
    for (const e of edges) {
      let cut: number | null = null;
      for (const f of edges) {
        if (f === e) continue;
        for (const q of [f.st[0], f.st[f.st.length - 1]])
          for (let i = 2; i < e.st.length - 2; i++) if (d2(q, e.st[i]) < TOL && cut === null) cut = i;
      }
      if (cut !== null) {
        // pl cut where the study's cut point falls on it (a point added there if none is)
        let bd = Infinity, bi = 1, bp: Vec2 = e.st[cut];
        for (let i = 1; i < e.pl.length; i++) {
          const r = proj(e.st[cut], [e.pl[i - 1], e.pl[i]]), dd = d2(r, e.st[cut]);
          if (dd < bd) (bd = dd), (bi = i), (bp = r);
        }
        const a = d2(bp, e.pl[bi - 1]) < 1e-9 && bi > 1 ? e.pl.slice(0, bi) : [...e.pl.slice(0, bi), bp];
        const b = d2(bp, e.pl[bi]) < 1e-9 && bi < e.pl.length - 1 ? e.pl.slice(bi) : [bp, ...e.pl.slice(bi)];
        next.push({ ...e, pl: a, st: e.st.slice(0, cut + 1) }, { ...e, pl: b, st: e.st.slice(cut) });
      } else next.push(e);
    }
    if (next.length === edges.length) break;
    edges = next;
  }
  const nodes: Node[] = [];
  const nodeOf = (q: Vec2) => {
    for (let i = 0; i < nodes.length; i++) if (d2(nodes[i].p, q) < NODE_TOL) return i;
    nodes.push({ p: q, junction: true });
    return nodes.length - 1;
  };
  for (const e of edges) (e.u = nodeOf(e.pl[0])), (e.v = nodeOf(e.pl[e.pl.length - 1])), (e.w = plen(e.pl));
  if ((globalThis as any).process?.env?.D3NODE) { const [x, y] = (globalThis as any).process.env.D3NODE.split(",").map(Number); nodes.forEach((n, i) => { if (d2(n.p, [x, y]) < 3) console.error("NODE", i, JSON.stringify(n.p), edges.filter((e) => e.u === i || e.v === i).map((e) => `${e.id.slice(-6)}:${e.u === i ? "u" : "v"}`).join(" ")); }); }
  const segs: Seg[] = [];
  for (const e of edges) {
    let prev = e.u!, acc: Vec2[] = [e.pl[0]], len = 0;
    for (let q = 1; q < e.pl.length; q++) {
      len += d2(e.pl[q], e.pl[q - 1]); acc.push(e.pl[q]);
      const last = q === e.pl.length - 1;
      if (last || (!p.whole && !p.reduced && len >= (p.step ?? STEP))) {
        const v = last ? e.v! : nodes.push({ p: e.pl[q] }) - 1;
        segs.push({ sid: segs.length, u: prev, v, w: len, pl: acc, col: e.id, kind: "satin" });
        prev = v; acc = [e.pl[q]]; len = 0;
      }
    }
  }
  // rev 2219: whole pieces keep a node every STEP along each column for the moves only (no piece ends there): a link
  // under a column sewn after it goes from node to node as in «Ottimizza disegno», the column stays one piece
  // (the join of the pieces counts them in their column's component: it may reach a column in the middle, and goes on
  // from there to one of the column's ends)
  const wayOf = new Map<number, Seg>();
  if (p.whole) for (const g of [...segs]) {
    let len = 0;
    for (let q = 1; q < g.pl.length - 1; q++) { len += d2(g.pl[q], g.pl[q - 1]); if (len >= STEP) { wayOf.set(nodes.push({ p: g.pl[q] }) - 1, g); len = 0; } }
  }
  // the contacts and the start: a node on the column's centre line, the piece there cut in two
  const cutAt = (col: string | null, q: Vec2): number | null => {
    let best = -1, bp: Vec2 = q, bd = Infinity, bi = 0;
    segs.forEach((g, k) => {
      if ((col !== null && g.col !== col) || g.fill || g.line) return;
      for (let i = 1; i < g.pl.length; i++) {
        const r = proj(q, [g.pl[i - 1], g.pl[i]]), dd = d2(q, r);
        if (dd < bd) (bd = dd), (best = k), (bp = r), (bi = i);
      }
    });
    if (best < 0) return null;
    const g = segs[best];
    // rev 2222 (the reduced map): a node of the piece within SNAP_REDUCED serves (no piece that short: a visit of its own)
    const snap = p.reduced ? SNAP_REDUCED : 0.05, du = d2(bp, nodes[g.u].p), dv = d2(bp, nodes[g.v].p);
    if (Math.min(du, dv) < snap) return du <= dv ? g.u : g.v;
    const n = nodes.push({ p: bp }) - 1;
    const a = [...g.pl.slice(0, bi), bp], b = [bp, ...g.pl.slice(bi)];
    segs[best] = { ...g, v: n, pl: a, w: plen(a) };
    segs.push({ sid: segs.length, u: n, v: g.v, w: plen(b), pl: b, col: g.col, kind: "satin" });
    return n;
  };
  const jointPairs: [number, number, string | null][] = [];
  const known = new Set(edges.map((e) => e.id));
  for (const j of p.whole ? [] : p.joints ?? []) {
    if (!known.has(j.a) || !known.has(j.b) || j.a === j.b) continue;
    const u = cutAt(j.a, j.at), v = cutAt(j.b, j.at);
    if (u !== null && v !== null && u !== v) jointPairs.push([Math.min(u, v), Math.max(u, v), j.corner ? jointId(j) : null]);
  }
  // Rev 2046 (cases 7–11 of rule 1980, the three corrections of rev 2016): where two columns' rails come nearest
  // (within TRIM) a node on each own column, cut at that point: the visit then ends (or starts) on the rung through it,
  // where the distance is measured. Against a later column, its whole rails (as case 6). Rev 2219: not for whole pieces
  if (!p.whole) {
    const bbOf = (P: Vec2[]) => P.reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
    // rev 2222 (time): only the nearest pair within TRIM counts, so a segment whose box (grown by the best distance so
    // far, at most TRIM) does not hold the point is skipped: the same pair as trying them all, without the far ones
    const segBoxes = new Map<Vec2[], Float64Array>();
    const boxesOf = (Q: Vec2[]) => {
      let b = segBoxes.get(Q);
      if (!b) {
        b = new Float64Array(Math.max(0, Q.length - 1) * 4);
        for (let i = 1; i < Q.length; i++) { const p = Q[i - 1], q = Q[i], k = (i - 1) * 4; b[k] = Math.min(p[0], q[0]); b[k + 1] = Math.min(p[1], q[1]); b[k + 2] = Math.max(p[0], q[0]); b[k + 3] = Math.max(p[1], q[1]); }
        segBoxes.set(Q, b);
      }
      return b;
    };
    const near2 = (P: Vec2[], Q: Vec2[]) => {
      let d = Infinity, a: Vec2 = P[0], b: Vec2 = Q[0];
      const bq = boxesOf(Q), bp = boxesOf(P);
      for (const x of P) for (let i = 1; i < Q.length; i++) {
        const k = (i - 1) * 4, m = Math.min(d, TRIM);
        if (x[0] < bq[k] - m || x[0] > bq[k + 2] + m || x[1] < bq[k + 1] - m || x[1] > bq[k + 3] + m) continue;
        const r = proj(x, [Q[i - 1], Q[i]]), dd = d2(x, r); if (dd < d) (d = dd), (a = x), (b = r);
      }
      for (const y of Q) for (let i = 1; i < P.length; i++) {
        const k = (i - 1) * 4, m = Math.min(d, TRIM);
        if (y[0] < bp[k] - m || y[0] > bp[k + 2] + m || y[1] < bp[k + 1] - m || y[1] > bp[k + 3] + m) continue;
        const r = proj(y, [P[i - 1], P[i]]), dd = d2(y, r); if (dd < d) (d = dd), (a = r), (b = y);
      }
      return { d, a, b };
    };
    const own = satins.filter((o) => known.has(o.id)).flatMap((o) => { const r = rails(o); return r ? [{ id: o.id, r, bb: bbOf([...r[0], ...r[1]]), own: true }] : []; });
    const oth = [...own, ...(p.later ?? []).flatMap((l) => (l.rails && l.id ? [{ id: `L:${l.id}`, r: l.rails, bb: bbOf([...l.rails[0], ...l.rails[1]]), own: false }] : []))];
    const cuts: [string, Vec2][] = [];
    // (rev 2016, 1) only where the two columns have no passage within TRIM yet: on their nodes' rungs (a later column:
    // its whole rails)
    const nodesOf = new Map<string, number[]>();
    for (const g of segs) if (!g.fill) for (const k of [g.u, g.v]) { const l = nodesOf.get(g.col) ?? nodesOf.set(g.col, []).get(g.col)!; if (!l.includes(k)) l.push(k); }
    const rungs = (id: string, r: [Vec2[], Vec2[]]) => (nodesOf.get(id) ?? []).flatMap((k) => [proj(nodes[k].p, r[0]), proj(nodes[k].p, r[1])]);
    let already = 0;
    for (let x = 0; x < own.length; x++) for (let y = 0; y < oth.length; y++) {
      const A = own[x], B = oth[y];
      if (B.own && y <= x) continue;
      if (A.bb[0] - TRIM > B.bb[2] || B.bb[0] - TRIM > A.bb[2] || A.bb[1] - TRIM > B.bb[3] || B.bb[1] - TRIM > A.bb[3]) continue;
      const pc: { a: Vec2; b: Vec2 }[] = [];
      for (const ra of A.r) for (const rb of B.r) { const n = near2(ra, rb); if (n.d <= TRIM && n.d > 1e-6) pc.push(n); }
      if (!pc.length) continue;
      const ka = rungs(A.id, A.r);
      const has = B.own ? (() => { const kb = rungs(B.id, B.r); return ka.some((q) => kb.some((w) => d2(q, w) <= TRIM)); })() : ka.some((q) => B.r.some((rl) => plDist([q], rl) <= TRIM));
      if (has) { already++; continue; }
      for (const n of pc) { cuts.push([A.id, n.a]); if (B.own) cuts.push([B.id, n.b]); }
    }
    // (rev 2016, 2) within MOVE_NEAR of a node of the column: no cut, that node moved there (not a junction, a contact
    // or a node of another column)
    const fixed = new Set<number>(jointPairs.flatMap(([u, v]) => [u, v]));
    let moved = 0;
    const cutOrMove = (col: string, q: Vec2) => {
      let best = -1, bp: Vec2 = q, bd = Infinity, bi = 0;
      segs.forEach((g, k) => { if (g.col !== col || g.fill) return; for (let i = 1; i < g.pl.length; i++) { const r = proj(q, [g.pl[i - 1], g.pl[i]]), dd = d2(q, r); if (dd < bd) (bd = dd), (best = k), (bp = r), (bi = i); } });
      if (best < 0) return;
      const g = segs[best];
      for (const n of [g.u, g.v]) {
        if (d2(bp, nodes[n].p) >= MOVE_NEAR || nodes[n].junction || fixed.has(n)) continue;
        const touching = segs.filter((h) => !h.fill && (h.u === n || h.v === n));
        if (touching.some((h) => h.col !== col) || touching.length > 2) continue;
        // the piece holding bp loses the stretch from n to bp; the other piece at n gains it
        const other = touching.find((h) => h !== g);
        const part = n === g.u ? [...g.pl.slice(0, bi), bp] : [bp, ...g.pl.slice(bi)];
        const rest = n === g.u ? [bp, ...g.pl.slice(bi)] : [...g.pl.slice(0, bi), bp];
        segs[best] = { ...g, pl: rest, w: plen(rest) };
        if (other) {
          const pl2 = other.v === n ? [...other.pl.slice(0, -1), ...(n === g.u ? part : [...part].reverse())] : [...(n === g.u ? [...part].reverse() : part), ...other.pl.slice(1)];
          segs[other.sid] = { ...other, pl: pl2, w: plen(pl2) };
        }
        nodes[n] = { ...nodes[n], p: bp };
        moved++;
        return;
      }
      // rev 2222 (the reduced map): no piece shorter than STEP; a node of the column that near serves the contact (a cut
      // 0.1 mm from a column's end made a visit of its own, a third one, the engine's row past it sewn twice)
      if (p.reduced && Math.min(d2(bp, nodes[g.u].p), d2(bp, nodes[g.v].p)) < STEP) return;
      cutAt(col, q);
    };
    for (const [id, q] of cuts) cutOrMove(id, q);
    timing.visitCuts = cuts.length;
    timing.visitAlready = already;
    timing.visitMoved = moved;
  }
  // rev 2219: whole pieces start and end at the nearest end of a piece (no cut inside one)
  const pieceEnd = (q: Vec2): number | null => {
    let best: number | null = null, bd = Infinity;
    for (const g of segs) if (!g.fill) for (const k of [g.u, g.v]) { const dd = d2(nodes[k].p, q); if (dd < bd) (bd = dd), (best = k); }
    return best;
  };
  const sFix = p.start ? (p.whole ? pieceEnd(p.start) : cutAt(null, p.start)) : null;
  const eFix = p.end ? (p.whole ? pieceEnd(p.end) : cutAt(null, p.end)) : null;
  timing.joints = jointPairs.length;
  // the fills (rev 1922): a node of its own each (its «hub», at the middle of its first ring: no place the needle goes),
  // and a loop there to sew, the whole fill; the route reaches the hub from the points around it (entering FILL_SE
  // inside the outline), and the fill is sewn the last time the route passes there (fillLast)
  const hubs: { h: number; sid: number; id: string; rings: Vec2[][] }[] = [];
  const hubSet = new Set<number>();
  const middle = (r0: Vec2[]): Vec2 => [r0.reduce((s, q) => s + q[0], 0) / r0.length, r0.reduce((s, q) => s + q[1], 0) / r0.length];
  for (const f of fillObjs) {
    const c = middle(f.rings[0]);
    const h = nodes.push({ p: c }) - 1;
    hubSet.add(h);
    const sid = segs.length;
    segs.push({ sid, u: h, v: h, w: 0, pl: [c, c], col: f.o.id, kind: "satin", fill: true });
    hubs.push({ h, sid, id: f.o.id, rings: f.rings });
  }
  // study rev 2058–2059: the running lines. An open one: a piece between its two ends (nodes as a column's ends), sewn
  // whole by the walk's last pass on it, the passes before hidden along its line. A closed one: a hub of its own with a
  // loop to sew (as a fill); the moves to it reach one of its vertices (the nearest), so every pass of the route by the
  // ring is a pass by its hub: in at one vertex, out at the same or another (the way between along its line, hidden)
  // a curved ring (contract rev 2164–2165): its line the engine's points (linePoints), the route reaching it only at its
  // nodes (`at`): the design opens a closed line at a node (postman)
  const ringHubs: { h: number; sid: number; id: string; ring: Vec2[]; at: Vec2[] }[] = [];
  for (const o of lineObjs) {
    if (isPiece3d(o)) {
      // rev 2166–2168: the whole piece from one head to the other, never cut in the middle (cutAt: a line); the passes
      // before the one that sews it run hidden under it (the engine's hidden entry); one that ends where it began
      // leaves by the other head with the sparse satin back over it
      const pts = centre(o)!, w = plen(pts);
      segs.push({ sid: segs.length, u: nodeOf(pts[0]), v: nodeOf(pts[pts.length - 1]), w, pl: pts, col: o.id, kind: "satin", line: true, piece: true, back: p.pieceSame?.has(o.id) ? w : 0 });
      continue;
    }
    const pts = linePoints(o.paths[0] as Parameters<typeof linePoints>[0]);
    if (o.paths[0].closed) {
      const ring = d2(pts[0], pts[pts.length - 1]) < 1e-9 ? pts.slice(0, -1) : pts;
      if (ring.length < 2) continue;
      const c = middle(ring);
      const h = nodes.push({ p: c }) - 1;
      hubSet.add(h);
      const sid = segs.length;
      segs.push({ sid, u: h, v: h, w: plen([...ring, ring[0]]), pl: [c, c], col: o.id, kind: "satin", fill: true, ring: true });
      const nodeAt = o.paths[0].nodes.map((n) => n.p as Vec2);
      ringHubs.push({ h, sid, id: o.id, ring, at: ring.length === nodeAt.length ? ring : ring.filter((q) => nodeAt.some((v) => d2(v, q) < 1e-9)) });
    } else {
      const u = nodeOf(pts[0]), v = nodeOf(pts[pts.length - 1]);
      segs.push({ sid: segs.length, u, v, w: plen(pts), pl: pts, col: o.id, kind: "satin", line: true });
    }
  }
  // what later colours lay down (rev 1923), as ways the route may take under them, nothing to sew: a later column's
  // centre line, a node every STEP (the moves between them are covered: inside the column, sewn after the thread); a
  // later fill, a hub like the thread's own fills, entered FILL_MARGIN inside its outline (rev 1951).
  // Rev 2015 (case 6 of rule 1980): a node every STEP also inside a long segment of the centre line (before, only at its
  // vertices: a straight side of a patch's border had none, and the route could not run under it)
  const laterHubs: { h: number; rings: Vec2[][] }[] = [];
  const laterNodes: { k: number; l: NonNullable<StradaAParams["later"]>[number] }[] = [];
  for (const l of p.later ?? []) {
    if (l.fill) { const h = nodes.push({ p: middle(l.rings[0]) }) - 1; hubSet.add(h); laterHubs.push({ h, rings: l.rings }); continue; }
    const c = l.centre;
    if (!c || c.length < 2) continue;
    let acc = 0;
    laterNodes.push({ k: nodes.push({ p: c[0] }) - 1, l });
    for (let q = 1; q < c.length; q++) {
      const L = d2(c[q], c[q - 1]);
      for (let t = STEP - acc; t < L - 1e-6; t += STEP) { const u = t / L; laterNodes.push({ k: nodes.push({ p: [c[q - 1][0] + (c[q][0] - c[q - 1][0]) * u, c[q - 1][1] + (c[q][1] - c[q - 1][1]) * u] }) - 1, l }); acc = -t; }
      acc += L;
      if (acc >= STEP - 1e-6 || q === c.length - 1) { laterNodes.push({ k: nodes.push({ p: c[q] }) - 1, l }); acc = 0; }
    }
  }
  const isHub = (i: number) => hubSet.has(i);
  const N = nodes.length;
  // satin outlines, for «is it covered?»
  const sat: Sat[] = [];
  for (const o of satins) {
    const r = rails(o);
    if (!r) continue;
    const [x, y] = r;
    const poly = [...x, ...[...y].reverse()];
    const bb = poly.reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
    const tri = p.cover?.[o.id];
    sat.push({ id: o.id, x, y, poly, bb, segs: segs.filter((s) => s.col === o.id).map((s) => s.sid), ...(tri ? { tri } : {}) });
  }
  for (const f of hubs) {
    const all = f.rings.flat();
    const bb = all.reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
    // rev 2283 point 3: a fill covers what its stitches really cover (b's sewn shape), not its drawn outline less a margin
    const tri = (globalThis as any).process?.env?.D3NOFILL ? undefined : p.cover?.[f.id];
    sat.push({ id: f.id, x: [], y: [], poly: f.rings[0], bb, segs: [f.sid], rings: f.rings, ...(tri ? { tri } : {}) });
  }
  // Contract rev 2186 (Signor Poletti, case 19): the order rule. For each piece of a column, the thread's fills drawn
  // before the column that it lies on (its centre or its rails inside the fill's outline, beyond the thread's thickness
  // FILO from its edge, sampled every 0.25 mm): the piece is sewn after them (the judge counts every one sewn before)
  const below = new Map<number, number[]>();
  if (p.drawn && hubs.length) {
    const D = p.drawn;
    for (const s of sat) {
      if (s.rings || D[s.id] === undefined) continue;
      const fs = hubs.filter((f) => D[f.id] !== undefined && D[f.id] < D[s.id]);
      if (!fs.length) continue;
      for (const sid of s.segs) {
        const pl = segs[sid].pl;
        const pts: Vec2[] = [];
        for (let i = 1; i < pl.length; i++) {
          const L = d2(pl[i - 1], pl[i]), m = Math.max(1, Math.ceil(L / 0.25));
          for (let k = i === 1 ? 0 : 1; k <= m; k++) { const q: Vec2 = [pl[i - 1][0] + ((pl[i][0] - pl[i - 1][0]) * k) / m, pl[i - 1][1] + ((pl[i][1] - pl[i - 1][1]) * k) / m]; pts.push(q, proj(q, s.x), proj(q, s.y)); }
        }
        for (const f of fs) if (pts.some((q) => insideRings(q, f.rings) && !f.rings.some((r) => nearEdge(q, r)))) (below.get(sid) ?? below.set(sid, []).get(sid)!).push(f.sid);
      }
    }
  }
  timing.orderPieces = below.size;
  const hubOfSid = new Map(hubs.map((f) => [f.sid, f.h]));
  // the moves between a fill's hub and a node (for the order rule's pricing), filled once the moves are made
  const hubMoves = new Map<string, string[]>();
  // what later threads lay down: covers, always sewn after this thread
  // rev 2090 (rule rev 2059 in the route): a running or triple line sewn after covers within LINE_COVER of its line
  const later = (p.later ?? []).map((l) => { const b = (l.line ?? l.rings.flat()).reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]); const m = l.line ? LINE_COVER : 0; return { ...l, bb: [b[0] - m, b[1] - m, b[2] + m, b[3] + m] as [number, number, number, number] }; });
  const onLine = (q: Vec2, P: Vec2[]) => { for (let i = 1; i < P.length; i++) if (segDist(q, P[i - 1], P[i]) <= LINE_COVER) return true; return false; };
  const laterAt = (q: Vec2) => later.some((l) => q[0] >= l.bb[0] && q[0] <= l.bb[2] && q[1] >= l.bb[1] && q[1] <= l.bb[3] && (l.line ? onLine(q, l.line) : l.fill ? deepIn(q, l.rings, FILL_MARGIN) : insideRings(q, l.rings)));
  // rev 2062: the sewing before (on it or within 0.05 mm of its outline, as the thread's own outlines); rev 2066 B: the
  // fills of other colours apart (in sight)
  const boxed = (l: { rings: Vec2[][] }) => l.rings.flat().reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
  const preSight = (p.before ?? []).filter((l) => l.sight).map((l) => ({ ...l, bb: boxed(l) }));
  const sightAt = (q: Vec2) => preSight.some((l) => q[0] >= l.bb[0] - 0.05 && q[0] <= l.bb[2] + 0.05 && q[1] >= l.bb[1] - 0.05 && q[1] <= l.bb[3] + 0.05 && (insideRings(q, l.rings) || l.rings.some((r) => nearEdge(q, r))));
  const pre = (p.before ?? []).filter((l) => !l.sight).map((l) => ({ ...l, bb: l.rings.flat().reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]) }));
  const preAt = (q: Vec2) => pre.some((l) => q[0] >= l.bb[0] - 0.05 && q[0] <= l.bb[2] + 0.05 && q[1] >= l.bb[1] - 0.05 && q[1] <= l.bb[3] + 0.05 && (insideRings(q, l.rings) || l.rings.some((r) => nearEdge(q, r))));
  // a grid of 1 mm cells: the outlines met by each cell, and per outline the centre-line points of its pieces
  // (the judge asks these at every 0.05 mm of every move: most of a round's time without them)
  const CELL = 1;
  const ck = (x: number, y: number) => x * 100003 + y;
  const satGrid = new Map<number, number[]>();
  sat.forEach((s, i) => {
    for (let x = Math.floor((s.bb[0] - FILO) / CELL); x <= Math.floor((s.bb[2] + FILO) / CELL); x++)
      for (let y = Math.floor((s.bb[1] - FILO) / CELL); y <= Math.floor((s.bb[3] + FILO) / CELL); y++) {
        const k = ck(x, y);
        (satGrid.get(k) ?? satGrid.set(k, []).get(k)!).push(i);
      }
  });
  const satAt = (q: Vec2) => satGrid.get(ck(Math.floor(q[0] / CELL), Math.floor(q[1] / CELL))) ?? [];
  const ptGrid = sat.map((s) => {
    const g = new Map<number, { k: number; c: Vec2 }[]>();
    for (const k of s.segs) for (const c of segs[k].pl) { const key = ck(Math.floor(c[0] / CELL), Math.floor(c[1] / CELL)); (g.get(key) ?? g.set(key, []).get(key)!).push({ k, c }); }
    return g;
  });
  const satIndex = new Map(sat.map((s, i) => [s.id, i]));
  /** The piece of outline i whose centre line comes nearest q (ring by ring of cells, then all as before if none). */
  const segNearIn = (q: Vec2, i: number) => {
    const g = ptGrid[i], cx = Math.floor(q[0] / CELL), cy = Math.floor(q[1] / CELL);
    let b = -1, bd = Infinity;
    for (let r = 0; r < 12; r++) {
      for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        for (const { k, c } of g.get(ck(x, y)) ?? []) { const dd = d2(c, q); if (dd < bd || (dd === bd && k < b)) (bd = dd), (b = k); }
      }
      if (b >= 0 && bd <= r * CELL) break;
    }
    return b >= 0 ? b : segNear(q, sat[i].segs);
  };
  const segNear = (q: Vec2, ids: number[]) => { let b = -1, bd = Infinity; for (const k of ids) for (const c of segs[k].pl) { const dd = d2(c, q); if (dd < bd) (bd = dd), (b = k); } return b; };
  /** Pieces of outline i with a centre-line point within JOINT of q. */
  const jointNear = (q: Vec2, i: number) => {
    const g = ptGrid[i], cx = Math.floor(q[0] / CELL), cy = Math.floor(q[1] / CELL), out: number[] = [];
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const { k, c } of g.get(ck(x, y)) ?? []) if (d2(c, q) <= JOINT) out.push(k);
    return out;
  };
  /** For each sample along a→b, the column pieces that would cover it (null if one is not covered). */
  // rev 2222 (strada P): the parts of a move (covers' points) that go along the rung of a column they lie on, by piece
  const alongPart = new WeakMap<number[], Set<number>>();
  const alongCos = p.along ? Math.cos((p.along.angle * Math.PI) / 180) : 1;
  const alongHere = (s: Sat, a: Vec2, b: Vec2, q: Vec2) => {
    const l = d2(a, b), r = l > 1e-6 ? rungAt(s, q) : null;
    return !!r && Math.abs(((b[0] - a[0]) * r[0] + (b[1] - a[1]) * r[1]) / l) >= alongCos - 1e-9;
  };
  const T5 = [0.1, 0.3, 0.5, 0.7, 0.9];
  // rev 2289 (way i): per piece of a column, what its visits really cover (their stitches as sewn, b's shape, FILO
  // around): filled once the engine's ends are read. A point of a column is covered by every piece whose stitches lie
  // there, not by the piece whose centre comes nearest (at a head the visit just sewn lies over the next piece's centre)
  const realPiece = new Map<number, (q: Vec2) => boolean>();
  const piecesAt = (q: Vec2, i: number): number[] | null => {
    if (!realPiece.size) return null;
    const out: number[] = [];
    for (const k of sat[i].segs) { const f = realPiece.get(k); if (f && f(q)) out.push(k); }
    return out.length ? out : null;
  };
  const covers = (a: Vec2, b: Vec2, ts: readonly number[] = T5): number[][] | null => {
    const out: number[][] = [];
    for (const t of ts) {
      const q: Vec2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const c: number[] = [];
      let al: Set<number> | null = null;
      for (const i of satAt(q)) {
        const s = sat[i];
        if (!(q[0] >= s.bb[0] - FILO && q[0] <= s.bb[2] + FILO && q[1] >= s.bb[1] - FILO && q[1] <= s.bb[3] + FILO)) continue;
        // rev 2300 a: a visit's own stitches as the engine sews them (the metro's shapes of the visit, realPiece) cover
        // first; else the shape of the whole column (or fill) on the design's plan
        const real = s.rings ? null : piecesAt(q, i);
        if (!real && !(q[0] >= s.bb[0] && q[0] <= s.bb[2] && q[1] >= s.bb[1] && q[1] <= s.bb[3] && (s.tri ? s.tri(q) : s.rings ? deepIn(q, s.rings, FILL_MARGIN) : inside(q, s.poly)))) continue;
        const k = s.rings ? s.segs[0] : real ? real[0] : segNearIn(q, i);
        if (real) c.push(...real); else c.push(k);
        // rev 2222 (strada P): the move goes along this column's rung here
        if (p.along && !s.rings && alongHere(s, a, b, q)) (al ??= new Set()).add(k);
      }
      if (later.length && laterAt(q)) c.push(ALWAYS);
      if (!c.length) return null;
      if (al) alongPart.set(c, al);
      out.push(c);
    }
    return out;
  };
  /**
   * Defect 3 (rev 2300 a; rev 2275: one definition, the metro's): the cover of a line as the metro reads it. The line is
   * cut into the stitches the engine sews a passage with (corners over 45° kept, each curve in even stitches of RUN, as
   * stitch_curve_evenly), and each stitch is tried at the metro's COVER_TRIES: a try covered by nothing is in sight, a
   * fifth of the stitch. `cov` the covers of the covered tries (null if none is), `vis` the mm in sight; the weight of
   * each covered try in covW (the judge adds those whose cover is sewn before the move). Cached.
   */
  const covW = new WeakMap<number[][], number[]>(), covQ = new WeakMap<number[][], Vec2[]>();
  const bandCache = new Map<string, { cov: number[][] | null; vis: number }>();
  const bandVis = (l: Vec2[]): { cov: number[][] | null; vis: number } => {
    const k = l.map((q) => q.join()).join("|");
    const got = bandCache.get(k);
    if (got) return got;
    const cov: number[][] = [], wts: number[] = [], qs: Vec2[] = [];
    let vis = 0;
    for (const [a, b] of passageStitches(l, RUN)) {
      const L = d2(a, b);
      if (L < 1e-9) continue;
      vis += triesInSight(a, b, (q, t) => {
        const c = covers(a, b, [t]);
        if (c) cov.push(...c), wts.push(L / COVER_TRIES.length), qs.push(q);
        return !!c;
      });
    }
    const out = { cov: cov.length || vis < 1e-9 ? cov : null, vis };
    covW.set(cov, wts);
    covQ.set(cov, qs);
    if (bandCache.size < 200_000) bandCache.set(k, out);
    return out;
  };
  // what a point lies on does not change from walk to walk: the outlines it is in (or on, within 0.05 mm), the piece
  // nearest it and the pieces within JOINT, kept per point (the judge samples the same moves in every walk)
  const geoCache = new Map<string, { i: number; k: number; joint: number[] }[]>();
  const geometry = (q: Vec2) => {
    const key = `${q[0]},${q[1]}`;
    let g = geoCache.get(key);
    if (g) return g;
    g = [];
    for (const i of satAt(q)) {
      const s = sat[i];
      if (!(q[0] >= s.bb[0] - 0.05 && q[0] <= s.bb[2] + 0.05 && q[1] >= s.bb[1] - 0.05 && q[1] <= s.bb[3] + 0.05)) continue;
      if (s.rings) { if (s.tri ? s.tri(q) : insideRings(q, s.rings) || s.rings.some((r) => nearEdge(q, r))) g.push({ i, k: s.segs[0], joint: [] }); continue; }
      if (!(s.tri ? s.tri(q) : inside(q, s.poly) || nearEdge(q, s.poly))) continue;
      const real = piecesAt(q, i);
      if (real) { for (const k of real) g.push({ i, k, joint: [] }); continue; }
      g.push({ i, k: segNearIn(q, i), joint: JOINT > 0 ? jointNear(q, i) : [] });
    }
    // study rev 2058–2059: in sight over the fill of another colour sewn before, off the thread's own outlines and not
    // under a later thread: i = -2 (nothing to be over: the judge adds these up as one piece within «Cucitura dritta»)
    if (preSight.length && !g.length && sightAt(q) && !(later.length && laterAt(q))) g.push({ i: -2, k: -2, joint: [] });
    // rev 2062: over the sewing of a thread before, unless a later thread covers it: i = -1, sewn before every step
    if (pre.length && preAt(q) && !(later.length && laterAt(q))) g.push({ i: -1, k: -1, joint: [] });
    if (geoCache.size < 2_000_000) geoCache.set(key, g);
    return g;
  };
  /** Whether q, at step t, lies on a column sewn before (the one just finished: «jf», another: «other»). */
  const overKind = (geo: ReturnType<typeof geometry>, t: number, sewnAt: Map<number, number>, jfCol: string | null): "jf" | "other" | null => {
    let jf = false, other = false;
    for (const { i, k: near, joint } of geo) {
      if (i === -2) continue;
      if (i < 0) { other = true; continue; }
      const s = sat[i];
      let st = sewnAt.get(near) ?? Infinity;
      if (st > t && JOINT > 0) for (const k of joint) { const sk = sewnAt.get(k); if (sk !== undefined && sk < t) { st = sk; break; } }
      if (st > t) return null;
      if (st < t) { if (s.id === jfCol) jf = true; else other = true; }
    }
    return other ? "other" : jf ? "jf" : null;
  };
  /**
   * Rev 2093: which column of this thread, sewn before step t, q lies on (its index); -1 over the sewing of a thread before
   * and none of ours; null not over anything sewn (as overKind).
   */
  const overCol = (geo: ReturnType<typeof geometry>, t: number, sewnAt: Map<number, number>): number | null => {
    let col: number | null = null, other = false;
    for (const { i, k: near, joint } of geo) {
      if (i === -2) continue;
      if (i < 0) { other = true; continue; }
      let st = sewnAt.get(near) ?? Infinity;
      if (st > t && JOINT > 0) for (const k of joint) { const sk = sewnAt.get(k); if (sk !== undefined && sk < t) { st = sk; break; } }
      if (st > t) return null;
      if (st < t && col === null && !sat[i].rings) col = i;
    }
    return col !== null ? col : other ? -1 : -3;
  };
  timing.map = Date.now() - t0;

  // --- 2. the straight moves (any two nodes up to 3 mm; farther: column end to column end, with a trim) ----
  const t1 = Date.now();
  // a grid, so that only nearby nodes are paired
  const G = new Map<string, number[]>();
  const cell = (q: Vec2) => `${Math.floor(q[0] / TRIM)},${Math.floor(q[1] / TRIM)}`;
  nodes.forEach((n, i) => { if (isHub(i)) return; const k = cell(n.p); (G.get(k) ?? G.set(k, []).get(k)!).push(i); });
  const near = (i: number) => {
    const [cx, cy] = [Math.floor(nodes[i].p[0] / TRIM), Math.floor(nodes[i].p[1] / TRIM)];
    const out: number[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of G.get(`${cx + dx},${cy + dy}`) ?? []) if (j > i) out.push(j);
    return out;
  };
  const baseConns: { u: number; v: number; w: number; key: string; pl: Vec2[]; cov: number[][] | null; trim?: boolean; spare?: boolean; id?: number; inner?: number; seen?: boolean; on?: Conn["on"]; vis?: number }[] = [];
  for (let i = 0; i < N; i++) if (!isHub(i)) for (const j of near(i)) {
    const a = nodes[i].p, b = nodes[j].p, dd = d2(a, b);
    if (dd > TRIM) continue;
    baseConns.push({ u: i, v: j, w: dd, key: `${i}-${j}`, pl: [a, b], cov: dd < 1e-6 ? null : covers(a, b) });
  }
  // rev 1980 («cucitura dritta fino a» between shapes, rule 1935): between two columns the threshold is measured where
  // the needle really leaves one and enters the other, on their rails, not between their centre lines (the patch:
  // letters 0.7–2.5 mm apart had their centres 3.0–4.6 mm apart, and only a trim between them). A column's node has
  // the two rail points of the rung through it (as the judge's exit point); between nodes of two different columns the
  // nearest pair of them counts. The moves this adds (centres farther than TRIM, rail points within it) come after the
  // others, so a design with none keeps its moves as they were, in order; between them no trim
  // Rev 2015 (case 6): the later colours' columns too, with their rails; between a later column and another column the
  // whole rails count (the stretch of each rail within STEP/2 of the rung, both sides: the point facing the letter),
  // between two of the thread's own columns the rung points as before
  const railsAt = new Map<number, { col: string; r: [Vec2, Vec2]; st: Vec2[][] }[]>();
  const satById = new Map(sat.map((s) => [s.id, s]));
  for (const g of segs) {
    const s = g.fill ? undefined : satById.get(g.col);
    if (!s || s.rings) continue;
    for (const k of [g.u, g.v]) {
      const l = railsAt.get(k) ?? railsAt.set(k, []).get(k)!;
      if (!l.some((x) => x.col === g.col)) l.push({ col: g.col, r: [proj(nodes[k].p, s.x), proj(nodes[k].p, s.y)], st: [around(s.x, nodes[k].p, STEP / 2), around(s.y, nodes[k].p, STEP / 2)] });
    }
  }
  for (const { k, l } of laterNodes) if (l.rails) (railsAt.get(k) ?? railsAt.set(k, []).get(k)!).push({ col: `L:${l.id}`, r: [proj(nodes[k].p, l.rails[0]), proj(nodes[k].p, l.rails[1])], st: [around(l.rails[0], nodes[k].p, STEP / 2), around(l.rails[1], nodes[k].p, STEP / 2)] });
  const railGap = (i: number, j: number): number => {
    let m = Infinity;
    for (const a of railsAt.get(i) ?? []) for (const b of railsAt.get(j) ?? []) if (a.col !== b.col) {
      const La = a.col.startsWith("L:"), Lb = b.col.startsWith("L:");
      // rev 2046: two later columns, their stretches of rail; a later column and one of the thread's, the thread's rung
      // points against the later one's stretches; two of the thread's, the rung points
      if (La && Lb) for (const P of a.st) for (const Q of b.st) m = Math.min(m, plDist(P, Q));
      else if (La || Lb) { const o = La ? b : a, l = La ? a : b; for (const q of o.r) for (const P of l.st) m = Math.min(m, plDist([q, q], P)); }
      else for (const p of a.r) for (const q of b.r) m = Math.min(m, d2(p, q));
    }
    return m;
  };
  let half = 0;
  for (const [k, l] of railsAt) for (const { r } of l) for (const q of r) half = Math.max(half, d2(nodes[k].p, q));
  const REACH = TRIM + 2 * half + STEP;
  const G2 = new Map<string, number[]>();
  const railNodes = [...railsAt.keys()].sort((x, y) => x - y);
  for (const i of railNodes) { const k = `${Math.floor(nodes[i].p[0] / REACH)},${Math.floor(nodes[i].p[1] / REACH)}`; (G2.get(k) ?? G2.set(k, []).get(k)!).push(i); }
  const byRails = new Set<string>();
  for (const i of railNodes) {
    const [cx, cy] = [Math.floor(nodes[i].p[0] / REACH), Math.floor(nodes[i].p[1] / REACH)];
    const js: number[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of G2.get(`${cx + dx},${cy + dy}`) ?? []) if (j > i) js.push(j);
    for (const j of js.sort((x, y) => x - y)) {
      const a = nodes[i].p, b = nodes[j].p, dd = d2(a, b);
      if (dd <= TRIM || railGap(i, j) > TRIM) continue;
      baseConns.push({ u: i, v: j, w: dd, key: `${i}-${j}`, pl: [a, b], cov: covers(a, b) });
      byRails.add(`${i}-${j}`);
    }
  }
  timing.railMoves = byRails.size;
  // case 8 (rev 2046): a short move between centres within TRIM whose needle points (rails) are farther: no move; at two
  // column ends a trim instead (case 11)
  {
    let dropped = 0;
    for (let k = baseConns.length - 1; k >= 0; k--) {
      const c = baseConns[k];
      if (c.trim || byRails.has(c.key) || c.w < 1e-6) continue;
      const A = railsAt.get(c.u), B = railsAt.get(c.v);
      if (!A || !B || A.some((a) => B.some((b) => b.col === a.col))) continue;
      if (A.every((a) => a.col.startsWith("L:")) && B.every((b) => b.col.startsWith("L:"))) continue;
      if (railGap(c.u, c.v) <= TRIM) continue;
      dropped++;
      if (nodes[c.u].junction && nodes[c.v].junction) baseConns[k] = { ...c, cov: null, trim: true };
      else baseConns.splice(k, 1);
    }
    timing.shortDropped = dropped;
  }
  // Contract rev 2197, defect 3 (plan a, rev 2211): the engine's own ends of the visits. For every node a move touches on
  // a column, the visits arriving there (their last row) and leaving from there (their first stitch, with the column's
  // underlay and without), asked of the engine in one plan. A move between two different columns is priced and counted
  // from the real exit to the farther of the two entries (first visit or a later one; either way the farther exit
  // too): never less than the needle sews. The judge reads, walk by walk, the real entry (rev 2130/2131: a first visit
  // from a head enters on the rail where its underlay starts, not on the centre)
  const ends = new Map<string, VisitEnds>();
  const endKey = (sid: number, dir: 0 | 1, ul: "column" | "none") => `${sid}|${dir}|${ul}`;
  /** Rev 2300 a: what a piece covers sewn one way (endKey, «|t» turned), the metro's shapes on the engine's plan of it. */
  const varCover = new Map<string, (q: Vec2) => boolean>();
  const colSegsAt = new Map<number, Seg[]>();
  {
    const colOk = (g: Seg) => !g.fill && !g.line && satIndex.has(g.col) && !sat[satIndex.get(g.col)!].rings;
    for (const g of segs) if (colOk(g)) for (const n of [g.u, g.v]) (colSegsAt.get(n) ?? colSegsAt.set(n, []).get(n)!).push(g);
    if (p.endsOf) {
      const colEnds = new Set<number>();
      for (const e of edges) { const w = wholeEnds.get(e.id); if (w) for (const [n, q] of [[e.u!, e.pl[0]], [e.v!, e.pl[e.pl.length - 1]]] as const) if (w.some((x) => d2(x, q) < 1e-6)) colEnds.add(n); }
      const want = new Set<string>(), asks: VisitAsk[] = [], keys: string[] = [];
      const shared = [...colSegsAt].filter(([, l]) => new Set(l.map((g) => g.col)).size > 1).map(([n]) => n);
      const touched = new Set<number>([...baseConns.flatMap((c) => [c.u, c.v]), ...((globalThis as any).process?.env?.D3SH ? shared : [])]);
      for (const n of touched) for (const g of colSegsAt.get(n) ?? []) for (const dir of [0, 1] as const) for (const ul of ["column", "none"] as const) {
        const k = endKey(g.sid, dir, ul);
        if (want.has(k)) continue;
        want.add(k);
        const [f, t] = dir === 0 ? [g.u, g.v] : [g.v, g.u];
        asks.push({ col: g.col, from: nodes[f].p, to: nodes[t].p, underlay: ul, fromEnd: colEnds.has(f), toEnd: colEnds.has(t) });
        keys.push(k);
      }
      const tE = Date.now();
      const got = asks.length ? p.endsOf(asks) : [];
      got.forEach((x, i) => { if (x) ends.set(keys[i], x); });
      if ((globalThis as any).process?.env?.D3KEYS) for (const k0 of (globalThis as any).process.env.D3KEYS.split(",")) got.forEach((x, i) => { if (keys[i].startsWith(k0 + "|")) console.error("KEY", keys[i], JSON.stringify(asks[i]), JSON.stringify(x && { entry: x.entry, row: x.row, turned: x.turned })); });
      if (REAL_PIECES) {
        const bySid = new Map<number, ((q: Vec2) => boolean)[]>();
        got.forEach((x, i) => { if (!x?.cover) return; const sid = +keys[i].split("|")[0]; (bySid.get(sid) ?? bySid.set(sid, []).get(sid)!).push(x.cover); });
        // where any way of sewing the piece covers (a candidate); the judge then checks the way its walk sews it (varCover)
        for (const [sid, t] of bySid) realPiece.set(sid, (q) => t.some((f) => f(q)));
        got.forEach((x, i) => { if (x?.cover) varCover.set(keys[i], x.cover); if (x?.turned?.cover) varCover.set(keys[i] + "|t", x.turned.cover); });
        if ((globalThis as any).process?.env?.D3DBG) console.error(`real pieces ${realPiece.size} of ${segs.length} segs, asks ${got.length}, null ${got.filter((x) => !x).length}, with cover ${got.filter((x) => x?.cover).length}`);
        bandCache.clear();
        geoCache.clear();
      }
      if ((globalThis as any).process?.env?.D3DBG) { let far = 0, ent = 0; got.forEach((x, i) => { if (!x) return; const a = asks[i]; if (d2(onSeg(a.to, x.row[0], x.row[1]), a.to) > 0.4) { far++; if (far < 40) console.error("row far", keys[i], a.col, JSON.stringify({ f: a.from, t: a.to, fe: a.fromEnd, te: a.toEnd, row: x.row, en: x.entry, d: d2(onSeg(a.to, x.row[0], x.row[1]), a.to) })); } if (d2(x.entry, a.from) > 0.6) ent++; }); got.forEach((x, i) => { if (asks[i].col.endsWith((globalThis as any).process.env.D3COL ?? '~')) console.error('L8', keys[i], JSON.stringify({ f: asks[i].from, t: asks[i].to, fe: asks[i].fromEnd, te: asks[i].toEnd, x })); }); console.error(`ends: ${got.length} asked, ${got.filter((x) => !x).length} null, rows far ${far}, entries far ${ent}`); }
      if ((globalThis as any).process?.env?.D3SH) { const out: string[] = []; for (const n of shared) { let worst = 0, wc = ""; const l = colSegsAt.get(n)!; for (const a of l) for (const b of l) if (a.col !== b.col) { const r = ends.get(endKey(a.sid, a.v === n ? 0 : 1, "none")); for (const ul of ["column", "none"] as const) { const e = ends.get(endKey(b.sid, b.u === n ? 0 : 1, ul)); if (r && e) { const dd = d2(onSeg(e.entry, r.row[0], r.row[1]), e.entry); if (dd > worst) (worst = dd), (wc = `${a.col.slice(-6)}>${b.col.slice(-6)} ${ul} row ${JSON.stringify(r.row.map((q) => q.map((v) => +v.toFixed(2))))} entry ${JSON.stringify(e.entry.map((v) => +v.toFixed(2)))}`); } } } out.push(`${n} ${JSON.stringify(nodes[n].p.map((v) => +v.toFixed(2)))} ${worst.toFixed(2)} ${wc}`); } console.error(`SHARED ${shared.length}\n` + out.join("\n")); }
      timing.endsAsked = asks.length;
      timing.endsMs = Date.now() - tE;
    }
  }
  /** The rows a visit arriving at n ends on, and the entries of the visits leaving n (both underlays). */
  const rowsAt = (n: number): [Vec2, Vec2][] => (colSegsAt.get(n) ?? []).flatMap((g) => { const x = ends.get(endKey(g.sid, g.v === n ? 0 : 1, "none")); return x ? [x.row] : []; });
  const entriesAt = (n: number): Vec2[] => (colSegsAt.get(n) ?? []).flatMap((g) => (["column", "none"] as const).flatMap((ul) => { const x = ends.get(endKey(g.sid, g.u === n ? 0 : 1, ul)); return x ? [x.entry] : []; }));
  // rev 2300 a (diagnosis rev 2298 a, point 1): every move read with the metro's rule on its line, not «in sight whole»
  // as soon as one of 5 points on it is uncovered: its tries uncovered in sight, the rest covered (priced by priceMove)
  for (const c of baseConns) {
    if (c.trim || c.w < 1e-6 || c.pl.length < 2) continue;
    const bv = bandVis(c.pl);
    c.cov = bv.cov;
    c.vis = bv.cov && bv.vis > 1e-9 ? bv.vis : undefined;
  }
  if (ends.size) {
    let realW = 0;
    for (const c of baseConns) {
      if (c.trim || c.w < 1e-6) continue;
      const A = railsAt.get(c.u), B = railsAt.get(c.v);
      if (!A || !B || A.some((x) => B.some((y) => y.col === x.col))) continue;
      let worst = -1, wa: Vec2 = c.pl[0], wb: Vec2 = c.pl[c.pl.length - 1];
      for (const [x, y] of [[c.u, c.v], [c.v, c.u]]) {
        const R = rowsAt(x), E = entriesAt(y);
        for (const r of R) for (const q of E) { const o = onSeg(q, r[0], r[1]), dd = d2(o, q); if (dd > worst) (worst = dd), (wa = o), (wb = q); }
      }
      if (worst < 0) continue;
      if (!(globalThis as any).process?.env?.D3NOPRICE) c.w = Math.max(worst, 0.01);
      // defect 3 (rev 2261): the move from the real exit to the real entry, both on the rails, covered only if all of
      // it lies in the band of a column (its real rows when given, p.cover), every 0.2 mm, not on 5 points of a line
      const bv = bandVis([wa, wb]);
      c.cov = bv.cov;
      c.vis = bv.cov && bv.vis > 1e-9 ? bv.vis : undefined;
      realW++;
    }
    timing.realW = realW;
  }
  // rev 2066 B: over the fill of another colour sewn before a move is in sight, allowed up to «Cucitura dritta fino a»
  // (TRIM) in one go; a move with a longer stretch there (outside the thread's outlines, not under a later thread): no
  // move; between two column ends a trim instead (as case 8)
  if (preSight.length) {
    let dropped = 0;
    for (let k = baseConns.length - 1; k >= 0; k--) {
      const c = baseConns[k];
      if (c.trim || c.w <= TRIM) continue;
      const [a, b] = [c.pl[0], c.pl[c.pl.length - 1]], m = Math.max(1, Math.ceil(c.w / 0.05));
      let run = 0, worst = 0;
      for (let j = 0; j < m; j++) {
        const q: Vec2 = [a[0] + (b[0] - a[0]) * ((j + 0.5) / m), a[1] + (b[1] - a[1]) * ((j + 0.5) / m)];
        if (sightAt(q) && geometry(q).every((x) => x.i === -2) && !(later.length && laterAt(q))) worst = Math.max(worst, (run += c.w / m));
        else run = 0;
      }
      if (worst <= TRIM + 1e-9) continue;
      dropped++;
      if (nodes[c.u].junction && nodes[c.v].junction) baseConns[k] = { ...c, cov: null, trim: true };
      else baseConns.splice(k, 1);
    }
    timing.sightDropped = dropped;
  }
  const junctions = nodes.flatMap((n, i) => (n.junction ? [i] : []));
  // rev 2224: the parts of the columns at each node; two nodes apart when no part is shared
  const nodeParts = new Map<number, Set<number>>();
  if (p.parts) for (const g of segs) { if (g.fill || g.line) continue; const k = p.parts.get(g.col); if (k === undefined) continue; for (const nd of [g.u, g.v]) (nodeParts.get(nd) ?? nodeParts.set(nd, new Set()).get(nd)!).add(k); }
  const apart = (i: number, j: number) => { const a = nodeParts.get(i), b = nodeParts.get(j); return !!a && !!b && ![...a].some((k) => b.has(k)); };
  for (let x = 0; x < junctions.length; x++) for (let y = x + 1; y < junctions.length; y++) {
    const i = junctions[x], j = junctions[y], dd = d2(nodes[i].p, nodes[j].p);
    if (p.parts && apart(i, j)) baseConns.push({ u: Math.min(i, j), v: Math.max(i, j), w: dd, key: `${Math.min(i, j)}-${Math.max(i, j)}s`, pl: [nodes[i].p, nodes[j].p], cov: null, trim: true, spare: true });
    else if (dd > TRIM && !byRails.has(`${Math.min(i, j)}-${Math.max(i, j)}`)) baseConns.push({ u: Math.min(i, j), v: Math.max(i, j), w: dd, key: `${Math.min(i, j)}-${Math.max(i, j)}`, pl: [nodes[i].p, nodes[j].p], cov: null, trim: true });
  }
  // the fills: from every node up to TRIM from the outline (or inside it) a move to the hub, entering FILL_SE inside;
  // the way across under the fill is priced as from the entry to the hub's middle (`inner`, covered: the fill is sewn
  // after it or there); farther, a trim. Between two fills up to TRIM apart, a move between their nearest points
  for (const f of hubs) {
    for (let j = 0; j < N; j++) {
      if (isHub(j)) continue;
      // rev 2046: the distance to the fill from the column's rail nearest to it (where the needle is), the move itself
      // from the centre as before
      let q = nodes[j].p;
      { let bd = Infinity; for (const x of (railsAt.get(j) ?? []).filter((y) => !y.col.startsWith("L:"))) for (const r of x.r) { const dd0 = d2(r, entryOf(r, f.rings)); if (dd0 < bd) (bd = dd0), (q = r); } }
      const b = entryOf(q, f.rings), dd = d2(q, b), inner = d2(b, nodes[f.h].p);
      if (dd <= TRIM) { const qc = nodes[j].p, bc = entryOf(qc, f.rings); baseConns.push({ u: f.h, v: j, w: dd, key: `f${f.h}-${j}`, pl: [bc, qc], cov: d2(bc, qc) < 1e-6 ? null : covers(bc, qc), inner }); }
      else if (nodes[j].junction) baseConns.push({ u: f.h, v: j, w: dd, key: `f${f.h}-${j}t`, pl: [b, nodes[j].p], cov: null, trim: true, inner });
    }
  }
  for (let x = 0; x < hubs.length; x++) for (let y = x + 1; y < hubs.length; y++) {
    const F = hubs[x], H = hubs[y];
    // the nearest pair of points: each ring's vertices against the other's sides, both ways
    let bd = Infinity, pa: Vec2 = nodes[F.h].p, pb: Vec2 = nodes[H.h].p;
    for (const r of F.rings) for (const q of r) { const n = ringNear(q, H.rings); if (n.d < bd) (bd = n.d), (pa = q), (pb = n.p); }
    for (const r of H.rings) for (const q of r) { const n = ringNear(q, F.rings); if (n.d < bd) (bd = n.d), (pb = q), (pa = n.p); }
    const a = entryOf(pb, F.rings), b = entryOf(pa, H.rings), dd = d2(a, b), inner = d2(a, nodes[F.h].p) + d2(b, nodes[H.h].p);
    baseConns.push({ u: F.h, v: H.h, w: dd, key: `f${F.h}-f${H.h}${dd > TRIM ? "t" : ""}`, pl: [a, b], cov: dd > TRIM || dd < 1e-6 ? null : covers(a, b), trim: dd > TRIM, inner });
  }
  // study rev 2058–2059: the rings. From every node up to TRIM from a ring's nearest vertex a move to its hub (that
  // vertex the hub's end of it), farther a trim from the column ends; between two rings a move for every pair of
  // vertices up to TRIM apart (else a trim between the nearest pair); between a ring and a fill, as between two fills
  const nearV = (r: (typeof ringHubs)[number], q: Vec2) => { let b = r.at[0], bd = Infinity; for (const v of r.at) { const dd = d2(v, q); if (dd < bd) (bd = dd), (b = v); } return { v: b, d: bd }; };
  for (const r of ringHubs) {
    for (let j = 0; j < N; j++) {
      if (isHub(j)) continue;
      const q = nodes[j].p, { v, d } = nearV(r, q);
      if (d <= TRIM) baseConns.push({ u: r.h, v: j, w: d, key: `r${r.h}-${j}`, pl: [v, q], cov: d < 1e-6 ? null : covers(v, q) });
      else if (nodes[j].junction) baseConns.push({ u: r.h, v: j, w: d, key: `r${r.h}-${j}t`, pl: [v, q], cov: null, trim: true });
    }
    for (const f of hubs) {
      let bd = Infinity, pa: Vec2 = r.at[0];
      for (const v of r.at) { const n = ringNear(v, f.rings); if (n.d < bd) (bd = n.d), (pa = v); }
      const b = entryOf(pa, f.rings), dd = d2(pa, b);
      baseConns.push({ u: Math.min(r.h, f.h), v: Math.max(r.h, f.h), w: dd, key: `r${r.h}-f${f.h}${dd > TRIM ? "t" : ""}`, pl: r.h < f.h ? [pa, b] : [b, pa], cov: dd > TRIM || dd < 1e-6 ? null : covers(pa, b), trim: dd > TRIM, inner: d2(b, nodes[f.h].p) });
    }
  }
  for (let x = 0; x < ringHubs.length; x++) for (let y = x + 1; y < ringHubs.length; y++) {
    const A = ringHubs[x], B = ringHubs[y];
    let bd = Infinity, pa = A.at[0], pb = B.at[0], n = 0;
    A.at.forEach((a, ia) => B.at.forEach((b, ib) => {
      const dd = d2(a, b);
      if (dd < bd) (bd = dd), (pa = a), (pb = b);
      if (dd <= TRIM) { n++; baseConns.push({ u: A.h, v: B.h, w: dd, key: `r${A.h}-r${B.h}-${ia}-${ib}`, pl: [a, b], cov: dd < 1e-6 ? null : covers(a, b) }); }
    }));
    if (!n) baseConns.push({ u: A.h, v: B.h, w: bd, key: `r${A.h}-r${B.h}t`, pl: [pa, pb], cov: null, trim: true });
  }
  // a later fill: from every node up to TRIM from it a move to its hub, FILL_MARGIN inside (the way across under it is
  // hidden, priced as before); and from the thread's own fills. No trim to it: there is nothing to sew there
  for (const f of laterHubs) {
    const c = nodes[f.h].p;
    for (let j = 0; j < N; j++) {
      if (isHub(j)) continue;
      const q = nodes[j].p, b = entryOf(q, f.rings, FILL_MARGIN), dd = d2(q, b);
      if (dd <= TRIM) baseConns.push({ u: f.h, v: j, w: dd, key: `l${f.h}-${j}`, pl: [b, q], cov: dd < 1e-6 ? null : covers(b, q), inner: d2(b, c) });
    }
    for (const F of hubs) {
      let bd = Infinity, pa: Vec2 = nodes[F.h].p, pb: Vec2 = c;
      for (const r of F.rings) for (const q of r) { const n = ringNear(q, f.rings); if (n.d < bd) (bd = n.d), (pa = q), (pb = n.p); }
      for (const r of f.rings) for (const q of r) { const n = ringNear(q, F.rings); if (n.d < bd) (bd = n.d), (pb = q), (pa = n.p); }
      const a = entryOf(pb, F.rings), b = entryOf(pa, f.rings, FILL_MARGIN), dd = d2(a, b);
      if (dd <= TRIM) baseConns.push({ u: F.h, v: f.h, w: dd, key: `f${F.h}-l${f.h}`, pl: [a, b], cov: dd < 1e-6 ? null : covers(a, b), inner: d2(a, nodes[F.h].p) + d2(b, c) });
    }
  }
  // rev 2090–2092 (Signor Poletti, prove 1b and 2b): along a running or triple line sewn after, a move may follow the
  // line (covered, rule rev 2059), not only go straight from node to node: from each node up to TRIM from the line
  // (straight to its nearest point), along the line, to another such node. Case A, an option (alongLines, on by
  // default): longer than «Cucitura dritta fino a»; off, up to it as any move.
  // Rev 2169 (Signor Poletti, case 20): the thread's fills are such nodes too, entered FILL_SE inside where the line
  // comes nearest (up to TRIM); and the thread's own open lines in this route are such lines, covering the move only
  // if the route sews the line after it (its piece, as a column sewn after: else the move is late, priced as one).
  // The line stays sewn whole: the move only runs hidden under it
  {
    const ALONG = (p.alongLines ?? true) && (p.alongOtherLines ?? true);
    let added = 0;
    type At = { j: number; e: Vec2; s: number; d: number; from?: Vec2; inner?: number };
    const bbOfPl = (P: Vec2[]) => P.reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
    const hubBox = hubs.map((f) => bbOfPl(f.rings.flat()));
    const along = (P: Vec2[], bb: [number, number, number, number], keyOf: (u: number, v: number) => string, own: { sid: number; ends: number[]; id: string } | null) => {
      const cum = [0];
      for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + d2(P[i - 1], P[i]));
      const closed = d2(P[0], P[P.length - 1]) < 1e-9, total = cum[cum.length - 1];
      /** The point of the line nearest q, its distance and its position along the line. */
      const nearOn = (q: Vec2): { e: Vec2; s: number; d: number } => {
        let bd = Infinity, be: Vec2 = P[0], bs = 0;
        for (let i = 1; i < P.length; i++) {
          const a = P[i - 1], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
          const u = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)) : 0;
          const e: Vec2 = [a[0] + u * dx, a[1] + u * dy], dd = d2(q, e);
          if (dd < bd) (bd = dd), (be = e), (bs = cum[i - 1] + u * Math.sqrt(L2));
        }
        return { e: be, s: bs, d: bd };
      };
      const at: At[] = [];
      for (let j = 0; j < N; j++) {
        if (isHub(j)) continue;
        const q = nodes[j].p;
        if (q[0] < bb[0] - TRIM || q[0] > bb[2] + TRIM || q[1] < bb[1] - TRIM || q[1] > bb[3] + TRIM) continue;
        const n = nearOn(q);
        if (n.d <= TRIM) at.push({ j, ...n });
      }
      // rev 2169: the thread's fills: along the line, the stretches within TRIM of the fill (its entry FILL_SE inside);
      // on each, its two ends and its nearest point (a fill entered and left by the same line, at two places: its S and E
      // apart)
      const atH: At[] = [];
      const SAMPLE = 0.5;
      hubs.forEach((f, fi) => {
        const hb = hubBox[fi];
        if (hb[0] > bb[2] + TRIM || hb[2] < bb[0] - TRIM || hb[1] > bb[3] + TRIM || hb[3] < bb[1] - TRIM) return;
        const samples: { e: Vec2; s: number }[] = [];
        for (let i = 1; i < P.length; i++) {
          const a = P[i - 1], b = P[i], L = cum[i] - cum[i - 1], m = Math.max(1, Math.ceil(L / SAMPLE));
          for (let k = i === 1 ? 0 : 1; k <= m; k++) samples.push({ e: [a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m], s: cum[i - 1] + (L * k) / m });
        }
        const atOf = (x: { e: Vec2; s: number }): At => { const b = entryOf(x.e, f.rings); return { j: f.h, e: x.e, s: x.s, d: d2(x.e, b), from: b, inner: d2(b, nodes[f.h].p) }; };
        let run: At[] = [];
        const flush = () => {
          if (!run.length) return;
          const near = run.reduce((m, x) => (x.d < m.d ? x : m), run[0]);
          for (const x of [run[0], near, run[run.length - 1]]) if (!atH.some((y) => y.j === x.j && Math.abs(y.s - x.s) < SAMPLE - 1e-9)) atH.push(x);
          run = [];
        };
        for (const x of samples) { const a = atOf(x); if (a.d <= TRIM) run.push(a); else flush(); }
        flush();
      });
      // the line from position s1 to s2 (closed: the shorter way round)
      const piece = (s1: number, s2: number): Vec2[] => {
        const fwd = (a: number, b: number) => { const out: Vec2[] = []; for (let i = 0; i < P.length; i++) if (cum[i] > a + 1e-9 && cum[i] < b - 1e-9) out.push(P[i]); return out; };
        if (s1 <= s2) { if (!closed || s2 - s1 <= total - (s2 - s1)) return fwd(s1, s2); return [...fwd(s2, total)].reverse().concat([...fwd(0, s1)].reverse()); }
        return [...piece(s2, s1)].reverse();
      };
      const pair = (A: At, B: At) => {
        if (A.j === B.j) return;
        // the line's own two ends: that is its piece, walked hidden as before
        if (own && own.ends.includes(A.j) && own.ends.includes(B.j)) return;
        // between two non-fill nodes the thread's own line is walked by its earlier hidden passes, as before (pd.3):
        // a way of its own along it only where a fill enters or leaves
        if (own && !A.from && !B.from) return;
        // rev 2169: a node within TRIM of a fill has its straight move to it (rev 1922): no way along a line between them
        const near = (X: At, Y: At) => { if (!X.from || Y.from) return false; const f = hubs.find((h) => h.h === X.j)!, q = nodes[Y.j].p; return d2(q, entryOf(q, f.rings)) <= TRIM; };
        if (near(A, B) || near(B, A)) return;
        const pl: Vec2[] = [A.from ?? nodes[A.j].p, A.e, ...piece(A.s, B.s), B.e, B.from ?? nodes[B.j].p].filter((q, i, a) => i === 0 || d2(q, a[i - 1]) > 1e-9);
        if (pl.length < 2) return;
        const w = pl.reduce((s, q, i) => (i ? s + d2(pl[i - 1], q) : 0), 0);
        if (w <= TRIM || (!ALONG && w > TRIM)) return; // up to TRIM the straight moves are there already
        // rev 2193–2194: the stretches off the line, to it and from it (in sight; the way along it is in its holes)
        const vis = d2(A.from ?? nodes[A.j].p, A.e) + d2(B.e, B.from ?? nodes[B.j].p);
        // covered: a later thread's line, the stretches on and off the line as any move, the way along it covered by
        // the line; the thread's own line covers it if sewn after it (the stretches off it, within TRIM, as any move)
        let cov: number[][] | null = [];
        if (own) cov = [[own.sid]];
        else for (let i = 1; i < pl.length && cov; i++) { const c = covers(pl[i - 1], pl[i]); cov = c ? [...cov, ...c] : null; }
        const u = Math.min(A.j, B.j), v = Math.max(A.j, B.j), inner = (A.inner ?? 0) + (B.inner ?? 0);
        const tag = (X: At) => (X.from ? `@${X.s.toFixed(2)}` : "");
        baseConns.push({ u, v, w, key: keyOf(u, v) + (A.from || B.from ? (u === A.j ? tag(A) + tag(B) : tag(B) + tag(A)) : ""), pl: u === A.j ? pl : [...pl].reverse(), cov, ...(A.from || B.from ? { inner } : {}), ...(own ? { seen: true, on: { line: own.id, from: u === A.j ? A.e : B.e, to: u === A.j ? B.e : A.e, vis } } : {}) });
        added++;
      };
      for (let x = 0; x < at.length; x++) for (let y = x + 1; y < at.length; y++) pair(at[x], at[y]);
      for (const H of atH) for (const A of at) pair(A, H);
      for (let x = 0; x < atH.length; x++) for (let y = x + 1; y < atH.length; y++) pair(atH[x], atH[y]);
    };
    later.forEach((l, li) => { if (l.line && l.line.length >= 2) along(l.line, l.bb, (u, v) => `a${li}-${u}-${v}`, null); });
    if (ALONG) for (const sg of segs) if (sg.line && !sg.ring && sg.pl.length >= 2) along(sg.pl, bbOfPl(sg.pl), (u, v) => `o${sg.sid}-${u}-${v}`, { sid: sg.sid, ends: [sg.u, sg.v], id: sg.col });
    timing.alongLines = added;
  }
  // the contacts: the move between the two columns' nodes, whatever its length (inside both columns)
  // a corner contact (m, 08/12) is a move of its own, checked later on the real plan; where the two nodes are
  // already joined by an ordinary move, that move stays what it is. A trim between two column ends is not such a
  // move: the contact there is a move of its own beside it
  const keys = new Set(baseConns.filter((c) => !c.trim).map((c) => c.key));
  const cornerOf = new Map<string, string>();
  for (const [i, j, corner] of jointPairs) {
    if (keys.has(`${i}-${j}`)) continue;
    const key = `${i}-${j}j`;
    if (keys.has(key)) continue;
    keys.add(key);
    if (corner) cornerOf.set(key, corner);
    const a = nodes[i].p, b = nodes[j].p;
    baseConns.push({ u: i, v: j, w: d2(a, b), key, pl: [a, b], cov: covers(a, b) });
  }
  // a number per move (after the pieces' sid), for the judge's caches (module s)
  baseConns.forEach((c, i) => (c.id = i));
  if (below.size) for (const c of baseConns) for (const [h, nd] of [[c.u, c.v], [c.v, c.u]]) if (hubOfSid.size && hubs.some((f) => f.h === h)) (hubMoves.get(`${h}:${nd}`) ?? hubMoves.set(`${h}:${nd}`, []).get(`${h}:${nd}`)!).push(c.key);
  timing.moves = Date.now() - t1;

  const priced = (LATE: Set<string>): Conn[] => baseConns.map((b): Conn => ({ ...b, id: b.id!, ...priceMove(b, LATE, OVER) }));

  // --- judging a walk: which pass sews each piece; the late moves --------------------------------------
  // the columns under each stretch of a move, found once (the Architect, after rev 1928): a walk only asks whether
  // they are sewn before or after it
  const stretchCache = new Map<string, { g: ReturnType<typeof geometry>; len: number }[]>();
  const stretch = (sa: Vec2, sb: Vec2, Ls: number) => {
    const key = `${sa[0]},${sa[1]},${sb[0]},${sb[1]}`;
    let out = stretchCache.get(key);
    if (out) return out;
    const m = Math.max(1, Math.ceil(Ls / 0.05));
    out = [];
    // consecutive samples on the same columns (the same pieces) are one run: the walk asks each run once
    let sig = "";
    for (let j = 0; j < m; j++) {
      const u = (j + 0.5) / m, g = geometry([sa[0] + (sb[0] - sa[0]) * u, sa[1] + (sb[1] - sa[1]) * u]);
      const sg = g.map((x) => `${x.i}:${x.k}:${x.joint.join(",")}`).join("|");
      if (out.length && sg === sig) out[out.length - 1].len += Ls / m;
      else out.push({ g, len: Ls / m });
      sig = sg;
    }
    if (stretchCache.size < 500_000) stretchCache.set(key, out);
    return out;
  };
  /**
   * A walk judged with its own order: «long», the moves in a piece over columns already sewn longer than OVER (not
   * allowed); «under», the moves inside columns whose cover is not all sewn after them (over the sewing, allowed
   * within OVER per piece). Nothing carried from other walks.
   */
  // where a sewn piece's end falls on its column's two rails: the same in every walk, found once (module s: was 72% of
  // the run on 03)
  // per piece and direction (sid * 2 + 0 forward, 1 backward), not per point (module s)
  const exitCache: ([Vec2, Vec2] | undefined)[] = [];
  /** An edge's number: a piece's sid, a move's id after them; ×2, +1 walked backward (its line reversed). */
  const edgeKey = (e: Edge, from: number) => (e.kind === "satin" ? e.sid : segs.length + e.id) * 2 + (e.u === from ? 0 : 1);
  const edgeDir = (e: Item) => edgeKey(e.e, e.from);
  /**
   * The stretches of a move's line (the samples on the same columns joined), in order: what the judge reads stretch by
   * stretch, kept per edge, direction and exit point (null, or one of the two exit points found above: the same objects
   * every time). The same numbers as stretch() on each part of the line, one after the other.
   */
  const runCache = new Map<number, { exit: Vec2 | null; runs: { g: ReturnType<typeof geometry>; len: number }[] }[]>();
  const entryRuns = new Map<string, { g: ReturnType<typeof geometry>; len: number }[]>();
  const runsOf = (key: number, exit: Vec2 | null, l: Vec2[]) => {
    let list = runCache.get(key);
    if (!list) runCache.set(key, (list = []));
    for (const x of list) if (x.exit === exit) return x.runs;
    const runs: { g: ReturnType<typeof geometry>; len: number }[] = [];
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], L = d2(a, b), ns = Math.max(1, Math.ceil(L / RUN - 1e-9));
      for (let k = 0; k < ns; k++) {
        const sa: Vec2 = [a[0] + ((b[0] - a[0]) * k) / ns, a[1] + ((b[1] - a[1]) * k) / ns], sb: Vec2 = [a[0] + ((b[0] - a[0]) * (k + 1)) / ns, a[1] + ((b[1] - a[1]) * (k + 1)) / ns];
        for (const r of stretch(sa, sb, L / ns)) runs.push(r);
      }
    }
    list.push({ exit, runs });
    return runs;
  };
  /**
   * Rev 1922: a fill is sewn the last time the route passes it. A walk meets its loop at some pass; the loop is moved to
   * the last pass (after the last move that arrives at its hub; first, if the route starts there and never comes back).
   * The passes before are hidden passages under it.
   */
  const fillLast = (route: Item[]) => {
    for (const f of hubs) {
      const i = route.findIndex((e) => e.sid === f.sid);
      if (i < 0) continue;
      const [loop] = route.splice(i, 1);
      let j = -1;
      for (let t = route.length - 1; t >= 0; t--) if (route[t].to === f.h) { j = t; break; }
      route.splice(j + 1, 0, loop);
    }
    // study rev 2058–2059: a ring is sewn at one of its passes. A pass that comes in and goes out at the same vertex
    // with the ring not sewn there joins the two moves into one piece in sight; a pass from one vertex to another after
    // the ring is sewn runs along a sewn line (in sight). The pass with the fewest of both; the last of them on a tie
    // (as a fill)
    for (const f of ringHubs) {
      const i = route.findIndex((e) => e.sid === f.sid);
      if (i < 0) continue;
      const [loop] = route.splice(i, 1);
      const passes: { t: number; same: boolean }[] = [];
      for (let t = 0; t < route.length; t++) {
        if (route[t].to !== f.h) continue;
        const nx = route[t + 1], a = route[t].line[route[t].line.length - 1], b = nx && nx.from === f.h ? nx.line[0] : a;
        passes.push({ t, same: d2(a, b) < 1e-9 });
      }
      let best = passes.length - 1, bc = Infinity;
      passes.forEach((_, k) => {
        let c = 0;
        passes.forEach((q, m) => { if (m !== k && (q.same || m > k)) c += q.same ? 1 : m > k ? 1 : 0; });
        if (c <= bc) (bc = c), (best = k);
      });
      route.splice(passes.length ? passes[best].t + 1 : 0, 0, loop);
    }
  };
  // study rev 2058–2059: a ring's way along its own line from vertex a to vertex c (the shorter way round), and the
  // moves to its hub that are no place
  const ringOfHub = new Map(ringHubs.map((r) => [r.h, r]));
  const ringOfSid = new Map(ringHubs.map((r) => [r.sid, r]));
  const arc = (r: (typeof ringHubs)[number], a: Vec2, c: Vec2): Vec2[] => {
    const n = r.ring.length, ia = r.ring.findIndex((q) => d2(q, a) < 1e-9), ic = r.ring.findIndex((q) => d2(q, c) < 1e-9);
    if (ia < 0 || ic < 0 || ia === ic) return [a, c];
    const fw: Vec2[] = [], bw: Vec2[] = [];
    for (let k = ia; ; k = (k + 1) % n) { fw.push(r.ring[k]); if (k === ic) break; }
    for (let k = ia; ; k = (k - 1 + n) % n) { bw.push(r.ring[k]); if (k === ic) break; }
    return plen(fw) <= plen(bw) ? fw : bw;
  };
  // rev 2095–2096: with alongLines off, the hidden ways along this thread's lines longer than TRIM (an open line walked
  // hidden, a ring's way from the vertex the route arrives at to the one it leaves from) are trims: the item index → true
  const longWays = (route: Item[]): Set<number> => {
    const out = new Set<number>();
    if (SAME) return out;
    route.forEach((e, i) => {
      if (e.kind === "satin" && e.hidden && e.e.kind === "satin" && e.e.line && !e.e.ring && !e.e.piece && e.w > TRIM + 1e-9) out.add(i);
      else if (e.e.kind === "satin" && e.e.ring) {
        const prev = route[i - 1], next = route[i + 1], r = ringOfSid.get(e.e.sid)!;
        const S = prev && prev.to === r.h ? prev.line[prev.line.length - 1] : next && next.from === r.h ? next.line[0] : r.ring[0];
        const E = next && next.from === r.h ? next.line[0] : S;
        if (plen(arc(r, S, E)) > TRIM + 1e-9) out.add(i);
      } else if (e.kind !== "satin" && ringOfHub.has(e.to)) {
        const nx = route[i + 1], r = ringOfHub.get(e.to)!;
        if (nx && nx.kind !== "satin" && nx.from === r.h && plen(arc(r, e.line[e.line.length - 1], nx.line[0])) > TRIM + 1e-9) out.add(i);
      }
    });
    return out;
  };
  const STOP = {};
  /**
   * `bound` (module s): the best walk of the round so far. A walk that cannot be better than it (more moves over the
   * limit; or as many, and as many or more moves under) is not judged to the end: null. A walk that can be better is
   * judged in full, as before.
   */
  const judge = (route: Item[], bound?: { long: number; under: number; order?: number }): { long: Set<string>; under: Set<string>; lostEntry: Set<string>; sparse: Set<string>; order: number; orderKeys: Set<string> } | null => {
    for (const e of route) if (e.kind !== "satin") { delete e.exit; delete e.real; delete e.vis; delete e.vb; delete e.sparse; delete e.sparseLen; }
    // rev 2122: where the visit before a move ends (its line's end, the centre: the engine's last point), when the move
    // leaves from the rail (exit)
    const exitFrom = new Map<Item, Vec2>();
    let visitEnd: Vec2 | null = null;
    const left = new Map<number, number>();
    for (const e of route) if (e.kind === "satin") left.set(e.sid!, (left.get(e.sid!) ?? 0) + 1);
    const sewnAt = new Map<number, number>([[ALWAYS, Infinity]]);
    route.forEach((e, t) => { if (e.kind === "satin") { const n = left.get(e.sid!)!; left.set(e.sid!, n - 1); e.hidden = n > 1; if (!e.hidden) sewnAt.set(e.sid!, t); } });
    const under = new Set<string>(), long = new Set<string>(), lostEntry = new Set<string>(), sparse = new Set<string>();
    // rev 2300 a: each piece's cover as the walk sews it: its direction, its underlay (the column's first visit), turned
    const wayOf = new Map<number, (q: Vec2) => boolean>();
    // rev 2202 (Signor Poletti): a way along the thread's own line is in the line's holes (Object.along), sewn before the
    // line or after it: never under
    // rev 2222 (strada P): a part over a piece sewn before is not under when the move goes along that piece's rung there
    const partOk = (c: number[], t: number) => c.some((sid) => (sewnAt.get(sid) ?? -1) > t) || (!!p.along && c.some((sid) => alongPart.get(c)?.has(sid) && (sewnAt.get(sid) ?? -1) <= t));
    // defect 3 (rev 2261): each move as the needle sews it, from the engine's real exit (the point of the last row of
    // the visit before nearest where the move goes) to the real entry (the next visit's first stitch, with its
    // underlay on a first visit), and its cover read on that line as a band (bandVis); a move priced covered whose
    // real line is not: in sight here, and priced so in the rounds after (under)
    const realL = new Map<Item, { l: Vec2[]; row: boolean }>();
    if (ends.size) {
      const sewn = new Set<string>();
      // rev 2289 (way i): the visits the engine turns onto the rail the thread comes from (satin_span_entered)
      const turnedV = new Set<Item>();
      let row: [Vec2, Vec2] | null = null, dbgPrev: unknown = null;
      route.forEach((e, t) => {
        if (e.kind === "satin" && !e.hidden && e.e.kind === "satin") { const vc = varCover.get(endKey(e.e.sid, e.from === e.e.u ? 0 : 1, sewn.has(e.col!) ? "none" : "column") + (turnedV.has(e) ? "|t" : "")); if (vc) wayOf.set(e.sid!, vc); }
        if (e.kind === "satin" && !e.hidden) { sewn.add(e.col!); const x = e.e.kind === "satin" ? ends.get(endKey(e.e.sid, e.from === e.e.u ? 0 : 1, "none")) : undefined; row = (turnedV.has(e) ? x?.turned?.row : x?.row) ?? null; dbgPrev = { t: turnedV.has(e), rows: [x?.row ?? null, x?.turned?.row ?? null], col: e.col }; return; }
        if (e.kind === "satin" && e.hidden && e.e.kind === "satin" && e.e.line) return;
        let nx = route[t + 1];
        const r = row as [Vec2, Vec2] | null;
        row = null;
        // rev 2289: a move into a piece passed over hidden (its cover comes later) and then sewn at once: the needle
        // goes along the hidden piece and on to where that visit really enters (maybe across the head, the other rail):
        // the move reaches there (before, the judge never read that stretch)
        let via: Vec2 | null = null;
        if (e.kind !== "satin" && nx && nx.kind === "satin" && nx.hidden && nx.e.kind === "satin" && !nx.e.line && route[t + 2]?.kind === "satin" && !route[t + 2].hidden && route[t + 2].sid === nx.sid) { via = nx.line[nx.line.length - 1]; nx = route[t + 2]; }
        const xe = nx && nx.kind === "satin" && !nx.hidden && nx.e.kind === "satin" ? ends.get(endKey(nx.e.sid, nx.from === nx.e.u ? 0 : 1, sewn.has(nx.col!) ? "none" : "column")) : undefined;
        let entry = xe?.entry;
        // the engine's rule: turned when the thread arrives within a quarter of the first row of one of the two first
        // stitches and nearer the turned one (the thread arrives at the move's last node)
        if (xe?.turned && entry) {
          const X = via ?? e.line[e.line.length - 1], f1 = entry, f2 = xe.turned.entry;
          if (Math.min(d2(X, f1), d2(X, f2)) < 0.25 * d2(f1, f2) && d2(X, f2) < d2(X, f1)) { entry = f2; turnedV.add(nx!); }
        }
        if (!r && !entry) {
          if (e.kind !== "satin" && e.kind !== "trim" && !(e.e as Conn).on && e.line.length > 1) { const bv = bandVis(e.line); e.cov = bv.cov; if (e.cov && bv.vis > 1e-9) e.vis = bv.vis; }
          return;
        }
        // rev 2296 (diagnosis rev 2293): the engine ends the visit on its last row at the point nearest the next
        // object's S (end_on_last_row), which is the move's SECOND node (a move of two nodes: its end node); the line
        // from there on to the visit's real first stitch, as before (rev 2291's stretch from the node to the entry is gone)
        const l0 = e.line, tail = entry ?? l0[l0.length - 1], V3 = !!(globalThis as any).process?.env?.D3V3;
        const head = r ? onSeg(V3 ? (l0.length > 2 ? l0[1] : tail) : (l0.length > 1 ? l0[1] : tail), r[0], r[1]) : l0[0];
        const l = via && entry ? [head, ...l0.slice(1), via, tail] : [head, ...l0.slice(1, -1), tail];
        realL.set(e, { l, row: !!r });
        (e as any).jl = l;
        (e as any).jp = dbgPrev;
        if (e.kind === "satin" || e.kind === "trim" || (e.e as Conn).on) return;
        // rev 2300 a: read with the metro's rule on the line the needle sews; none of it covered: in sight («sight»)
        const bv = bandVis(l);
        e.cov = bv.cov;
        if (e.cov && bv.vis > 1e-9) e.vis = bv.vis;
      });
    }
    route.forEach((e, t) => {
      if (e.kind === "satin" || !e.cov || (e.e as Conn).on) return;
      // rev 2300 a (the metro): a try whose every cover is sewn before the move is in sight, a fifth of its stitch
      const wts = covW.get(e.cov) ?? e.cov.map(() => e.w / Math.max(1, e.cov!.length));
      const qs = covQ.get(e.cov);
      let vb = 0;
      // covered when a piece sewn after the move covers the try sewn the way the walk sews it (varCover)
      e.cov.forEach((c, i) => {
        const q = qs?.[i];
        const ok = q ? c.some((sid) => sid === ALWAYS || ((sewnAt.get(sid) ?? -1) > t && (wayOf.get(sid)?.(q) ?? true))) || (!!p.along && partOk(c, t)) : partOk(c, t);
        if (!ok) vb += wts[i] ?? 0;
      });
      if (vb > 1e-9) { under.add(e.key!); e.vb = vb; e.vis = (e.vis ?? 0) + vb; }
    });
    // over columns already sewn, piece by piece (Signor Poletti, after rev 1927): every continuous piece within OVER,
    // closed at the first point not over a sewn column; a piece longer than that makes every move in it late. The
    // short pieces at the two ends of a move (the thread's thickness around the column it leaves or meets) are pieces
    // of their own, within the limit
    let jfCol: string | null = null, exitPt: [Vec2, Vec2] | null = null;
    // rev 2093: the piece run by run: its column (overCol: ≥ 0 ours, -1 another thread's, -3 something else sewn), its
    // length, the move it is on and where on the line the judge read (from s0 to s1 mm)
    let buf: { col: number; len: number; e: Item | null; l: Vec2[]; s0: number }[] = [];
    // rev 2071: the columns with a visit already sewn on this route (the next visit of one of them has no underlay)
    const sewnCol = new Set<string>();
    // rev 2186: the order rule first: every piece sewn before a fill it lies on (drawn before its column)
    let order = 0;
    const orderKeys = new Set<string>();
    if (below.size) route.forEach((e, t) => {
      if (e.kind !== "satin" || e.hidden) return;
      for (const f of below.get(e.sid!) ?? []) {
        const tf = sewnAt.get(f) ?? -1;
        if (tf <= t) continue;
        order++;
        // the moves into or out of the fill between the piece and the fill's pass, and those between the fill and the
        // piece's two ends: priced a trim in the rounds after (the walks reach the fill before the piece)
        const h = hubOfSid.get(f)!;
        for (let q = t + 1; q < tf; q++) { const m = route[q]; if (m.kind !== "satin" && m.key && (m.to === h || m.from === h)) orderKeys.add(m.key); }
        for (const nd of [segs[e.sid!].u, segs[e.sid!].v]) for (const k of hubMoves.get(`${h}:${nd}`) ?? []) orderKeys.add(k);
      }
    });
    const bo = bound?.order ?? 0;
    if (bound && order > bo) return null;
    const beaten = () => !!bound && order === bo && (long.size > bound.long || (long.size === bound.long && under.size >= bound.under));
    if (beaten()) return null;
    // the piece closed: the runs on one column of ours at least SPARSE_MIN long are sewn sparse over it (rev 2093); the
    // rest, between them, straight: every continuous straight piece within OVER, else every move in it late
    // rev 2113 (Signor Poletti, strada a): a run over a column goes sparse only if it runs ALONG it: the stretch along the
    // column's direction (its nearest rail side) at least SPARSE_MIN and at least half the run; across it stays straight
    const alongCol = (b: typeof buf, i: number, j: number, L: number) => {
      const a = pointAt(b[i].l, b[i].s0), z = pointAt(b[j - 1].l, b[j - 1].s0 + b[j - 1].len), dir = colDir(sat[b[i].col], [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2]);
      if (!dir) return false;
      const along = Math.abs((z[0] - a[0]) * dir[0] + (z[1] - a[1]) * dir[1]);
      // rev 2117, 2120: at least a row along the column (the head is the engine's: the sparse satin stays inside it, rev 2120)
      return along >= SPARSE_MIN - 1e-9 && along >= SPARSE_ROW - 1e-9 && along >= ALONG_PART * L - 1e-9;
    };
    // rev 2222 (strada P): the run along the column's rungs (every half mm, within ±angle°) and within `length`
    const alongRung = (b: typeof buf, i: number, j: number, L: number) => {
      if (L > p.along!.length + 1e-9) return false;
      const c = sat[b[i].col], cos = Math.cos((p.along!.angle * Math.PI) / 180);
      for (let q = i; q < j; q++) {
        const x = b[q], a = pointAt(x.l, x.s0), z = pointAt(x.l, x.s0 + x.len), l = d2(a, z);
        if (l < 1e-6) continue;
        const u: Vec2 = [(z[0] - a[0]) / l, (z[1] - a[1]) / l], n = Math.max(1, Math.ceil(l / 0.5));
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n, r = rungAt(c, [a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t]);
          if (!r || Math.abs(u[0] * r[0] + u[1] * r[1]) < cos - 1e-9) return false;
        }
      }
      return true;
    };
    const close = () => {
      if (!buf.length) return;
      let straight = 0, keys = new Set<string>();
      const flush = () => { if (straight > OVER + 1e-9) { for (const k of keys) long.add(k); if (beaten()) throw STOP; } straight = 0; keys = new Set(); };
      for (let i = 0; i < buf.length; ) {
        let j = i, L = 0;
        while (j < buf.length && buf[j].col === buf[i].col) L += buf[j++].len;
        if (SPARSE && buf[i].col >= 0 && L >= SPARSE_MIN - 1e-9 && buf.slice(i, j).every((x) => x.e && x.e.key) && alongCol(buf, i, j, L)) {
          // rev 2122 (strada B): the copy as the engine sews it; the way in (from where the visit before ends, when the
          // run starts on the move's exit rail) and the way out (from its last point to where the run leaves the
          // column) are straight, priced as any piece over the sewing
          const c = sat[buf[i].col], col = c.id, ra = pointAt(buf[i].l, buf[i].s0), rz = pointAt(buf[j - 1].l, buf[j - 1].s0 + buf[j - 1].len), sw = sparseAsSewn(c, ra, rz);
          const e0 = buf[i].e!, from = buf[i].s0 < 1e-9 ? exitFrom.get(e0) : undefined;
          if (from && d2(from, ra) > 1e-9) { straight += d2(from, ra); keys.add(e0.key!); }
          flush();
          e0.sparseLen = (e0.sparseLen ?? 0) + sw.len;
          for (let q = i; q < j; q++) {
            const x = buf[q], e = x.e!, a = pointAt(x.l, x.s0), b = pointAt(x.l, x.s0 + x.len), list = (e.sparse ??= []), last = list[list.length - 1];
            if (last && last.col === col && d2(last.b, a) < 1e-9) last.b = b; else list.push({ col, a, b });
            sparse.add(e.key!);
          }
          const eZ = buf[j - 1].e!;
          if (d2(sw.last, rz) > 1e-9) { straight += d2(sw.last, rz); keys.add(eZ.key!); }
        } else if (p.along && buf[i].col >= 0 && alongRung(buf, i, j, L)) flush();
        else for (let q = i; q < j; q++) { straight += buf[q].len; if (buf[q].e?.key) keys.add(buf[q].e!.key!); }
        i = j;
      }
      flush();
      buf = [];
    };
    // study rev 2058–2059: the pieces in sight over another colour's fill, move after move (through a node where nothing
    // is sewn and no way runs along a line): within «Cucitura dritta fino a» (TRIM), as the metro's (rev 2066 B)
    let fpiece = 0, fkeys = new Set<string>();
    const fclose = () => { if (fpiece > TRIM + 1e-9) { for (const k of fkeys) long.add(k); if (beaten()) throw STOP; } fpiece = 0; fkeys = new Set(); };
    try {
    route.forEach((e, t) => {
      // rev 2071 (Signor Poletti, with 0): every visit ends on its last cover stitch: the move leaves from the rail nearest
      // it (rev 2016)
      // a ring's hub passed by: in at one vertex, out at another, the way between along its line (covered)
      if (e.kind !== "satin" && ringOfHub.has(e.from)) { const pv = route[t - 1]; if (pv && pv.kind !== "satin" && pv.to === e.from && d2(pv.line[pv.line.length - 1], e.line[0]) > 1e-9) fclose(); }
      if (e.kind === "satin" && (!e.hidden || e.e.kind === "satin" && (e.e.line || e.e.ring))) fclose();
      if (e.kind === "satin" && e.hidden && e.e.kind === "satin" && e.e.line) {
        // a pass along a line sewn later: covered; over the columns already sewn, as any move
        let s0 = 0;
        for (const { g, len } of runsOf(edgeDir(e), null, e.line)) { if (overKind(g, t, sewnAt, jfCol)) buf.push({ col: -3, len, e: null, l: e.line, s0 }); else close(); s0 += len; }
        return;
      }
      if (e.kind === "satin" && !e.hidden) { close(); jfCol = e.col!; sewnCol.add(e.col!); const si = satIndex.get(e.col!), s = si === undefined || sat[si].rings ? undefined : sat[si]; const end = e.line[e.line.length - 1]; visitEnd = end; if (s) { const ek = edgeDir(e); let v = exitCache[ek]; if (!v) { v = [proj(end, s.x), proj(end, s.y)]; exitCache[ek] = v; } exitPt = v; } else exitPt = null; return; }
      let l = e.line, exit: Vec2 | null = null;
      // defect 3 (plan a, rev 2211): the engine's own exit (its last row, the point nearest where the move goes) and entry
      // (the next visit's first stitch, with its underlay on a first visit: rev 2130/2131 from a head, on the rail)
      const rl = realL.get(e);
      if (rl) {
        l = rl.l;
        const head = l[0], tail = l[l.length - 1];
        if (rl.row) { e.exit = head; exit = head; if (visitEnd) exitFrom.set(e, visitEnd); }
        // the line written: from the real exit; it still ends on the node (the next visit's S: the engine enters from there)
        if (rl.row && !(globalThis as any).process?.env?.D3NOOUT) e.real = [head, ...e.line.slice(1)];
        if (e.kind !== "trim" && e.e.kind !== "satin") e.w = Math.max(plen(l), e.w > 1e-6 ? 0.01 : 0);
        exitPt = null;
        const ck = `r|${edgeDir(e)}|${head.join()}|${tail.join()}`;
        let rr = entryRuns.get(ck);
        if (!rr) {
          rr = [];
          for (let i = 1; i < l.length; i++) {
            const a = l[i - 1], b = l[i], L = d2(a, b), ns = Math.max(1, Math.ceil(L / RUN - 1e-9));
            for (let k = 0; k < ns; k++) {
              const sa: Vec2 = [a[0] + ((b[0] - a[0]) * k) / ns, a[1] + ((b[1] - a[1]) * k) / ns], sb: Vec2 = [a[0] + ((b[0] - a[0]) * (k + 1)) / ns, a[1] + ((b[1] - a[1]) * (k + 1)) / ns];
              for (const x of stretch(sa, sb, L / ns)) rr.push(x);
            }
          }
          if (entryRuns.size < 200_000) entryRuns.set(ck, rr);
        }
        let s0 = 0;
        for (const { g, len } of rr) {
          const c = overKind(g, t, sewnAt, jfCol) ? overCol(g, t, sewnAt) : null;
          if (c !== null) buf.push({ col: c, len, e, l, s0 });
          else close();
          s0 += len;
          if (g.length && g.every((x) => x.i === -2)) { fpiece += len; if (e.key) fkeys.add(e.key); }
          else fclose();
        }
        return;
      }
      if (exitPt) { const nx = l.find((q) => d2(q, l[0]) > 0.05) ?? l[l.length - 1]; const r = d2(exitPt[0], nx) <= d2(exitPt[1], nx) ? exitPt[0] : exitPt[1]; l = [r, ...l.slice(1)]; if (l.length === 1) l.push(nx); e.exit = r; exit = r; if (visitEnd) exitFrom.set(e, visitEnd); }
      exitPt = null;
      // case 9 (rev 2046): the move ends where the needle enters the next column, on the rail facing it. Rev 2071 (with
      // 0): the column's first visit (its underlay, «column») starts on span.from, on the centre: the move ends on the node
      let runs: { g: ReturnType<typeof geometry>; len: number }[] | null = null, lr = l;
      const nx2 = route[t + 1];
      if (nx2 && nx2.kind === "satin" && !nx2.hidden && !(CENTRE_ENDS && !sewnCol.has(nx2.col!)) && l.length >= 2) {
        const si = satIndex.get(nx2.col!), s = si === undefined || sat[si].rings ? undefined : sat[si];
        if (s) {
          // (rev 2016, 3) the engine's entry rail cannot be chosen: the worse of the two (the farther from the move) counts
          const st = nx2.line[0], pv = l[l.length - 2], en = [proj(st, s.x), proj(st, s.y)], r = d2(en[0], pv) > d2(en[1], pv) ? en[0] : en[1], rn = r === en[0] ? en[1] : en[0];
          const runsTo = (r2: Vec2) => {
            const ck = `${edgeDir(e)}|${exit ? exit.join() : ""}|${r2.join()}`;
            let rr = entryRuns.get(ck);
            if (!rr) {
              const l2 = [...l.slice(0, -1), r2];
              rr = [];
              for (let i = 1; i < l2.length; i++) {
                const a = l2[i - 1], b = l2[i], L = d2(a, b), ns = Math.max(1, Math.ceil(L / RUN - 1e-9));
                for (let k = 0; k < ns; k++) {
                  const sa: Vec2 = [a[0] + ((b[0] - a[0]) * k) / ns, a[1] + ((b[1] - a[1]) * k) / ns], sb: Vec2 = [a[0] + ((b[0] - a[0]) * (k + 1)) / ns, a[1] + ((b[1] - a[1]) * (k + 1)) / ns];
                  for (const x of stretch(sa, sb, L / ns)) rr.push(x);
                }
              }
              if (entryRuns.size < 200_000) entryRuns.set(ck, rr);
            }
            return rr;
          };
          runs = runsTo(r);
          lr = [...l.slice(0, -1), r];
          // the passages the near rail would have allowed and the worse one does not (counted on the move alone)
          const overLen = (rr: { g: ReturnType<typeof geometry>; len: number }[]) => { let m = 0, cur = 0; for (const { g, len } of rr) { if (overKind(g, t, sewnAt, jfCol)) cur += len; else (m = Math.max(m, cur)), (cur = 0); } return Math.max(m, cur); };
          if (e.key && overLen(runs) > OVER + 1e-9 && overLen(runsTo(rn)) <= OVER + 1e-9) lostEntry.add(e.key);
        }
      }
      let s0 = 0;
      // rev 2202: the stretch of a way along the thread's own line in its holes (from where it joins the line to where it
      // leaves it): no piece over the sewing, the line already sewn or not
      const on = (e.e as Conn).on, inHoles = (() => {
        if (!on) return null;
        const cum = [0]; for (let k = 1; k < lr.length; k++) cum.push(cum[k - 1] + d2(lr[k - 1], lr[k]));
        const at = (q: Vec2) => cum[lr.reduce((m, x, k) => (d2(x, q) < d2(lr[m], q) ? k : m), 0)];
        const a = at(on.from), b = at(on.to);
        return [Math.min(a, b), Math.max(a, b)] as const;
      })();
      for (const { g, len } of runs ?? runsOf(edgeDir(e), exit, l)) {
        if (inHoles && s0 + len / 2 > inHoles[0] && s0 + len / 2 < inHoles[1]) { close(); s0 += len; continue; }
        const c = overKind(g, t, sewnAt, jfCol) ? overCol(g, t, sewnAt) : null;
        if (c !== null) buf.push({ col: c, len, e, l: lr, s0 });
        else close();
        s0 += len;
        if (g.length && g.every((x) => x.i === -2)) { fpiece += len; if (e.key) fkeys.add(e.key); }
        else fclose();
      }
    });
    close();
    fclose();
    } catch (x) { if (x === STOP) return null; throw x; }
    return { long, under, lostEntry, sparse, order, orderKeys };
  };

  // --- one round: the postman's walk with the moves priced, the best Euler walk -----------------------
  let rs = 7;
  const rnd = () => (rs = (rs * 1103515245 + 12345) % 2147483648) / 2147483648;
  // the walks' graph of a pricing (module s): the tree, the paths and the pairing depend only on which moves are priced
  // late, and the rounds often price the same ones again; kept, and only the Euler walks are drawn anew
  const graphs = new Map<string, { used: Edge[]; S: number; E: number }>();
  const solve = (LATE: Set<string>) => {
    const tS = Date.now();
    const lateKey = [...LATE].sort().join(" ");
    const known = graphs.get(lateKey);
    const { used, S: S0, E: E0 } = known ?? solveGraph(LATE, tS);
    if (!known) graphs.set(lateKey, { used, S: S0, E: E0 });
    else timing.reused = (timing.reused ?? 0) + 1;
    return walks(used, S0, E0);
  };
  const solveGraph = (LATE: Set<string>, tS: number) => {
    const conns = priced(LATE);
    const E: Edge[] = [...segs, ...conns];
    // the adjacency in flat arrays (each node's edges in the order of E, as lists would hold them)
    const off = new Int32Array(N + 1);
    for (const e of E) { off[e.u + 1]++; off[e.v + 1]++; }
    for (let i = 0; i < N; i++) off[i + 1] += off[i];
    const fill = off.slice(0, N), to = new Int32Array(off[N]), eid = new Int32Array(off[N]), cst = new Float64Array(off[N]);
    E.forEach((e, k) => {
      // rev 2095–2096: with alongLines off an open line of this thread is not walked hidden beyond TRIM: priced as a trim
      // rev 2166–2168: a 3D piece that ends where it began: its pass pays the sparse satin back over it (as a sparse move)
      const c = e.kind === "satin" ? (e.piece ? e.w + (e.back ? W.sparse + e.back : 0) : !SAME && e.line && e.w > TRIM + 1e-9 ? W.trim + e.w : e.w) : (e as Conn).cost;
      let q = fill[e.u]++; to[q] = e.v; eid[q] = k; cst[q] = c;
      q = fill[e.v]++; to[q] = e.u; eid[q] = k; cst[q] = c;
    });
    /** Cheapest walks from a set of sources: distance and the edge each node is reached by. */
    // `targets` (module s): stop once all of them are settled; their distances and the edges back to the sources are
    // final by then, as in a full run
    // `firstOf` (module s, G1): stop once the nearest node that satisfies it is final. Nodes leave the heap in cost
    // order, so when the first such node is settled every one that could tie costs no more, and all of them leave the
    // heap before any dearer node: at the break, every node whose final cost is the least found holds it in dist, and
    // the scan after the call picks the same node as after a full run.
    // G3 (module s): the Dijkstras of one graph share their scratch - the distances, the heap and the done marks are
    // allocated once and cleared per call (a cleared buffer starts exactly as a fresh one did, so the numbers are the
    // same). Only `by` stays per call: the matched pairs read their walks from it after all the runs.
    const distBuf = new Float64Array(N), doneBuf = new Uint8Array(N), heap = new Heap();
    const dijkstra = (src: number[], targets?: Uint8Array, nTargets = 0, firstOf?: (x: number) => boolean) => {
      const dist = distBuf.fill(Infinity), by = new Int32Array(N).fill(-1), h = heap;
      h.size = 0;
      const done = targets ? doneBuf.fill(0) : null;
      let left = nTargets, bestD = Infinity;
      for (const s of src) { dist[s] = 0; h.push(0, s); }
      while (h.size) {
        h.pop();
        const c = h.topCost, x = h.topNode;
        if (c > bestD) break;
        if (c > dist[x]) continue;
        if (done && !done[x]) { done[x] = 1; if (targets![x] && --left === 0) break; }
        if (firstOf && c < bestD && firstOf(x)) bestD = c;
        for (let q = off[x], qe = off[x + 1]; q < qe; q++) { const y = to[q], cc = c + cst[q]; if (cc < dist[y] - 1e-12) { dist[y] = cc; by[y] = eid[q]; h.push(cc, y); } }
      }
      return { dist, by };
    };
    const back = (by: Int32Array, to: number) => { const out: Edge[] = []; for (let y = to, n = 0; by[y] >= 0 && n < N; n++) { const e = E[by[y]]; out.push(e); y = e.u === y ? e.v : e.u; } return out; };
    const used: Edge[] = [...segs];
    // join the pieces: the cheapest walk from the first piece's component to another, until one.
    // G1 (module s): the components are kept across the passes (each pass only adds its walk), and each pass's
    // Dijkstra stops at the first settled node of another component; among the equally near, the scan below still
    // takes the lowest node, as the full run did.
    const c = nodes.map((_, i) => i);
    const f = (x: number): number => (c[x] === x ? x : (c[x] = f(c[x])));
    for (const e of segs) c[f(e.u)] = f(e.v);
    for (const [k, g] of wayOf) c[f(k)] = f(g.u);
    for (;;) {
      const roots = new Set(segs.map((s) => f(s.u)));
      if (roots.size <= 1) break;
      const r0 = f(segs[0].u);
      const foreign = (x: number) => f(x) !== r0 && roots.has(f(x));
      const { dist, by } = dijkstra(nodes.flatMap((_, i) => (f(i) === r0 ? [i] : [])), undefined, 0, foreign);
      let best = -1;
      for (let j = 0; j < N; j++) if (foreign(j) && (best < 0 || dist[j] < dist[best])) best = j;
      const walk = back(by, best);
      append(used, walk);
      for (const e of walk) c[f(e.u)] = f(e.v);
      // rev 2219 (whole pieces): a join that leaves a column or reaches one in the middle goes on to one of its ends
      // (the walk needs the column itself): the end left odd so far (no extra pairing there), else the nearer
      let from = best;
      for (const e of walk) from = e.u === from ? e.v : e.u;
      for (const x of [best, from]) {
        const g = wayOf.get(x);
        if (!g) continue;
        const degOf = (y: number) => used.reduce((n, e) => n + (e.u === y ? 1 : 0) + (e.v === y ? 1 : 0), 0) + (y === sFix ? 1 : 0) + (y === eFix ? 1 : 0);
        const r2 = dijkstra([x]);
        const [oa, ob] = [degOf(g.u) % 2, degOf(g.v) % 2];
        const to = oa !== ob ? (oa ? g.u : g.v) : r2.dist[g.u] <= r2.dist[g.v] ? g.u : g.v;
        const on = back(r2.by, to);
        append(used, on);
        for (const e of on) c[f(e.u)] = f(e.v);
      }
    }
    timing.join = (timing.join ?? 0) + Date.now() - tS;
    const tP = Date.now();
    const deg = new Array(N).fill(0);
    for (const e of used) deg[e.u]++, deg[e.v]++;
    // a fixed start: an edge from outside into it (the walk comes in there), one open end left for the matching
    if (sFix !== null) deg[sFix]++;
    // rev 2219: a fixed end, the same: an edge out of it (the walk leaves there)
    if (eFix !== null) deg[eFix]++;
    const odd = deg.flatMap((x, i) => (x % 2 ? [i] : []));
    const D: Float64Array[] = [];
    const BY: Int32Array[] = [];
    const isOdd = new Uint8Array(N);
    for (const a of odd) isOdd[a] = 1;
    // the distances land in the shared buffer, so each run keeps only its row at the odd nodes (all the matching reads)
    for (const a of odd) { const r = dijkstra([a], isOdd, odd.length); const row = new Float64Array(odd.length); for (let j = 0; j < odd.length; j++) row[j] = r.dist[odd[j]]; D.push(row); BY.push(r.by); }
    // exact pairing, two nodes left open (start and end), as the study's match.py
    const n = odd.length, g = new Graph();
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) g.addEdge(i, j, D[i][j]);
      if (sFix === null || eFix === null) g.addEdge(i, n, 0);
      if (sFix === null && eFix === null) g.addEdge(i, n + 1, 0);
    }
    if (sFix === null && eFix === null) g.addEdge(n, n + 1, 1e9);
    const tM = Date.now();
    timing.paths = (timing.paths ?? 0) + tM - tP;
    const M = minWeightMatching(g).map(([a, b]) => (a < b ? [a, b] : [b, a])).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const ends: number[] = [];
    for (const [a, b] of M) { if (b >= n) ends.push(a); else append(used, back(BY[a], odd[b])); }
    timing.match = (timing.match ?? 0) + Date.now() - tM;
    let S = odd.length ? odd[ends[0]] : segs[0].u, Eend = odd.length ? odd[ends[1]] : segs[0].u;
    if (sFix !== null && eFix !== null) (S = sFix), (Eend = eFix);
    else if (sFix !== null) (S = sFix), (Eend = odd[ends[0]]);
    else if (eFix !== null) (S = odd.length ? odd[ends[0]] : eFix), (Eend = eFix);
    return { used, S, E: Eend };
  };
  /** The Euler walks on a pricing's graph, the best by its own judgement. */
  // rev 2221: the visits beyond `passes`, summed over the columns. A visit: sewn pieces of one column one after the
  // other in the route, each starting where the one before ended (the judge has marked the hidden passes)
  // rev 2222 (passes): a move out and straight back (u→v, v→u, no trim) sews nothing and only cuts a visit in two: out
  const dropSpurs = (route: Item[]) => {
    if (p.passes === undefined) return;
    const out: Item[] = [];
    for (const e of route) {
      const q = out[out.length - 1];
      if (q && e.kind !== "satin" && q.kind !== "satin" && e.kind !== "trim" && q.kind !== "trim" && q.from === e.to && q.to === e.from) out.pop();
      else out.push(e);
    }
    if (out.length !== route.length) route.splice(0, route.length, ...out);
  };
  const extraVisits = (route: Item[]): number => {
    if (p.passes === undefined) return 0;
    const n = new Map<string, number>();
    let prev: Item | null = null;
    for (const e of route) {
      const sewn = e.kind === "satin" && !e.hidden && !(e.e as Seg).fill && !(e.e as Seg).line;
      if (sewn && !(prev && prev.col === e.col && prev.to === e.from)) n.set(e.col!, (n.get(e.col!) ?? 0) + 1);
      prev = sewn ? e : null;
    }
    let x = 0;
    for (const v of n.values()) x += Math.max(0, v - p.passes);
    return x;
  };
  const walks = (used: Edge[], S0: number, E0: number) => {
    // the adjacency of `used`, flat and built once per graph (the walks only mark edges as gone, they never change
    // the graph): node x's edges are adList[adOff[x] .. adOff[x+1]), in the very order the per-walk lists held them.
    // euler() shuffles a copy (adShuf) with the same draws as before; ordered() reads the base order directly.
    const adOff = new Int32Array(N + 1);
    for (const e of used) { adOff[e.u + 1]++; adOff[e.v + 1]++; }
    for (let i = 0; i < N; i++) adOff[i + 1] += adOff[i];
    const adList = new Int32Array(adOff[N]), adFill = adOff.slice(0, N);
    used.forEach((e, i) => { adList[adFill[e.u]++] = i; adList[adFill[e.v]++] = i; });
    const adShuf = new Int32Array(adList.length);
    // per-walk marks, allocated once per graph and cleared per walk
    const goneBuf = new Uint8Array(used.length), seenBuf = new Uint8Array(segs.length), failedBuf = new Uint8Array(used.length);
    // parallel edges, counted once per graph: pairOf[i] names edge i's node pair, basePair[p] how many edges of
    // `used` join that pair. Each walk starts from a copy and decrements on pick.
    const pairIdx = new Map<number, number>();
    const pairOf = new Int32Array(used.length);
    used.forEach((e, i) => {
      const k = e.u < e.v ? e.u * N + e.v : e.v * N + e.u;
      let id = pairIdx.get(k);
      if (id === undefined) (id = pairIdx.size), pairIdx.set(k, id);
      pairOf[i] = id;
    });
    const basePair = new Int32Array(pairIdx.size);
    for (let i = 0; i < used.length; i++) basePair[pairOf[i]]++;
    const cntBuf = new Int32Array(basePair.length);
    const vis = new Int32Array(N), st: number[] = [];
    let epoch = 0;
    let S = S0, Eend = E0;
    // Euler walks
    type Walk = { route: Item[]; long: Set<string>; under: Set<string>; sparse: Set<string>; order: number; orderKeys: Set<string>; start: number; extra: number };
    type Bound = { long: number; under: number; order: number } | undefined;
    const euler = (start: number, shuffle: boolean, bound?: Bound): Walk | null => {
      let ad = adList;
      if (shuffle) {
        // the same draws, node by node, as the shuffle of the per-walk lists
        adShuf.set(adList); ad = adShuf;
        for (let x = 0; x < N; x++) {
          const q0 = adOff[x], len = adOff[x + 1] - q0;
          for (let i = len - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = ad[q0 + i]; ad[q0 + i] = ad[q0 + j]; ad[q0 + j] = t; }
        }
      }
      const gone = goneBuf; gone.fill(0);
      const stack: { node: number; e: Item | null }[] = [{ node: start, e: null }];
      const route: Item[] = [];
      while (stack.length) {
        const top = stack[stack.length - 1];
        let k = -1;
        for (let q = adOff[top.node], q1 = adOff[top.node + 1]; q < q1; q++) if (!gone[ad[q]]) { k = ad[q]; break; }
        if (k < 0) { stack.pop(); if (top.e) route.push(top.e); continue; }
        gone[k] = 1;
        const e = used[k], to = e.u === top.node ? e.v : e.u;
        const fwd = e.u === top.node;
        stack.push({ node: to, e: { e, from: top.node, to, line: fwd ? e.pl : [...e.pl].reverse(), kind: e.kind, key: e.kind === "satin" ? undefined : (e as Conn).key, w: e.w, sid: e.kind === "satin" ? e.sid : undefined, col: e.kind === "satin" ? e.col : undefined, cov: e.kind === "satin" ? undefined : (e as Conn).cov } });
      }
      route.reverse();
      fillLast(route);
      dropSpurs(route);
      const tJ = Date.now();
      const j = judge(route, bound);
      timing.judge = (timing.judge ?? 0) + Date.now() - tJ;
      return j && { route, ...j, start, extra: extraVisits(route) };
    };
    // a walk made with the order in mind (after rev 1928): built backwards from the end, so that the first time a piece
    // is met is its sewn pass; at each node, among the edges that keep the rest walkable (Fleury), the move that would
    // lie least over pieces sewn before it (those not met yet), a little chance among equals
    const itemOf = (e: Edge, from: number, to: number): Item => {
      const fwd = e.u === from;
      return { e, from, to, line: fwd ? e.pl : [...e.pl].reverse(), kind: e.kind, key: e.kind === "satin" ? undefined : (e as Conn).key, w: e.w, sid: e.kind === "satin" ? e.sid : undefined, col: e.kind === "satin" ? e.col : undefined, cov: e.kind === "satin" ? undefined : (e as Conn).cov };
    };
    const overIfNow = (e: Edge, from: number, seen: Uint8Array) => {
      let over = 0;
      for (const { g, len } of runsOf(edgeKey(e, from), null, e.u === from ? e.pl : [...e.pl].reverse())) if (g.some((x) => x.i !== -2) && !g.some((x) => x.i >= 0 && seen[x.k] && x.joint.every((j) => seen[j]))) over += len;
      return over;
    };
    const ordered = (bound?: Bound): Walk | null => {
      const gone = goneBuf, seen = seenBuf;
      gone.fill(0); seen.fill(0);
      // the check «can the walk still get back without this edge» asks, by definition, whether the edge is a bridge
      // of the remaining graph. Three savings that cannot move a draw (rnd() runs only for edges that pass, so equal
      // answers in equal order keep the walk the same, bit for bit):
      // - an edge with a remaining parallel twin is never a bridge: the twin is the way back (twins are frequent here,
      //   because the join walks and the matched paths duplicate edges on purpose);
      // - edges are only removed during a walk, and removing edges never reconnects: a «no» stays «no»;
      // - one visited array for all the checks of the walk (an epoch mark instead of a new array per check).
      const cnt = cntBuf; cnt.set(basePair);
      const failed = failedBuf; failed.fill(0);
      const reach = (from: number, target: number) => {
        epoch++;
        st.length = 0; st.push(from); vis[from] = epoch;
        while (st.length) { const x = st.pop()!; if (x === target) return true; for (let q = adOff[x], q1 = adOff[x + 1]; q < q1; q++) { const i = adList[q]; if (!gone[i]) { const e = used[i], y = e.u === x ? e.v : e.u; if (vis[y] !== epoch) (vis[y] = epoch), st.push(y); } } }
        return false;
      };
      const back: Item[] = [];
      let x = Eend;
      for (let n = 0; n < used.length; n++) {
        const q0 = adOff[x], q1 = adOff[x + 1];
        let nCand = 0, first = -1;
        for (let q = q0; q < q1; q++) { const i = adList[q]; if (!gone[i]) { nCand++; if (first < 0) first = i; } }
        if (!nCand) break;
        let pick = -1, pc = Infinity;
        for (let q = q0; q < q1; q++) {
          const i = adList[q];
          if (gone[i]) continue;
          const e = used[i], y = e.u === x ? e.v : e.u;
          if (nCand > 1 && (cnt[pairOf[i]] < 2 || e.u === e.v)) {
            if (failed[i]) continue;
            gone[i] = 1; const ok = reach(y, x); gone[i] = 0;
            if (!ok) { failed[i] = 1; continue; }
          }
          // forward, the edge goes y → x
          // a piece met again is a hidden pass (sewn later): it too may lie over other pieces already sewn
          const c = e.kind === "satin" && !seen[e.sid] ? 0 : overIfNow(e, y, seen);
          const cc = c + rnd() * 0.05;
          if (cc < pc) (pc = cc), (pick = i);
        }
        if (pick < 0) pick = first;
        gone[pick] = 1;
        cnt[pairOf[pick]]--;
        const e = used[pick], y = e.u === x ? e.v : e.u;
        if (e.kind === "satin") seen[e.sid] = 1;
        back.push(itemOf(e, y, x));
        x = y;
      }
      const route = back.reverse();
      fillLast(route);
      dropSpurs(route);
      const tJ = Date.now();
      const j = judge(route, bound);
      timing.judge = (timing.judge ?? 0) + Date.now() - tJ;
      return j && { route, ...j, start: x, extra: extraVisits(route) };
    };
    let best: Walk | null = null, bestTry = 0;
    // rev 2186: the order rule before all
    // rev 2221: the visits beyond `passes` right after it (0 for every walk without the limit)
    const worse = (a: Walk, b: Walk) => a.order > b.order || (a.order === b.order && (a.extra > b.extra || (a.extra === b.extra && (a.long.size > b.long.size || (a.long.size === b.long.size && a.under.size > b.under.size)))));
    for (let k = 0; k < (p.tries ?? TRIES_BASE); k++) {
      // a walk that cannot beat the best so far is not judged to the end (module s): it would not be kept anyway
      const bound: Bound = best ? { long: best.long.size, under: best.under.size, order: best.order } : undefined;
      // rev 2197 (defect 1): the Euler walks alternate their start between the two ends when the start is free (before,
      // `k % 2` inside the even tries was always 0: never from the other end)
      const fromE = eulerFromEnd(k, sFix === null && eFix === null) && Eend !== S;
      if (fromE) timing.eulerFromE = (timing.eulerFromE ?? 0) + 1;
      let r: Walk | null = k % 2 === 1 ? ordered(bound) : euler(fromE ? Eend : S, k > 1, bound);
      // rev 2186: a walk against the order rule, walked backward (the same edges, from its end): a fill met first at
      // the start is often sewn before the pieces on it then (no fixed start: the route may begin at either end)
      if (r && r.order && sFix === null && eFix === null) {
        const rev: Item[] = r.route.map((e) => ({ ...e, from: e.to, to: e.from, line: [...e.line].reverse() })).reverse();
        const end: number = r.route.length ? r.route[r.route.length - 1].to : r.start;
        fillLast(rev);
        const j = judge(rev, best ? { long: best.long.size, under: best.under.size, order: best.order } : undefined);
        const jr: Walk | null = j && { route: rev, ...j, start: end, extra: extraVisits(rev) };
        if (jr && worse(r, jr)) r = jr;
      }
      if (r && (!best || worse(best, r))) (best = r), (bestTry = k + 1);
      if (best && !best.order && !best.extra && !best.long.size && !best.under.size) break;
    }
    // the repair (rev 2000, the spur of GRAND's D: riordino.ts): a loop sewn before a move that lies too long over it,
    // moved later on the same edges, where the route passes one of its nodes again; the judge decides, the best so far
    // as its bound. Each order tried on copies of the items: the judge marks them (hidden, exit)
    if (best && best.long.size && REPAIR > 0) {
      const start = best.start;
      const out = repairWalk<Item, Walk>(best, REPAIR, (cand, b) => {
        const route = cand.map((e) => ({ ...e }));
        fillLast(route);
        const j = judge(route, { long: b.long.size, under: b.under.size, order: b.order });
        const w = j && { route, ...j, start, extra: extraVisits(route) };
        // rev 2221: a repair never adds visits beyond the limit
        return w && w.extra <= b.extra ? w : null;
      });
      timing.repaired = (timing.repaired ?? 0) + out.kept;
      // the marks the judge leaves on the pieces are the kept walk's own
      best = out.kept ? { ...out.walk, ...judge(out.walk.route)! } : best;
    }
    if (best!.start === Eend) [S, Eend] = [Eend, S];
    const route = best!.route, { long, under, sparse, order, orderKeys } = best!;
    // every move named by this walk's own judgement, whatever it was priced at
    for (const e of route) {
      if (e.kind === "satin" || e.kind === "trim" || e.kind === "same") continue;
      e.kind = long.has(e.key!) ? "overNo" : sparse.has(e.key!) ? "sparse" : !e.cov ? "sight" : under.has(e.key!) ? "overOk" : "covered";
    }
    const late = [...long, ...under];
    // rev 2093: the length sewn sparse; the rest of such a move in sight
    const sparseOf = (e: Item) => (e.sparse ?? []).reduce((t, x) => t + d2(x.a, x.b), 0);
    // rev 2122: the thread laid sparse as the engine sews it
    const sparseLaid = (e: Item) => e.sparseLen ?? sparseOf(e);
    // the model's numbers, in the criterion's order
    const sum = (a: Item[]) => a.reduce((s, e) => s + e.w, 0), by = (k: string) => route.filter((e) => e.kind === k);
    // rev 2166–2168: the sparse satin back over the 3D pieces that end where they began
    const backLen = route.reduce((t, e) => t + (e.kind === "satin" && !e.hidden && e.e.kind === "satin" && e.e.back ? e.e.back : 0), 0);
    const tot = {
      // rev 2186: the order rule's count only when broken (the candidates taken never break it, and stay as before)
      ...(order ? { order } : {}), ...(best!.extra ? { extra: best!.extra } : {}), late: late.length, trims: by("trim").filter((e) => !(e.e as Conn).spare).length + 1 + longWays(route).size, jumps: 0, overNo: by("overNo").length,
      sightLen: sum(by("sight")) + by("sparse").reduce((t, e) => t + Math.max(0, e.w - sparseOf(e)), 0), sparseLen: by("sparse").reduce((t, e) => t + sparseLaid(e), 0) + backLen,
      // rev 2300 a (the metro): an «overOk» move is in sight where its tries are not covered or covered only by what is
      // sewn before it (vis), over the sewing for the latter (vb); the rest of it covered
      overOkLen: by("overOk").reduce((t, e) => t + Math.min(e.vb ?? e.w, e.w), 0), coveredLen: sum(by("covered")) + by("overOk").reduce((t, e) => t + Math.max(0, e.w - (e.vis ?? e.w)), 0),
      hidden: sum(route.filter((e) => e.kind === "satin" && e.hidden)), sewn: sum(route.filter((e) => e.kind === "satin" && !e.hidden)),
    };
    // rev 2193–2194: a way along the thread's own line counts its stretches off the line in sight
    const onVis = by("covered").reduce((t, e) => t + Math.min((e.e as Conn).on?.vis ?? 0, e.w), 0);
    if (onVis > 0) (tot.sightLen += onVis), (tot.coveredLen -= onVis);
    // defect 3 (rev 2283): the stretches in sight of the moves covered but for them
    const partVis = by("covered").reduce((t, e) => t + ((e.e as Conn).on ? 0 : Math.min(e.vis ?? 0, e.w)), 0) + by("overOk").reduce((t, e) => t + Math.min(e.vis ?? e.w, e.w), 0);
    if (partVis > 0) (tot.sightLen += partVis), (tot.coveredLen -= partVis);
    const empty = tot.sightLen + tot.sparseLen + tot.overOkLen + tot.coveredLen + tot.hidden + sum(by("trim"));
    return { route, late, long: [...long], sparse: [...sparse], orderKeys: [...orderKeys], tot: { ...tot, empty }, S, E: Eend, bestTry };
  };

  // --- rounds: the late moves priced again as in sight, solved again; the best by the criterion kept ----
  const t2 = Date.now();
  const LATE = new Set<string>();
  type Round = ReturnType<typeof solve>;
  let best: Round | null = null;
  // a piece over the sewing longer than OVER is not allowed, a trim is (rev 1928): first the moves over, then the trims
  // rev 2093: the length sewn sparse after the length in sight (its price is between covered and in sight)
  const key = (r: Round) => [r.tot.order ?? 0, r.tot.extra ?? 0, r.tot.overNo, r.tot.trims, r.tot.jumps, r.tot.sightLen, r.tot.sparseLen, r.tot.empty];
  const better = (a: Round, b: Round) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 1e-9) return x[i] < y[i]; return false; };
  // each round priced only by the previous round's own judgement (Signor Poletti, after rev 1928: a move over the
  // sewing in one walk is not penalized in the walks after); a pricing seen before ends the rounds (they would repeat)
  // a pricing seen before is solved again all the same (the walks are drawn anew); the rounds end after STALL rounds
  // with no better walk
  const all: Round[] = [];
  let rounds = 0, still = 0;
  // for s (velocità): per round, the try its walk came from and its criterion; where the best was found
  const roundsLog: { round: number; try: number; key: number[]; best: boolean }[] = [];
  const lastLate = new Map<string, number>(), MEM = p.memory ?? 1, STALL = p.stall ?? STALL_BASE;
  const overEver = new Set<string>();
  for (let r = 0; r < (p.rounds ?? ROUNDS_BASE); r++) {
    const s = solve(LATE);
    all.push(s);
    rounds++;
    const isBest = !best || better(s, best);
    roundsLog.push({ round: r + 1, try: s.bestTry, key: key(s).map((x) => Math.round(x * 100) / 100), best: isBest });
    if (isBest) (best = s), (still = 0), (timing.bestRound = r + 1), (timing.bestTry = s.bestTry), (timing.entryLost = (s as { lostEntry?: Set<string> }).lostEntry?.size ?? 0);
    else if (++still >= STALL) break;
    p.roundsDone?.(Math.max((r + 1) / (p.rounds ?? ROUNDS_BASE), still / STALL));
    if (!s.late.length && !s.sparse.length && !s.orderKeys.length) break;
    for (const k of s.late) lastLate.set(k, r);
    for (const k of s.long) lastLate.set(`l:${k}`, r);
    for (const k of s.sparse) lastLate.set(`r:${k}`, r);
    for (const k of s.orderKeys) lastLate.set(`o:${k}`, r);
    for (const e of s.route) if (e.kind === "overNo") overEver.add(`l:${e.key!}`);
    LATE.clear();
    // rev 2186: the order rule's prices stay for every round after (a broken order is never wanted back)
    for (const [k, at] of lastLate) if (r - at < MEM || k.startsWith("o:")) LATE.add(k);
    for (const k of overEver) LATE.add(k);
  }
  timing.rounds = rounds;
  timing.solve = Date.now() - t2;
  timing.total = Date.now() - t0;
  // PR 5 (contract rev 2164–2165 point 4; Architect 15/12): a fill left by a move (not a trim) ends where that move
  // crosses its outline, not FILL_SE inside: the engine ends its last row on the border and goes on from there (before,
  // a stitch back to E, 0.3 mm inside, and the move out again over it: t03 0.31 + 0.30 mm on the fill)
  const crossOut = (L: readonly Vec2[], rings: Vec2[][]): { at: Vec2; k: number } | null => {
    if (L.length < 2 || !insideRings(L[0], rings)) return null;
    for (let k = 1; k < L.length; k++) {
      const a = L[k - 1], c = L[k];
      let best = Infinity;
      for (const r of rings) for (let j = 0; j < r.length; j++) {
        const p = r[j], q = r[(j + 1) % r.length];
        const dx = c[0] - a[0], dy = c[1] - a[1], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / den, u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / den;
        if (t > 1e-9 && t <= 1 && u >= 0 && u <= 1 && t < best) best = t;
      }
      if (best < Infinity) return { at: [a[0] + (c[0] - a[0]) * best, a[1] + (c[1] - a[1]) * best], k };
    }
    return null;
  };
  let dumped = false, dumpedRt = false;
  const dumpCall = ((globalThis as any).__d3call = ((globalThis as any).__d3call ?? 0) + 1), dumpThread = `${(satins[0] ?? p.fills?.[0] ?? p.lines?.[0])?.thread}#${dumpCall}`;
  const pack = (b: Round): StradaACandidate => {
    // diagnosis rev 2298: what covers each probe point, as the judge reads it
    const PR = (globalThis as any).process?.env?.D3PROBE;
    if (PR && candidates.length === 0) { const fs = (globalThis as any).process.getBuiltinModule("node:fs"); const qs = JSON.parse(fs.readFileSync(PR, "utf8")) as Vec2[]; fs.appendFileSync(PR + ".out", "\n" + JSON.stringify({ thread: dumpThread, pts: qs.map((q) => { const hit: unknown[] = []; for (const i of satAt(q)) { const sa = sat[i]; const inBB = q[0] >= sa.bb[0] && q[0] <= sa.bb[2] && q[1] >= sa.bb[1] && q[1] <= sa.bb[3]; if (!inBB) continue; const byTri = sa.tri ? sa.tri(q) : null, byPoly = sa.rings ? deepIn(q, sa.rings, FILL_MARGIN) : inside(q, sa.poly); if (!(sa.tri ? byTri : byPoly)) continue; hit.push({ id: sa.id, fill: !!sa.rings, tri: !!sa.tri, poly: byPoly, real: sa.rings ? null : piecesAt(q, i), near: sa.rings ? null : segNearIn(q, i) }); } return { q, hit, later: later.length ? !!laterAt(q) : false }; }) })); }
    if ((globalThis as any).process?.env?.D3RT && !dumpedRt) { dumpedRt = true; const fs = (globalThis as any).process.getBuiltinModule("node:fs"); fs.writeFileSync((globalThis as any).process.env.D3RT, JSON.stringify(b.route.map((e) => ({ kind: e.kind, key: e.key, col: e.col, sid: e.sid, hidden: e.hidden, from: e.from, to: e.to, a: e.line[0], b: e.line[e.line.length - 1], real: e.real })))); }
    if ((globalThis as any).process?.env?.D3MOVES) { dumped = true; const fs = (globalThis as any).process.getBuiltinModule("node:fs"); const jj = judge(b.route)!; const kj = (e: Item) => jj.long.has(e.key!) ? "overNo" : jj.sparse.has(e.key!) ? "sparse" : !e.cov ? "sight" : jj.under.has(e.key!) ? "overOk" : "covered"; fs.appendFileSync((globalThis as any).process.env.D3MOVES, "\n" + JSON.stringify({ thread: dumpThread, cand: candidates.length, moves: b.route.filter((e) => e.kind !== "satin").map((e) => {
      const l = e.real ?? e.line; let why: unknown = null;
      for (let i = 1; i < l.length && !why; i++) { const m = Math.max(5, Math.ceil(d2(l[i - 1], l[i]) / BAND_STEP)); for (let j = 0; j < m; j++) { const t = (j + 0.5) / m, q: Vec2 = [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]; if (!covers(q, q, [0])) { let dm = Infinity; for (const s of sat) { if (s.rings) continue; const P = s.poly; for (let k = 0; k < P.length; k++) dm = Math.min(dm, d2(onSeg(q, P[k], P[(k + 1) % P.length]), q)); } why = { seg: i, t: +t.toFixed(3), q, edge: +dm.toFixed(3), fromStart: +(d2(q, l[0])).toFixed(2), toEnd: +(d2(q, l[l.length - 1])).toFixed(2) }; break; } } }
      let unc = 0, tot = 0; for (let i = 1; i < l.length; i++) { const L = d2(l[i - 1], l[i]), m = Math.max(5, Math.ceil(L / BAND_STEP)); for (let j = 0; j < m; j++) { const t = (j + 0.5) / m, q: Vec2 = [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]; tot += L / m; if (!covers(q, q, [0])) unc += L / m; } }
      const geo: string[] = []; for (let i = 1; i < l.length; i++) { const L = d2(l[i - 1], l[i]), m = Math.max(5, Math.ceil(L / 0.1)); for (let j = 0; j < m; j++) { const t = (j + 0.5) / m, q: Vec2 = [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]; geo.push(covers(q, q, [0]) ? "c" : "."); } }
      return { jp: (e as any).jp ?? null, kj: e.kind === "trim" || e.kind === "same" ? e.kind : kj(e), sparseSegs: e.sparse ?? null, jl: (e as any).jl ?? null, ecov: !!e.cov, evis: e.vis ?? 0, geo: geo.join(" "), kind: e.kind, key: e.key, w: e.w, from: e.from, to: e.to, line: e.line, real: e.real, cov: !!e.cov, band: !!bandVis(l).cov, vis: bandVis(l).vis, why, unc, tot };
    }) })); }
    if ((globalThis as any).process?.env?.D3GAP && ends.size) {
      const out: [number, string][] = [];
      let row: [Vec2, Vec2] | null = null, lastCol = ""; const sewn = new Set<string>();
      b.route.forEach((e, t) => {
        if (e.kind === "satin" && e.e.kind === "satin" && !e.e.fill && !e.e.line) {
          const entry = ends.get(endKey(e.e.sid, e.from === e.e.u ? 0 : 1, sewn.has(e.col!) ? "none" : "column"))?.entry;
          const prev = b.route[t - 1];
          if (row && entry && prev && prev.kind === "satin" && lastCol !== e.col) { const dd = d2(onSeg(entry, row[0], row[1]), entry); out.push([dd, `SAT ${lastCol.slice(-6)}>${e.col!.slice(-6)} node ${e.from} ${JSON.stringify(nodes[e.from].p.map((v) => +v.toFixed(2)))} row ${JSON.stringify(row.map((q) => q.map((v) => +v.toFixed(2))))} entry ${JSON.stringify(entry.map((v) => +v.toFixed(2)))} hidden ${!!e.hidden}`]); }
          if (!e.hidden) sewn.add(e.col!);
          row = ends.get(endKey(e.e.sid, e.from === e.e.u ? 0 : 1, "none"))?.row ?? null; lastCol = e.col!; return;
        }
        const nx = b.route[t + 1];
        const entry = nx && nx.kind === "satin" && nx.e.kind === "satin" ? ends.get(endKey(nx.e.sid, nx.from === nx.e.u ? 0 : 1, sewn.has(nx.col!) ? "none" : "column"))?.entry : undefined;
        if (row && entry) { const real = d2(onSeg(entry, row[0], row[1]), entry); if (real - e.w > 0.3) out.push([real - e.w, `MOVE ${e.kind} ${e.key} model ${e.w.toFixed(2)} real ${real.toFixed(2)} ${lastCol.slice(-6)}>${nx.col?.slice(-6)} row ${JSON.stringify(row.map((q) => q.map((v) => +v.toFixed(2))))} entry ${JSON.stringify(entry.map((v) => +v.toFixed(2)))}`]); }
        row = null; lastCol = "";
      });
      const W8 = ((globalThis as any).process.env.D3ROUTE ?? "").split(",").filter(Boolean).map(Number);
      b.route.forEach((e, t) => { if (W8.includes(e.from) || W8.includes(e.to)) for (const k of [t - 1, t, t + 1]) { const x = b.route[k]; if (x) console.error("R", k, x.kind, x.key, x.col?.slice(-6), x.from, x.to, x.w.toFixed(2), !!x.hidden, JSON.stringify(x.line.map((q) => q.map((v) => +v.toFixed(2)))), JSON.stringify(x.real?.map((q) => q.map((v) => +v.toFixed(2))))); } });
      out.sort((x, y) => y[0] - x[0]);
      console.error(`GAP ${out.length} sum ${out.reduce((s, x) => s + x[0], 0).toFixed(1)}\n` + out.slice(0, 25).map((x) => `${x[0].toFixed(2)} ${x[1]}`).join("\n"));
    }
    const cut = longWays(b.route);
    // the moves that leave a fill: their start moved onto the fill's outline (the fill's E with it)
    const leave = new Map<number, Vec2[]>();
    b.route.forEach((e, i) => {
      const se = e.e;
      if (se.kind !== "satin" || !se.fill || se.ring) return;
      const nx = b.route[i + 1], f = hubs.find((x) => x.sid === se.sid);
      if (!nx || !f || nx.kind === "satin" || nx.kind === "trim" || cut.has(i + 1) || nx.from !== f.h) return;
      const x = crossOut(nx.line, f.rings);
      if (x && d2(x.at, nx.line[0]) > 1e-6) leave.set(i + 1, [x.at, ...nx.line.slice(x.k)]);
    });
    const lineOf = (j: number) => leave.get(j) ?? b.route[j].line;
    const out: RouteItem[] = b.route.flatMap((e, i): RouteItem[] => {
      if (e.e.kind === "satin" && e.e.ring) {
        // the ring, sewn whole: the route arrives at vertex S and leaves from vertex E; it opens at E (the way S → E
        // along its line first, hidden under it)
        const prev = b.route[i - 1], next = b.route[i + 1], r = ringOfSid.get(e.e.sid)!;
        const S = prev && prev.to === r.h ? prev.line[prev.line.length - 1] : next && next.from === r.h ? next.line[0] : r.ring[0];
        const E = next && next.from === r.h ? next.line[0] : S;
        // rev 2095–2096: alongLines off and the way S → E longer than TRIM: a trim to E, the ring from there
        if (cut.has(i)) return [{ kind: "trim", line: [S, E], w: d2(S, E) }, { kind: "line", id: e.col, line: [E], w: e.w }];
        return [{ kind: "line", id: e.col, line: arc(r, S, E), w: e.w }];
      }
      if (e.e.kind !== "satin" && ringOfHub.has(e.to)) {
        // by a ring's hub and straight out again (the ring sewn at another pass): the move, then the way along its line
        const nx = b.route[i + 1], r = ringOfHub.get(e.to)!, me: RouteItem = { kind: (e.kind === "covered" ? "covered" : e.kind === "trim" ? "trim" : "sight") as RouteItem["kind"], line: e.line, w: e.w };
        if (nx && nx.kind !== "satin" && nx.from === r.h) {
          const l = arc(r, e.line[e.line.length - 1], nx.line[0]);
          if (cut.has(i)) return [me, { kind: "trim", line: [l[0], l[l.length - 1]], w: d2(l[0], l[l.length - 1]) }];
          return plen(l) > 1e-6 ? [me, { kind: "satin", hidden: true, line: l, w: plen(l) }] : [me];
        }
      }
      if (e.e.kind === "satin" && e.e.line && !e.hidden) return [{ kind: "line", id: e.col, line: e.line, w: e.w, ...(e.e.piece && e.e.back ? { back: true } : {}) }];
      if (e.kind === "sparse" && e.sparse?.length) {
        // rev 2093: the move cut where it runs sparse over a column: straight in sight up to the column, sparse over it
        // (from where the judge read it entering to where it leaves), straight on
        const L = e.line, cum = [0];
        for (let k = 1; k < L.length; k++) cum.push(cum[k - 1] + d2(L[k - 1], L[k]));
        const sOf = (q: Vec2) => { let bd = Infinity, bs = 0; for (let k = 1; k < L.length; k++) { const a = L[k - 1], c = L[k], dx = c[0] - a[0], dy = c[1] - a[1], L2 = dx * dx + dy * dy, u = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)) : 0, dd = d2(q, [a[0] + u * dx, a[1] + u * dy]); if (dd < bd) (bd = dd), (bs = cum[k - 1] + u * Math.sqrt(L2)); } return bs; };
        const sub = (s0: number, s1: number): Vec2[] => [pointAt(L, s0), ...L.filter((_, k) => cum[k] > s0 + 1e-9 && cum[k] < s1 - 1e-9), pointAt(L, s1)];
        const out: RouteItem[] = [];
        let at = 0;
        for (const x of e.sparse) {
          const s0 = Math.max(at, sOf(x.a)), s1 = Math.max(s0, sOf(x.b));
          if (s0 - at > 1e-6) out.push({ kind: "sight", hidden: false, line: sub(at, s0), w: s0 - at, ...(out.length ? {} : { exit: e.exit }) });
          out.push({ kind: "sparse", id: x.col, line: [x.a, x.b], w: d2(x.a, x.b) });
          at = s1;
        }
        if (cum[cum.length - 1] - at > 1e-6) out.push({ kind: "sight", hidden: false, line: sub(at, cum[cum.length - 1]), w: cum[cum.length - 1] - at });
        return out;
      }
      if (cut.has(i)) return [{ kind: "trim", line: [e.line[0], e.line[e.line.length - 1]], w: e.w }];
      // rev 2202: a line walked hidden (from one end to the other, the line sewn after) is a way along its own line too:
      // in its holes (Object.along); a plain passage there leaves stitches off the line where it bends (c06)
      // rev 2166–2168: under a 3D piece sewn after, a plain passage (hidden under its layers), not in holes
      if (e.e.kind === "satin" && e.e.line && !e.e.piece && e.hidden && e.line.length >= 2 && plen(e.line) > 1e-6)
        return [{ kind: "covered", hidden: false, line: e.line, w: e.w, along: { line: e.col!, from: e.line[0], to: e.line[e.line.length - 1] } }];
      const on = e.e.kind !== "satin" && e.kind === "covered" ? (e.e as Conn).on : undefined;
      if (on) {
        // rev 2193–2194 (case 20): a way along the thread's own line, the line sewn after it or before it (rev 2202): in sight to the line, in the
        // line's holes along it (Object.along: the engine sews it there), in sight from the line on
        const L = e.line, idx = (q: Vec2) => L.reduce((m, x, k) => (d2(x, q) < d2(L[m], q) ? k : m), 0);
        const [a, z] = [idx(on.from), idx(on.to)].sort((x, y) => x - y);
        const part = (s: number, t: number): RouteItem[] => {
          const l = L.slice(s, t + 1);
          return t > s && plen(l) > 1e-6 ? [{ kind: "sight", hidden: false, line: l, w: plen(l), ...(s === 0 ? { exit: e.exit } : {}) }] : [];
        };
        if (z > a) {
          const l = L.slice(a, z + 1);
          return [...part(0, a), { kind: "covered", hidden: false, line: l, w: plen(l), along: { line: on.line, from: l[0], to: l[l.length - 1] }, ...(a === 0 ? { exit: e.exit } : {}) }, ...part(z, L.length - 1)];
        }
      }
      return [((): RouteItem => {
      if (e.e.kind === "satin" && e.e.fill) {
        // the fill, sewn whole: entering where the move before ends, leaving where the move after starts; no S (E) of
        // ours after (before) a trim or at the design's ends (PERCORSI-DI-CUCITURA §4): the engine's own there
        const prev = b.route[i - 1], next = b.route[i + 1];
        const S = prev ? prev.line[prev.line.length - 1] : next ? lineOf(i + 1)[0] : e.line[0];
        const E = next ? lineOf(i + 1)[0] : S;
        return { kind: "fill", id: e.col, line: [S, E], free: [!prev || prev.kind === "trim", !next || next.kind === "trim"], w: 0 };
      }
      return {
        kind: (e.kind === "satin" ? "satin" : e.kind === "covered" ? "covered" : e.kind === "trim" ? "trim" : "sight") as RouteItem["kind"],
        hidden: !!e.hidden, line: !leave.has(i) && e.real ? e.real : lineOf(i), w: leave.has(i) ? plen(lineOf(i)) : e.w, exit: e.exit,
        // defect 3 (rev 2261): the line from the engine's real exit to its real entry, written as it is
        ...(!leave.has(i) && e.real ? { onRow: true } : {}),
        // rev 2219: whole pieces name their column (m reads the order by it)
        ...(p.whole && e.e.kind === "satin" ? { id: e.col } : {}),
      };
      })()];
    });
    // the moves between pieces with the model's own kind (trim, sight, covered, overOk, overNo, same), for the report
    const moves = b.route.filter((e) => e.kind !== "satin" && e.w > 1e-6).map((e) => ({ kind: e.kind, w: e.w, a: e.line[0], b: e.line[e.line.length - 1] }));
    const corners = b.route.filter((e) => e.kind !== "satin" && e.key !== undefined && cornerOf.has(e.key)).map((e) => ({ id: cornerOf.get(e.key!)!, line: e.line }));
    // a route starting or ending on a fill's hub starts or ends where the fill does (the hub is no place)
    const S = isHub(b.S) && out.length ? out[0].line[0] : nodes[b.S].p, E = isHub(b.E) && out.length ? out[out.length - 1].line[out[out.length - 1].line.length - 1] : nodes[b.E].p;
    return { route: { S, E, route: out, tot: b.tot }, tot: b.tot, moves, corners };
  };
  // the best walks of the rounds, different, best first: for the check on the real plan (optimizeDesignA)
  const sig = (r: Round) => r.route.map((e) => (e.kind === "satin" ? `s${e.sid}${e.hidden ? "h" : ""}` : e.key)).join(" ");
  // rev 2186: a walk against the order rule is not accepted; none without: no route (the objects stay as drawn)
  const ranked = [best!, ...all.filter((r) => r !== best).sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0))].filter((r) => !r.tot.order);
  if (!ranked.length) { timing.orderRefused = 1; return null; }
  const seenSig = new Set<string>(), candidates: StradaACandidate[] = [];
  for (const r of ranked) { if (candidates.length >= (p.candidates ?? 1)) break; const k = sig(r); if (seenSig.has(k)) continue; seenSig.add(k); candidates.push(pack(r)); }
  return { ...candidates[0], timing, nodes: N, candidates, roundsLog, d3call: dumpCall } as StradaAResult;
}

/** PR 4: a manual stitch of one path (its nodes the needle points, contract rev 2164–2165 point 4). */
export const isManualLine = (o: DesignObject): boolean => (o.stitch.type as string) === "manual" && o.paths.length === 1 && o.paths[0].nodes.length >= 2;
/** A line as the engine sews it: a manual one open, through its nodes only (no handles); any other as it is. */
/** Rev 2166–2168: a layered 3D piece the route sews whole (two rails, sewn from one head). */
export const isPiece3d = (o: DesignObject): boolean => (o.stitch.type as string) === "layered3d" && o.paths.length === 2;

export const asLine = (o: DesignObject): DesignObject =>
  isManualLine(o) ? { ...o, paths: [{ ...o.paths[0], closed: false, nodes: o.paths[0].nodes.map((n) => ({ p: n.p })) }] } : o;

// --- the design: one route per thread, made visits and passages (stage 1: enough to try it from the command) ----


export interface DesignA {
  doc: StitchDocument;
  /** Per thread: the model's numbers, the phases' times (ms) and the map's size. */
  threads: { thread: string; columns: number; fills?: number; nodes: number; tot: Record<string, number>; timing: Record<string, number>; moves: { kind: string; w: number; a: Vec2; b: Vec2 }[]; roundsLog?: StradaAResult["roundsLog"] }[];
  /** Outside the route (for s): the engine's centres, the visits made (translate + asStretches), each candidate's plan and measure; count and ms. */
  outside: Record<"satinCentre" | "stretches" | "plan" | "measure" | "ends", { n: number; ms: number }>;
  /** Calls to the engine (satinCentre, one per column cut into visits; plus one plan per check of the corners). */
  engineCalls: number;
  /** The corner contacts (m's «corner» joints): used and covered on the real plan, and forbidden after a check. */
  corners: { used: string[]; banned: string[]; checks: number };
  /** The whole calculation, ms. */
  ms: number;
}

/** Where an object's sewing ends, as drawn: its E, a visit's span end, else its last path's last node. */
function endOf(o: DesignObject): Vec2 | undefined {
  const x = o as DesignObject & { end?: Vec2; span?: { to?: Vec2 } };
  if (x.end) return x.end;
  if (x.span?.to) return x.span.to;
  const n = o.paths[o.paths.length - 1]?.nodes;
  return n && n.length ? (n[n.length - 1].p as Vec2) : undefined;
}

/**
 * Rev 2187-2188: the objects of a thread with each «Dividi e dirigi» group's parts standing apart moved after the rest
 * of the group, each as [its contour underlay, its pieces in the design's order]; everything else as it is.
 */
export function byParts(doc: StitchDocument, objects: DesignObject[], partUnderlays: ReadonlySet<string>): DesignObject[] {
  if (!partUnderlays.size) return objects;
  let out = objects;
  for (const g of doc.nova?.splitGroups ?? []) {
    const gg = groupGraph(doc, g.id);
    const pus = (gg?.partUnderlays ?? []).filter((u) => u.part >= 0 && out.some((o) => o.id === u.id));
    if (!gg || !pus.length) continue;
    const blocks = pus.map((u) => {
      const ids = new Set(gg.parts[u.part] ?? []);
      return [out.find((o) => o.id === u.id)!, ...out.filter((o) => ids.has(o.id))];
    });
    const moved = new Set(blocks.flat().map((o) => o.id));
    const ids = new Set(groupIds(g));
    const rest = out.filter((o) => !moved.has(o.id));
    const last = rest.reduce((k, o, i) => (ids.has(o.id) ? i : k), -1);
    out = [...rest.slice(0, last + 1), ...blocks.flat(), ...rest.slice(last + 1)];
  }
  return out;
}

/**
 * The whole design on strada A. `centreOf`: the engine's centre of a column (module 0's satinCentre), so the visits
 * end between two rows; without it, where the route says. Kept as they are: the groups' contour underlays (first),
 * and objects that are neither satin columns nor connections the optimizer makes again (after the underlays).
 */
export function optimizeDesignA(
  doc: StitchDocument,
  opts: StradaAParams & {
    centreOf?: (docJson: string, id: string) => EngineCentre | null;
    /** The engine's plan of a design: with it, the corner contacts are tried and kept only where covered. */
    planOf?: (doc: StitchDocument) => PlanData;
    /** Rev 2222 (m's «fratello minore»): the columns' real cover (StradaAParams.cover) from the engine's plan of the
     *  design as given, planned once (needs planOf). Absent or false: the rails, as «Ottimizza disegno». */
    realCover?: boolean;
    /** Rev 2222 (m's «fratello minore»): a column's free end (touching no other column) on the centre at the engine's
     *  first (last) row, not at the centre line's end: the moves reach the column where the engine sews (at a pointed
     *  end the rows start inside, and the thread to the tip was in sight). The visits still sew the column whole (the
     *  engine's own end, rowSnap). Needs centreOf. Absent or false: as «Ottimizza disegno». */
    rowEnds?: boolean;
  } = {},
): DesignA {
  const t0 = Date.now();
  // the design's values (rev 1987, 1989): over the sewing allowed up to thresholds.overMax, the margin under fills
  // (fillMargin, strada A's prudence); a design without them: 1 and 1, as before. Given here, they win (tests, the bench)
  // rev 1999: «Cucitura dritta fino a» of the design (machine.sewThrough; none: 3 mm, the machine's default)
  opts = { ...opts, over: opts.over ?? overMaxOf(doc), fillMargin: opts.fillMargin ?? paramsOf(doc).fillMargin, sewThrough: opts.sewThrough ?? machineOf(doc).sewThrough };
  const limits = { overMax: opts.over, sewThrough: opts.sewThrough };
  // m's corner contacts (08/12, Signor Poletti): a way through only where the measure on the real plan gives the
  // passage covered. Without the engine's plan, never; with it, the route is made, planned and measured, the corners
  // in sight forbidden and the route made again (a few times at most)
  const banned = new Set<string>();
  let calls = 0, checks = 0;
  // rev 2209: the progress for module 0's window (one sender: the whole share never goes back, the corner checks too)
  const send = progressSender(opts.onProgress);
  send("read", 0);
  for (;;) {
    // after three checks still some corner in sight: no corner contact at all
    const r = designOnce(doc, { ...opts, send }, opts.planOf && checks < 3 ? banned : null);
    calls += r.engineCalls;
    if (!opts.planOf || !r.used.length || checks >= 3) {
      return { doc: r.doc, threads: r.threads, engineCalls: calls, ms: Date.now() - t0, outside: r.outside, corners: { used: r.used.map((c) => c.id), banned: [...banned], checks } };
    }
    checks++;
    calls++;
    const m = measurePlan(r.doc.objects, opts.planOf(r.doc), limits);
    const shown = r.used.filter((c) => inSight(m, c.line) > FILO + 1e-9).map((c) => c.id);
    if (!shown.length) return { doc: r.doc, threads: r.threads, engineCalls: calls, ms: Date.now() - t0, outside: r.outside, corners: { used: r.used.map((c) => c.id), banned: [...banned], checks } };
    for (const id of shown) banned.add(id);
  }
}

/** Rev 2224: a trim of a route's objects but the last: the column before and after it, where the thread is cut and
 *  where it goes on (the visits: `visitOf` and `span`). */
export interface RouteTrim { from: string; to: string; a: Vec2; b: Vec2 }
export function routeTrims(objects: readonly DesignObject[]): RouteTrim[] {
  const out: RouteTrim[] = [];
  const visit = (o: DesignObject) => !!o.visitOf && !!o.span;
  let col: string | null = null;
  const lastPt = (o: DesignObject): Vec2 => (visit(o) ? (o.span!.to as Vec2) : (o.paths[o.paths.length - 1].nodes.at(-1)!.p as Vec2));
  objects.forEach((o, k) => {
    if (visit(o)) col = o.visitOf!;
    if (k === objects.length - 1 || o.link === "join") return;
    const next = objects.slice(k + 1).find(visit), n = objects[k + 1];
    out.push({ from: col ?? "", to: next?.visitOf ?? "", a: lastPt(o), b: (visit(n) ? n.span!.from : n.paths[0].nodes[0].p) as Vec2 });
  });
  return out;
}

/** Rev 2222: an end this far (mm) from every other column's outline is free (rowEnded). */
const FREE_END = 0.3;
/** Rev 2222: each satin's top stitches on `plan` (underlay, travel and commands left out). */
export function topStitches(objects: readonly DesignObject[], plan: PlanData): Map<string, Vec2[]> {
  const top = new Map<string, Vec2[]>();
  for (let i = 0; i < plan.flags.length; i++) {
    if (plan.flags[i] & (FLAG.COMMANDS | FLAG.UNDERLAY | FLAG.TRAVEL)) continue;
    const o = objects[plan.objects[i]];
    if (o?.stitch.type !== "satin") continue;
    (top.get(o.id) ?? top.set(o.id, []).get(o.id)!).push([plan.coords[2 * i], plan.coords[2 * i + 1]]);
  }
  return top;
}

/** Rev 2222: the centres with each free end (FREE_END from every other column) cut where the engine really sews the
 *  column from (to): the nearest and the farthest of its top stitches along the centre (optimizeDesignA's rowEnds; the
 *  engine's rows at a pointed end have no width there, and the needle does not go). */
function rowEnded(base: Centres, top: Map<string, Vec2[]>, objects: readonly DesignObject[]): Centres {
  const outlines = objects.flatMap((o) => { if (o.stitch.type !== "satin") return []; const r = rails(o); return r ? [{ id: o.id, ring: [...r[0], ...[...r[1]].reverse(), r[0][0]] }] : []; });
  const cache = new Map<string, Vec2[] | null>();
  // where q falls along c (mm from c[0])
  const along = (c: Vec2[], q: Vec2) => {
    let at = 0, best = 0, bd = Infinity;
    for (let i = 1; i < c.length; i++) { const r = proj(q, [c[i - 1], c[i]]), dd = d2(r, q); if (dd < bd) (bd = dd), (best = at + d2(c[i - 1], r)); at += d2(c[i - 1], c[i]); }
    return best;
  };
  // c between s0 and s1 (mm from c[0])
  const between = (c: Vec2[], s0: number, s1: number): Vec2[] => {
    const out: Vec2[] = [pointAt(c, s0)];
    let at = 0;
    for (let i = 1; i < c.length; i++) { at += d2(c[i - 1], c[i]); if (at > s0 + 1e-9 && at < s1 - 1e-9) out.push(c[i]); }
    out.push(pointAt(c, s1));
    return out;
  };
  const f = ((o: DesignObject) => {
    if (cache.has(o.id)) return cache.get(o.id)!;
    let c = base(o);
    const st = c ? top.get(o.id) : undefined;
    if (c && st && st.length >= 4) {
      const L = plen(c);
      let lo = Infinity, hi = -Infinity;
      for (const q of st) { const s = along(c, q); lo = Math.min(lo, s); hi = Math.max(hi, s); }
      const free = (q: Vec2) => outlines.every((x) => x.id === o.id || plDist([q], x.ring) > FREE_END);
      const s0 = free(c[0]) && lo > 0.05 ? lo : 0, s1 = free(c[c.length - 1]) && hi < L - 0.05 ? hi : L;
      // only a trim of the ends: the column keeps most of its length
      if ((s0 > 0 || s1 < L) && s1 - s0 > Math.max(0.5, L / 2)) c = between(c, s0, s1);
    }
    cache.set(o.id, c);
    return c;
  }) as Centres;
  if (base.engine) f.engine = base.engine;
  return f;
}

/**
 * Rev 2222: what each satin of `objects` really covers on `plan` (the engine's plan of them): the triangles between three
 * consecutive top stitches, as the metro's «trifilo» (underlay, travel and commands left out).
 */
export function realCovers(objects: readonly DesignObject[], plan: PlanData): Record<string, (q: Vec2) => boolean> {
  // rev 2300 a (rev 2275: one definition, the metro's): the metro's own shapes (planMeasure coverTests), not a copy
  return coverTests(objects, plan);
}

/**
 * Defect 3 (rev 2283 point 3): the shape of each satin, 3D piece and fill as it is sewn, with b's definition
 * (decisioni.tsv test:SEWN_SHAPE_0_3, rev 2280): the triangles between three needle points of the object that are
 * really consecutive in the plan (commands, underlay, engine travel and the join stitches between two objects left
 * out, and each of them breaks the run, so no triangle spans the gap); a run of 1 or 2 points is a degenerate
 * triangle. The thread around them (FILO + SEWN_TOLL) is added by trifiloTest. Optimizer passages are no shape.
 */
export function sewnShapes(objects: readonly DesignObject[], plan: PlanData & { links?: readonly { kind: string; from: number; to: number; start: number[]; end: number[] }[] }): Record<string, [Vec2, Vec2, Vec2][]> {
  const n = plan.flags.length, CMD = FLAG.COMMANDS;
  const X = (i: number) => plan.coords[2 * i], Y = (i: number) => plan.coords[2 * i + 1];
  // the join stitches between two objects (rev 2066 A, as planMeasure and b): no shape
  const joinPt = new Uint8Array(n);
  let pos = 1;
  for (const l of plan.links ?? []) {
    if (l.kind !== "sew" || l.from === l.to) continue;
    let i = pos;
    for (; i < n; i++) { if (plan.flags[i] & CMD || plan.objects[i] !== l.to) continue; let h = i - 1; while (h >= 0 && plan.flags[h] & CMD) h--; if (h >= 0 && plan.objects[h] === l.from) break; }
    if (i >= n) continue;
    pos = i + 1;
    const a: Vec2 = [l.start[0], l.start[1]], b: Vec2 = [l.end[0], l.end[1]];
    if (d2(a, b) < 1e-6) continue;
    for (let h = i - 1; h >= 0 && !(plan.flags[h] & CMD); h--) { const q: Vec2 = [X(h), Y(h)]; if (segDist(q, a, b) > SEWN_JOIN_TOL || d2(q, a) <= SEWN_JOIN_TOL || d2(q, b) <= SEWN_JOIN_TOL) break; joinPt[h] = 1; }
  }
  const runs = new Map<number, Vec2[][]>();
  let cur: Vec2[] | null = null, curK = -1;
  for (let i = 0; i < n; i++) {
    const k = plan.objects[i];
    if (plan.flags[i] & (CMD | FLAG.UNDERLAY | FLAG.TRAVEL) || joinPt[i]) { cur = null; continue; }
    if (!cur || curK !== k) { cur = []; curK = k; (runs.get(k) ?? runs.set(k, []).get(k)!).push(cur); }
    cur.push([X(i), Y(i)]);
  }
  const out: Record<string, [Vec2, Vec2, Vec2][]> = {};
  for (const [k, rs] of runs) {
    const o = objects[k];
    if (!o || /-rp\d+$/.test(o.id)) continue;
    const t = o.stitch.type as string;
    if (t !== "satin" && t !== "layered3d" && t !== "fill") continue;
    const tris: [Vec2, Vec2, Vec2][] = [];
    for (const r of rs) {
      if (r.length === 1) tris.push([r[0], r[0], r[0]]);
      else if (r.length === 2) tris.push([r[0], r[1], r[1]]);
      for (let j = 0; j + 2 < r.length; j++) tris.push([r[j], r[j + 1], r[j + 2]]);
    }
    (out[o.id] ??= []).push(...tris);
  }
  return out;
}

/** How much of `line` the real plan shows (mm): its stretches in sight that lie along the line, within 0.1 mm. */
function inSight(m: PlanMeasure, line: Vec2[]): number {
  const near = (q: Vec2) => line.some((a, i) => i > 0 && segDist(q, line[i - 1], a) <= 0.1) || (line.length === 1 && d2(q, line[0]) <= 0.1);
  let len = 0;
  for (const s of m.segments) {
    if (!s.sight) continue;
    const L = d2(s.a, s.b), n = Math.max(1, Math.ceil(L / 0.01));
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      if (near([s.a[0] + (s.b[0] - s.a[0]) * u, s.a[1] + (s.b[1] - s.a[1]) * u])) len += L / n;
    }
  }
  return len;
}

function segDist(q: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
}

/** One route of the whole design; `banned`: the corner contacts forbidden (null: no corner contact at all). */
function designOnce(
  doc: StitchDocument,
  opts: StradaAParams & { centreOf?: (docJson: string, id: string) => EngineCentre | null; planOf?: (doc: StitchDocument) => PlanData; send?: ProgressSend; realCover?: boolean; rowEnds?: boolean },
  banned: Set<string> | null,
): { doc: StitchDocument; threads: DesignA["threads"]; engineCalls: number; used: { id: string; line: Vec2[] }[]; outside: DesignA["outside"] } {
  const { links, underlays, partUnderlays } = linksOf(doc);
  const threads: string[] = [];
  for (const o of doc.objects) if (o.visible !== false && !threads.includes(o.thread)) threads.push(o.thread);
  let engineCalls = 0;
  const docJson = opts.centreOf ? JSON.stringify(doc) : "";
  const outside: DesignA["outside"] = { satinCentre: { n: 0, ms: 0 }, stretches: { n: 0, ms: 0 }, plan: { n: 0, ms: 0 }, measure: { n: 0, ms: 0 }, ends: { n: 0, ms: 0 } };
  const timed = <T>(k: keyof DesignA["outside"], f: () => T): T => { const t = Date.now(); const r = f(); outside[k].n++; outside[k].ms += Date.now() - t; return r; };
  // the engine's centre of a column, asked once: for the rows (rowSnap) and as the centre line of route and visits
  const asked = new Map<string, EngineCentre | null>();
  const ask = (id: string) => {
    if (!asked.has(id)) { engineCalls++; asked.set(id, timed("satinCentre", () => opts.centreOf!(docJson, id))); }
    return asked.get(id)!;
  };
  const snap = opts.centreOf ? rowSnap(ask) : undefined;
  // rev 2222: the columns' real cover and real ends, from one plan of the design as given
  // rev 2300 a (rev 2275: «covered» has one definition, the metro's): with the engine, the judge reads the metro's own
  // shapes on the engine's plan of the design (coverTests), not the columns' rails
  if (opts.realCover === undefined && opts.planOf && !(globalThis as any).process?.env?.D3OFF) opts = { ...opts, realCover: true };
  const drawnPlan = (opts.realCover || opts.rowEnds) && opts.planOf ? timed("plan", () => opts.planOf!(doc)) : undefined;
  const cover = opts.realCover && drawnPlan ? realCovers(doc.objects, drawnPlan) : undefined;
  const centres0: Centres | undefined = opts.centreOf ? engineCentres(ask) : undefined;
  const centres: Centres | undefined = opts.rowEnds && drawnPlan ? rowEnded(centres0 ?? centre, topStitches(doc.objects, drawnPlan), doc.objects) : centres0;
  // defect 3 (plan a, rev 2211): the visits asked, sewn by the engine in one plan (each a copy of its column with span,
  // as asStretches makes them): where each enters and its last row. A point pushed onto the last row toward the next
  // object (the engine's end_on_last_row), or the next object's start pushed after it, is not the row
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const endsOf = opts.planOf && !(globalThis as any).process?.env?.D3OFF ? (asks: VisitAsk[]): (VisitEnds | null)[] => {
    // rev 2289 (way i): with #462 the engine turns a visit onto the rail the thread comes from (satin_span_entered:
    // swap_rails, when the thread arrives within a quarter of the row of one of the two first stitches). Each visit is
    // asked alone (a trim after each: no thread arriving) as it is and, without underlay, turned: the judge picks as
    // the engine does from the real exit before it
    const alone = REAL_PIECES;
    const objs = asks.flatMap((q, k) => {
      const o = byId.get(q.col)!;
      const at = (v: Vec2, end: boolean) => (snap ? snap(o.id, v, end) : v);
      const v = { ...o, id: `${o.id}~fine${k}`, span: { from: at(q.from, q.fromEnd), to: at(q.to, q.toEnd), underlay: q.underlay }, visitOf: o.id, ...(alone ? { trimAfter: true } : {}) } as DesignObject;
      if (!alone || q.underlay !== "none") return [v];
      const st = o.stitch as DesignObject["stitch"] & { swapRails?: boolean };
      return [v, { ...v, id: `${o.id}~girata${k}`, stitch: { ...st, swapRails: !st.swapRails } } as DesignObject];
    });
    const slot = new Map(objs.map((o, j) => [o.id, j]));
    engineCalls++;
    const plan = timed("ends", () => opts.planOf!({ ...doc, objects: objs }));
    const pts: Vec2[][] = objs.map(() => []);
    const SKIP = FLAG.COMMANDS | FLAG.TIE | FLAG.TRAVEL;
    for (let i = 0; i < plan.flags.length; i++) { const k = plan.objects[i]; if (k < pts.length && !(plan.flags[i] & SKIP)) pts[k].push([plan.coords[2 * i], plan.coords[2 * i + 1]]); }
    const shape = REAL_PIECES ? coverTests(objs, plan) : {};
    const endOf = (k: number): { entry: Vec2; row: [Vec2, Vec2] } | null => {
      const P = pts[k];
      const nx = alone ? undefined : pts[k + 1]?.[0];
      const Q = nx && P.length > 2 && d2(P[P.length - 1], nx) < 1e-6 ? P.slice(0, -1) : P;
      if (!Q.length) return null;
      // rev 2289: a visit of one stitch (a piece at a head shorter than a row): it enters and ends there
      if (Q.length === 1) return { entry: Q[0], row: [Q[0], Q[0]] as [Vec2, Vec2] };
      let n = Q.length;
      if (n >= 3) { const o = onSeg(Q[n - 1], Q[n - 3], Q[n - 2]); if (d2(o, Q[n - 1]) < 1e-3 && d2(Q[n - 1], Q[n - 2]) > 1e-6) n--; }
      return { entry: Q[0], row: [Q[n - 2], Q[n - 1]] as [Vec2, Vec2] };
    };
    return asks.map((q, k) => {
      const j = slot.get(`${q.col}~fine${k}`)!, e = endOf(j);
      if (!e) return null;
      const jt = slot.get(`${q.col}~girata${k}`), t = jt !== undefined ? endOf(jt) : null;
      const fs = [shape[objs[j].id], jt !== undefined ? shape[objs[jt].id] : undefined].filter((f): f is (q: Vec2) => boolean => !!f);
      const c0 = shape[objs[j].id], c1 = jt !== undefined ? shape[objs[jt].id] : undefined;
      return { ...e, ...(fs.length ? { cover: c0 ?? fs[0] } : {}), ...(t ? { turned: { ...t, ...(c1 ? { cover: c1 } : {}) } } : {}) };
    });
  } : undefined;
  // per thread: the objects that stay, and the route's candidates (made into visits and passages when asked)
  const parts: { fixed: DesignObject[]; r: StradaAResult | null; satins: DesignObject[]; fills: DesignObject[]; lines: DesignObject[]; th: string; made: Map<number, DesignObject[]>; pick: number }[] = [];
  /** The covers an object lays down for the threads before it (rev 1923): columns and fills; running and triple nothing. */
  const coverOf = (o: DesignObject): { rings: Vec2[][]; fill: boolean; centre?: Vec2[]; rails?: [Vec2[], Vec2[]]; id?: string; line?: Vec2[] } | null => {
    // rev 2090 (rule rev 2059 in the route): a running or triple line (plain: no ripple, stem, motif or zig-zag)
    // covers along its line when sewn after
    if (o.stitch.type === "running") {
      const st = o.stitch as { ripple?: unknown; stem?: unknown; motif?: unknown; zigzag?: unknown };
      const q = o.paths[0], P = q ? linePoints(q as Parameters<typeof linePoints>[0]) : [];
      // contract rev 2164–2165: a curved line too, its points the engine's (linePoints)
      if (st.ripple || st.stem || st.motif || st.zigzag || o.paths.length !== 1 || P.length < 2) return null;
      return { rings: [], fill: false, line: q.closed ? [...P, P[0]] : P, id: o.id };
    }
    // PR 4 (contract rev 2164–2165, point 4): a manual line, its nodes the needle points (the engine: no closing, no
    // handles), covers along them as a running line
    if (isManualLine(o)) return { rings: [], fill: false, line: asLine(o).paths[0].nodes.map((n) => n.p as Vec2), id: o.id };
    if (o.stitch.type === "fill") { const rings = o.paths.filter((q) => q.closed && q.nodes.length >= 3).map((q) => q.nodes.map((n) => n.p as Vec2)); return rings.length ? { rings, fill: true } : null; }
    if (o.stitch.type === "satin") { const r = rails(o); return r ? { rings: [[...r[0], ...[...r[1]].reverse()]], fill: false, centre: centre(o) ?? undefined, rails: r, id: o.id } : null; }
    return null;
  };
  // rev 2186: the order rule reads where each object is in the design
  const drawn: Record<string, number> = Object.fromEntries(doc.objects.map((o, i) => [o.id, i]));
  const objectsOf = (q: (typeof parts)[number], i: number): DesignObject[] => {
    if (!q.r) return q.lines.length ? doc.objects.filter((o) => q.fills.includes(o) || q.satins.includes(o) || q.lines.includes(o)) : [...q.fills, ...q.satins];
    let m = q.made.get(i);
    if (!m) { const r = q.r; m = timed("stretches", () => asStretches(doc, translate(doc, r.candidates[i].route, centres), snap, centres) as DesignObject[]); q.made.set(i, m); }
    return m;
  };
  const send = opts.send ?? (() => {});
  send("read", 1);
  for (const [ti, th] of threads.entries()) {
    const out: DesignObject[] = [];
    // rev 2187-2188 (m's contract): a part standing apart (the dot of an «i») is sewn right after its own contour
    // underlay, part by part: the group's pieces of the main part first, then each part apart after its underlay, in the
    // group's order of the underlays. The underlay is a fixed object, so the route is broken there (rev 2061): no way
    // back and forth between the parts
    const mine = byParts(doc, doc.objects.filter((o) => o.thread === th && o.visible !== false), partUnderlays);
    // rev 2058: a satin the route cuts into visits; locked ones and those over 3D foam stay as drawn, and one without
    // two rails (one line: no centre) stayed as it is, among the fixed ones (before, the first two were cut into visits
    // and the third left the design); contract rev 2164–2165: a satin of one line enters, its centre the line, its rails
    // the engine's (postman lineRails). Rev 2060: bisatin and multi-column ones too, like foam: the engine cannot cut
    // them (satin_span: sewn whole), two visits sewed them twice (the «E»'s spine, 208 → 408 points)
    const uncut = (o: DesignObject) => { const s = o.stitch as { foam?: unknown; bisatin?: boolean; multi?: boolean }; return !!s.foam || !!s.bisatin || !!s.multi; };
    const satins = mine.filter((o) => o.stitch.type === "satin" && !links.has(o.id) && !o.locked && !uncut(o) && centre(o) !== null);
    const satinSet = new Set(satins.map((o) => o.id));
    // the fills the route sews (rev 1922): not locked, no S or E of the user's, with an outline
    // PR 5 (contract rev 2164–2165 point 4): a fill with the user's S or E enters the route too, both ignored (the route
    // sets where it is entered and left; «De-ottimizza» brings them back, the design before is in the record)
    const fills = mine.filter((o) => o.stitch.type === "fill" && !o.locked && !underlays.has(o.id) && !links.has(o.id) && o.paths.some((q) => q.closed && q.nodes.length >= 3));
    const fillSet = new Set(fills.map((o) => o.id));
    // study rev 2058–2059: the running and triple lines the route sews (option «Ottimizza anche punto dritto e triplo»,
    // on by default): the user's own (not k's or m's: no group, no text), one path (contract rev 2164–2165: with handles too, its points the engine's: linePoints), not
    // locked (rev 2078: a line with the user's S and E too, the route sets where it starts). Rev 1981: a line over another object of its thread (a sample of it inside a
    // column or a fill) stays where it is, sewn after that object
    const RUNS = opts.runs ?? doc.nova?.optimizer?.optimizeRuns ?? true;
    // rev 2091–2092: case A, the move hidden along a line sewn after beyond «Cucitura dritta» (option, on by default)
    // rev 2095–2096 (Signor Poletti): two options; the second (other colours) only with the first (the same colour) on
    const nopt = doc.nova?.optimizer as { hiddenAlongLines?: boolean; hiddenAlongOtherLines?: boolean } | undefined;
    const ALONG = opts.alongLines ?? nopt?.hiddenAlongLines ?? true;
    const ALONG_OTHER = ALONG && (opts.alongOtherLines ?? nopt?.hiddenAlongOtherLines ?? true);
    const outlines = mine.flatMap((o) => (o.stitch.type === "satin" ? (() => { const r = rails(o); return r ? [{ id: o.id, rings: [[...r[0], ...[...r[1]].reverse()]] }] : []; })() : o.stitch.type === "fill" ? [{ id: o.id, rings: o.paths.filter((q) => q.closed && q.nodes.length >= 3).map((q) => q.nodes.map((n) => n.p as Vec2)) }] : []));
    // rev 2090 (Signor Poletti, prova 1a): a point on another object's border (within FILO) is not inside it, and an
    // open line's points within LINE_END of its ends do not count (a triple starting on a column's end touches it, it
    // is not sewn over it)
    const overOther = (o: DesignObject) => {
      const P = linePoints(o.paths[0] as Parameters<typeof linePoints>[0]);
      const closed = o.paths[0].closed, pts = closed ? [...P, P[0]] : P;
      const total = pts.reduce((s, q, i) => (i ? s + d2(pts[i - 1], q) : 0), 0);
      let at = 0;
      for (let i = 1; i < pts.length; i++) {
        const L = d2(pts[i - 1], pts[i]), m = Math.max(1, Math.ceil(L / 0.5));
        for (let j = 0; j <= m; j++) {
          const s = at + (L * j) / m;
          if (!closed && (s < LINE_END || s > total - LINE_END)) continue;
          const q: Vec2 = [pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * j) / m, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * j) / m];
          if (outlines.some((x) => x.id !== o.id && x.rings.length && insideRings(q, x.rings) && !x.rings.some((r) => nearEdge(q, r)))) return true;
        }
        at += L;
      }
      return false;
    };
    const plainRun = (o: DesignObject) => { if (o.stitch.type !== "running") return false; const st = o.stitch as { ripple?: unknown; stem?: unknown; motif?: unknown; zigzag?: unknown }; return !st.ripple && !st.stem && !st.motif && !st.zigzag; };
    // PR 4 (contract rev 2164–2165, point 4): a manual line enters as the running lines, as the engine sews it: its nodes
    // the needle points, open (the engine does not close it), the handles not looked at; turned when sewn backward.
    // A plain running line curved or straight (contract rev 2164–2165, point 2: PR 2)
    const lines = RUNS ? mine.filter((o) => (isManualLine(o) || (plainRun(o) && o.paths.length === 1 && o.paths[0].nodes.length >= 2)) && !o.locked && !o.group && !o.text && !links.has(o.id) && !underlays.has(o.id) && !overOther(asLine(o))) : [];
    // rev 2166–2168 (module 0's PR B): a layered 3D piece enters the route whole, from one of its heads (not locked, no S or
    // E of the user's: the engine sews those as the user set them; not a link nor m's underlay). Whatever the option for
    // the running lines: it is no running line
    const pieces = mine.filter((o) => isPiece3d(o) && !o.locked && !o.start && !o.end && !links.has(o.id) && !underlays.has(o.id) && centre(o) !== null);
    for (const o of pieces) lines.push(o);
    const lineSet = new Set(lines.map((o) => o.id));
    // which head each piece ends at, entered from its first head: the engine's plan of the piece alone (a layer too
    // narrow, left out, changes it); without the engine, by the layers (an odd number ends where it began)
    const pieceSame = new Set<string>();
    for (const o of pieces) {
      const c = centre(o)!, a = c[0], b = c[c.length - 1];
      let same = ((o.stitch as { layers?: number }).layers ?? 2) % 2 === 1;
      if (opts.planOf) {
        const pl = opts.planOf({ ...doc, objects: [{ ...o, start: a }] }), n = pl.coords.length / 2;
        if (n > 0) { const z: Vec2 = [pl.coords[2 * n - 2], pl.coords[2 * n - 1]]; same = d2(z, a) < d2(z, b); }
      }
      if (same) pieceSame.add(o.id);
    }
    const later = doc.objects.filter((o) => o.visible !== false && threads.indexOf(o.thread) > ti).flatMap((o) => { const c = coverOf(o); return c ? [c] : []; });
    const earlier = doc.objects.filter((o) => o.visible !== false && threads.indexOf(o.thread) < ti && !links.has(o.id));
    // rev 2066 B: a fill of another colour sewn before: in sight, not «over the sewing»
    const earlierCov = earlier.flatMap((o) => { const c = coverOf(o); return c && !c.line ? [{ rings: c.rings, fill: c.fill, sight: c.fill }] : []; });
    append(out, mine.filter((o) => underlays.has(o.id)));
    // the font's travel runs (k's map) go: the route makes its own passages (-rpN)
    const lettered = mine.filter((o) => o.text?.letter !== undefined);
    const travel = new Set((lettered.length ? lettersMaps(lettered) ?? [] : []).flatMap((m) => m.travel.map((t) => t.id)));
    // rev 2061 (Signor Poletti; the intent of rev 1867, 1981): the fixed objects stay in their place in the thread's
    // order and the route is broken there: the route of the objects before it, the fixed object, the route of those
    // after it (before, all the fixed ones went first in their thread). Segments: [fixed…, then a route of satins and
    // fills]; m's contour underlay stays first (m's contract)
    const segs: { fixed: DesignObject[]; route: DesignObject[] }[] = [{ fixed: out, route: [] }];
    for (const o of mine) {
      if (underlays.has(o.id) || links.has(o.id) || travel.has(o.id)) continue;
      const cur = segs[segs.length - 1];
      if (satinSet.has(o.id) || fillSet.has(o.id) || lineSet.has(o.id)) cur.route.push(o);
      else if (cur.route.length) segs.push({ fixed: [o], route: [] });
      else cur.fixed.push(o);
    }
    // the contacts between columns: m's «Dividi e dirigi» groups and k's letters (rev 1920 bis: head on side, side on
    // side and crossings are nodes of the map, not only coinciding ends)
    const joints: { a: string; b: string; at: Vec2; corner?: boolean }[] = [];
    let start: Vec2 | undefined;
    for (const g of doc.nova?.splitGroups ?? []) {
      const gg = groupGraph(doc, g.id);
      if (!gg || !gg.pieces.some((x) => satins.some((o) => o.id === x.id))) continue;
      for (const j of gg.joints) {
        // «corner» comes with m's two-way contacts (08/12); before them the kind is never there
        const corner = (j.kind as string) === "corner";
        if (corner && (!banned || banned.has(jointId(j)))) continue;
        joints.push({ a: j.a, b: j.b, at: j.at, corner });
      }
      // the route starts where the group's contour underlay ends (m's contract: the underlay is sewn first)
      const u = gg.underlay?.path;
      if (u && u.length && mine.some((o) => underlays.has(o.id))) start = u[u.length - 1];
    }
    for (const m of lettered.length ? lettersMaps(lettered) ?? [] : []) for (const j of m.joints) joints.push({ a: j.a, b: j.b, at: j.at });
    const sewThrough = opts.sewThrough ?? TRIM_BASE;
    const thread = { index: ti + 1, of: threads.length };
    // a new thread is sent at once, as a new phase (0's window names it)
    send("order", ti / threads.length, thread, true);
    segs.forEach((sg, k) => {
      const roundsDone = (f: number) => send("order", (ti + (k + f) / segs.length) / threads.length, thread);
      const sSat = satins.filter((o) => sg.route.includes(o)), sFill = fills.filter((o) => sg.route.includes(o)), sLine = lines.filter((o) => sg.route.includes(o));
      // what the thread's later segments lay down is sewn after this one, as the later threads
      const after = segs.slice(k + 1).flatMap((x) => [...x.fixed, ...x.route]).flatMap((o) => { const c = coverOf(o); return c ? [c] : []; });
      // after a fixed object the route starts where it ended, when a column of the segment is within «Cucitura dritta»
      // rev 2221 (m's «fratello minore»): a start given wins over the group's (the route's first segment only)
      let st = k === 0 ? (opts.start ?? start) : undefined;
      // PR 0: a thread opening with a fixed object (not m's contour underlay, whose end is «start») counts as well
      const lastF = sg.fixed[sg.fixed.length - 1];
      const last = k > 0 || (lastF && !underlays.has(lastF.id)) ? lastF : undefined;
      const lp = last?.paths[last.paths.length - 1]?.nodes;
      let endAt: Vec2 | undefined = last ? (last.end ?? (lp && lp.length ? (lp[lp.length - 1].p as Vec2) : undefined)) : undefined;
      // rev 2164 (PR 0): the end of the fixed object is its last stitch in the engine's real plan (the engine turns an
      // open path from the stitch before it, and a fill or a ripple ends where its own sewing ends), not the path's last
      // node or E: the design as chosen so far (the threads and segments before, their first candidates) and this
      // segment's fixed objects, planned once
      if (last && sSat.length && opts.planOf) {
        const so = [...parts.flatMap((q) => [...q.fixed, ...objectsOf(q, 0)]), ...sg.fixed];
        const real = ends(timed("plan", () => opts.planOf!({ ...doc, objects: so }))).last.get(so.length - 1);
        if (real) endAt = real;
      }
      if (!(k === 0 && opts.start) && endAt && sSat.some((o) => { const r = rails(o); return !!r && plDist([endAt], [...r[0], ...[...r[1]].reverse(), r[0][0]]) <= sewThrough; })) st = endAt;
      // rev 2062: what is sewn before this segment: the threads before and this thread's segments before
      const before = [...earlierCov, ...[...segs.slice(0, k).flatMap((x) => [...x.fixed, ...x.route]), ...sg.fixed].flatMap((o) => { const c = coverOf(o); return c && !c.line ? [{ rings: c.rings, fill: c.fill }] : []; })];
      const r = sSat.length || sFill.length || sLine.length ? stradaA(sSat, { ...opts, alongLines: ALONG, alongOtherLines: ALONG_OTHER, joints, start: st, end: k === segs.length - 1 ? opts.end : undefined, centres, fills: sFill, lines: sLine.map(asLine), pieceSame, drawn, endsOf, roundsDone, later: [...after, ...later], before, ...(cover ? { cover } : {}), runLength: passageLength(doc.objects), candidates: opts.planOf ? (opts.candidates ?? CANDIDATES_BASE) : 1 }) : null;
      parts.push({ fixed: sg.fixed, r, satins: sSat, fills: sFill, lines: sLine, th, made: new Map(), pick: 0 });
    });
  }
  // rev 2058: the hidden objects (no thread's part: they are not sewn) back in their place, each after what the object
  // before it in the design became (its last visit for a column cut into visits), else first; the optimizer's own
  // connections among them stay out, as for the visible ones
  const hidden = doc.objects.filter((o) => o.visible === false && !links.has(o.id));
  const withHidden = (objects: DesignObject[]): DesignObject[] => {
    if (!hidden.length) return objects;
    const of = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id;
    const out = [...objects];
    for (const h of hidden) {
      const at = doc.objects.indexOf(h);
      let k = -1;
      for (let j = at - 1; j >= 0 && k < 0; j--) {
        const id = doc.objects[j].id;
        k = out.map(of).lastIndexOf(id);
      }
      out.splice(k + 1, 0, h);
    }
    return out;
  };
  // rev 2187-2188: a part standing apart farther than «Sew straight up to» is entered with a jump, as m's group enters
  // it (a jump, no trim unless the machine cuts its jumps): the object sewn before its contour underlay jumps
  const SEW = opts.sewThrough ?? TRIM_BASE;
  const jumpsIntoParts = (objects: DesignObject[]): DesignObject[] =>
    partUnderlays.size
      ? objects.map((o, i) => {
          const u = objects[i + 1];
          if (!u || !partUnderlays.has(u.id) || u.thread !== o.thread || o.link === "jump") return o;
          const at = endOf(o), first = u.paths[0]?.nodes[0]?.p as Vec2 | undefined;
          return at && first && d2(at, first) > SEW ? { ...o, link: "jump" } : o;
        })
      : objects;
  const docOf = () => ({ ...doc, objects: jumpsIntoParts(withHidden(parts.flatMap((q) => [...q.fixed, ...objectsOf(q, q.pick)]))) });
  // the check on the real plan (after rev 1928, the go of Signor Poletti: «verificata sul piano vero»): each thread's
  // candidates planned by the engine and measured with b's metro, the rest of the design as chosen so far; the best by
  // pieces over the sewing beyond thresholds.overMax (the design's, rev 1989), then trims, then in sight, then over
  // rev 2209: «links», the candidates made into visits and passages (each once, kept: the same objects as before, made
  // here rather than when first planned)
  {
    const todo = parts.flatMap((q) => (q.r ? (opts.planOf && q.r.candidates.length > 1 ? q.r.candidates.map((_, i) => [q, i] as const) : [[q, 0] as const]) : []));
    send("links", 0);
    todo.forEach(([q, i], j) => { objectsOf(q, i); send("links", (j + 1) / todo.length); });
  }
  let planned = 0;
  if (opts.planOf) {
    const OV = opts.over ?? 1;
    // rev 2197 (defect 4): a candidate's numbers are the net's (NET_KEYS, rev 1970, 2066 B, 2093): pieces over the
    // limit and their length, fill pieces beyond «Cucitura dritta fino a» and their length, trims, jumps, in sight,
    // sparse, over the sewing allowed (before: no lengths of the pieces, no jumps, no sparse, and all over the sewing).
    // All equal: the candidate first by the route's model stays (rev 2119)
    // rev 2222 (strada P): the over along the satin under it taken out (nelVerso.ts), the rest as over allowed
    const score = (d: StitchDocument) => {
      planned++;
      const pl = timed("plan", () => opts.planOf!(d)), m = timed("measure", () => measurePlan(d.objects, pl, { overMax: OV, sewThrough: opts.sewThrough, bySeg: !!opts.along }));
      if (!opts.along && !opts.parts) return candidateScore(m);
      const n = netSide(m), o = opts.along ? overAlong(d.objects, pl, m, n, opts.along) : { overAlong: 0, other: n.overOk };
      // rev 2224: the spare trims (between parts of the group) not counted
      const spare = opts.parts ? routeTrims(d.objects).filter((t) => opts.parts!.has(t.from) && opts.parts!.has(t.to) && opts.parts!.get(t.from) !== opts.parts!.get(t.to)).length : 0;
      return NET_KEYS.map(({ key }) => (opts.along && (key === "pieces" || key === "piecesLen") ? 0 : key === "overOk" ? o.other : key === "sight" ? Math.max(0, n.sight - o.overAlong) : key === "trims" ? n.trims - spare : n[key] ?? 0));
    };
    const less = candidateLess;
    // up to 0.9 of «check»: the rest is the net's plans before and after (stradaAAnswer), which ends it
    const toCheck = parts.reduce((n, q) => n + (q.r && q.r.candidates.length > 1 ? q.r.candidates.length : 0), 0);
    let checked = 0;
    send("check", 0);
    for (const q of parts) {
      if (!q.r || q.r.candidates.length < 2) continue;
      let bestS: number[] | null = null, bestI = 0;
      const thread = { index: threads.indexOf(q.th) + 1, of: threads.length };
      send("check", (0.9 * checked) / toCheck, thread, true);
      // rev 2221 (passes): a candidate with a column visited more often than allowed only when every one has
      const minExtra = Math.min(...q.r.candidates.map((c) => c.tot.extra ?? 0));
      for (let i = 0; i < q.r.candidates.length; i++) { if ((q.r.candidates[i].tot.extra ?? 0) > minExtra) { send("check", (0.9 * ++checked) / toCheck, thread); continue; } q.pick = i; const sc = score(docOf()); if ((globalThis as any).process?.env?.D3CANDS) console.error("CAND", thread, i, JSON.stringify({ model: q.r.candidates[i].tot }), JSON.stringify(sc)); if (!bestS || less(sc, bestS)) (bestS = sc), (bestI = i); send("check", (0.9 * ++checked) / toCheck, thread); }
      q.pick = bestI;
    }
  }
  const used: { id: string; line: Vec2[] }[] = [];
  const report: DesignA["threads"] = [];
  for (const q of parts) {
    if (!q.r) continue;
    const c = q.r.candidates[q.pick];
    append(used, c.corners);
    if ((globalThis as any).process?.env?.D3MOVES) (globalThis as any).process.getBuiltinModule("node:fs").appendFileSync((globalThis as any).process.env.D3MOVES, "\n" + JSON.stringify({ pick: q.pick, call: (q.r as any).d3call }));
    report.push({ thread: q.th, columns: q.satins.length, fills: q.fills.length, nodes: q.r.nodes, tot: c.tot, timing: { ...q.r.timing, candidates: q.r.candidates.length, chosen: q.pick }, moves: c.moves, roundsLog: q.r.roundsLog });
  }
  return { doc: docOf(), threads: report, engineCalls: engineCalls + planned, used, outside };
}
