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
//    (outline and 0.2 mm, «trifilo») longer than OVER (the human decision-maker: piece by piece, each within 1 mm);
// 3. the late moves priced again as in sight, and solved again (rounds), the best by the criterion kept.
// The route comes out in the study's format (Route), and postman.ts makes it visits and passages.

import { columnsWhole } from "./colonneDivise";
import { asSaved } from "./comeSalvato";
import { edgesOf, unitOf } from "./vincoli";
import { FLAG, type DesignObject, type PlanData, type StitchDocument, type Vec2 } from "../../types";
import { measurePlan, VISIT_JOIN_OVER_SEWN, type PlanMeasure } from "./planMeasure";
import { Graph, minWeightMatching } from "./blossom";
import { comesBack } from "../core/lineEnds";
import { drawnLines, filledLetterings, linksOf, overMaxOf, paramsOf, visitStepOf } from "./doc";
import { routeFill, stitchKept } from "./tipiRiempimento";
import { lettersMaps } from "../font-creator/letterMap";
import { groupGraph } from "../satin-tools/group";
import { groupIds } from "../satin-tools/split";
import { boxAround, cellsOf, insideRings, nearRing, ringNear, type Box } from "./bordoVicino";
import { FLAT, fillRings, flattenSubPath } from "./outline";
import { drawnRails, asStretches, centre, drawnRing, engineCentres, passageLength, rails, rowSnap, tiedAtEnd, tiedAtStart, translate, type Centres, type EngineCentre, type Route, type RouteItem, plainLine } from "./postman";
import { groupPieces, withGroupPieces, type Wholes } from "./gruppoIntero";
import { append } from "./lists";
import { repairWalk } from "./riordino";
import { NET_KEYS, NET_TOL, netSide, neverWorse, type NetSide } from "./maiPeggio";
import { ends } from "./engineLoop";
import { towardKept } from "./uscitaFerma";
import { isOver, limitOf, SEW_STRAIGHT, stretchCounter } from "../core/trattoScoperto";
import { heldByOptimize } from "../core/noOptimize"; // module m, B96: locked or «Non ottimizzare»

export interface StradaAParams {
  /** Rev 3038: the «Dividi e dirigi» groups seen as one piece, a fill each (gruppoIntero.ts). */
  wholes?: Wholes;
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
  /** Board B270: also the moves with less than sewThrough on the cloth, from border to border, whose rung points are
   *  farther. Absent: they are only counted (timing.clothMoves). optimizeDesignA asks for them where trims are left. */
  cloth?: boolean;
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
  /** Rev 2093, 2113 (the human decision-maker, with 0's engine): a piece of a move running ALONG a column of this thread already sewn, at least
   *  SPARSE_MIN long, is sewn as a sparse satin over the column (a copy «<column>-rzN» with span.sparse), priced between
   *  covered and in sight. Default true; false: those pieces as before (over the sewing, within OVER). */
  sparse?: boolean;
  /** Rev 2071: the first visit of a column (span.underlay «column») starts on span.from, on the centre, and the judge
   *  measures the move into it to the node (default); the other visits start on their first cover stitch, and every
   *  visit ends on its last cover stitch, on the rails (rev 2016, case 9). false: the rails for every visit, as before. */
  centreEnds?: boolean;
  /** Rev 2326 point c (with 0): where the engine begins a visit of column `id` from `from` to `to` (on its centre, no
   *  underlay), as it is and turned, and whether it may turn (wasm visitStarts, one definition). With it, the move into a
   *  visit (not a column's first) ends where the engine starts the visit by satin_span_entered's rule; without it, the
   *  rail farther from the move, as before. */
  visitStarts?: (id: string, from: Vec2, to: Vec2, way?: VisitWay) => VisitStarts | null;
  /** How far from `a` the needle points of the straight way from `a` to `b`, between two visits, are, as the engine sews it
   *  (wasm joinPoints, one definition: sewn.rs `between`). Absent: none, one stitch, as before. */
  needles?: (a: Vec2, b: Vec2) => number[];
  /** Rev 2443: the first and the last needle point of a piece sewn whole (a layered 3D one) entered at `from`, as the
   *  engine sews it (wasm objectTrims). Absent: the ends of its line. */
  objectEnds?: (id: string, from: Vec2) => { first: Vec2; last: Vec2 } | null;
  /** Rev 2443: the mm the engine sews over a fill's own finished rows, from its last row to the point it leaves from `e`,
   *  entered at `s` (undefined: where the engine likes). Absent: none. */
  fillTail?: (id: string, s: Vec2 | undefined, e: Vec2) => number;
  /** Board B64 (with 0): the first and last stitch points of the sparse copy of column `id` from `from` to `to`, as the
   *  engine sews it (wasm visitStarts, one definition); absent: the judge's own model (sparseAsSewn). */
  sparseEnds?: (id: string, from: Vec2, to: Vec2) => { first: Vec2; last: Vec2 } | null;
  /** Rev 2208–2209 (agreed with module 0): how far «Ottimizza disegno» has gone, for 0's «Ottimizzazione in corso»
   *  window: at every change of phase and at most every 100 ms inside one. Total 0–0.98 (0 signals «apply»). */
  onProgress?: (p: StradaAProgress) => void;
  /** Inside strada A: the rounds' share done (0–1) of this call, for the progress of the «order» phase. */
  roundsDone?: (f: number) => void;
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
  /** Board B64: the walks judged, per round, to change a move over the sewing (0: none). */
  exchange?: number;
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
   * Contract rev 2221–2222 (m's «fratello minore»): the map reduced. A column has nodes only where it may be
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
   * Contract rev 2224 (the human decision-maker, the spare trim, m's «fratello minore» only): the part of the group each column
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
  cover?: Readonly<Record<string, readonly [Vec2, Vec2, Vec2][]>>;
  /** The columns' centre lines (the engine's, from optimizeDesignA with the engine): absent, the study's. */
  centres?: Centres;
  /**
   * The thread's fills (rev 1922): each sewn whole, once, the last time the route passes it, entering where the route
   * arrives and leaving where it goes on; before that the route may pass under it (hidden, at least fillMargin inside).
   */
  fills?: readonly DesignObject[];
  /**
   * Contract rev 2186 (the human decision-maker): the place of each object in the design (its index), for the order rule: a
   * stretch of a column (a visit) lying on a fill of its thread drawn before the column is sewn after that fill.
   * Absent: no such rule (the tests that give none).
   */
  drawn?: Readonly<Record<string, number>>;
  /**
   * Board B241 (human decision-maker, rev 2891): the closed lines a column is sewn after (a «Dividi e dirigi» part's
   * contour underlay, among `lines`): the same order rule as `drawn`, for every piece of the column. No other duty.
   */
  sewnAfter?: Readonly<Record<string, readonly string[]>>;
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
   * `still`: a line that covers, but no way goes along it (a held filled lettering's: rows to and fro, metres long).
   */
  later?: { rings: Vec2[][]; fill: boolean; centre?: Vec2[]; rails?: [Vec2[], Vec2[]]; id?: string; line?: Vec2[]; still?: boolean }[];
  /** Rev 2062, 2066: what is sewn before this route (the threads before, this thread's segments before). A move over
   *  it, not covered later, is over the sewing, judged with the same limit (OVER) as over the thread's own columns;
   *  `sight` (rev 2066 B: the fill of another colour): in sight instead, up to sewThrough in one go, farther a trim. */
  before?: { rings: Vec2[][]; fill: boolean; sight?: boolean }[];
  /** Rev 3094: given, before any walk, the parts no way joins but a trim (each part's ids); true: nothing is searched. Every way the search could take counts: in sight up to TRIM, hidden under what is sewn later
   *  (another colour too), along a line, through a contact. */
  apart?: (parts: ApartPart[]) => boolean;
  /** Rev 3094: where the thread comes from, cut (where the part sewn before this one ends), and where it goes to, cut (where
   *  the part after may be entered). The two trims are the route's first and last move, at the price of any trim (rev 2443: their real
   *  length, the way of the pieces chosen with it), and are left out of what is given back. */
  from?: Vec2;
  to?: Vec2[][];
  /** The searches already made for this design, by all they are given: «Ottimizza disegno» looks for its route more than
   *  once (a lettering held, the letters as their font has them), and most of its threads and parts are the same each time. */
  made?: Map<string, StradaAResult | null>;
  /** The numbers of the designs already planned and measured in the check, by all they are read from: the same walks come
   *  back whenever a search is one of `made`, and when a second search finds what the first had. */
  scored?: Map<string, number[]>;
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

export interface StradaACandidate { route: Route; tot: Record<string, number>; moves: StradaAResult["moves"]; corners: StradaAResult["corners"]; /** Board B262: a walk found beyond the first ones, tried on the real plan last. */ more?: true }

/** A joint's name, for the corner contacts the real plan forbids. */
export const jointId = (j: { a: string; b: string; at: Vec2 }) => `${j.a}|${j.b}|${j.at[0].toFixed(3)},${j.at[1].toFixed(3)}`;

const STEP = 1; // mm between nodes along a column
const SNAP_REDUCED = 0.5; // rev 2222: the reduced map takes a node of the column this near for a joint, the start or the end
const MOVE_NEAR = 0.3; // rev 1980/2016 (cases 7–11): a cut this near a node of the column moves the node instead
// mm: «Cucitura dritta fino a» (machine.sewThrough) when the design has none (rev 1999: stradaA reads the design's, p.sewThrough)
const TRIM_BASE = SEW_STRAIGHT;
/** Without them in the parameters: rounds, walks per round, rounds without a better one before stopping, candidates
 *  checked on the real plan (the technical report says the ones used, rev 2018). */
export const ROUNDS_BASE = 30, TRIES_BASE = 40, STALL_BASE = 20, CANDIDATES_BASE = 12;
export const NODE_TOL = 0.01; // column ends this close are one node
const TOL = 0.9; // a column's end this close to another's middle cuts it there
const PASS = "s:"; // the name of a hidden pass among the moves too long over the sewing
const JOINT = 0.35; // at a joint the visit sewn first reaches one row past it
const FILO = 0.2; // mm: a sewn column covers its outline and the thread's thickness around it (metro «trifilo», rev 1927)
const W = { trim: 1e5, jump: 1e3, sight: 100, sparse: 50, over: 1e7 };
/** Rev 2093: under this length (mm) a piece over a column already sewn stays straight stitch (within OVER). */
const SPARSE_MIN = 1;
const TURNS = 40, TURN_PARTS = 24, PART_WAYS = 3, LAST_TURNS = 6, WHOLE_START = 0.5; // rev 2443: the changed walks judged at most for each walk, the parts it may have, the ways kept for a part, the rounds changed again at the end; how near its S the engine must begin a whole column (mm)
const JOIN_CHANGES = 24; // board B75: the joins' trims changed at most for each pricing
/** The rounds whose joins are tried again with other trims: the last that were the best (a number, never a time). */
const SWAPPED = 3;
const REPAIR_BASE = 400; // walks judged at most per round by the repair (a number, never a time: rev 1995)
/**
 * Under a fill sewn after it, a passage counts as covered only at least this far inside the fill's outline (mm).
 * the human decision-maker, rev 1951 (the contract's «margine nei riempimenti», preset 1 mm). The base: the design's fillMargin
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

/** The ways with a piece over the sewing taken to the end, cut there (board B278). */
const MENDED_TRIES = 4;

/** A walk's pieces, each its own copy. A sparse stretch over more than one move names its first move (SparseRun): in the
 *  copy it names the copy, or whoever writes the route would not find it and leave the stretch out (board B262). */
export function copyRoute<T extends Pick<Item, "sparse">>(route: readonly T[]): T[] {
  const out = route.map((e) => ({ ...e })), own = new Map<unknown, T>(route.map((e, i) => [e, out[i]])), runs = new Map<SparseRun, SparseRun>();
  const runOf = (r: SparseRun) => runs.get(r) ?? runs.set(r, { ...r, first: (own.get(r.first) ?? r.first) as Item }).get(r)!;
  for (const e of out) if (e.sparse) e.sparse = e.sparse.map((x) => (x.run ? { ...x, run: runOf(x.run) } : x));
  return out;
}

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
  /** Rev 2440: a line with a motif or a stem: it covers nothing (rev 2059 is for the plain lines), so a pass
   *  along it is not hidden: in sight up to TRIM, farther a trim. */
  bare?: boolean;
  /** Rev 2443: a running line of several paths (`line`, `piece`), its paths in their order or all turned. */
  split?: boolean;
}
interface Conn {
  u: number; v: number; w: number; key: string; pl: Vec2[];
  kind: "trim" | "same" | "covered" | "sight" | "overNo" | "overOk" | "sparse";
  cost: number; cov: number[][] | null; gap?: boolean; id: number; vis?: number;
  /** Rev 2193–2194 (case 20): a way along the thread's own line, sewn by the engine in the line's holes (Object.along):
   *  the line, where the way joins and leaves it, and its length off the line (in sight). */
  on?: { line: string; from: Vec2; to: Vec2; vis: number };
  /** Rev 2224: a spare trim (between two parts of the group, StradaAParams.parts). */
  spare?: boolean;
}
type Edge = Seg | Conn;
/** Board B64: a sparse stretch over more than one move, sewn by the engine as one copy: its first move and its end. */
interface SparseRun { first: Item; to: Vec2 }
interface Item {
  e: Edge; from: number; to: number; line: Vec2[];
  /** Rev 2443: on the first piece of a column sewn whole between two trims: the rail point it begins at (set by cutsOf). */
  whole?: Vec2;
  kind: string; hidden?: boolean; exit?: Vec2; key?: string; vis?: number; shown?: number; w: number; sid?: number; col?: string; cov?: number[][] | null;
  /** Rev 2093: the pieces of this move sewn sparse over a column already sewn, in the move's order: the column and the
   *  two points on the line the judge read (the exit and entry rails in place of its ends), set by the judge. */
  sparse?: { col: string; a: Vec2; b: Vec2; run?: SparseRun }[];
  /** Rev 2122: the thread its sparse satin lays, as the engine sews it (sparseAsSewn), set by the judge. */
  sparseLen?: number;
  /** Board B64: the move goes straight to where the next visit starts, not by its node (set by the judge). */
  straightIn?: Vec2;
}
/** An outline that covers: a column (its rails), or a fill (`rings`, even-odd; `poly` its first ring). */
interface Sat { id: string; x: Vec2[]; y: Vec2[]; poly: Vec2[]; bb: [number, number, number, number]; segs: number[]; rings?: Vec2[][]; tri?: (q: Vec2) => boolean }
const inTri = (q: Vec2, a: Vec2, b: Vec2, c: Vec2): boolean => {
  const s1 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  const s2 = (c[0] - b[0]) * (q[1] - b[1]) - (c[1] - b[1]) * (q[0] - b[0]);
  const s3 = (a[0] - c[0]) * (q[1] - c[1]) - (a[1] - c[1]) * (q[0] - c[0]);
  return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
};
/** Rev 2222: a test «within FILO of one of these triangles» (the metro's trifilo), the triangles in cells of 1 mm. */
export function trifiloTest(tris: readonly [Vec2, Vec2, Vec2][]): (q: Vec2) => boolean {
  const grid = new Map<number, number[]>(), key = (x: number, y: number) => x * 100003 + y;
  tris.forEach((t, i) => {
    const xs = t.map((q) => q[0]), ys = t.map((q) => q[1]);
    for (let x = Math.floor(Math.min(...xs) - FILO); x <= Math.floor(Math.max(...xs) + FILO); x++)
      for (let y = Math.floor(Math.min(...ys) - FILO); y <= Math.floor(Math.max(...ys) + FILO); y++) (grid.get(key(x, y)) ?? grid.set(key(x, y), []).get(key(x, y))!).push(i);
  });
  const near = (q: Vec2, a: Vec2, b: Vec2) => segDist(q, a, b) <= FILO;
  return (q) => (grid.get(key(Math.floor(q[0]), Math.floor(q[1]))) ?? []).some((i) => { const [a, b, c] = tris[i]; return inTri(q, a, b, c) || near(q, a, b) || near(q, b, c) || near(q, c, a); });
}

/** Rev 2117, 2120: a run going along the column less than a row (mm) stays a normal move (the head is left to the engine). */
const SPARSE_ROW = 0.9;
/** Rev 2120 (0's engine, #388): the sparse satin stays this far (mm) inside each head of the column. */
const SPARSE_IN = 0.45;
/** Rev 2093/2325 (0's engine, satin.rs SPARSE_MIN_WIDTH, a copy): a column narrower than this (mm, its mean width) is
 *  sewn sparse along its centre (with one row across it, rev 2325). */
const SPARSE_MIN_WIDTH = 1;
/** Rev 2122 (the human decision-maker, strada B), rev 2323/2325: the sparse satin as 0's engine sews it over column c, for the
 *  stretch the judge read from a to z (quota along the column, its start head 0; never nearer a head than SPARSE_IN):
 *  - rows across the column every SPARSE_ROW from the start head, from a's side to z's, every row from the rail nearest a
 *    to the other (rev 2120);
 *  - none in the stretch: the row of that grid nearest the middle of a and z (0's sparse_one_row);
 *  - a column narrower than SPARSE_MIN_WIDTH (its mean width, every mm): along its centre from a to z with that one row
 *    across it in the middle (rev 2325: never without a row), from the rail a lies on (on the centre: from the first rail
 *    going forward, the second going back).
 *  Not modelled (rare; 0's engine, #475): the grid denser down to SPARSE_SPACING_MIN when the zigzag has stitches but no
 *  row (seen only within a row of the end head), and the zigzag's first point on the second rail one row before.
 *  first and last: its first and last stitch points; len: the thread it lays from a (the first stitch from a, as the
 *  metro counts it, rev 2093). Exported for its test (rado13). */
export function sparseAsSewn(c: Pick<Sat, "x" | "y">, a: Vec2, z: Vec2): { first: Vec2; last: Vec2; len: number } {
  const lx = plen(c.x), ly = plen(c.y), Lc = (lx + ly) / 2;
  const uOf = (q: Vec2, r: Vec2[], L: number) => { let bd = Infinity, bs = 0, acc = 0; for (let k = 1; k < r.length; k++) { const p0 = r[k - 1], p1 = r[k], dx = p1[0] - p0[0], dy = p1[1] - p0[1], l2 = dx * dx + dy * dy, sl = Math.sqrt(l2), u = l2 ? Math.max(0, Math.min(1, ((q[0] - p0[0]) * dx + (q[1] - p0[1]) * dy) / l2)) : 0, dd = Math.hypot(q[0] - p0[0] - u * dx, q[1] - p0[1] - u * dy); if (dd < bd) (bd = dd), (bs = acc + u * sl); acc += sl; } return L > 0 ? bs / L : 0; };
  const qOf = (q: Vec2) => ((uOf(q, c.x, lx) + uOf(q, c.y, ly)) / 2) * Lc;
  const qa = qOf(a), qz = qOf(z), lo = Math.max(Math.min(qa, qz), SPARSE_IN), hi = Math.min(Math.max(qa, qz), Lc - SPARSE_IN);
  const at = (r: Vec2[], L: number, q: number) => pointAt(r, (q / Lc) * L);
  const centreAt = (q: number): Vec2 => { const p = at(c.x, lx, q), o = at(c.y, ly, q); return [(p[0] + o[0]) / 2, (p[1] + o[1]) / 2]; };
  // the mean width, every mm along the column (the engine: its rails' pairs every 1 mm)
  let wSum = 0, wN = 0;
  for (let q = 0; q <= Lc + 1e-9; q += 1) (wSum += d2(at(c.x, lx, q), at(c.y, ly, q))), wN++;
  const narrow = wN > 0 && wSum / wN < SPARSE_MIN_WIDTH;
  // the row of the SPARSE_ROW grid nearest the middle of a and z, never nearer a head than SPARSE_IN
  const middle = () => {
    const m = (qa + qz) / 2, ks: number[] = [];
    for (let k = Math.ceil((SPARSE_IN - 1e-9) / SPARSE_ROW); k * SPARSE_ROW <= Lc - SPARSE_IN + 1e-9; k++) ks.push(k * SPARSE_ROW);
    return ks.length ? ks.reduce((b, q) => (Math.abs(q - m) < Math.abs(b - m) ? q : b)) : Lc / 2;
  };
  let rows: number[] = [];
  if (!narrow) for (let k = Math.ceil((lo - 1e-9) / SPARSE_ROW); k * SPARSE_ROW <= hi + 1e-9; k++) rows.push(k * SPARSE_ROW);
  if (!rows.length) rows = [middle()];
  if (qa > qz) rows.reverse();
  const da = d2(a, proj(a, c.x)), db = d2(a, proj(a, c.y)), first = Math.abs(da - db) > 0.1 ? da <= db : qa <= qz;
  const R1 = first ? c.x : c.y, L1 = first ? lx : ly, R2 = first ? c.y : c.x, L2 = first ? ly : lx;
  const pts: Vec2[] = [];
  if (narrow) {
    // along the centre to the row, across it, along the centre on (0's sparse_on_centre, clamped inside the heads)
    const clamp = (q: number) => (Lc > 2 * SPARSE_IN ? Math.max(SPARSE_IN, Math.min(Lc - SPARSE_IN, q)) : q), r = rows[0];
    pts.push(centreAt(clamp(qa)), centreAt(r), at(R1, L1, r), at(R2, L2, r), centreAt(r), centreAt(clamp(qz)));
  } else for (const q of rows) pts.push(at(R1, L1, q), at(R2, L2, q));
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
      const u = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)), ex = a[0] + dx * u - q[0], ey = a[1] + dy * u - q[1], d = ex * ex + ey * ey;
      if (d < bd) { bd = d; const l = Math.sqrt(l2); best = [dx / l, dy / l]; }
    }
  return best;
}
/** Rev 2090: an open line's points this near its ends (mm, along it) are not «over another object» (prova 1a). */
const LINE_END = 0.5;
/** Rule rev 2059 (the human decision-maker): «on the line» of a running or triple stitch, the machine's resolution (mm), as the metro. */
const LINE_COVER = 0.1;
/** From q to the border of a fill (0 inside): what «Cucitura dritta fino a» counts (rev 2440, 2465). */
const toBorder = (q: Vec2, rings: Vec2[][]) => (insideRings(q, rings) ? 0 : ringNear(q, rings).d);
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
const nearEdge = (q: Vec2, poly: Vec2[]) => nearRing(q, poly, FILO);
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
/** Speed (board B176): whether a distance is beyond `m` by its square `l`, more than any rounding: no root for it. */
const beyond = (l: number, m: number) => l > (m + 1e-9) * (m + 1e-9);
/** The least distance between two polylines, or `m` if nothing is nearer. Rev 2015. */
function plDist(P: Vec2[], Q: Vec2[], m = Infinity): number {
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (let j = 1; j < Q.length; j++) {
      // speed (board B176): two sides whose boxes are farther than the least so far cannot be nearer
      const c = Q[j - 1], d = Q[j], x = Math.max(Math.min(c[0], d[0]) - x1, x0 - Math.max(c[0], d[0]), 0), y = Math.max(Math.min(c[1], d[1]) - y1, y0 - Math.max(c[1], d[1]), 0);
      if (beyond(x * x + y * y, m)) continue;
      m = Math.min(m, segSeg(a, b, c, d));
    }
  }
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
 * A running line's points as the engine sews it (contract rev 2164–2165, the curved running line). Rev 2323: the engine's
 * own flattening (outline.ts, stitches/mod.rs 0.02 mm), no longer equal steps of the parameter. A closed path: its first
 * point not repeated at the end; the callers close it as before.
 */
export function linePoints(q: { closed: boolean; nodes: { p: number[]; i?: number[]; o?: number[] }[] }): Vec2[] {
  const out = flattenSubPath(q, FLAT.running);
  return q.closed && out.length > 1 && d2(out[0], out[out.length - 1]) < 1e-9 ? out.slice(0, -1) : out;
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
export const candidateScore = (m: PlanMeasure): number[] => { const n = withCuts(m); return NET_KEYS.map(({ key }) => n[key] ?? 0); };
/** The net's numbers, a stretch over «Cucitura dritta fino a» counted as the trim it becomes (tratti.ts, board B246). */
const withCuts = (m: PlanMeasure): NetSide => { const n = netSide(m); return { ...n, trims: n.trims + (m.longStretches?.length ?? 0) }; };
/** The net's rule for equals (rev 1970, 2119): lengths within NET_TOL are equal, counts as they are; the first that differs. */
export const candidateLess = (a: readonly number[], b: readonly number[]): boolean => {
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > (NET_KEYS[i].len ? NET_TOL : 0) + 1e-9) return a[i] < b[i];
  return false;
};

/** A move's kind and price in a round, from the late moves the round before found (LATE: «key» late, «l:key» over the
 *  sewing beyond OVER, «r:key» sewn sparse, «o:key» against the order rule). */
export function priceMove(b: { key: string; w: number; cov: unknown; trim?: boolean; spare?: boolean; inner?: number; on?: { vis: number }; vis?: number }, LATE: ReadonlySet<string>, OVER: number, SEEN?: ReadonlyMap<string, number>): { kind: Conn["kind"]; cost: number } {
  // rev 2224: a spare trim between two parts of the group, cheaper than thread in sight
  if (b.spare) return { kind: "trim", cost: W.sight / 2 + b.w + (b.inner ?? 0) };
  // rev 2186: a move into a fill after a piece that lies on it (the order rule broken in a round before) costs a trim:
  // the next walks reach the fill another way
  const order = LATE.has(`o:${b.key}`) ? W.trim : 0;
  // board B49, rev 2453: next to a trim nothing is sewn from the fill's border to its middle: a trim costs its own length only
  // (before, `inner` too, twice between two fills: the trim over a fill still to sew cost less than the one beside it)
  // rev 2443: a trim after a fill that must go back over its own rows to be left there: as thread over the sewing
  if (b.trim) return { kind: "trim", cost: W.trim + b.w + order + (LATE.has(`l:${b.key}`) ? W.trim : 0) };
  const inner = (b.inner ?? 0) + order;
  // rev 3038: the side of a group its own way does not begin or end at (judge): dearer than a trim there
  if (LATE.has(`g:${b.key}`)) return { kind: "sight", cost: 2 * W.trim + b.w + inner };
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
  // rev 2457 (board B58): only the mm nothing covers are in sight: what the judge found on the move's real line, else what no column lies on
  const vis = over && !SEEN?.has(b.key) ? b.w : Math.min(b.w, SEEN?.get(b.key) ?? b.vis ?? b.w);
  return { kind: ok ? "covered" : "sight", cost: (ok && !SEEN?.has(b.key) ? b.w : W.sight * vis + b.w) + inner };
}

/** Rev 2197 (defect 1): try k of the walks: an Euler walk (even k) from the other end E when the start is free, every
 *  other one of the shuffled ones (k = 2, 6, 10, …); the odd tries are the ordered walks. */
/** Rev 2443 (with 0): an object as the engine sews it for the thread arriving at a point: its ends, and its ways between
 *  runs that are cut (`fixed`: whatever covers them) or longer than the sew-through length. */
export interface ObjectTrims { first: Vec2; last: Vec2; gaps: { from: Vec2; to: Vec2; cut: boolean; fixed: boolean }[] }

/** Rev 2326 point c: a visit's ends as the engine sews it (wasm visitStarts of module 0). */
export interface VisitStarts { asIs: Vec2; turned: Vec2; canTurn: boolean; lastAsIs: Vec2 | null; lastTurned: Vec2 | null; entryTurn: number; end?: Vec2 | null }
/** Rev 2326 point c: where the thread goes after the visit and where it comes from (the engine's `end` needs them).
 *  `toward` (rev 2457): the visit ends at a joint moved one row that way (postman asStretches, the two visits of a spur). */
export interface VisitWay { exit?: Vec2; entry?: Vec2; first?: boolean; toward?: Vec2 }

/** Rev 2326 point c (satin_span_entered, with 0): where the engine begins the visit when the thread arrives at `entry`
 *  and goes on toward `exit` (null: not known, no condition on the end). */
export function visitEntered(v: VisitStarts, entry: Vec2, exit: Vec2 | null): Vec2 {
  const a = d2(entry, v.asIs), b = d2(entry, v.turned);
  if (!v.canTurn || Math.min(a, b) >= v.entryTurn * d2(v.asIs, v.turned) || a <= b) return v.asIs;
  if (exit && v.lastAsIs && v.lastTurned && d2(exit, v.lastTurned) > d2(exit, v.lastAsIs)) return v.asIs;
  return v.turned;
}

export const eulerFromEnd = (k: number, free: boolean): boolean => free && k % 4 === 2;

export function stradaA(satins: readonly DesignObject[], p: StradaAParams = {}): StradaAResult | null {
  const t0 = Date.now();
  // rev 1928: every continuous piece over the sewing within 1 mm (was 0.8 here, a margin: the real plan decides now)
  const OVER = p.over ?? 1;
  const SAME = p.alongLines ?? true;
  const SPARSE = p.whole ? false : (p.sparse ?? true);
  // rev 2071: a column's first visit enters on span.from, on the centre (0's engine, where its underlay starts); the others
  // enter on the rails, and every visit leaves from the rails; false: on the rails, as before
  const CENTRE_ENDS = p.centreEnds ?? true;
  // rev 2326 point c: the engine's starts of a visit, asked once per visit (column, from, to)
  const VS = p.visitStarts;
  // the sparse copies the walks ask for come back often: each asked to the engine once
  const sparseCache = new Map<string, { first: Vec2; last: Vec2; len: number }>();
  const sparseSewn = (c: Sat, a: Vec2, z: Vec2) => {
    const key = `${c.id},${a[0].toFixed(4)},${a[1].toFixed(4)},${z[0].toFixed(4)},${z[1].toFixed(4)}`;
    let out = sparseCache.get(key);
    if (!out) {
      const m = sparseAsSewn(c, a, z), e = p.sparseEnds?.(c.id, a, z);
      sparseCache.set(key, (out = e ? { ...m, ...e } : m));
    }
    return out;
  };
  const vsAsked = new Map<string, VisitStarts | null>();
  const r3 = (q?: Vec2) => (q ? `${q[0].toFixed(3)},${q[1].toFixed(3)}` : "");
  const visitOf = (id: string, line: readonly Vec2[], way?: VisitWay): VisitStarts | null => {
    const a = line[0], b = line[line.length - 1], k = `${id}|${a.join()}|${b.join()}|${r3(way?.exit)}|${r3(way?.entry)}|${way?.first ? 1 : 0}|${r3(way?.toward)}`;
    if (!vsAsked.has(k)) vsAsked.set(k, VS!(id, a, b, way));
    return vsAsked.get(k)!;
  };
  /** Rev 2443: the first and last needle points of a piece sewn along `line` (its way), with nothing asked of its end
   *  (the thread is cut there). */
  const pieceEnds = (s: Pick<Seg, "col" | "line" | "piece" | "split">, line: readonly Vec2[], first: boolean, entry?: Vec2, exit?: Vec2 | null): { first: Vec2; last: Vec2 } => {
    const a = line[0], z = line[line.length - 1];
    if (s.split) return { first: a, last: z };
    if (s.piece) return p.objectEnds?.(s.col, a) ?? { first: a, last: z };
    const v = s.line || !VS ? null : visitOf(s.col, line, { first });
    if (!v) return { first: a, last: z };
    const start = entry ? visitEntered(v, entry, exit ?? null) : v.asIs;
    return { first: start, last: (start === v.asIs ? v.lastAsIs : v.lastTurned) ?? v.lastAsIs ?? z };
  };
  const FILL_MARGIN = p.fillMargin ?? FILL_MARGIN_BASE;
  // rev 3038: a group's columns cover up to their border, as any column
  const marginOf = (id?: string) => (id !== undefined && p.wholes?.by.has(id) ? 0 : FILL_MARGIN), entryIn = (id?: string) => Math.max(FILL_SE, marginOf(id));
  const TRIM = p.sewThrough ?? TRIM_BASE;
  const REPAIR = p.repair ?? REPAIR_BASE;
  // board B64: the walks judged to change a move over the sewing, the ways tried for each and the new walks for each way
  const EXCHANGE = p.exchange ?? 40, EXCHANGE_WAYS = 6, EXCHANGE_WALKS = 4;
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
  const fillObjs = (p.fills ?? []).map((o) => ({ o, rings: fillRings(o.paths) })).filter((f) => f.rings.length);
  // rev 2166–2168: a layered 3D piece (two rails) enters as an open line along its centre, from head to head
  const lineObjs = (p.lines ?? []).filter((o) => isPiece3d(o) ? centre(o) !== null : isSplitLine(o) || (o.paths.length === 1 && o.paths[0].nodes.length >= 2));
  if (!edges.length && !fillObjs.length && !lineObjs.length) return null;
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
      for (const ra of A.r) for (const rb of B.r) { const n = near2(ra, rb); if (!isOver(n.d, TRIM) && n.d > 1e-6) pc.push(n); }
      if (!pc.length) continue;
      const ka = rungs(A.id, A.r);
      const has = B.own ? (() => { const kb = rungs(B.id, B.r); return ka.some((q) => kb.some((w) => !isOver(d2(q, w), TRIM))); })() : ka.some((q) => B.r.some((rl) => !isOver(plDist([q], rl), TRIM)));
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
  let sFix = p.start ? (p.whole ? pieceEnd(p.start) : cutAt(null, p.start)) : null;
  let eFix = p.end ? (p.whole ? pieceEnd(p.end) : cutAt(null, p.end)) : null;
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
    if (isSplitLine(o)) {
      // rev 2443: a line of several paths, whole: from the first end of the first path to the last end of the last, or the
      // whole turned; between its paths the thread goes as the engine makes it, the same both ways
      const pts = o.paths.flatMap((q) => linePoints(q as Parameters<typeof linePoints>[0]));
      segs.push({ sid: segs.length, u: nodeOf(pts[0]), v: nodeOf(pts[pts.length - 1]), w: plen(pts), pl: pts, col: o.id, kind: "satin", line: true, piece: true, split: true });
      continue;
    }
    const pts = linePoints(o.paths[0] as Parameters<typeof linePoints>[0]);
    // rev 2597: an open line sewn an even number of times ends where it begins: a ring too, out along the line and back,
    // reached at either of its two ends
    const loop = comesBack(o);
    if (o.paths[0].closed || loop) {
      const ring = loop ? [...pts, ...pts.slice(1, -1).reverse()] : d2(pts[0], pts[pts.length - 1]) < 1e-9 ? pts.slice(0, -1) : pts;
      if (ring.length < 2) continue;
      const c = middle(ring);
      const h = nodes.push({ p: c }) - 1;
      hubSet.add(h);
      const sid = segs.length;
      segs.push({ sid, u: h, v: h, w: plen([...ring, ring[0]]), pl: [c, c], col: o.id, kind: "satin", fill: true, ring: true });
      const nodeAt = loop ? [pts[0], pts[pts.length - 1]] : o.paths[0].nodes.map((n) => n.p as Vec2);
      ringHubs.push({ h, sid, id: o.id, ring, at: loop ? nodeAt : ring.length === nodeAt.length ? ring : ring.filter((q) => nodeAt.some((v) => d2(v, q) < 1e-9)) });
    } else {
      const u = nodeOf(pts[0]), v = nodeOf(pts[pts.length - 1]);
      segs.push({ sid: segs.length, u, v, w: plen(pts), pl: pts, col: o.id, kind: "satin", line: true, ...(plainLine(o) ? {} : { bare: true }) });
    }
  }
  // what later colours lay down (rev 1923), as ways the route may take under them, nothing to sew: a later column's
  // centre line, a node every STEP (the moves between them are covered: inside the column, sewn after the thread); a
  // later fill, a hub like the thread's own fills, entered FILL_MARGIN inside its outline (rev 1951).
  // Rev 2015 (case 6 of rule 1980): a node every STEP also inside a long segment of the centre line (before, only at its
  // vertices: a straight side of a patch's border had none, and the route could not run under it)
  const laterHubs: { h: number; rings: Vec2[][]; id?: string }[] = [];
  // rev 3038: a group is a way to pass under too, apart from its own hub: what entering it costs is not what passing costs
  for (const f of hubs) if (p.wholes?.by.has(f.id)) { const h = nodes.push({ p: middle(f.rings[0]) }) - 1; hubSet.add(h); laterHubs.push({ h, rings: f.rings, id: f.id }); }
  const laterNodes: { k: number; l: NonNullable<StradaAParams["later"]>[number] }[] = [];
  for (const l of p.later ?? []) {
    if (l.fill) { const h = nodes.push({ p: middle(l.rings[0]) }) - 1; hubSet.add(h); laterHubs.push({ h, rings: l.rings, id: l.id }); continue; }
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
  const bareLines = segs.some((g) => g.bare);
  const isHub = (i: number) => hubSet.has(i);
  const cutFrom = p.from && !p.start ? nodes.push({ p: p.from }) - 1 : null, cutTo = p.to && !p.end ? nodes.push({ p: p.to[0][0] }) - 1 : null;
  for (const k of [cutFrom, cutTo]) if (k !== null) hubSet.add(k);
  if (cutFrom !== null) sFix = cutFrom;
  if (cutTo !== null) eFix = cutTo;
  const N = nodes.length;
  // satin outlines, for «is it covered?»
  const sat: Sat[] = [];
  for (const o of satins) {
    // board B64: the rails with their curves (rev 2323: what measures reads the drawn rails, not their nodes)
    const r = drawnRails(o);
    if (!r) continue;
    const [x, y] = r;
    const poly = [...x, ...[...y].reverse()];
    const bb = [...poly, ...(p.cover?.[o.id] ?? []).flat()].reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
    const tris = p.cover?.[o.id];
    // the thread's thickness around it, as the metro's «trifilo»
    if (tris?.length) (bb[0] -= FILO), (bb[1] -= FILO), (bb[2] += FILO), (bb[3] += FILO);
    sat.push({ id: o.id, x, y, poly, bb, segs: segs.filter((s) => s.col === o.id).map((s) => s.sid), ...(tris && tris.length ? { tri: trifiloTest(tris) } : {}) });
  }
  for (const f of hubs) {
    const tris = p.wholes?.by.has(f.id) ? p.cover?.[f.id] : undefined, all = [...f.rings, ...(tris ?? [])].flat();
    const bb = all.reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]);
    if (tris?.length) (bb[0] -= FILO), (bb[1] -= FILO), (bb[2] += FILO), (bb[3] += FILO);
    sat.push({ id: f.id, x: [], y: [], poly: f.rings[0], bb, segs: [f.sid], rings: f.rings, ...(tris?.length ? { tri: trifiloTest(tris) } : {}) });
  }
  // Contract rev 2186 (the human decision-maker, case 19): the order rule. For each piece of a column, the thread's fills drawn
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
  // rev 3038: a group lying on a fill drawn before it is sewn after it, as a column is
  if (p.drawn && p.wholes)
    for (const f of hubs) {
      const at = p.drawn[f.id];
      if (!p.wholes.by.has(f.id) || at === undefined) continue;
      const lies = (a: Vec2[][], b: Vec2[][]) => a.some((r) => r.some((q, i) => { const n = r[(i + 1) % r.length], m = Math.max(1, Math.ceil(d2(q, n) / 0.25)); for (let k = 0; k < m; k++) { const x: Vec2 = [q[0] + ((n[0] - q[0]) * k) / m, q[1] + ((n[1] - q[1]) * k) / m]; if (insideRings(x, b) && !b.some((s) => nearEdge(x, s))) return true; } return false; }));
      for (const g of hubs) if (g !== f && p.drawn[g.id] !== undefined && p.drawn[g.id] < at && (lies(f.rings, g.rings) || lies(g.rings, f.rings))) (below.get(f.sid) ?? below.set(f.sid, []).get(f.sid)!).push(g.sid);
    }
  // board B241: a column's pieces after the closed lines named for it; the pieces waiting for each line (ordered)
  const waits = new Map<number, number[]>();
  if (p.sewnAfter)
    for (const g of segs)
      for (const r of ringHubs.filter((r) => !g.fill && p.sewnAfter![g.col]?.includes(r.id))) {
        (below.get(g.sid) ?? below.set(g.sid, []).get(g.sid)!).push(r.sid);
        (waits.get(r.sid) ?? waits.set(r.sid, []).get(r.sid)!).push(g.sid);
      }
  timing.orderPieces = below.size;
  const hubOfSid = new Map(hubs.map((f) => [f.sid, f.h]));
  // the moves between a fill's hub and a node (for the order rule's pricing), filled once the moves are made
  const hubMoves = new Map<string, string[]>();
  // what later threads lay down: covers, always sewn after this thread
  // rev 2090 (rule rev 2059 in the route): a running or triple line sewn after covers within LINE_COVER of its line
  const later = (p.later ?? []).map((l) => { const b = (l.line ?? l.rings.flat()).reduce<[number, number, number, number]>((b, q) => [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])], [Infinity, Infinity, -Infinity, -Infinity]); const m = l.line ? LINE_COVER : 0; return { ...l, bb: [b[0] - m, b[1] - m, b[2] + m, b[3] + m] as [number, number, number, number] }; });
  const onLine = (q: Vec2, P: Vec2[]) => { for (let i = 1; i < P.length; i++) if (segDist(q, P[i - 1], P[i]) <= LINE_COVER) return true; return false; };
  // speed (board B175): what is asked of a point is asked only of what comes near its square mm; the answer is the same
  type Later = (typeof later)[number];
  const laterHas = (q: Vec2, l: Later) => q[0] >= l.bb[0] && q[0] <= l.bb[2] && q[1] >= l.bb[1] && q[1] <= l.bb[3] && (l.line ? onLine(q, l.line) : l.fill ? deepIn(q, l.rings, marginOf(l.id)) : insideRings(q, l.rings));
  const laterNear = cellsOf(later.flatMap((l): { l: Later; side: [Vec2, Vec2] | null; bb: Box }[] => (l.line ? l.line.slice(1).map((b, k) => ({ l, side: [l.line![k], b] as [Vec2, Vec2] | null, bb: boxAround([l.line![k], b], LINE_COVER) })) : [{ l, side: null as [Vec2, Vec2] | null, bb: l.bb }])));
  const laterAt = (q: Vec2) => laterNear(q, ({ l, side }) => (side ? q[0] >= l.bb[0] && q[0] <= l.bb[2] && q[1] >= l.bb[1] && q[1] <= l.bb[3] && segDist(q, side[0], side[1]) <= LINE_COVER : laterHas(q, l)));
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
    for (let x = Math.floor((s.bb[0] - 0.05) / CELL); x <= Math.floor((s.bb[2] + 0.05) / CELL); x++)
      for (let y = Math.floor((s.bb[1] - 0.05) / CELL); y <= Math.floor((s.bb[3] + 0.05) / CELL); y++) {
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
  /** Rev 2457 (board B58): the piece of column i q lies on: the piece of the row that passes there. A row joins the points
   *  of the two rails at the same part of their lengths, and belongs to the piece whose centre line its middle lies on.
   *  Before, the piece with the nearest vertex: on a column of few nodes a point over the part already sewn was given to
   *  the part sewn later (nonottimizza: 5.14 mm over the sewing the judge did not see). */
  const ROW = 0.2;
  const rowsOf = new Map<number, { a: Vec2; b: Vec2; m: Vec2; r: number; k: number }[]>();
  const rowPiece = (q: Vec2, i: number): number => (sat[i].segs.length < 2 ? sat[i].segs[0] ?? -1 : rowOf(q, i)?.k ?? -1);
  const rowOf = (q: Vec2, i: number): { m: Vec2; k: number } | null => {
    const s = sat[i];
    let rows = rowsOf.get(i);
    if (!rows) {
      const lx = plen(s.x), ly = plen(s.y), n = Math.max(1, Math.ceil(Math.max(lx, ly) / ROW));
      const onLine = (m: Vec2) => { let k = -1, bd = Infinity; for (const g of s.segs) { const d = d2(proj(m, segs[g].pl), m); if (d < bd) (bd = d), (k = g); } return k; };
      rows = Array.from({ length: n + 1 }, (_, j) => {
        const a = pointAt(s.x, (lx * j) / n), b = pointAt(s.y, (ly * j) / n), m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        return { a, b, m, r: d2(a, b) / 2, k: onLine(m) };
      });
      rowsOf.set(i, rows);
    }
    let at: { m: Vec2; k: number } | null = null, bd = Infinity;
    for (const w of rows) {
      // speed (board B176): the squares first, a hair wider: no root for a row that is far anyway
      const x = w.m[0] - q[0], y = w.m[1] - q[1];
      if (beyond(x * x + y * y, bd + w.r) || d2(w.m, q) - w.r >= bd) continue;
      const d = segDist(q, w.a, w.b); if (d < bd) (bd = d), (at = w);
    }
    return at;
  };
  /** Pieces of outline i with a centre-line point within JOINT of q. */
  const jointNear = (q: Vec2, i: number) => {
    const g = ptGrid[i], cx = Math.floor(q[0] / CELL), cy = Math.floor(q[1] / CELL), out: number[] = [];
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const { k, c } of g.get(ck(x, y)) ?? []) if (d2(c, q) <= JOINT) out.push(k);
    return out;
  };
  /** The same across the whole width (board B64): the row q lies on, as far from the joint as its middle is. */
  const jointAt = (q: Vec2, i: number) => {
    const w = sat[i].segs.length < 2 ? null : rowOf(q, i);
    return w ? [...new Set([...jointNear(q, i), ...jointNear(w.m, i)])] : jointNear(q, i);
  };
  /** For each sample along a→b, the column pieces that would cover it (null if one is not covered). */
  const covers = (a: Vec2, b: Vec2): number[][] | null => {
    const out: number[][] = [];
    for (let t = 0.1; t < 0.95; t += 0.2) {
      const q: Vec2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const c: number[] = [];
      for (const i of satAt(q)) {
        const s = sat[i];
        if (!(q[0] >= s.bb[0] && q[0] <= s.bb[2] && q[1] >= s.bb[1] && q[1] <= s.bb[3] && (s.rings ? deepIn(q, s.rings, marginOf(s.id)) || !!s.tri?.(q) : s.tri ? s.tri(q) : inside(q, s.poly)))) continue;
        const k = s.rings ? s.segs[0] : rowPiece(q, i);
        c.push(k);
      }
      if (later.length && laterAt(q)) c.push(ALWAYS);
      if (!c.length) return null;
      out.push(c);
    }
    return out;
  };
  // the steps of a line (an underlay's, a line sewn later) come back in every move along it: each worked out once and
  // shared, not once for every pair of points (a snowflake of 99 columns kept 10 GB)
  const stepKnown = new Map<string, number[][] | null>();
  const stepCovers = (a: Vec2, b: Vec2): number[][] | null => {
    const key = `${a.join()}|${b.join()}`;
    let c = stepKnown.get(key);
    if (c === undefined) stepKnown.set(key, (c = covers(a, b))), (timing.lineSteps = (timing.lineSteps ?? 0) + 1);
    return c;
  };
  /** Whether q lies in an outline of this thread, or within 0.05 mm of it. */
  const liesOn = (q: Vec2, s: (typeof sat)[number]): boolean =>
    q[0] >= s.bb[0] - 0.05 && q[0] <= s.bb[2] + 0.05 && q[1] >= s.bb[1] - 0.05 && q[1] <= s.bb[3] + 0.05 &&
    (s.rings ? insideRings(q, s.rings) || s.rings.some((r) => nearEdge(q, r)) || !!s.tri?.(q) : s.tri ? s.tri(q) : inside(q, s.poly) || nearEdge(q, s.poly));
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
      if (!liesOn(q, s)) continue;
      if (s.rings) { g.push({ i, k: s.segs[0], joint: [] }); continue; }
      g.push({ i, k: rowPiece(q, i), joint: JOINT > 0 ? jointAt(q, i) : [] });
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
  const baseConns: { u: number; v: number; w: number; key: string; pl: Vec2[]; cov: number[][] | null; trim?: boolean; spare?: boolean; id?: number; inner?: number; vis?: number; seen?: boolean; on?: Conn["on"] }[] = [];
  for (let i = 0; i < N; i++) if (!isHub(i)) for (const j of near(i)) {
    const a = nodes[i].p, b = nodes[j].p, dd = d2(a, b);
    if (isOver(dd, TRIM)) continue;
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
      if (La && Lb) for (const P of a.st) for (const Q of b.st) m = plDist(P, Q, m);
      else if (La || Lb) { const o = La ? b : a, l = La ? a : b; for (const q of o.r) for (const P of l.st) m = plDist([q, q], P, m); }
      else for (const p of a.r) for (const q of b.r) m = Math.min(m, d2(p, q));
    }
    return m;
  };
  /** Board B270 (rev 2904, 2946): the thread straight from a to b that lies on the cloth (mm), from border to border: on
   *  none of the thread's own outlines, under nothing sewn later (read every OPEN mm). Infinity: in one go beyond TRIM, or over a column
   *  not of `cols`, those it joins (that way is two shorter ones). */
  const OPEN = 0.05;
  const openOf = (a: Vec2, b: Vec2, cols: readonly string[]): number => {
    const L = d2(a, b), m = Math.max(1, Math.ceil(L / OPEN));
    const ways = stretchCounter(TRIM); // (the metro's own count, core/trattoScoperto.ts)
    for (let k = 0; k < m; k++) {
      const q: Vec2 = [a[0] + ((b[0] - a[0]) * (k + 0.5)) / m, a[1] + ((b[1] - a[1]) * (k + 0.5)) / m];
      const on = satAt(q).filter((i) => liesOn(q, sat[i]));
      if (on.some((i) => !cols.includes(sat[i].id))) return Infinity;
      if (on.length || (later.length > 0 && laterAt(q))) { ways.end(); continue; }
      ways.add(a, b, L / m, 0, 1);
      if (isOver(ways.longest(), TRIM)) return Infinity;
    }
    ways.end();
    return ways.list.reduce((n, w) => n + w.length, 0);
  };
  // (a line has no width: from its nodes to a column's the cloth between them counts too, not the way to the centre)
  const lineAt = new Map<number, string[]>();
  for (const g of segs) if (g.line) for (const k of [g.u, g.v]) if (!railsAt.has(k)) { const l = lineAt.get(k) ?? lineAt.set(k, []).get(k)!; if (!l.includes(g.col)) l.push(g.col); }
  const colsAt = (k: number): string[] => railsAt.get(k)?.map((x) => x.col) ?? lineAt.get(k) ?? [];
  let half = 0;
  for (const [k, l] of railsAt) for (const { r } of l) for (const q of r) half = Math.max(half, d2(nodes[k].p, q));
  const REACH = TRIM + 2 * half + STEP;
  const G2 = new Map<string, number[]>();
  const railNodes = [...railsAt.keys(), ...lineAt.keys()].sort((x, y) => x - y);
  for (const i of railNodes) { const k = `${Math.floor(nodes[i].p[0] / REACH)},${Math.floor(nodes[i].p[1] / REACH)}`; (G2.get(k) ?? G2.set(k, []).get(k)!).push(i); }
  const byRails = new Set<string>();
  const nearest = new Map<string, { i: number; j: number; open: number }>(); // from a node to another column, and to its ends: the least thread on the cloth
  for (const i of railNodes) {
    const [cx, cy] = [Math.floor(nodes[i].p[0] / REACH), Math.floor(nodes[i].p[1] / REACH)];
    const js: number[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const j of G2.get(`${cx + dx},${cy + dy}`) ?? []) if (j > i) js.push(j);
    for (const j of js.sort((x, y) => x - y)) {
      const a = nodes[i].p, b = nodes[j].p, dd = d2(a, b);
      if (!isOver(dd, TRIM) || (!railsAt.has(i) && !railsAt.has(j))) continue;
      if (isOver(railGap(i, j), TRIM)) {
        if (colsAt(i).some((c) => colsAt(j).includes(c))) continue;
        // board B270: the rung points farther than TRIM, the cloth between the two columns not: below, the best ones only
        const open = openOf(a, b, [...colsAt(i), ...colsAt(j)]);
        if (open < Infinity) for (const [x, y] of [[i, j], [j, i]]) for (const col of colsAt(y)) for (const at of nodes[y].junction ? ["", "end"] : [""]) {
          const k = `${x}|${col}|${at}`, was = nearest.get(k);
          if (!was || open < was.open - 1e-9) nearest.set(k, { i, j, open });
        }
        continue;
      }
      baseConns.push({ u: i, v: j, w: dd, key: `${i}-${j}`, pl: [a, b], cov: covers(a, b) });
      byRails.add(`${i}-${j}`);
    }
  }
  // (only toward a column that node had no way to yet: one more there is only more to search)
  const reached = new Set<string>();
  let cloth = 0;
  // the ways of board B270 found but not given to this search (p.cloth)
  const clothWays: [number, number][] = [];
  for (const { u, v } of baseConns) for (const [x, y] of [[u, v], [v, u]]) for (const col of colsAt(y)) reached.add(`${x}|${col}`);
  for (const [k, { i, j }] of nearest) {
    if (byRails.has(`${i}-${j}`) || reached.has(k.slice(0, k.lastIndexOf("|")))) continue;
    cloth++;
    clothWays.push([i, j]);
    if (!p.cloth) continue;
    const a = nodes[i].p, b = nodes[j].p;
    baseConns.push({ u: i, v: j, w: d2(a, b), key: `${i}-${j}`, pl: [a, b], cov: covers(a, b) });
    byRails.add(`${i}-${j}`);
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
      if (!isOver(railGap(c.u, c.v), TRIM)) continue;
      dropped++;
      if (nodes[c.u].junction && nodes[c.v].junction) baseConns[k] = { ...c, cov: null, trim: true };
      else baseConns.splice(k, 1);
    }
    timing.shortDropped = dropped;
  }
  // rev 2066 B: over the fill of another colour sewn before a move is in sight, allowed up to «Cucitura dritta fino a»
  // (TRIM) in one go; a move with a longer stretch there (outside the thread's outlines, not under a later thread): no
  // move; between two column ends a trim instead (as case 8)
  if (preSight.length) {
    let dropped = 0;
    for (let k = baseConns.length - 1; k >= 0; k--) {
      const c = baseConns[k];
      if (c.trim || !isOver(c.w, TRIM)) continue;
      const [a, b] = [c.pl[0], c.pl[c.pl.length - 1]], m = Math.max(1, Math.ceil(c.w / 0.05));
      let run = 0, worst = 0;
      for (let j = 0; j < m; j++) {
        const q: Vec2 = [a[0] + (b[0] - a[0]) * ((j + 0.5) / m), a[1] + (b[1] - a[1]) * ((j + 0.5) / m)];
        if (sightAt(q) && geometry(q).every((x) => x.i === -2) && !(later.length && laterAt(q))) worst = Math.max(worst, (run += c.w / m));
        else run = 0;
      }
      if (!isOver(worst, TRIM)) continue;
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
    else if (isOver(dd, TRIM) && !byRails.has(`${Math.min(i, j)}-${Math.max(i, j)}`)) baseConns.push({ u: Math.min(i, j), v: Math.max(i, j), w: dd, key: `${Math.min(i, j)}-${Math.max(i, j)}`, pl: [nodes[i].p, nodes[j].p], cov: null, trim: true });
  }
  // the fills: from every node up to TRIM from the outline (or inside it) a move to the hub, entering FILL_SE inside;
  // the way across under the fill is priced as from the entry to the hub's middle (`inner`, covered: the fill is sewn
  // after it or there); farther, a trim, from the outline itself (rev 2440: no passage to hide, and the engine takes S
  // and E there, rule 1922). Between two fills up to TRIM apart, a move between their nearest points.
  // Board B67 (rev 2465): TRIM from border to border, as for the later fills (rev 2440): the thread in sight. Before, from
  // the entries FILL_SE inside: two fills 2.4 mm apart were 3.0 and cost a trim
  // rev 3038: near a group what counts is the cloth between what is really sewn, as between two columns
  const sewnNear = (a: Vec2, b: Vec2, ids: readonly string[]) => ids.some((id) => p.wholes?.by.has(id)) && openOf(a, b, ids) < Infinity;
  for (const f of hubs) {
    for (let j = 0; j < N; j++) {
      if (isHub(j)) continue;
      // rev 2046: the distance to the fill from the column's rail nearest to it (where the needle is), the move itself
      // from the centre as before
      let q = nodes[j].p;
      { let bd = Infinity; for (const x of (railsAt.get(j) ?? []).filter((y) => !y.col.startsWith("L:"))) for (const r of x.r) { const dd0 = d2(r, entryOf(r, f.rings)); if (dd0 < bd) (bd = dd0), (q = r); } }
      const b = entryOf(q, f.rings), dd = d2(q, b), inner = d2(b, nodes[f.h].p);
      if (!isOver(toBorder(q, f.rings), TRIM) || (dd < REACH && sewnNear(nodes[j].p, entryOf(nodes[j].p, f.rings), [f.id, ...colsAt(j)]))) { const qc = nodes[j].p, bc = entryOf(qc, f.rings); baseConns.push({ u: f.h, v: j, w: dd, key: `f${f.h}-${j}`, pl: [bc, qc], cov: d2(bc, qc) < 1e-6 ? null : covers(bc, qc), inner }); if (!p.wholes?.by.has(f.id)) continue; }
      // (a group near enough to be sewn to may have no way inside that begins or ends there: a trim is always a way too)
      if (nodes[j].junction) baseConns.push({ u: f.h, v: j, w: dd, key: `f${f.h}-${j}t`, pl: [ringNear(q, f.rings).p, nodes[j].p], cov: null, trim: true, inner });
    }
  }
  for (let x = 0; x < hubs.length; x++) for (let y = x + 1; y < hubs.length; y++) {
    const F = hubs[x], H = hubs[y];
    // the nearest pair of points: each ring's vertices against the other's sides, both ways
    let bd = Infinity, pa: Vec2 = nodes[F.h].p, pb: Vec2 = nodes[H.h].p;
    for (const r of F.rings) for (const q of r) { const n = ringNear(q, H.rings); if (n.d < bd) (bd = n.d), (pa = q), (pb = n.p); }
    for (const r of H.rings) for (const q of r) { const n = ringNear(q, F.rings); if (n.d < bd) (bd = n.d), (pb = q), (pa = n.p); }
    const a = entryOf(pb, F.rings), b = entryOf(pa, H.rings), dd = d2(a, b), inner = d2(a, nodes[F.h].p) + d2(b, nodes[H.h].p), far = isOver(bd, TRIM) && !(bd < REACH && sewnNear(a, b, [F.id, H.id]));
    baseConns.push({ u: F.h, v: H.h, w: dd, key: `f${F.h}-f${H.h}${far ? "t" : ""}`, pl: far ? [pa, pb] : [a, b], cov: far || dd < 1e-6 ? null : covers(a, b), trim: far, inner });
    if (!far && [F.id, H.id].some((id) => p.wholes?.by.has(id))) baseConns.push({ u: F.h, v: H.h, w: dd, key: `f${F.h}-f${H.h}t`, pl: [pa, pb], cov: null, trim: true, inner });
  }
  // study rev 2058–2059: the rings. From every node up to TRIM from a ring's nearest vertex a move to its hub (that
  // vertex the hub's end of it), farther a trim from the column ends; between two rings a move for every pair of
  // vertices up to TRIM apart (else a trim between the nearest pair); between a ring and a fill, as between two fills
  const nearV = (r: (typeof ringHubs)[number], q: Vec2) => { let b = r.at[0], bd = Infinity; for (const v of r.at) { const dd = d2(v, q); if (dd < bd) (bd = dd), (b = v); } return { v: b, d: bd }; };
  for (const r of ringHubs) {
    for (let j = 0; j < N; j++) {
      if (isHub(j)) continue;
      const q = nodes[j].p, { v, d } = nearV(r, q);
      // (board B270: from a column the cloth between them, not the way to its centre)
      const more = isOver(d, TRIM) && d < REACH && railsAt.has(j) && openOf(q, v, colsAt(j)) < Infinity;
      if (more) { cloth++; clothWays.push([r.h, j]); }
      if (!isOver(d, TRIM) || (more && p.cloth)) baseConns.push({ u: r.h, v: j, w: d, key: `r${r.h}-${j}`, pl: [v, q], cov: d < 1e-6 ? null : covers(v, q) });
      else if (nodes[j].junction) baseConns.push({ u: r.h, v: j, w: d, key: `r${r.h}-${j}t`, pl: [v, q], cov: null, trim: true });
    }
    for (const f of hubs) {
      let bd = Infinity, pa: Vec2 = r.at[0];
      for (const v of r.at) { const n = ringNear(v, f.rings); if (n.d < bd) (bd = n.d), (pa = v); }
      const b = entryOf(pa, f.rings), dd = d2(pa, b), far = isOver(toBorder(pa, f.rings), TRIM);
      baseConns.push({ u: Math.min(r.h, f.h), v: Math.max(r.h, f.h), w: dd, key: `r${r.h}-f${f.h}${far ? "t" : ""}`, pl: r.h < f.h ? [pa, b] : [b, pa], cov: far || dd < 1e-6 ? null : covers(pa, b), trim: far, inner: d2(b, nodes[f.h].p) });
    }
  }
  for (let x = 0; x < ringHubs.length; x++) for (let y = x + 1; y < ringHubs.length; y++) {
    const A = ringHubs[x], B = ringHubs[y];
    let bd = Infinity, pa = A.at[0], pb = B.at[0], n = 0;
    A.at.forEach((a, ia) => B.at.forEach((b, ib) => {
      const dd = d2(a, b);
      if (dd < bd) (bd = dd), (pa = a), (pb = b);
      if (!isOver(dd, TRIM)) { n++; baseConns.push({ u: A.h, v: B.h, w: dd, key: `r${A.h}-r${B.h}-${ia}-${ib}`, pl: [a, b], cov: dd < 1e-6 ? null : covers(a, b) }); }
    }));
    if (!n) baseConns.push({ u: A.h, v: B.h, w: bd, key: `r${A.h}-r${B.h}t`, pl: [pa, pb], cov: null, trim: true });
  }
  // a later fill: from every node up to TRIM from it a move to its hub, FILL_MARGIN inside (the way across under it is
  // hidden, priced as before); from the thread's own fills; and (rev 2440) from another later fill. No trim to it: there
  // is nothing to sew there.
  // Rev 2440 (case v1 «attraversa»): TRIM is for the thread in sight, from border to border: from the column's rail (as
  // rev 2046 for the thread's own fills) to the fill's outline, FILL_MARGIN not counted (it is under the fill)
  for (const k of [cutFrom, cutTo]) if (k !== null) {
    const lines = k === cutTo ? p.to! : [[nodes[k].p]];
    // the nearest two points between where the needle may be here and what is there
    const trim = (u: number, from: readonly Vec2[], near?: (q: Vec2) => Vec2) => {
      let w = Infinity, pl: [Vec2, Vec2] = [from[0], lines[0][0]];
      for (const l of lines) {
        for (const a of from) { const b = proj(a, l), d = d2(a, b); if (d < w) (w = d), (pl = [a, b]); }
        if (near) for (const b of l) { const a = near(b), d = d2(a, b); if (d < w) (w = d), (pl = [a, b]); }
      }
      baseConns.push({ u, v: k, w, key: `${u}-${k}`, pl, cov: null, trim: true });
    };
    for (const j of junctions) trim(j, [nodes[j].p]);
    for (const f of hubs) trim(f.h, f.rings.flat(), (q) => ringNear(q, f.rings).p);
    for (const x of ringHubs) trim(x.h, x.at);
  }
  const boxes = laterHubs.map((f) => boxed(f));
  /** Between two boxes, at most (mm). */
  const apartBy = (a: readonly number[], b: readonly number[]) => Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]));
  /** The longest stretch in sight of a move: on none of the thread's outlines, under nothing sewn later. */
  const inTheOpen = (a: Vec2, b: Vec2) => {
    const L = d2(a, b), m = Math.max(1, Math.ceil(L / 0.01));
    let run = 0, worst = 0;
    for (let k = 0; k < m; k++) {
      const q: Vec2 = [a[0] + ((b[0] - a[0]) * (k + 0.5)) / m, a[1] + ((b[1] - a[1]) * (k + 0.5)) / m];
      const on = geometry(q).some((x) => x.i !== -2) || later.some((l) => !l.line && q[0] >= l.bb[0] && q[0] <= l.bb[2] && q[1] >= l.bb[1] && q[1] <= l.bb[3] && insideRings(q, l.rings));
      worst = Math.max(worst, (run = on ? 0 : run + L / m));
    }
    return worst - L / m; // read a hundredth of a mm at a time
  };
  const short = (a: Vec2, b: Vec2) => !isOver(inTheOpen(a, b), TRIM);
  for (const [fi, f] of laterHubs.entries()) {
    const c = nodes[f.h].p;
    /** From q to the fill's outline (0 inside). */
    const gap = (q: Vec2) => (isOver(apartBy([q[0], q[1], q[0], q[1]], boxes[fi]), TRIM) ? Infinity : insideRings(q, f.rings) ? 0 : ringNear(q, f.rings).d);
    for (let j = 0; j < N; j++) {
      if (isHub(j)) continue;
      const q = nodes[j].p;
      if (isOver(Math.min(gap(q), ...(railsAt.get(j) ?? []).flatMap((x) => x.r.map(gap))), TRIM)) continue;
      const b = entryOf(q, f.rings, entryIn(f.id)), dd = d2(q, b);
      if (short(b, q)) baseConns.push({ u: f.h, v: j, w: dd, key: `l${f.h}-${j}`, pl: [b, q], cov: dd < 1e-6 ? null : covers(b, q), inner: d2(b, c) });
    }
    for (const F of hubs) {
      if (F.id === f.id) continue;
      let bd = Infinity, pa: Vec2 = nodes[F.h].p, pb: Vec2 = c;
      for (const r of F.rings) for (const q of r) { const n = ringNear(q, f.rings); if (n.d < bd) (bd = n.d), (pa = q), (pb = n.p); }
      for (const r of f.rings) for (const q of r) { const n = ringNear(q, F.rings); if (n.d < bd) (bd = n.d), (pb = q), (pa = n.p); }
      const a = entryOf(pb, F.rings), b = entryOf(pa, f.rings, entryIn(f.id)), dd = d2(a, b);
      if (short(a, b)) baseConns.push({ u: F.h, v: f.h, w: dd, key: `f${F.h}-l${f.h}`, pl: [a, b], cov: dd < 1e-6 ? null : covers(a, b), inner: d2(a, nodes[F.h].p) + d2(b, c) });
    }
    // two later fills: where they come within TRIM of each other, the place with the shortest way between their middles
    // (along two sides facing each other every point is as near: the first corner would be a detour)
    for (let y = fi + 1; y < laterHubs.length; y++) {
      const H = laterHubs[y], ch = nodes[H.h].p;
      if (isOver(apartBy(boxes[fi], boxes[y]), TRIM)) continue;
      let best: { a: Vec2; b: Vec2; w: number; inner: number } | null = null;
      for (const [P, O, back] of [[f, H, false], [H, f, true]] as const) for (const r of P.rings) for (let i = 0; i < r.length; i++) {
        const u = r[i], v = r[(i + 1) % r.length], m = Math.max(1, Math.ceil(d2(u, v) / STEP));
        for (let k = 0; k < m; k++) {
          const q: Vec2 = [u[0] + ((v[0] - u[0]) * k) / m, u[1] + ((v[1] - u[1]) * k) / m];
          const over = insideRings(q, O.rings), n = ringNear(q, O.rings);
          if (!over && isOver(n.d, TRIM)) continue;
          const e = entryOf(over ? q : n.p, P.rings, entryIn(P.id)), g = entryOf(q, O.rings, entryIn(O.id)), [a, b] = back ? [g, e] : [e, g];
          const w = d2(a, b), inner = d2(a, c) + d2(b, ch);
          if ((!best || w + inner < best.w + best.inner - 1e-9) && short(a, b)) best = { a, b, w, inner };
        }
      }
      if (best) baseConns.push({ u: f.h, v: H.h, w: best.w, key: `l${f.h}-l${H.h}`, pl: [best.a, best.b], cov: best.w < 1e-6 ? null : covers(best.a, best.b), inner: best.inner });
    }
  }
  // rev 2090–2092 (the human decision-maker, prove 1b and 2b): along a running or triple line sewn after, a move may follow the
  // line (covered, rule rev 2059), not only go straight from node to node: from each node up to TRIM from the line
  // (straight to its nearest point), along the line, to another such node. Case A, an option (alongLines, on by
  // default): longer than «Cucitura dritta fino a»; off, up to it as any move.
  // Rev 2169 (the human decision-maker, case 20): the thread's fills are such nodes too, entered FILL_SE inside where the line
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
        if (!isOver(n.d, TRIM)) at.push({ j, ...n });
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
        for (const x of samples) { const a = atOf(x); if (!isOver(a.d, TRIM)) run.push(a); else flush(); }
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
        const near = (X: At, Y: At) => { if (!X.from || Y.from) return false; const f = hubs.find((h) => h.h === X.j)!, q = nodes[Y.j].p; return !isOver(toBorder(q, f.rings), TRIM); };
        if (near(A, B) || near(B, A)) return;
        const pl: Vec2[] = [A.from ?? nodes[A.j].p, A.e, ...piece(A.s, B.s), B.e, B.from ?? nodes[B.j].p].filter((q, i, a) => i === 0 || d2(q, a[i - 1]) > 1e-9);
        if (pl.length < 2) return;
        const w = pl.reduce((s, q, i) => (i ? s + d2(pl[i - 1], q) : 0), 0);
        if (!isOver(w, TRIM) || (!ALONG && isOver(w, TRIM))) return; // up to TRIM the straight moves are there already
        // rev 2193–2194: the stretches off the line, to it and from it (in sight; the way along it is in its holes)
        const vis = d2(A.from ?? nodes[A.j].p, A.e) + d2(B.e, B.from ?? nodes[B.j].p);
        // covered: a later thread's line, the stretches on and off the line as any move, the way along it covered by
        // the line; the thread's own line covers it if sewn after it (the stretches off it, within TRIM, as any move)
        let cov: number[][] | null = [];
        if (own) cov = [[own.sid]];
        else for (let i = 1; i < pl.length && cov; i++) { const c = stepCovers(pl[i - 1], pl[i]); if (c) for (const x of c) cov.push(x); else cov = null; }
        const u = Math.min(A.j, B.j), v = Math.max(A.j, B.j), inner = (A.inner ?? 0) + (B.inner ?? 0);
        const tag = (X: At) => (X.from ? `@${X.s.toFixed(2)}` : "");
        baseConns.push({ u, v, w, key: keyOf(u, v) + (A.from || B.from ? (u === A.j ? tag(A) + tag(B) : tag(B) + tag(A)) : ""), pl: u === A.j ? pl : [...pl].reverse(), cov, ...(A.from || B.from ? { inner } : {}), ...(own ? { seen: true, on: { line: own.id, from: u === A.j ? A.e : B.e, to: u === A.j ? B.e : A.e, vis } } : {}) });
        added++;
      };
      for (let x = 0; x < at.length; x++) for (let y = x + 1; y < at.length; y++) pair(at[x], at[y]);
      for (const H of atH) for (const A of at) pair(A, H);
      for (let x = 0; x < atH.length; x++) for (let y = x + 1; y < atH.length; y++) pair(atH[x], atH[y]);
    };
    later.forEach((l, li) => { if (l.line && !l.still && l.line.length >= 2) along(l.line, l.bb, (u, v) => `a${li}-${u}-${v}`, null); });
    if (ALONG) for (const sg of segs) if (sg.line && !sg.ring && !sg.split && !sg.bare && sg.pl.length >= 2) along(sg.pl, bbOfPl(sg.pl), (u, v) => `o${sg.sid}-${u}-${v}`, { sid: sg.sid, ends: [sg.u, sg.v], id: sg.col });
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
  // rev 2443: a trim measures from where the needle really leaves a piece to where it really enters the next, not from
  // centre to centre: here the shorter of the two ways of sewing it; the walks then measure it in their own (`cutsOf`)
  if (VS || p.objectEnds) {
    const byNode = new Map<number, Seg[]>();
    for (const s of segs) if (!s.fill && !s.ring) for (const n of new Set([s.u, s.v])) (byNode.get(n) ?? byNode.set(n, []).get(n)!).push(s);
    const known = new Map<number, { out: Vec2[]; in: Vec2[] } | null>();
    const endsAt = (n: number) => {
      if (!known.has(n)) {
        const got = (byNode.get(n) ?? []).flatMap((s) => [s.u === n ? s.pl : null, s.v === n ? [...s.pl].reverse() : null].flatMap((l) => (l ? [{ out: pieceEnds(s, [...l].reverse(), true).last, in: pieceEnds(s, l, true).first }] : [])));
        known.set(n, got.length ? { out: got.map((x) => x.out), in: got.map((x) => x.in) } : null);
      }
      return known.get(n)!;
    };
    // rev 3094: to a part and from it, also from either corner of a column's head: sewn whole it may begin on each (`wholeOf`)
    const atHead = (n: number) => !VS || !p.objectEnds ? [] : [...new Set((byNode.get(n) ?? []).flatMap((x) => (x.line ? [] : [x.col])))].flatMap((id) => {
      const o = satins.find((x) => x.id === id), l = o ? drawnRails(o) : null;
      return l ? [0, 1].map((k) => l.map((q) => q[k ? q.length - 1 : 0])).filter(([x, y]) => d2([(x[0] + y[0]) / 2, (x[1] + y[1]) / 2], nodes[n].p) < 0.5).flat() : [];
    });
    for (const c of baseConns) if (c.trim) {
      if (c.v === cutFrom || c.v === cutTo) {
        const e = endsAt(c.u), z = c.v === cutFrom ? [[nodes[cutFrom!].p]] : p.to!;
        if (e) c.w = Math.min(...[...(c.v === cutFrom ? e.in : e.out), ...atHead(c.u)].flatMap((x) => z.map((l) => d2(x, proj(x, l)))));
        continue;
      }
      const a = endsAt(c.u) ?? { out: [c.pl[0]], in: [c.pl[0]] }, z = c.pl[c.pl.length - 1], b = endsAt(c.v) ?? { out: [z], in: [z] };
      let w = Infinity;
      for (const [o, i] of [[a.out, b.in], [b.out, a.in]]) for (const x of o) for (const y of i) w = Math.min(w, d2(x, y));
      c.w = w;
    }
  }
  // a number per move (after the pieces' sid), for the judge's caches (module s)
  baseConns.forEach((c, i) => (c.id = i));
  const orderHubs = new Set(hubs.map((f) => f.h));
  if (below.size) for (const c of baseConns) for (const [h, nd] of [[c.u, c.v], [c.v, c.u]]) if (orderHubs.has(h)) (hubMoves.get(`${h}:${nd}`) ?? hubMoves.set(`${h}:${nd}`, []).get(`${h}:${nd}`)!).push(c.key);
  timing.clothMoves = cloth;
  timing.moves = Date.now() - t1;

  // rev 2457 (board B58): the mm of a move no column (of ours, or sewn later) lies on, every 0.1 mm of its line
  const openMm = (l: Vec2[]): number => {
    let v = 0;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], L = d2(a, b), n = Math.max(1, Math.ceil(L / 0.1));
      for (let k = 0; k < n; k++) { const u = (k + 0.5) / n, q: Vec2 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; if (!satAt(q).some((x) => liesOn(q, sat[x])) && !(later.length && laterAt(q))) v += L / n; }
    }
    return v;
  };
  // the thread leaves a visit from the rail facing the move, not from its centre (as the judge's exit): the lines that
  // leave so from either end; the least of them, the judge corrects it up
  const leaving = (k: number, l: Vec2[]): Vec2[] | null => {
    const r = (railsAt.get(k) ?? []).filter((x) => !x.col.startsWith("L:")).flatMap((x) => x.r), nx = l.find((q) => d2(q, l[0]) > 0.05);
    return r.length && nx ? [r.reduce((m, q) => (d2(q, nx) < d2(m, nx) ? q : m)), ...l.slice(1)] : null;
  };
  for (const c of baseConns) if (!c.trim && !c.cov && c.w > 1e-6) {
    const w = [leaving(c.u, c.pl), leaving(c.v, [...c.pl].reverse())].flatMap((l) => (l ? [openMm(l)] : []));
    c.vis = Math.min(openMm(c.pl), ...w);
  }
  if (p.apart) {
    const c = nodes.map((_, i) => i), f = (x: number): number => (c[x] === x ? x : (c[x] = f(c[x])));
    const first = new Map<string, number>();
    for (const g of segs) { c[f(g.u)] = f(g.v); if (!first.has(g.col)) first.set(g.col, g.u); c[f(g.u)] = f(first.get(g.col)!); }
    for (const [k, g] of wayOf) c[f(k)] = f(g.u);
    // the islands: what is joined with no thread in sight; then the ways in sight between them, the shortest first
    const seen = (b: (typeof baseConns)[number]) => (b.cov ? 0 : b.vis ?? b.w);
    for (const b of baseConns) if (!b.trim && seen(b) < 0.05) c[f(b.u)] = f(b.v);
    const isle = nodes.map((_, i) => f(i)), idsOf = (at: (n: number) => number) => { const out = new Map<number, string[]>(); for (const [id, n] of first) (out.get(at(n)) ?? out.set(at(n), []).get(at(n))!).push(id); return out; };
    const isles = idsOf((n) => isle[n]), bridges = new Map<number, { to: number; w: number }[]>();
    const ways = [...baseConns.flatMap((b) => (b.trim ? [] : [{ u: b.u, v: b.v, w: seen(b) }])), ...clothWays.map(([u, v]) => ({ u, v, w: d2(nodes[u].p, nodes[v].p) }))].sort((a, b) => a.w - b.w);
    for (const { u, v, w } of ways) if (f(u) !== f(v)) {
      c[f(u)] = f(v);
      for (const [x, to] of [[isle[u], isle[v]], [isle[v], isle[u]]]) (bridges.get(x) ?? bridges.set(x, []).get(x)!).push({ to, w });
    }
    // its two ends: the two islands farthest apart along those ways, and those nearly as far (the mm in sight are an
    // estimate). Every other way is walked twice, there and back, in sight; the ways between the two ends once
    const farther = (from: number) => {
      const got = new Map([[from, 0]]), queue = [from];
      for (let i = 0; i < queue.length; i++) for (const b of bridges.get(queue[i]) ?? []) if (!got.has(b.to)) { got.set(b.to, got.get(queue[i])! + b.w); queue.push(b.to); }
      const own = [...got].filter(([x]) => isles.has(x)), most = Math.max(...own.map(([, d]) => d));
      return { at: own.find(([, d]) => d > most - 1e-6)![0], ids: own.filter(([, d]) => d > Math.max(most / 2, most - END_NEAR)).flatMap(([x]) => isles.get(x)!) };
    };
    const got = [...idsOf(f)].map(([, ids]) => {
      const a = farther(isle[first.get(ids[0])!]).at, b = farther(a), back = farther(b.at);
      return { ids, ends: a === b.at ? null : ([back.ids, b.ids] as [string[], string[]]) };
    });
    if (p.apart(got)) return null;
  }
  /** The mm in sight the judge found on a move's real line, when more than its price said (the next round's price). */
  const SEEN = new Map<string, number>();
  // rev 2443: a trim found longer in the way it was walked is priced so in the rounds after (SEEN, as the mm in sight)
  const priced = (LATE: Set<string>): Conn[] => baseConns.map((b0): Conn => { const b = b0.trim && SEEN.has(b0.key) ? { ...b0, w: SEEN.get(b0.key)! } : b0; return { ...b, id: b.id!, ...priceMove(b, LATE, OVER, SEEN) }; });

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
    const at = (u: number) => geometry([sa[0] + (sb[0] - sa[0]) * u, sa[1] + (sb[1] - sa[1]) * u]);
    const sigOf = (g: ReturnType<typeof geometry>) => g.map((x) => `${x.i}:${x.k}:${x.joint.join(",")}`).join("|");
    let sig = "", from = 0;
    for (let j = 0; j < m; j++) {
      const u = (j + 0.5) / m, g = at(u), sg = sigOf(g);
      if (!out.length) out.push({ g, len: 0 });
      else if (sg !== sig) {
        // board B64: where a run ends, halved down to under 0.01 mm (the metro's step): at the samples' own step a piece
        // of 1.01 mm was read as 0.99
        let a = (j - 0.5) / m, b = u;
        for (let k = 0; k < 3; k++) { const c = (a + b) / 2; if (sigOf(at(c)) === sig) a = c; else b = c; }
        const cut = (a + b) / 2;
        out[out.length - 1].len = (cut - from) * Ls; from = cut;
        out.push({ g, len: 0 });
      }
      sig = sg;
    }
    out[out.length - 1].len = (1 - from) * Ls;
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
  /**
   * Board B241: a line the pieces waiting for it come after, put in a walk: at its last pass before the first of them is
   * sewn; none: there and back from where that piece begins (the thread lies in the part, whose pieces cover it). The
   * walk's other passes there that only go and come back are taken out.
   */
  const ringWays = new Map<string, Conn>();
  if (waits.size)
    for (const r of ringHubs) if (waits.has(r.sid))
      for (const c of baseConns) if (c.u === r.h || c.v === r.h) {
        const k = `${r.h}:${c.u === r.h ? c.v : c.u}`, was = ringWays.get(k);
        if (!was || c.w < was.w) ringWays.set(k, { ...c, id: c.id!, kind: c.trim ? "trim" : c.cov ? "covered" : "sight", cost: c.w } as Conn);
      }
  const sewnBefore = (route: Item[], f: (typeof ringHubs)[number], loop: Item) => {
    const wait = new Set(waits.get(f.sid)), last = new Map<number, number>();
    const move = (e: Item | undefined) => !!e && e.kind !== "satin";
    for (let t = route.length - 1; t > 0; t--) {
      const a = route[t - 1], b = route[t];
      if (move(a) && move(b) && a.to === f.h && b.from === f.h && a.from === b.to) route.splice(t - 1, 2), t--;
    }
    while (move(route[0]) && route[0].from === f.h && route.length > 1 && sFix === null) route.shift();
    while (move(route[route.length - 1]) && route[route.length - 1].to === f.h && eFix === null) route.pop();
    route.forEach((e, t) => { if (e.kind === "satin" && wait.has(e.sid!)) last.set(e.sid!, t); });
    const first = Math.min(...last.values());
    for (let t = Math.min(first, route.length) - 1; t >= 0; t--) if (route[t].to === f.h) { route.splice(t + 1, 0, loop); return; }
    const x = route[first]?.from, c = x === undefined ? undefined : ringWays.get(`${f.h}:${x}`);
    if (!c) { route.push(loop); return; }
    const way = (from: number, to: number): Item => ({ e: c, from, to, line: c.u === from ? c.pl : [...c.pl].reverse(), kind: c.kind, key: c.key, w: c.w, cov: c.cov });
    route.splice(first, 0, way(x!, f.h), loop, way(f.h, x!));
  };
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
      if (waits.has(f.sid)) { sewnBefore(route, f, loop); continue; }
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
    if (SAME && !bareLines) return out;
    route.forEach((e, i) => {
      if (e.kind === "satin" && e.hidden && e.e.kind === "satin" && e.e.line && !e.e.ring && !e.e.piece && (!SAME || e.e.bare) && isOver(e.w, TRIM)) out.add(i);
      else if (SAME) return;
      else if (e.e.kind === "satin" && e.e.ring) {
        const prev = route[i - 1], next = route[i + 1], r = ringOfSid.get(e.e.sid)!;
        const S = prev && prev.to === r.h ? prev.line[prev.line.length - 1] : next && next.from === r.h ? next.line[0] : r.ring[0];
        const E = next && next.from === r.h ? next.line[0] : S;
        if (isOver(plen(arc(r, S, E)), TRIM)) out.add(i);
      } else if (e.kind !== "satin" && ringOfHub.has(e.to)) {
        const nx = route[i + 1], r = ringOfHub.get(e.to)!;
        if (nx && nx.kind !== "satin" && nx.from === r.h && isOver(plen(arc(r, e.line[e.line.length - 1], nx.line[0])), TRIM)) out.add(i);
      }
    });
    return out;
  };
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
  /** Where a fill of the route is entered and left (undefined: left to the engine), as `pack` writes it. */
  const fillEnds = (route: readonly Item[], i: number): { s?: Vec2; e?: Vec2 } => {
    const q = route[i - 1], n = route[i + 1], f = hubs.find((x) => x.sid === route[i].sid);
    const x = n && f && n.kind !== "satin" && n.kind !== "trim" && n.from === f.h ? crossOut(n.line, f.rings) : null;
    return { s: q?.line[q.line.length - 1], e: n && (x?.at ?? n.line[0]) };
  };
  const STOP = {};
  // rev 3038: the ways to the sides of the groups found far from where their own way begins or ends, in this round
  const groupSides = new Set<string>();
  /**
   * `bound` (module s): the best walk of the round so far. A walk that cannot be better than it (more moves over the
   * limit; or as many, and as many or more moves under) is not judged to the end: null. A walk that can be better is
   * judged in full, as before.
   */
  const judge = (route: Item[], bound?: { long: number; under: number; order?: number; vis?: number }): { vis: number; long: Set<string>; under: Set<string>; lostEntry: Set<string>; sparse: Set<string>; order: number; orderKeys: Set<string>; shown: number } | null => {
    for (const e of route) if (e.kind !== "satin") { delete e.exit; delete e.sparse; delete e.sparseLen; delete e.straightIn; e.vis = 0; e.shown = 0; }
    let visSum = 0, shownSum = 0;
    // rev 2122: where the visit before a move ends (its line's end, the centre: the engine's last point), when the move
    // leaves from the rail (exit)
    const exitFrom = new Map<Item, Vec2>();
    // rev 2368: the moves that join two visits of the same column (no passage between: the engine sews one stitch, or
    // trims beyond its trim distance), and the column of the visit just sewn while the move after it is read
    const joinMove = new Map<string, [Vec2, Vec2] | null>();
    let lastVisitCol: string | null = null;
    let visitEnd: Vec2 | null = null;
    const left = new Map<number, number>();
    for (const e of route) if (e.kind === "satin") left.set(e.sid!, (left.get(e.sid!) ?? 0) + 1);
    const sewnAt = new Map<number, number>([[ALWAYS, Infinity]]);
    route.forEach((e, t) => { if (e.kind === "satin") { const n = left.get(e.sid!)!; left.set(e.sid!, n - 1); e.hidden = n > 1; if (!e.hidden) sewnAt.set(e.sid!, t); } });
    const under = new Set<string>(), long = new Set<string>(), lostEntry = new Set<string>(), sparse = new Set<string>();
    // rev 2202 (the human decision-maker): a way along the thread's own line is in the line's holes (Object.along), sewn before the
    // line or after it: never under
    const partOk = (c: number[], t: number) => c.some((sid) => (sewnAt.get(sid) ?? -1) > t);
    route.forEach((e, t) => { if (e.kind !== "satin" && e.cov && !(e.e as Conn).on && !e.cov.every((c) => partOk(c, t))) under.add(e.key!); });
    // over columns already sewn, piece by piece (the human decision-maker, after rev 1927): every continuous piece within OVER,
    // closed at the first point not over a sewn column; a piece longer than that makes every move in it late. The
    // short pieces at the two ends of a move (the thread's thickness around the column it leaves or meets) are pieces
    // of their own, within the limit
    let jfCol: string | null = null, exitPt: [Vec2, Vec2] | null = null;
    // rev 2326 point c: the visit just sewn (its exit is asked of the engine at the move after it) and where the thread
    // came into the next visit (the move's end)
    let exitVisit: { col: string; line: Vec2[]; first: boolean; entry?: Vec2; toward?: Vec2 } | null = null, visitEntry: Vec2 | undefined;
    // rev 2457: a spur's two visits (the thread goes to the joint, hidden to the column's end, and sews back to the same
    // joint) both end one row back toward where the first began, as asStretches writes them: the move after them leaves
    // from there (before, from the joint: a row, 0.4 mm, over the sewing the judge did not count)
    const spurTo = new Map<Item, Vec2>();
    if (VS) {
      const visits: { col: string; items: Item[]; hidden: boolean }[] = [];
      let hidden = true, near = false;
      for (const e of route) {
        if (e.kind !== "satin") { hidden = false; near = false; continue; }
        if (e.hidden) { near = false; continue; }
        const l = visits[visits.length - 1];
        if (near && l.col === e.col) l.items.push(e); else visits.push({ col: e.col!, items: [e], hidden });
        hidden = true; near = true;
      }
      const end = (v: { items: Item[] }) => { const l = v.items[v.items.length - 1].line; return l[l.length - 1]; };
      visits.forEach((b, i) => {
        const a = visits[i - 1];
        if (a && b.hidden && a.col === b.col && d2(end(a), end(b)) < 1e-6) for (const e of [...a.items, ...b.items]) spurTo.set(e, a.items[0].line[0]);
      });
    }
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
        if (waits.has(f)) continue;
        const h = hubOfSid.get(f)!;
        for (let q = t + 1; q < tf; q++) { const m = route[q]; if (m.kind !== "satin" && m.key && (m.to === h || m.from === h)) orderKeys.add(m.key); }
        for (const nd of [segs[e.sid!].u, segs[e.sid!].v]) for (const k of hubMoves.get(`${h}:${nd}`) ?? []) orderKeys.add(k);
      }
    });
    const bo = bound?.order ?? 0;
    if (bound && order > bo) return null;
    const beaten = () => !!bound && order === bo && (long.size > bound.long || (long.size === bound.long && (visSum > (bound.vis ?? Infinity) + 1e-6 || (under.size >= bound.under && visSum >= (bound.vis ?? 0) - 1e-6))));
    if (beaten()) return null;
    // the piece closed: the runs on one column of ours at least SPARSE_MIN long are sewn sparse over it (rev 2093); the
    // rest, between them, straight: every continuous straight piece within OVER, else every move in it late
    // rev 2113 (the human decision-maker, strada a): a run over a column goes sparse only if it runs ALONG it: the stretch along the
    // column's direction (its nearest rail side) at least SPARSE_MIN and at least half the run; across it stays straight
    const alongCol = (b: typeof buf, i: number, j: number, L: number) => {
      const a = pointAt(b[i].l, b[i].s0), z = pointAt(b[j - 1].l, b[j - 1].s0 + b[j - 1].len), dir = colDir(sat[b[i].col], [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2]);
      if (!dir) return false;
      const along = Math.abs((z[0] - a[0]) * dir[0] + (z[1] - a[1]) * dir[1]);
      // rev 2117, 2120: at least a row along the column (the head is the engine's: the sparse satin stays inside it, rev 2120)
      return along >= SPARSE_MIN - 1e-9 && along >= SPARSE_ROW - 1e-9 && along >= ALONG_PART * L - 1e-9;
    };
    const close = () => {
      if (!buf.length) return;
      let straight = 0, keys = new Set<string>();
      // rev 2368 (metro: planMeasure, the same definition): a piece of one move alone, the joint stitch between two visits
      // of the same column, is allowed up to VISIT_JOIN_OVER_SEWN
      // board B64: a piece all of hidden passes has no move to name it: named by its pieces of column («s:»), or it was never counted
      let mixed = false, passes = new Set<string>();
      // (in one stitch, as the engine sews it: over the sewing it breaks a join longer than its join stitch, and a piece
      // with a needle point inside is allowed up to OVER; asked only where it decides)
      let from0 = 0, end = 0;
      const limit = () => {
        const way = !mixed && keys.size === 1 ? joinMove.get([...keys][0]) : undefined;
        return way === undefined || straight <= OVER + 1e-9 || (way && p.needles?.(...way).some((q) => q > from0 + 1e-9 && q < end - 1e-9)) ? OVER : Math.max(OVER, VISIT_JOIN_OVER_SEWN);
      };
      const flush = () => { const over = straight > limit() + 1e-9; mixed = false; if (over) { for (const k of keys.size ? keys : passes) long.add(k); if (beaten()) throw STOP; } straight = end = 0; keys = new Set(); passes = new Set(); };
      for (let i = 0; i < buf.length; ) {
        let j = i, L = 0;
        while (j < buf.length && buf[j].col === buf[i].col) L += buf[j++].len;
        if (SPARSE && buf[i].col >= 0 && L >= SPARSE_MIN - 1e-9 && buf.slice(i, j).every((x) => x.e && x.e.key) && alongCol(buf, i, j, L)) {
          // rev 2122 (strada B): the copy as the engine sews it; the way in (from where the visit before ends, when the
          // run starts on the move's exit rail) and the way out (from its last point to where the run leaves the
          // column) are straight, priced as any piece over the sewing
          const c = sat[buf[i].col], col = c.id, ra = pointAt(buf[i].l, buf[i].s0), rz = pointAt(buf[j - 1].l, buf[j - 1].s0 + buf[j - 1].len), sw = sparseSewn(c, ra, rz);
          const e0 = buf[i].e!, from = buf[i].s0 < 1e-9 ? exitFrom.get(e0) : undefined;
          if (from && d2(from, ra) > 1e-9) { straight += d2(from, ra); keys.add(e0.key!); }
          flush();
          e0.sparseLen = (e0.sparseLen ?? 0) + sw.len;
          // board B64: over more than one move the judge reads one copy, from the first to the last; pack writes it as one
          // (before, one per move: a move with 0.005 mm of it had a copy of its own)
          const run: SparseRun | undefined = buf[j - 1].e !== e0 ? { first: e0, to: rz } : undefined;
          for (let q = i; q < j; q++) {
            const x = buf[q], e = x.e!, a = pointAt(x.l, x.s0), b = pointAt(x.l, x.s0 + x.len), list = (e.sparse ??= []), last = list[list.length - 1];
            if (last && last.col === col && d2(last.b, a) < 1e-9) last.b = b; else list.push({ col, a, b, ...(run ? { run } : {}) });
            if (e !== e0) e.sparseLen ??= 0;
            sparse.add(e.key!);
          }
          const eZ = buf[j - 1].e!;
          if (d2(sw.last, rz) > 1e-9) { straight += d2(sw.last, rz); keys.add(eZ.key!); }
        } else for (let q = i; q < j; q++) { if (!straight) from0 = buf[q].s0; straight += buf[q].len; end = buf[q].s0 + buf[q].len; if (buf[q].e?.key) keys.add(buf[q].e!.key!); else { mixed = true; if (buf[q].e) passes.add(`${PASS}${buf[q].e!.sid}`); } }
        i = j;
      }
      flush();
      buf = [];
    };
    // study rev 2058–2059: the pieces in sight over another colour's fill, move after move (through a node where nothing
    // is sewn and no way runs along a line): within «Cucitura dritta fino a» (TRIM), as the metro's (rev 2066 B)
    let fpiece = 0, fkeys = new Set<string>();
    // board B246 (human decision-maker, rev 2465, 2896): the stretch on the cloth, move after move with nothing sewn in
    // between, as the metre counts it (core/trattoScoperto.ts): over the limit every move in it is late
    let cloth = 0, ckeys = new Set<string>();
    const cclose = () => { if (isOver(cloth, TRIM)) { for (const k of ckeys) long.add(k); if (beaten()) throw STOP; } cloth = 0; ckeys = new Set(); };
    const fclose = () => { if (isOver(fpiece, TRIM)) { for (const k of fkeys) long.add(k); if (beaten()) throw STOP; } fpiece = 0; fkeys = new Set(); };
    try {
    route.forEach((e, t) => {
      // rev 2071 (the human decision-maker, with 0): every visit ends on its last cover stitch: the move leaves from the rail nearest
      // it (rev 2016)
      // a ring's hub passed by: in at one vertex, out at another, the way between along its line (covered)
      if (e.kind !== "satin" && ringOfHub.has(e.from)) { const pv = route[t - 1]; if (pv && pv.kind !== "satin" && pv.to === e.from && d2(pv.line[pv.line.length - 1], e.line[0]) > 1e-9) { fclose(); cclose(); } }
      if (e.kind === "satin" && (!e.hidden || e.e.kind === "satin" && (e.e.line || e.e.ring))) fclose();
      if (e.kind === "trim" || e.kind === "satin" && (!e.hidden || e.e.kind === "satin" && (e.e.line || e.e.ring))) cclose();
      if (e.kind === "satin" && e.hidden && e.e.kind === "satin" && e.e.line) {
        // a pass along a line sewn later: covered; over the columns already sewn, as any move
        let s0 = 0;
        for (const { g, len } of runsOf(edgeDir(e), null, e.line)) { if (overKind(g, t, sewnAt, jfCol)) buf.push({ col: -3, len, e: null, l: e.line, s0 }); else close(); s0 += len; }
        lastVisitCol = null;
        return;
      }
      if (e.kind === "satin" && !e.hidden) { close(); lastVisitCol = e.col!; jfCol = e.col!; exitVisit = { col: e.col!, line: e.line, first: !sewnCol.has(e.col!), entry: visitEntry, toward: spurTo.get(e) }; visitEntry = undefined; sewnCol.add(e.col!); const si = satIndex.get(e.col!), s = si === undefined || sat[si].rings ? undefined : sat[si]; const end = e.line[e.line.length - 1]; visitEnd = end; if (s) { const ek = edgeDir(e); let v = exitCache[ek]; if (!v) { v = [proj(end, s.x), proj(end, s.y)]; exitCache[ek] = v; } exitPt = v; } else exitPt = null; return; }
      let l = e.line, exit: Vec2 | null = null;
      if (exitPt) { const nx = l.find((q) => d2(q, l[0]) > 0.05) ?? l[l.length - 1];
        // rev 2326 point c (with 0): the move leaves from where the engine ends the visit for this exit (visitStarts
        // `end`: its last row toward the exit); without it, the rail nearer the exit, as before
        const ve = VS && exitVisit ? visitOf(exitVisit.col, exitVisit.line, { exit: nx, entry: exitVisit.entry, first: exitVisit.first, toward: exitVisit.toward })?.end : null;
        const r = ve ?? (d2(exitPt[0], nx) <= d2(exitPt[1], nx) ? exitPt[0] : exitPt[1]); l = [r, ...l.slice(1)]; if (l.length === 1) l.push(nx); e.exit = r; exit = r; if (visitEnd) exitFrom.set(e, visitEnd); }
      exitPt = null;
      exitVisit = null;
      const joinFrom = lastVisitCol;
      lastVisitCol = null;
      // case 9 (rev 2046): the move ends where the needle enters the next column, on the rail facing it. Rev 2071 (with
      // 0): the column's first visit (its underlay, «column») starts on span.from, on the centre: the move ends on the node
      let runs: { g: ReturnType<typeof geometry>; len: number }[] | null = null, lr = l;
      const nx2 = route[t + 1];
      if (nx2 && nx2.kind === "satin" && !nx2.hidden && (VS || !CENTRE_ENDS || sewnCol.has(nx2.col!)) && l.length >= 2) {
        const si = satIndex.get(nx2.col!), s = si === undefined || sat[si].rings ? undefined : sat[si];
        if (s) {
          // (rev 2016, 3) the engine's entry rail cannot be chosen: the worse of the two (the farther from the move) counts
          // rev 2326 point c (with 0): a visit of a column already sewn begins where the engine begins it (visitStarts:
          // as it is, or turned toward the thread when it arrives near the turned start); the other start for lostEntry
          const st = nx2.line[0], pv = l[l.length - 2];
          // rev 2457: the first visit too (its underlay, or its cover without one, starts on a rail: before, taken as on the
          // centre, rev 2071, and the way from there to the rail over the sewing was not counted)
          const vs = VS ? visitOf(nx2.col!, nx2.line, { first: !sewnCol.has(nx2.col!), toward: spurTo.get(nx2) }) : null;
          const nx3 = route[t + 2], out = nx3 && nx3.kind !== "satin" ? nx3.line[0] : null;
          // the two rails only without the engine's starts
          const en = vs ? null! : [proj(st, s.x), proj(st, s.y)];
          const r = vs ? visitEntered(vs, l[l.length - 1], out) : d2(en[0], pv) > d2(en[1], pv) ? en[0] : en[1];
          const rn = vs ? (r === vs.asIs ? vs.turned : vs.asIs) : r === en[0] ? en[1] : en[0];
          visitEntry = r;
          // board B64: a way is sewn to its node, then one stitch to the visit's start; of one stretch right after a visit
          // it goes straight there (postman `line`: the passage starts at its next node, here its only one: nothing to sew)
          const straightIn = !!exit && l.length === 2;
          if (straightIn && e.kind !== "satin") e.straightIn = r;
          const into = (r2: Vec2): Vec2[] => (straightIn ? [l[0], r2] : [...l, r2]);
          const runsTo = (r2: Vec2) => {
            const ck = `${edgeDir(e)}|${exit ? exit.join() : ""}|${r2.join()}`;
            let rr = entryRuns.get(ck);
            if (!rr) {
              const l2 = into(r2);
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
          lr = into(r);
          if (e.key && joinFrom !== null && nx2.col === joinFrom) joinMove.set(e.key, straightIn ? [l[0], r] : null);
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
        if (inHoles && s0 + len / 2 > inHoles[0] && s0 + len / 2 < inHoles[1]) { close(); cclose(); s0 += len; continue; }
        const c = overKind(g, t, sewnAt, jfCol) ? overCol(g, t, sewnAt) : null;
        if (c !== null) buf.push({ col: c, len, e, l: lr, s0 });
        else close();
        // board B226: `shown` counts the thread over a piece already sewn too, as the metro does; `vis`, which leads the
        // search, only the thread between the pieces
        if (e.kind !== "trim" && (c !== null || !g.some((x) => x.i >= 0)) && !(later.length && laterAt(pointAt(lr, s0 + len / 2)))) {
          e.shown! += len; shownSum += len;
          if (c === null) { e.vis! += len; visSum += len; cloth += len; if (e.key) ckeys.add(e.key); }
        } else cclose();
        s0 += len;
        if (g.length && g.every((x) => x.i === -2)) { fpiece += len; if (e.key) fkeys.add(e.key); }
        else fclose();
      }
    });
    close();
    fclose();
    cclose();
    // rev 2443: a fill left from where its last row does not end: the engine goes there over the finished rows
    // rev 3038: a group's own way may begin or end far from there: the thread between them is as long as a trim
    if (p.wholes) route.forEach((e, t) => {
      const w = e.kind === "satin" && !e.hidden ? p.wholes!.by.get(e.col!) : undefined;
      if (!w) return;
      const q = route[t - 1], n = route[t + 1], { s, e: z } = fillEnds(route, t), a = q && q.kind !== "trim" ? s : undefined, b = n && n.kind !== "trim" ? z : undefined;
      const gaps = a || b ? w.gaps(a, b) : null;
      if (!gaps) return;
      const far = gaps.map((x) => isOver(x, TRIM));
      for (const [i, k] of [[0, q?.key], [1, n?.key]] as const) if (k && far[i]) long.add(k);
      // every way to that side of the group costs the same, not this one alone (the exit first: any entry has a way)
      if (far[0] || far[1]) {
        const f = hubs.find((h) => h.sid === e.sid)!, bad = far[1] && b ? b : a!, good = far[1] && b ? a : b;
        for (const c of baseConns) if ((c.u === f.h || c.v === f.h) && !c.trim && c.key.startsWith("f")) { const at = c.pl[c.u === f.h ? 0 : c.pl.length - 1]; if (!good || d2(at, bad) < d2(at, good)) groupSides.add(c.key); }
      }
      if (beaten()) throw STOP;
    });
    if (p.fillTail) route.forEach((e, t) => {
      const n = route[t + 1];
      if (e.kind !== "satin" || e.hidden || e.e.kind !== "satin" || !e.e.fill || e.e.ring || !n?.key || long.has(n.key)) return;
      const { s, e: z } = fillEnds(route, t);
      if (z && p.fillTail!(e.col!, s, z) > OVER + 1e-9) { long.add(n.key); if (beaten()) throw STOP; }
    });
    // board B241: the way along an underlay's line, from the point the thread comes in at to the one it goes out from, is
    // thread like any other: in sight where no piece sewn later lies on it
    if (waits.size) route.forEach((e, t) => {
      const n = route[t + 1], own = e.kind === "satin" ? ringOfSid.get(e.sid!) : ringOfHub.get(e.to), prev = e.kind === "satin" ? route[t - 1] : e;
      if (!own || !waits.has(own.sid) || !n || !prev || prev.kind === "satin" || n.kind === "satin" || (e.kind !== "satin" && n.from !== own.h)) return;
      let run = 0, most = 0, bare = 0;
      const way = arc(own, prev.line[prev.line.length - 1], n.line[0]);
      for (let k = 1; k < way.length; k++) {
        const len = d2(way[k - 1], way[k]), cov = len > 1e-9 ? stepCovers(way[k - 1], way[k]) ?? [[]] : [], step = cov.length ? len / cov.length : 0;
        for (const c of cov) if (c.some((sid) => (sewnAt.get(sid) ?? -1) > t && sid !== own.sid)) run = 0; else (run += step), (bare += step), (most = Math.max(most, run));
      }
      if (bare < 1e-9) return;
      visSum += bare; shownSum += bare; n.vis = (n.vis ?? 0) + bare; n.shown = (n.shown ?? 0) + bare;
      if (isOver(most, TRIM)) for (const k of [prev.key, n.key]) if (k) long.add(k);
    });
    } catch (x) { if (x === STOP) return null; throw x; }
    return { vis: visSum, long, under, lostEntry, sparse, order, orderKeys, shown: shownSum };
  };

  // --- one round: the postman's walk with the moves priced, the best Euler walk -----------------------
  let rs = 7;
  const rnd = () => (rs = (rs * 1103515245 + 12345) % 2147483648) / 2147483648;
  // the walks' graph of a pricing (module s): the tree, the paths and the pairing depend only on which moves are priced
  // late, and the rounds often price the same ones again; kept, and only the Euler walks are drawn anew
  type Walked = { used: Edge[]; S: number; E: number };
  const graphs = new Map<string, Walked>();
  const solve = (LATE: Set<string>): { s: ReturnType<typeof walks>; swapped?: () => Walked | null } => {
    const tS = Date.now();
    const lateKey = [...LATE].sort().join(" ") + "|" + [...SEEN].map(([k, v]) => `${k}=${v.toFixed(2)}`).sort().join(" ");
    const known = graphs.get(lateKey);
    if (known) {
      timing.reused = (timing.reused ?? 0) + 1;
      return { s: walks(known.used, known.S, known.E, LATE) };
    }
    const { swapped, ...g } = solveGraph(LATE, tS);
    graphs.set(lateKey, g);
    return { s: walks(g.used, g.S, g.E, LATE), swapped };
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
      const c = e.kind === "satin" ? (e.piece ? e.w + (e.back ? W.sparse + e.back : 0) : (!SAME || e.bare) && e.line && isOver(e.w, TRIM) ? W.trim + e.w : e.bare ? W.sight + e.w : e.w) : (e as Conn).cost;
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
    // the cheapest walks from a node, kept: the pairings of one graph start from the same nodes again and again
    const from = new Map<number, { dist: Float64Array; by: Int32Array }>();
    const walksFrom = (a: number) => { let r = from.get(a); if (!r) { const x = dijkstra([a]); from.set(a, (r = { dist: x.dist.slice(), by: x.by })); } return r; };
    const isCut = (x: number) => x === cutFrom || x === cutTo;
    const nearestTo = (dist: Float64Array) => segs.flatMap((s) => [s.u, s.v]).reduce((m, x) => (dist[x] < dist[m] ? x : m));
    /** The nodes of odd degree paired at the least cost, two left open (start and end), on the pieces and their joins. */
    const paired = (base: readonly Edge[]) => {
      const deg = new Array(N).fill(0);
      for (const e of base) deg[e.u]++, deg[e.v]++;
      // a fixed start: an edge from outside into it (the walk comes in there), one open end left for the matching
      if (sFix !== null) deg[sFix]++;
      // rev 2219: a fixed end, the same: an edge out of it (the walk leaves there)
      if (eFix !== null) deg[eFix]++;
      const odd = deg.flatMap((x, i) => (x % 2 ? [i] : []));
      // exact pairing, two nodes left open (start and end), as the study's match.py
      const n = odd.length, g = new Graph();
      for (let i = 0; i < n; i++) {
        const { dist } = walksFrom(odd[i]);
        for (let j = i + 1; j < n; j++) g.addEdge(i, j, dist[odd[j]]);
        // (rev 3094: where the thread comes from and goes to, cut, is no end of the part: the pairing finds where it is best
        // entered and left; with nothing left open, the same point is both)
        if (sFix === null || eFix === null) g.addEdge(i, n, isCut(odd[i]) ? dist[nearestTo(dist)] : 0);
        if (sFix === null && eFix === null) g.addEdge(i, n + 1, 0);
      }
      if (sFix === null && eFix === null) g.addEdge(n, n + 1, 1e9);
      const M = minWeightMatching(g).map(([a, b]) => (a < b ? [a, b] : [b, a])).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      const pairs: [number, number][] = [], ends: number[] = [];
      let looped = false;
      for (const [a, b] of M) { if (a >= n) continue; if (b >= n && isCut(odd[a])) { const j = nearestTo(walksFrom(odd[a]).dist); pairs.push([odd[a], j]); ends.push(j); looped = true; } else if (b >= n) ends.push(odd[a]); else pairs.push([odd[a], odd[b]]); }
      return { pairs, ends, looped };
    };
    const first = paired(used);
    // board B73, B75: the joins take the shortest trim between two groups of pieces, without knowing what the pairing then
    // costs: a trim to a piece the others already meet (11-griglia-tatami, B to the fill 5,3 mm, before F to G 9,5) leaves
    // it odd, and the moves in sight beside it are walked twice. So a join's trim is changed for another across the same
    // two groups while the whole costs less. What each change costs is read from the pairing made: the pairs of the
    // nodes that change are undone, and those left alone paired again at the least cost (never less than the true cost);
    // the best is taken, at most JOIN_CHANGES times for each pricing (a number, never a time)
    const swapped = (joined: Edge[]): Walked | null => {
      if (p.parts || p.whole || wayOf.size || first.looped) return null;
      const used = [...joined], got = first;
      // the shortest first: once one can gain nothing whatever pairs it undoes, those after it neither
      const trims = conns.filter((q) => bareLines || q.kind === "trim").sort((a, b) => a.cost - b.cost);
      // (their numbers side by side: half a million trims on monocolore-10, read over and over)
      const tU = Int32Array.from(trims, (q) => q.u), tV = Int32Array.from(trims, (q) => q.v), tC = Float64Array.from(trims, (q) => q.cost);
      const OPEN = -1, opens = (sFix === null ? 1 : 0) + (eFix === null ? 1 : 0);
      const mate = new Map<number, number>();
      for (const [x, y] of got.pairs) { mate.set(x, y); mate.set(y, x); }
      for (const x of got.ends) mate.set(x, OPEN);
      // what the pair of each node costs: a change can gain no more than the pairs it undoes
      const pay = new Float64Array(N);
      for (const [x, y] of mate) if (y !== OPEN) pay[x] = walksFrom(x).dist[y];
      const far = (x: number, y: number) => (mate.has(x) ? walksFrom(x).dist[y] : mate.has(y) ? walksFrom(y).dist[x] : Infinity);
      type Pairs = { cost: number; pairs: [number, number][] };
      const least = (l: number[], free: number): Pairs => {
        if (!l.length) return { cost: 0, pairs: [] };
        const [x, ...rest] = l;
        let m: Pairs = { cost: Infinity, pairs: [] };
        if (free && !isCut(x)) { const r = least(rest, free - 1); m = { cost: r.cost, pairs: [[x, OPEN], ...r.pairs] }; }
        for (let i = 0; i < rest.length; i++) { const d = far(x, rest[i]); if (d < m.cost) { const r = least([...rest.slice(0, i), ...rest.slice(i + 1)], free); if (d + r.cost < m.cost) m = { cost: d + r.cost, pairs: [[x, rest[i]], ...r.pairs] }; } }
        return m;
      };
      let changed = 0;
      for (; changed < JOIN_CHANGES; changed++) {
        const most = 2 * pay.reduce((a, b) => Math.max(a, b), 0);
        let best: { at: number; q: Conn; gain: number; undone: Set<number>; pairs: [number, number][] } | null = null;
        for (let at = segs.length; at < used.length; at++) {
          const o = used[at] as Conn;
          if (bareLines ? (used[at] as Edge).kind === "satin" : o.kind !== "trim") continue;
          const h = nodes.map((_, i) => i), r = (x: number): number => (h[x] === x ? x : (h[x] = r(h[x])));
          used.forEach((e, i) => { if (i !== at) h[r(e.u)] = r(e.v); });
          const A = r(o.u), B = r(o.v);
          if (A === B) continue;
          const side = Int32Array.from(nodes, (_, i) => r(i)), ou = o.u, ov = o.v, own = o.cost + pay[ou] + pay[ov];
          for (let k = 0; k < tC.length; k++) {
            const bar = (best?.gain ?? 0.05) + 1e-9, qu = tU[k], qv = tV[k];
            if (own - tC[k] + most <= bar) break;
            if (own - tC[k] + pay[qu] + pay[qv] <= bar) continue;
            const x = side[qu], y = side[qv];
            if (qu === ou && qv === ov || !((x === A && y === B) || (x === B && y === A))) continue;
            const q = trims[k];
            // the nodes whose number of ways turns from odd to even or back
            const turned = new Set<number>();
            for (const z of [o.u, o.v, q.u, q.v]) if (!turned.delete(z)) turned.add(z);
            const undone = new Set<number>(), left: number[] = [];
            let was = 0, free = mate.size ? 0 : opens;
            for (const z of turned) if (mate.has(z) && !undone.has(z)) {
              const m = mate.get(z)!;
              undone.add(z);
              if (m === OPEN) free++;
              else { undone.add(m); was += pay[z]; }
            }
            for (const z of undone) if (!turned.has(z)) left.push(z);
            for (const z of turned) if (!mate.has(z)) left.push(z);
            const l = least(left, free), gain = o.cost + was - q.cost - l.cost;
            if (gain > (best?.gain ?? 0.05) + 1e-9) best = { at, q, gain, undone, pairs: l.pairs };
          }
        }
        if (!best) break;
        used[best.at] = best.q;
        for (const z of best.undone) { mate.delete(z); pay[z] = 0; }
        for (const [x, y] of best.pairs) { mate.set(x, y); if (y !== OPEN) { mate.set(y, x); pay[x] = pay[y] = walksFrom(x).dist[y]; } }
      }
      if (!changed) return null;
      timing.joinChanged = (timing.joinChanged ?? 0) + changed;
      // the pairing kept up above is the walk's: made again whole, it took as long as the first one (monocolore-10)
      return finish(used, { ends: [...mate].filter(([, y]) => y === OPEN).map(([x]) => x), pairs: [...mate].filter(([x, y]) => x < y) });
    };
    const finish = (used: Edge[], { pairs, ends }: Pick<ReturnType<typeof paired>, "pairs" | "ends">): Walked => {
      for (const [x, y] of pairs) append(used, back(walksFrom(x).by, y));
      const some = pairs.length + ends.length > 0;
      let S = some ? ends[0] : segs[0].u, Eend = some ? ends[1] : segs[0].u;
      if (sFix !== null && eFix !== null) (S = sFix), (Eend = eFix);
      else if (sFix !== null) (S = sFix), (Eend = ends[0]);
      else if (eFix !== null) (S = some ? ends[0] : eFix), (Eend = eFix);
      return { used, S, E: Eend };
    };
    // rev 2440: in a thread with lines with a motif or a stem every join is tried, not the trims alone, and at once:
    // three lines 3 mm apart, both joins at the same end of the middle one, and its end is passed twice, in sight
    const joined = [...used], now = bareLines ? swapped(joined) : null;
    const out = { ...(now ?? finish(used, first)), swapped: () => (bareLines ? null : swapped(joined)) }; // (already changed)
    timing.match = (timing.match ?? 0) + Date.now() - tP;
    return out;
  };
  /** The Euler walks on a pricing's graph, the best by its own judgement. */
  // rev 2221: the visits beyond `passes`, summed over the columns. A visit: sewn pieces of one column one after the
  // other in the route, each starting where the one before ended (the judge has marked the hidden passes)
  // rev 2222 (passes): a move out and straight back (u→v, v→u, no trim) sews nothing and only cuts a visit in two: out
  const dropSpurs = (route: Item[]) => {
    // rev 2440: with lines that cover nothing (bare) a walk may end, or begin, with a move and nothing sewn beyond it:
    // thread in sight for nothing, out (an end the caller fixed stays)
    if (bareLines) {
      if (eFix === null) while (route.length && route[route.length - 1].kind !== "satin") route.pop();
      if (sFix === null) while (route.length && route[0].kind !== "satin") route.shift();
    }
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
  /**
   * Rev 2443: the trims of a walk measured in its own way: from where the engine ends the piece before to where it
   * starts the one after. Written on the trims (`w`); the sum.
   */
  const colLen = new Map<string, number>();
  for (const s of segs) if (!s.fill && !s.line) colLen.set(s.col, (colLen.get(s.col) ?? 0) + s.w);
  /** The two corners of the head of a column a walk comes in at (`at`, on its centre line). */
  const cornersKept = new Map<string, Vec2[][]>();
  const headCorners = (id: string, at: Vec2): Vec2[] => {
    let heads = cornersKept.get(id);
    if (!heads) {
      const o = satins.find((x) => x.id === id), r = o ? drawnRails(o) : null;
      cornersKept.set(id, (heads = r ? [r.map((l) => l[0]), r.map((l) => l[l.length - 1])] : []));
    }
    const far = (h: Vec2[]) => h.reduce((m, q) => m + d2(q, at), 0);
    return heads.length ? (far(heads[0]) <= far(heads[1]) ? heads[0] : heads[1]) : [];
  };
  const cutsOf = (route: Item[]): number => {
    if (!VS && !p.objectEnds) return route.reduce((t, e) => t + (e.kind === "trim" ? e.w : 0), 0);
    let sum = 0;
    const sewn = new Set<string>(), plain = (e?: Item) => !!e && e.kind === "satin" && !e.hidden && !(e.e as Seg).fill && !(e.e as Seg).ring;
    // the visit an item is part of, as postman writes it: the pieces of one column one after the other
    const visitFrom = (t: number) => { let k = t; while (plain(route[k + 1]) && !(route[k].e as Seg).line && route[k + 1].col === route[t].col && route[k + 1].from === route[k].to) k++; return k; };
    const visitTo = (t: number) => { let k = t; while (plain(route[k - 1]) && !(route[k].e as Seg).line && route[k - 1].col === route[t].col && route[k - 1].to === route[k].from) k--; return k; };
    const firstOf = new Map<number, boolean>();
    route.forEach((e, t) => { if (plain(e)) { firstOf.set(t, !sewn.has(e.col!)); sewn.add(e.col!); } });
    for (const e of route) if (e.whole) e.whole = undefined;
    // a column sewn whole, alone between two trims (or the route's ends): it may begin on either rail of its end, the
    // engine's own ends then (`p.objectEnds`), written as the column itself with that rail point as its S
    const endsWhole = new Map<number, Vec2>();
    const wholeOf = (k0: number, k1: number, from: Vec2 | null, to: Vec2 | null, own: { first: Vec2; last: Vec2 }): { first: Vec2; last: Vec2 } => {
      const e = route[k0], s = e.e as Seg;
      // (m's «fratello minore» reads the columns as visits: there it stays one)
      if (!VS || !p.objectEnds || p.parts || p.whole || p.reduced || s.line || (route[k0 - 1] && route[k0 - 1].kind !== "trim") || (route[k1 + 1] && route[k1 + 1].kind !== "trim")) return own;
      const l = [e.line[0], ...route[k1].line], w = route.slice(k0, k1 + 1).reduce((t, x) => t + x.w, 0);
      if (d2(l[0], l[l.length - 1]) < 0.01 || Math.abs(w - colLen.get(e.col!)!) > 0.01 || route.some((x, t) => (t < k0 || t > k1) && plain(x) && x.col === e.col)) return own;
      const v = visitOf(e.col!, l, { first: true });
      if (!v) return own;
      const cost = (x: { first: Vec2; last: Vec2 }) => (from ? d2(from, x.first) : 0) + (to ? d2(x.last, to) : 0);
      // rev 2506: also from the two corners of that head: with an underlay the engine begins by itself in the middle of it
      let best = own, S: Vec2 | undefined;
      for (const q of [v.turned, ...headCorners(e.col!, l[0])]) {
        const got = p.objectEnds(e.col!, q);
        if (got && d2(got.first, q) <= WHOLE_START && cost(got) < cost(best) - 0.05) (best = got), (S = q);
      }
      if (S) e.whole = S;
      return best;
    };
    const next = (t: number): Vec2 | null => (route[t] ? route[t].line[route[t].line.length - 1] : null);
    route.forEach((e, t) => {
      if (e.kind !== "trim") return;
      let a = e.line[0], z = e.line[e.line.length - 1];
      const q = route[t - 1], n = route[t + 1];
      if (plain(q)) {
        const k = visitTo(t - 1), l = [route[k].line[0], ...q.line];
        a = endsWhole.get(k) ?? (k ? pieceEnds(q.e as Seg, l, firstOf.get(k)!).last : wholeOf(k, t - 1, null, z, pieceEnds(q.e as Seg, l, firstOf.get(k)!)).last);
      }
      if (plain(n)) {
        const k = visitFrom(t + 1), after = route[k + 1];
        const own = pieceEnds(n.e as Seg, [n.line[0], ...route[k].line], firstOf.get(t + 1)!, a, after && after.kind !== "satin" && after.kind !== "trim" ? after.line[0] : null);
        const got = wholeOf(t + 1, k, a, next(k + 1), own);
        z = got.first;
        endsWhole.set(t + 1, got.last);
      }
      e.w = d2(a, z);
      sum += e.w;
    });
    return sum;
  };
  type Walk = { cut: number; route: Item[]; vis: number; long: Set<string>; under: Set<string>; sparse: Set<string>; order: number; orderKeys: Set<string>; start: number; extra: number; shown: number };
  type Bound = { long: number; under: number; order: number; vis: number } | undefined;
  /** The walks on one graph: euler (drawn) and ordered (built from its end with the order in mind), judged. */
  const walker = (used: Edge[], Eend: number) => {
    // the adjacency of `used`, flat and built once per graph (the walks only mark edges as gone, they never change
    // the graph): node x's edges are adList[adOff[x] .. adOff[x+1]), in the very order the per-walk lists held them.
    // euler() shuffles a copy (adShuf) with the same draws as before; ordered() reads the base order directly.
    const adOff = new Int32Array(N + 1);
    for (const e of used) { adOff[e.u + 1]++; adOff[e.v + 1]++; }
    for (let i = 0; i < N; i++) adOff[i + 1] += adOff[i];
    const adList = new Int32Array(adOff[N]), adFill = adOff.slice(0, N);
    // speed (board B176): beside each edge of a node's list, the node at its other end
    const adTo = new Int32Array(adOff[N]);
    used.forEach((e, i) => { adTo[adFill[e.u]] = e.v; adList[adFill[e.u]++] = i; adTo[adFill[e.v]] = e.u; adList[adFill[e.v]++] = i; });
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
    // Euler walks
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
      return j && { route, ...j, start, extra: extraVisits(route), cut: cutsOf(route) };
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
        while (st.length) { const x = st.pop()!; if (x === target) return true; for (let q = adOff[x], q1 = adOff[x + 1]; q < q1; q++) { const i = adList[q]; if (!gone[i]) { const y = adTo[q]; if (vis[y] !== epoch) (vis[y] = epoch), st.push(y); } } }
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
          // (a closed line some piece must come after: only once all of them are sewn, walking backwards)
          const c = e.kind === "satin" && !seen[e.sid] ? (waits.get(e.sid)?.some((w) => !seen[w]) ? 1e6 : 0) : overIfNow(e, y, seen);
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
      // every edge is walked, or it is no walk of this graph: pieces would be left out
      if (back.length < used.length) return null;
      const route = back.reverse();
      fillLast(route);
      dropSpurs(route);
      const tJ = Date.now();
      const j = judge(route, bound);
      timing.judge = (timing.judge ?? 0) + Date.now() - tJ;
      return j && { route, ...j, start: x, extra: extraVisits(route), cut: cutsOf(route) };
    };
    return { euler, ordered, itemOf };
  };
  /** Board B64: for each move the judge found over the sewing (in route order), the EXCHANGE_WAYS cheapest other ways
   *  between its ends, or between it and an end of the route, which then moves (never a fixed one; no trim, none of the
   *  moves found over), tried in the route's own order where the ends stay and then on EXCHANGE_WALKS new walks. The first better walk is kept and the search starts again from it. A fixed sequence and at
   *  most EXCHANGE walks judged (a number, never a time); the rounds' own draws stay as they were. */
  const exchange = (used0: Edge[], best0: Walk, late0: ReadonlySet<string>, itemOf: (e: Edge, from: number, to: number) => Item, worse: (a: Walk, b: Walk) => boolean): Walk => {
    const drawn = rs;
    // a walk with a line its pieces wait for (sewnBefore) is no longer the one its graph gave: moves taken out and put in, other
    // ends. Its own edges are the graph then: on the old one a walk from these ends stops half way, pieces left out
    const graphOf = (w: Walk, g: Edge[]): Edge[] => (waits.size ? w.route.map((e) => e.e) : g);
    let best = best0, used = graphOf(best0, used0), judged = 0;
    // the bans of the rounds before do not hold here: the judge says whether a move lies over in this order
    const free = new Set([...late0].filter((k) => !k.startsWith("l:") && !late0.has(`l:${k}`)));
    const E: Edge[] = [...segs, ...priced(free)];
    const adj: number[][] = Array.from({ length: N }, () => []);
    E.forEach((e, i) => { if (e.kind === "trim" || (e.kind === "satin" && (e.piece || (e.line && !SAME)))) return; adj[e.u].push(i); if (e.v !== e.u) adj[e.v].push(i); });
    const cost = (e: Edge) => (e.kind === "satin" ? e.w : (e as Conn).cost);
    const way = (a: number, b: number, out: ReadonlySet<string>): Edge[] | null => {
      const dist = new Float64Array(N).fill(Infinity), by = new Int32Array(N).fill(-1), h = new Heap();
      dist[a] = 0; h.push(0, a);
      while (h.size) {
        h.pop();
        const c = h.topCost, x = h.topNode;
        if (x === b) break;
        if (c > dist[x]) continue;
        for (const i of adj[x]) { const e = E[i]; if (out.has(e.kind === "satin" ? `${PASS}${e.sid}` : (e as Conn).key)) continue; const y = e.u === x ? e.v : e.u, cc = c + cost(e); if (cc < dist[y] - 1e-12) { dist[y] = cc; by[y] = i; h.push(cc, y); } }
      }
      if (!(dist[b] < W.trim)) return null;
      const w: Edge[] = [];
      for (let y = b; y !== a;) { const e = E[by[y]]; w.push(e); y = e.u === y ? e.v : e.u; }
      return w.reverse();
    };
    const joined = (g: Edge[]) => {
      const c = nodes.map((_, i) => i), f = (x: number): number => (c[x] === x ? x : (c[x] = f(c[x])));
      for (const e of g) c[f(e.u)] = f(e.v);
      return g.every((e) => f(e.u) === f(g[0].u));
    };
    /** The graph without its idle loops: closed ways of moves and hidden passes only, where the rest holds together
     *  without them (every node keeps its parity); null: the pieces are not joined. */
    const lean = (g0: Edge[], ends: [number, number]): Edge[] | null => {
      if (!joined(g0)) return null;
      let g = g0;
      const reaches = (h: Edge[]) => joined(h) && ends.every((x) => h.some((e) => e.u === x || e.v === x));
      again: for (;;) {
        const seen = new Set<number>(), near = new Map<number, { to: number; q: number }[]>();
        for (let q = 0; q < g.length; q++) {
          const e = g[q];
          if (e.kind === "satin" && !seen.has(e.sid)) { seen.add(e.sid); continue; }
          // the way from one end of the edge to the other over the idle edges before it: with it, a loop
          const by = new Map<number, { from: number; q: number }>(), st = [e.u];
          by.set(e.u, { from: -1, q: -1 });
          while (st.length && !by.has(e.v)) { const x = st.shift()!; for (const n of near.get(x) ?? []) if (!by.has(n.to)) { by.set(n.to, { from: x, q: n.q }); st.push(n.to); } }
          if (by.has(e.v)) {
            const loop = new Set([q]);
            for (let x = e.v; x !== e.u;) { const b = by.get(x)!; loop.add(b.q); x = b.from; }
            const h = g.filter((_, k) => !loop.has(k));
            if (reaches(h)) { g = h; continue again; }
          }
          (near.get(e.u) ?? near.set(e.u, []).get(e.u)!).push({ to: e.v, q });
          (near.get(e.v) ?? near.set(e.v, []).get(e.v)!).push({ to: e.u, q });
        }
        return g;
      }
    };
    const bound = (): Bound => ({ long: best.long.size, under: best.under.size, order: best.order, vis: best.vis });
    search: for (;;) {
      for (let t = 0; t < best.route.length; t++) {
        const m = best.route[t];
        // a hidden pass too: its piece of column stays, sewn once, and the way under it goes elsewhere
        const name = m.key ?? (m.kind === "satin" && m.hidden ? `${PASS}${m.sid}` : null);
        if (name === null || !best.long.has(name)) continue;
        const at = used.indexOf(m.e);
        // without the move: the nodes left odd, two of them joined again by another way, the other two the route's ends
        const [S, F] = [best.start, best.route[best.route.length - 1].to];
        const odd: number[] = [];
        for (const x of [S, F, m.from, m.to]) { const q = odd.indexOf(x); if (q >= 0) odd.splice(q, 1); else odd.push(x); }
        const ways: { w: Edge[]; from: number; cost: number; ends: [number, number] | null }[] = [];
        const add = (a: number, b: number, ends: [number, number] | null) => {
          const out = new Set(best.long);
          for (let k = 0; k < 2; k++) {
            const w = way(a, b, out);
            if (!w) return;
            ways.push({ w, from: a, cost: w.reduce((t, e) => t + cost(e), 0), ends });
            // the next way: without the longest move of this one
            let far: Conn | null = null;
            for (const e of w) if (e.kind !== "satin" && (!far || e.w > far.w)) far = e as Conn;
            if (!far) return;
            out.add(far.key);
          }
        };
        add(m.from, m.to, null);
        if (at >= 0 && odd.length === 4) for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
          const ends = odd.filter((_, q) => q !== a && q !== b) as [number, number];
          // a fixed start or end stays (the drawn walks leave from the first of the two)
          if (ends[0] === S && ends[1] === F) continue;
          if (sFix !== null && ends[0] !== sFix) { if (ends[1] === sFix) ends.reverse(); else continue; }
          if (eFix !== null && ends[1] !== eFix) { if (ends[0] === eFix && sFix === null) ends.reverse(); else continue; }
          add(odd[a], odd[b], ends);
        }
        ways.sort((a, b) => a.cost - b.cost);
        for (const { w, from, ends } of ways.slice(0, EXCHANGE_WAYS)) {
          const graph = at < 0 ? null : lean([...used.slice(0, at), ...used.slice(at + 1), ...w], ends ?? [S, F]);
          let W2: ReturnType<typeof walker> | null = null;
          for (let q = ends ? 1 : 0; q <= (graph ? EXCHANGE_WALKS : 0); q++) {
            if (judged >= EXCHANGE) break search;
            judged++;
            let c: Walk | null;
            if (q === 0) {
              let x = from;
              const items = w.map((e) => { const y = e.u === x ? e.v : e.u, it = itemOf(e, x, y); x = y; return it; });
              const route = [...best.route.slice(0, t), ...items, ...best.route.slice(t + 1)].map((e) => ({ ...e }));
              fillLast(route);
              const j = judge(route, bound());
              c = j && { route, ...j, start: S, extra: extraVisits(route), cut: cutsOf(route) };
            } else {
              const [s0, e0] = ends ?? [S, F];
              W2 ??= walker(graph!, e0);
              c = q % 2 ? W2.ordered(bound()) : W2.euler(s0, true, bound());
            }
            if (c && worse(best, c)) {
              best = c; used = graphOf(c, q === 0 ? used.flatMap((e, i) => (i === at ? w : [e])) : graph!);
              timing.exchanged = (timing.exchanged ?? 0) + 1;
              if (!best.long.size) break search;
              continue search;
            }
          }
        }
      }
      break;
    }
    rs = drawn;
    timing.exchangeJudged = (timing.exchangeJudged ?? 0) + judged;
    // the marks the judge leaves on the pieces are the kept walk's own
    return { ...best, ...judge(best.route)! };
  };
  /**
   * Rev 2443 (human decision-maker: the way of each piece is chosen with the order, by the trim's true length): the walk is
   * divided at its trims; one part is moved elsewhere, or a stretch of them turned back, and for every order the way of
   * each part is chosen with the others', the trims measured in the new way. So the trims themselves change, not only the order in which the
   * same ones are walked. A change is judged as any walk, and kept only if nothing is worse and the trims are fewer or
   * shorter; at most TURNS judged for each walk (a number, never a time). A fixed start or end stays.
   */
  const trimsIn = (r: readonly Item[]) => r.filter((e) => e.kind === "trim").length;
  // what a walk lays without sewing: its trims (in their own way), its moves and its hidden passes
  const idle = (r: readonly Item[], cut: number) => r.reduce((t, e) => t + (e.kind === "trim" || (e.kind === "satin" && !e.hidden) ? 0 : e.w), cut);
  // a part begins and ends where something is sewn: a way before it or after it, next to a trim, is not needed (a
  // column walked hidden to its other end only to be sewn back: the thread enters there at once)
  const bare = (l: Item[]): Item[] => { let a = 0, z = l.length; const sews = (e: Item) => e.kind === "satin" && !e.hidden; while (a < z && !sews(l[a])) a++; while (z > a && !sews(l[z - 1])) z--; return l.slice(a, z); };
  const partsOf = (r: readonly Item[]): Item[][] => { const out: Item[][] = [[]]; for (const e of r) if (e.kind === "trim") out.push([]); else out[out.length - 1].push(e); return out; };
  // the ways seen so far, in every walk judged, of sewing the same pieces from a trim to the next: the PART_WAYS best of
  // each set of pieces. The good way of one part comes in one walk, that of another in another: `turns` puts them together
  const waysSeen = new Map<string, { part: Item[]; own: number; sig: string }[]>();
  const ownOf = (part: readonly Item[], long: ReadonlySet<string>) => idle(part, 0) + part.reduce((t, e) => t + (e.kind !== "satin" ? W.sight * (e.vis ?? 0) + (long.has(e.key!) ? W.over : 0) : e.hidden && long.has(`${PASS}${e.sid}`) ? W.over : 0), 0);
  const setOf = (part: readonly Item[]) => part.flatMap((e) => (e.kind === "satin" && !e.hidden ? [e.sid!] : [])).sort((a, b) => a - b).join();
  const TURNING = (!!VS || !!p.objectEnds) && !p.parts;
  const seeParts = (w: Walk) => {
    if (!TURNING || w.order || w.extra) return;
    const parts = partsOf(w.route);
    if (parts.length < 2 || parts.length > TURN_PARTS) return;
    for (const x of parts) {
      const part = bare(x);
      if (part.length < 2) continue;
      const own = ownOf(part, w.long), k = setOf(part), known = waysSeen.get(k) ?? waysSeen.set(k, []).get(k)!;
      if (known.length >= PART_WAYS && own >= known[known.length - 1].own - 0.05) continue;
      const sig = part.map((e) => `${e.from}>${e.to}${e.kind === "satin" ? `s${e.sid}` : e.key}`).join(" ");
      if (known.some((q) => q.sig === sig)) continue;
      known.push({ part: part.map((e) => ({ ...e })), own, sig });
      known.sort((a, b) => a.own - b.own);
      if (known.length > PART_WAYS) known.length = PART_WAYS;
    }
  };
  const turns = (best0: Walk, late0: ReadonlySet<string>): Walk => {
    if (!TURNING || best0.order || best0.extra || !best0.route.some((e) => e.kind === "trim")) return best0;
    const link = new Map<string, Conn>();
    for (const c of priced(new Set(late0))) { const k = c.u < c.v ? `${c.u}-${c.v}` : `${c.v}-${c.u}`, was = link.get(k); if (!was || c.cost < was.cost) link.set(k, c); }
    const itemOf = (e: Edge, from: number, to: number): Item => ({ e, from, to, line: e.u === from ? e.pl : [...e.pl].reverse(), kind: e.kind, key: e.kind === "satin" ? undefined : (e as Conn).key, w: e.w, sid: e.kind === "satin" ? e.sid : undefined, col: e.kind === "satin" ? e.col : undefined, cov: e.kind === "satin" ? undefined : (e as Conn).cov });
    const flip = (l: Item[]): Item[] => l.map((e) => ({ ...e, from: e.to, to: e.from, line: [...e.line].reverse() })).reverse();
    let best = best0, judged = 0;
    search: for (;;) {
      const parts = partsOf(best.route);
      if (parts.length < 2 || parts.length > TURN_PARTS || parts.some((x) => !x.length)) break;
      // (a fixed start or end keeps its way)
      for (let i = sFix === null ? 0 : 1; i < parts.length - (eFix === null ? 0 : 1); i++) parts[i] = bare(parts[i]);
      for (let i = parts.length - 1; i >= 0; i--) if (!parts[i].length) parts.splice(i, 1);
      const n = parts.length, lo = sFix === null ? 0 : 1, hi = eFix === null ? n : n - 1, ids = parts.map((_, i) => i);
      // each part's ways: as it is and turned, then the best seen in any walk for the same pieces, and those turned
      const both = parts.map((x, i) => [x, flip(x), ...(i < lo || i >= hi ? [] : (waysSeen.get(setOf(x)) ?? []).flatMap((q) => [q.part, flip(q.part)]))]);
      const own = both.map((x) => x.map((y) => ownOf(y, best.long))), most = Math.max(...both.map((x) => x.length));
      // from one part to the next, each in its way: nothing where they meet, a move, or a trim of its true length (a
      // trim fewer before any length)
      const pair = new Map<number, { cost: number; c: Conn | null } | null>();
      const step = (i: number, r: number, j: number, s: number) => {
        const k = ((i * most + r) * n + j) * most + s;
        let g = pair.get(k);
        if (g === undefined) {
          const A = both[i][r], B = both[j][s], u = A[A.length - 1].to, v = B[0].from, c = u === v ? null : link.get(u < v ? `${u}-${v}` : `${v}-${u}`);
          g = u === v ? { cost: 0, c: null } : !c ? null : c.kind === "trim" ? { cost: W.trim + cutsOf([...A, itemOf(c, u, v), ...B].map((e) => ({ ...e }))), c } : { cost: c.cost, c };
          pair.set(k, g);
        }
        return g;
      };
      /** The way of each part of an order, the sum of the parts and of the steps between them least (exact). */
      const ways = (o: number[]): { o: { p: number; r: number }[]; cost: number } | null => {
        let at = both[o[0]].map((_, r) => ({ cost: r && o[0] < lo ? Infinity : own[o[0]][r], way: [r] }));
        for (let k = 1; k < o.length; k++) at = both[o[k]].map((_, s) => {
          let m = { cost: Infinity, way: [] as number[] };
          if (!(s && o[k] >= hi)) at.forEach((q, r) => { const g = q.cost < m.cost ? step(o[k - 1], r, o[k], s) : null; if (g && q.cost + g.cost + own[o[k]][s] < m.cost - 1e-9) m = { cost: q.cost + g.cost + own[o[k]][s], way: [...q.way, s] }; });
          return m;
        });
        const m = at.reduce((x, y) => (y.cost < x.cost - 1e-9 ? y : x));
        return m.cost < Infinity ? { o: o.map((q, k) => ({ p: q, r: m.way[k] })), cost: m.cost } : null;
      };
      // the orders: as it is, a stretch turned back, a part moved
      const orders: number[][] = [ids];
      for (let i = lo; i < hi; i++) for (let j = i + 1; j < hi; j++) orders.push([...ids.slice(0, i), ...ids.slice(i, j + 1).reverse(), ...ids.slice(j + 1)]);
      for (let i = lo; i < hi; i++) for (let j = lo; j < hi; j++) if (j !== i && j !== i - 1) { const rest = ids.filter((k) => k !== i); orders.push([...rest.slice(0, j), i, ...rest.slice(j)]); }
      const tr0 = trimsIn(best.route), idle0 = idle(best.route, best.cut), cost0 = ownOf(best.route, best.long) + W.trim * tr0 + best.cut;
      const tried = orders.flatMap((o) => { const x = ways(o); return x && x.cost < cost0 - 0.05 ? [x] : []; }).sort((x, y) => x.cost - y.cost);
      for (const w of tried) {
        if (judged >= TURNS) break search;
        judged++;
        const route = w.o.flatMap((x, k) => {
          const part = both[x.p][x.r].map((e) => ({ ...e })), c = k ? step(w.o[k - 1].p, w.o[k - 1].r, x.p, x.r)!.c : null, was = k ? both[w.o[k - 1].p][w.o[k - 1].r] : null;
          return c ? [itemOf(c, was![was!.length - 1].to, part[0].from), ...part] : part;
        });
        fillLast(route);
        const j = judge(route), start = route[0].from;
        if (!j || j.order || extraVisits(route)) continue;
        const cut = cutsOf(route), tr = trimsIn(route);
        const d = [j.long.size - best.long.size, tr - tr0, Math.abs(j.vis - best.vis) > 0.01 ? j.vis - best.vis : 0, j.under.size - best.under.size, idle(route, cut) < idle0 - 0.05 ? -1 : 1].find((x) => x !== 0)!;
        if (d > 0) continue;
        best = { route, ...j, start, extra: 0, cut };
        timing.turned = (timing.turned ?? 0) + 1;
        continue search;
      }
      break;
    }
    timing.turnsJudged = (timing.turnsJudged ?? 0) + judged;
    return best;
  };
  // board B226: of every round, the walk with the least thread in sight as the metro counts it (`shown`), when it is not
  // the round's own. They never lead the search: more ways to check on the real plan, at the end
  const aside: ReturnType<typeof roundOf>[] = [];
  const walks = (used: Edge[], S0: number, E0: number, late0: ReadonlySet<string>) => {
    let S = S0, Eend = E0;
    const { euler, ordered, itemOf } = walker(used, Eend);
    let best: Walk | null = null, bestTry = 0, least: Walk | null = null;
    // rev 2186: the order rule before all
    // rev 2221: the visits beyond `passes` right after it (0 for every walk without the limit)
    const worse = (a: Walk, b: Walk) => a.order > b.order || (a.order === b.order && (a.extra > b.extra || (a.extra === b.extra && (a.long.size > b.long.size || (a.long.size === b.long.size && (a.vis > b.vis + 0.01 || (a.vis > b.vis - 0.01 && (a.under.size > b.under.size || (a.under.size === b.under.size && a.cut > b.cut + 0.05)))))))));
    for (let k = 0; k < (p.tries ?? TRIES_BASE); k++) {
      // a walk that cannot beat the best so far is not judged to the end (module s): it would not be kept anyway
      const bound: Bound = best ? { long: best.long.size, under: best.under.size, order: best.order, vis: best.vis } : undefined;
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
        const j = judge(rev, best ? { long: best.long.size, under: best.under.size, order: best.order, vis: best.vis } : undefined);
        const jr: Walk | null = j && { route: rev, ...j, start: end, extra: extraVisits(rev), cut: cutsOf(rev) };
        if (jr && worse(r, jr)) r = jr;
      }
      if (r) seeParts(r);
      if (r && (!least || worse({ ...least, vis: least.shown }, { ...r, vis: r.shown }))) least = r;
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
        const j = judge(route, { long: b.long.size, under: b.under.size, order: b.order, vis: b.vis });
        const w = j && { route, ...j, start, extra: extraVisits(route), cut: cutsOf(route) };
        // rev 2221: a repair never adds visits beyond the limit
        return w && w.extra <= b.extra ? w : null;
      });
      timing.repaired = (timing.repaired ?? 0) + out.kept;
      // the marks the judge leaves on the pieces are the kept walk's own
      best = out.kept ? { ...out.walk, ...judge(out.walk.route)! } : best;
    }
    // board B64: a move still too long over the sewing is changed in this same round: another way between its two ends
    // (first in the same order, then a few orders on the changed graph); the judge decides, as in the repair
    if (best && best.long.size && EXCHANGE > 0) {
      const was = best;
      best = exchange(used, best, late0, itemOf, worse);
      if (best.start !== was.start || best.route[best.route.length - 1].to !== was.route[was.route.length - 1].to) (S = best.start), (Eend = best.route[best.route.length - 1].to);
    }
    // rev 2443: the parts of the walk between its trims, moved and turned by themselves
    // (the rounds' prices are learnt from the walk before it, `fed`: the parts put together come out the same again and
    // again, and the rounds would repeat)
    // (its own copy: a round marks its pieces with their kind)
    if (least && least !== best) aside.push(roundOf({ ...least, route: copyRoute(least.route) }, S0, E0, 0));
    const turned = turns(best!, late0), fed = roundOf(best!, S, Eend, bestTry);
    return turned === best ? { ...fed, fed, walk: turned } : { ...roundOf(turned, turned.start, turned.route[turned.route.length - 1].to, bestTry), fed, walk: turned };
  };
  /** A walk with its moves named and its numbers in the criterion's order. */
  const roundOf = (best: Walk, S: number, Eend: number, bestTry: number) => {
    if (best!.start === Eend) [S, Eend] = [Eend, S];
    // rev 2440: the ends of a walk a useless move was taken from (dropSpurs) are its own
    if ((bareLines || waits.size) && best!.route.length) (S = best!.route[0].from), (Eend = best!.route[best!.route.length - 1].to);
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
      ...(order ? { order } : {}), ...(best!.extra ? { extra: best!.extra } : {}), late: late.length, trims: by("trim").filter((e) => !(e.e as Conn).spare).length + 1 + longWays(route).size, jumps: 0, overNo: by("overNo").length + [...long].filter((k) => k.startsWith(PASS)).length,
      sightLen: route.reduce((t, e) => t + (e.kind === "satin" || e.kind === "trim" || e.kind === "same" || e.kind === "sparse" ? 0 : e.vis ?? 0), 0) + by("sparse").reduce((t, e) => t + Math.max(0, e.w - sparseOf(e)), 0), sparseLen: by("sparse").reduce((t, e) => t + sparseLaid(e), 0) + backLen,
      overOkLen: sum(by("overOk")), coveredLen: sum(by("covered")),
      hidden: sum(route.filter((e) => e.kind === "satin" && e.hidden)), sewn: sum(route.filter((e) => e.kind === "satin" && !e.hidden)),
    };
    // rev 2193–2194: a way along the thread's own line counts its stretches off the line in sight
    const onVis = by("covered").reduce((t, e) => t + Math.min((e.e as Conn).on?.vis ?? 0, e.w), 0);
    if (onVis > 0) (tot.sightLen += onVis), (tot.coveredLen -= onVis);
    const empty = tot.sightLen + tot.sparseLen + tot.overOkLen + tot.coveredLen + tot.hidden + sum(by("trim"));
    // `shown`: the thread in sight of `tot`, with the thread over the pieces already sewn
    const shown = tot.sightLen + route.reduce((t, e) => t + (e.kind === "satin" || e.kind === "trim" || e.kind === "same" || e.kind === "sparse" ? 0 : (e.shown ?? 0) - (e.vis ?? 0)), 0);
    return { route, late, long: [...long], sparse: [...sparse], orderKeys: [...orderKeys], tot: { ...tot, empty }, shown, S, E: Eend, bestTry };
  };

  // --- rounds: the late moves priced again as in sight, solved again; the best by the criterion kept ----
  const t2 = Date.now();
  const LATE = new Set<string>();
  type Round = ReturnType<typeof walks>;
  let best: Round | null = null;
  // a piece over the sewing longer than OVER is not allowed, a trim is (rev 1928): first the moves over, then the trims
  // rev 2093: the length sewn sparse after the length in sight (its price is between covered and in sight)
  const key = (r: Round) => [r.tot.order ?? 0, r.tot.extra ?? 0, r.tot.overNo, r.tot.trims, r.tot.jumps, r.tot.sightLen, r.tot.sparseLen, r.tot.empty];
  const better = (a: Round, b: Round) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 1e-9) return x[i] < y[i]; return false; };
  // each round priced only by the previous round's own judgement (the human decision-maker, after rev 1928: a move over the
  // sewing in one walk is not penalized in the walks after); a pricing seen before ends the rounds (they would repeat)
  // a pricing seen before is solved again all the same (the walks are drawn anew); the rounds end after STALL rounds
  // with no better walk
  const all: Round[] = [], tops: { swapped: () => Walked | null; late: Set<string> }[] = [];
  let rounds = 0, still = 0;
  // for s (velocità): per round, the try its walk came from and its criterion; where the best was found
  const roundsLog: { round: number; try: number; key: number[]; best: boolean }[] = [];
  const lastLate = new Map<string, number>(), MEM = p.memory ?? 1, STALL = p.stall ?? STALL_BASE;
  const overEver = new Set<string>();
  for (let r = 0; r < (p.rounds ?? ROUNDS_BASE); r++) {
    const { s, swapped } = solve(LATE);
    all.push(s);
    rounds++;
    const isBest = !best || better(s, best);
    roundsLog.push({ round: r + 1, try: s.bestTry, key: key(s).map((x) => Math.round(x * 100) / 100), best: isBest });
    // (all the moves and ways of a pricing are kept with it: only for the last ones, or a big design runs out of memory)
    if (isBest && tops.push({ swapped: swapped ?? solveGraph(LATE, Date.now()).swapped, late: new Set(LATE) }) > SWAPPED) tops.shift();
    if (isBest) (best = s), (still = 0), (timing.bestRound = r + 1), (timing.bestTry = s.bestTry), (timing.entryLost = (s as { lostEntry?: Set<string> }).lostEntry?.size ?? 0);
    else if (++still >= STALL) break;
    p.roundsDone?.(Math.max((r + 1) / (p.rounds ?? ROUNDS_BASE), still / STALL));
    const f = s.fed;
    // the moves with more in sight on their real line than priced: priced so in the rounds after (the last found)
    let more = false;
    for (const e of f.route) if (e.key && e.kind !== "trim" && e.kind !== "satin" && e.kind !== "same") { const c = e.e as Conn, was = SEEN.get(e.key) ?? c.vis ?? (c.cov ? 0 : c.w); if ((e.vis ?? 0) > was + 0.05) { SEEN.set(e.key, e.vis!); more = true; } }
    // rev 2443: a trim longer in its own way than priced: priced so in the rounds after
    for (const e of f.route) if (e.key && e.kind === "trim" && e.w > (SEEN.get(e.key) ?? e.e.w) + 0.05) { SEEN.set(e.key, e.w); more = true; }
    if (!f.late.length && !f.sparse.length && !f.orderKeys.length && !more) break;
    for (const k of f.late) if (!k.startsWith(PASS)) lastLate.set(k, r);
    for (const k of f.long) if (!k.startsWith(PASS)) lastLate.set(`l:${k}`, r);
    for (const k of f.sparse) lastLate.set(`r:${k}`, r);
    for (const k of groupSides) lastLate.set(`g:${k}`, r);
    groupSides.clear();
    for (const k of f.orderKeys) lastLate.set(`o:${k}`, r);
    for (const e of f.route) if (e.kind === "overNo") overEver.add(`l:${e.key!}`);
    LATE.clear();
    // rev 2186: the order rule's prices stay for every round after (a broken order is never wanted back)
    for (const [k, at] of lastLate) if (r - at < MEM || k.startsWith("o:")) LATE.add(k);
    for (const k of overEver) LATE.add(k);
  }
  // board B75, B86, B88: the joins' trims changed on the last of the rounds that were the best, and walked. After the
  // rounds, never in them: changed at every round they led the search elsewhere (monocolore-10: 15 trims → 16) and
  // took as long again. So what the rounds found is never lost, and the better one is kept
  for (const { swapped, late } of tops) {
    const tW = Date.now(), g = swapped();
    timing.swap = (timing.swap ?? 0) + Date.now() - tW;
    if (!g) continue;
    const w = walks(g.used, g.S, g.E, late);
    all.push(w);
    if (better(w, best!)) (best = w), (timing.swapBest = (timing.swapBest ?? 0) + 1);
  }
  // rev 2443: the best rounds once more, with the ways of every part seen in all of them
  for (const r of [...all].sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0)).slice(0, LAST_TURNS)) {
    const w = turns(r.walk, LATE);
    if (w === r.walk) continue;
    const s = { ...roundOf(w, w.start, w.route[w.route.length - 1].to, r.bestTry), fed: r.fed, walk: w };
    all.push(s);
    if (better(s, best!)) (best = s), (timing.lastTurned = (timing.lastTurned ?? 0) + 1);
  }
  timing.rounds = rounds;
  timing.solve = Date.now() - t2;
  timing.total = Date.now() - t0;
  const pack = (b: Pick<Round, "route" | "tot" | "S" | "E">): StradaACandidate => {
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
        const L = e.straightIn ? [e.line[0], e.straightIn] : e.line, cum = [0];
        for (let k = 1; k < L.length; k++) cum.push(cum[k - 1] + d2(L[k - 1], L[k]));
        const sOf = (q: Vec2) => { let bd = Infinity, bs = 0; for (let k = 1; k < L.length; k++) { const a = L[k - 1], c = L[k], dx = c[0] - a[0], dy = c[1] - a[1], L2 = dx * dx + dy * dy, u = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)) : 0, dd = d2(q, [a[0] + u * dx, a[1] + u * dy]); if (dd < bd) (bd = dd), (bs = cum[k - 1] + u * Math.sqrt(L2)); } return bs; };
        const sub = (s0: number, s1: number): Vec2[] => [pointAt(L, s0), ...L.filter((_, k) => cum[k] > s0 + 1e-9 && cum[k] < s1 - 1e-9), pointAt(L, s1)];
        const out: RouteItem[] = [];
        let at = 0;
        for (const x of e.sparse) {
          const s0 = Math.max(at, sOf(x.a)), s1 = Math.max(s0, sOf(x.b));
          if (s0 - at > 1e-6) out.push({ kind: "sight", hidden: false, line: sub(at, s0), w: s0 - at, ...(out.length ? {} : { exit: e.exit }) });
          // one copy over more moves, where all of them are sewn sparse
          const one = x.run && b.route.every((y) => y.kind === "sparse" || !y.sparse?.some((z) => z.run === x.run)) ? x.run : undefined, z = one ? one.to : x.b;
          if (!one || one.first === e) out.push({ kind: "sparse", id: x.col, line: [x.a, z], w: d2(x.a, z) });
          at = s1;
        }
        // straight on to the visit's start: the engine's own stitch, no passage
        if (!e.straightIn && cum[cum.length - 1] - at > 1e-6) out.push({ kind: "sight", hidden: false, line: sub(at, cum[cum.length - 1]), w: cum[cum.length - 1] - at });
        return out;
      }
      if (cut.has(i)) return [{ kind: "trim", line: [e.line[0], e.line[e.line.length - 1]], w: e.w }];
      // rev 2202: a line walked hidden (from one end to the other, the line sewn after) is a way along its own line too:
      // in its holes (Object.along); a plain passage there leaves stitches off the line where it bends (c06)
      // rev 2166–2168: under a 3D piece sewn after, a plain passage (hidden under its layers), not in holes
      if (e.e.kind === "satin" && e.e.line && !e.e.piece && e.hidden && e.line.length >= 2 && plen(e.line) > 1e-6)
        return e.e.bare ? [{ kind: "sight", hidden: false, line: e.line, w: e.w }] : [{ kind: "covered", hidden: false, line: e.line, w: e.w, along: { line: e.col!, from: e.line[0], to: e.line[e.line.length - 1] } }];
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
        // the fill, sewn whole: entering where the move before ends, leaving where the move after starts, a trim too (rev
        // 2440: left to the engine there, the thread went from a far corner to another, 32 mm for two fills 3 mm apart);
        // no S (E) of ours only at the route's ends: the engine's own there
        const prev = b.route[i - 1], next = b.route[i + 1];
        const S = prev ? prev.line[prev.line.length - 1] : next ? lineOf(i + 1)[0] : e.line[0];
        const E = next ? lineOf(i + 1)[0] : S;
        // rev 3038: a group next to a trim begins, or ends, where it suits its own way
        const whole = !!p.wholes?.by.has(e.col!);
        return { kind: "fill", id: e.col, line: [S, E], free: [!prev || (whole && prev?.kind === "trim"), !next || (whole && next?.kind === "trim")], w: 0 };
      }
      return {
        kind: (e.kind === "satin" ? "satin" : e.kind === "covered" ? "covered" : e.kind === "trim" ? "trim" : "sight") as RouteItem["kind"],
        hidden: !!e.hidden, line: lineOf(i), w: leave.has(i) ? plen(lineOf(i)) : e.w, exit: e.exit,
        ...(e.whole ? { whole: e.whole } : {}),
        // rev 2219: whole pieces name their column (m reads the order by it)
        ...(p.whole && e.e.kind === "satin" ? { id: e.col } : {}),
        ...(e.e.kind === "satin" ? { col: e.col } : {}),
      };
      })()];
    });
    // the trims to this part and from it are no part of its route
    if (cutFrom !== null && out[0]?.kind === "trim") out.shift();
    if (cutTo !== null && out[out.length - 1]?.kind === "trim") out.pop();
    const outer = (e: Item) => [cutFrom, cutTo].some((k) => k !== null && (e.from === k || e.to === k)), tot = { ...b.tot, trims: b.tot.trims - b.route.filter(outer).length };
    // the moves between pieces with the model's own kind (trim, sight, covered, overOk, overNo, same), for the report
    const moves = b.route.filter((e) => e.kind !== "satin" && !outer(e) && e.w > 1e-6).map((e) => ({ kind: e.kind, w: e.w, a: e.line[0], b: e.line[e.line.length - 1] }));
    const corners = b.route.filter((e) => e.kind !== "satin" && e.key !== undefined && cornerOf.has(e.key)).map((e) => ({ id: cornerOf.get(e.key!)!, line: e.line }));
    // a route starting or ending on a fill's hub starts or ends where the fill does (the hub is no place)
    const S = isHub(b.S) && out.length ? out[0].line[0] : nodes[b.S].p, E = isHub(b.E) && out.length ? out[out.length - 1].line[out[out.length - 1].line.length - 1] : nodes[b.E].p;
    return { route: { S, E, route: out, tot }, tot, moves, corners };
  };
  // the best walks of the rounds, different, best first: for the check on the real plan (optimizeDesignA)
  const sig = (r: Pick<Round, "route">) => r.route.map((e) => (e.kind === "satin" ? `s${e.sid}${e.hidden ? "h" : ""}` : e.key)).join(" ");
  // rev 2186: a walk against the order rule is not accepted; none without: no route (the objects stay as drawn)
  const ranked = [best!, ...all.filter((r) => r !== best).sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0))].filter((r) => !r.tot.order);
  if (!ranked.length) { timing.orderRefused = 1; return null; }
  const seenSig = new Set<string>(), candidates: StradaACandidate[] = [];
  const add = (rs: readonly Pick<Round, "route" | "tot" | "S" | "E">[], n: number) => { for (const r of rs) { if (candidates.length >= n) break; const k = sig(r); if (seenSig.has(k)) continue; seenSig.add(k); candidates.push(pack(r)); } };
  add(ranked, p.candidates ?? 1);
  // board B226: and as many again, by the thread in sight as the metro counts it. The ones above are always checked too
  if ((p.candidates ?? 1) > 1) {
    const by = (r: Pick<Round, "tot" | "shown">) => [r.tot.extra ?? 0, r.tot.overNo, r.tot.trims, r.tot.jumps, r.shown, r.tot.sparseLen, r.tot.empty];
    const first = (x: number[], y: number[]) => x.reduce((d, v, i) => d || (Math.abs(v - y[i]) > 1e-9 ? v - y[i] : 0), 0);
    add([...all, ...aside].filter((r) => !r.tot.order).sort((a, b) => first(by(a), by(b))), candidates.length + p.candidates!);
    // board B262: the other walks found, once the ones above are chosen
    const n = candidates.length;
    add([...ranked, ...aside.filter((r) => !r.tot.order)], Infinity);
    for (const c of candidates.slice(n)) c.more = true;
  }
  return { ...candidates[0], timing, nodes: N, candidates, roundsLog };
}

/** PR 4: a manual stitch of one path (its nodes the needle points, contract rev 2164–2165 point 4). */
/** Rev 2443: a running line of several open paths: one object, sewn whole in its paths' order or in the reverse. */
export const isSplitLine = (o: DesignObject): boolean => o.stitch.type === "running" && o.paths.length > 1 && o.paths.every((q) => !q.closed && q.nodes.length >= 2);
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
  outside: Record<"satinCentre" | "stretches" | "plan" | "measure", { n: number; ms: number }>;
  /** Calls to the engine (satinCentre, one per column cut into visits; plus one plan per check of the corners). */
  engineCalls: number;
  /** The corner contacts (m's «corner» joints): used and covered on the real plan, and forbidden after a check. */
  corners: { used: string[]; banned: string[]; checks: number };
  /** The whole calculation, ms. */
  ms: number;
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
 * Board B241 (human decision-maker, rev 2891): the «Dividi e dirigi» groups' contour underlays are pieces of the route,
 * each sewn before the columns of its part of the group and nothing else. `routed`: those that enter (named by their
 * group, closed, not locked); `sewnAfter`: each column with the underlays it comes after.
 */
export function contourPieces(doc: StitchDocument): { routed: Set<string>; sewnAfter: Record<string, string[]> } {
  const routed = new Set<string>(), sewnAfter: Record<string, string[]> = {};
  for (const g of doc.nova?.splitGroups ?? []) {
    const named = new Set(g.contourUnderlayIds ?? (g.contourUnderlayId !== undefined ? [g.contourUnderlayId] : []));
    const gg = named.size ? groupGraph(doc, g.id) : null;
    if (!gg?.underlay) continue;
    const apart = gg.partUnderlays ?? [], own = new Set(apart.flatMap((u) => gg.parts[u.part] ?? []));
    for (const u of [{ id: gg.underlay.id, part: -1 }, ...apart]) {
      const o = doc.objects.find((x) => x.id === u.id);
      if (!o || !named.has(u.id) || !o.paths[0]?.closed || heldByOptimize(o)) continue;
      routed.add(u.id);
      const cols = gg.pieces.map((x) => x.id).filter((id) => (u.part >= 0 ? gg.parts[u.part].includes(id) : !own.has(id)));
      for (const id of cols) (sewnAfter[id] ??= []).push(u.id);
    }
  }
  return { routed, sewnAfter };
}

/** The groups' contour underlays closed (m writes them open: a stitch in from the group's start, the outline, its first
 *  point again): the route enters one at any of its nodes, and that stitch in is not needed. `open`: the ones closed here, given back open. */
function contoursClosed(doc: StitchDocument): { doc: StitchDocument; open: Set<string> } {
  const named = new Set((doc.nova?.splitGroups ?? []).flatMap((g) => g.contourUnderlayIds ?? (g.contourUnderlayId !== undefined ? [g.contourUnderlayId] : []))), open = new Set<string>();
  if (!named.size) return { doc, open };
  const objects = doc.objects.map((o) => {
    const q = o.paths[0], n = q?.nodes;
    if (!named.has(o.id) || o.stitch.type !== "running" || o.paths.length !== 1 || q.closed || n.length < 4) return o;
    const from = [0, 1].find((k) => d2(n[k].p as Vec2, n[n.length - 1].p as Vec2) < 0.01);
    if (from === undefined) return o;
    open.add(o.id);
    return { ...o, paths: [{ ...q, closed: true, nodes: n.slice(from, -1) }] };
  });
  return open.size ? { doc: { ...doc, objects }, open } : { doc, open };
}
const reopened = (o: DesignObject): DesignObject => ({ ...o, paths: [{ ...o.paths[0], closed: false, nodes: [...o.paths[0].nodes, { ...o.paths[0].nodes[0] }] }] });

/**
 * The whole design on strada A. `centreOf`: the engine's centre of a column (module 0's satinCentre), so the visits
 * end between two rows; without it, where the route says. Kept as they are: the groups' contour underlays (first),
 * and objects that are neither satin columns nor connections the optimizer makes again (after the underlays).
 */
export function optimizeDesignA(
  doc: StitchDocument,
  opts: StradaAParams & {
    centreOf?: (docJson: string, id: string) => EngineCentre | null;
    /** Rev 2326 point c: the engine's starts of a visit (wasm visitStarts); absent: the judge's entry as before. */
    visitStartsOf?: (docJson: string, id: string, exit?: Vec2, entry?: Vec2) => VisitStarts | null;
    /** The needle points between the ends of straight ways, x, y, x, y (from, to) each (wasm joinPoints). */
    joinPointsOf?: (docJson: string, ways: number[]) => Vec2[][];
    /** Rev 2443: the ends of an object and the trims inside it (wasm objectTrims). */
    objectTrimsOf?: (docJson: string, id: string, entry?: Vec2) => ObjectTrims | null;
    /** The engine's plan of a design: with it, the corner contacts are tried and kept only where covered. */
    planOf?: (doc: StitchDocument) => PlanData;
    /** Rev 2222 (m's «fratello minore»): the columns' real cover (StradaAParams.cover) from the engine's plan of the
     *  design as given, planned once (needs planOf). Rev 2457: on unless false; «Ottimizza disegno» too, so the judge and the
     *  metro read one cover (by the rails a column covered up to 0.3 mm more than its stitches do). */
    realCover?: boolean;
    /** Rev 2222 (m's «fratello minore»): a column's free end (touching no other column) on the centre at the engine's
     *  first (last) row, not at the centre line's end: the moves reach the column where the engine sews (at a pointed
     *  end the rows start inside, and the thread to the tip was in sight). The visits still sew the column whole (the
     *  engine's own end, rowSnap). Needs centreOf. Absent or false: as «Ottimizza disegno». */
    rowEnds?: boolean;
    /** Board B272 (b's bench of #722): a design of the route as it comes out in the end (stradaAEngine's last steps: the sides entered from, the
     *  cuts), its numbers and its reds. With it, the way the second search chose is held against the first's once more. */
    endOf?: (doc: StitchDocument) => { side: NetSide; reds: string[] };
  } = {},
): DesignA {
  // rev 2809: a column in stretches is one column for every route that comes through here (colonneDivise.ts)
  const { doc: whole, still } = columnsWhole(doc);
  if (whole !== doc) {
    const r = optimizeDesignA(whole, opts), was = new Map(doc.objects.filter((o) => still.has(o.id)).map((o) => [o.id, o]));
    return { ...r, doc: { ...r.doc, objects: r.doc.objects.map((o) => was.get(o.id) ?? o) } };
  }
  const closed = contoursClosed(doc);
  if (closed.open.size) {
    const r = optimizeDesignA(closed.doc, opts);
    return { ...r, doc: { ...r.doc, objects: r.doc.objects.map((o) => (closed.open.has(o.id) && o.paths[0].closed ? reopened(o) : o)) } };
  }
  const t0 = Date.now();
  // the design's values (rev 1987, 1989): over the sewing allowed up to thresholds.overMax, the margin under fills
  // (fillMargin, strada A's prudence); a design without them: 1 and 1, as before. Given here, they win (tests, the bench)
  // rev 1999: «Cucitura dritta fino a» of the design (machine.sewThrough; none: 3 mm, the machine's default)
  opts = { ...opts, over: opts.over ?? overMaxOf(doc), fillMargin: opts.fillMargin ?? paramsOf(doc).fillMargin, sewThrough: opts.sewThrough ?? limitOf(doc) };
  // rev 3025: the user's distance between stops; a divided group's own route (`parts`) keeps its maps
  if (!opts.parts) opts.step ??= visitStepOf(doc);
  const limits = { overMax: opts.over, sewThrough: opts.sewThrough, drawn: drawnLines(doc) };
  // m's corner contacts (08/12, the human decision-maker): a way through only where the measure on the real plan gives the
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

/** Rev 3094: a part of a thread no way joins to the rest: its objects, and the two groups of them a route of it begins and
 *  ends in, when some of its pieces are joined only by thread in sight (from any others, more of it is walked twice). */
export type ApartPart = { ids: string[]; ends: [string[], string[]] | null };
/** Rev 3094: the parts of a thread no way joins, in the order with the shortest trims between them (rev 2443), from the one
 *  nearest `start` when the route has a place to begin; the first drawn when all is even. Of each, the
 *  nearest point of the part before it, and where the one after may be entered. */
export function nearestChain(parts: DesignObject[][], start?: Vec2, ends?: readonly ApartPart["ends"][], near?: Vec2): { part: DesignObject[]; from?: Vec2; to?: Vec2[][]; gap?: number }[] {
  // where the thread may enter a part and leave it: a column's two heads (a closed one anywhere), a line's ends, a fill's
  // outline; a layered 3D piece is entered in the middle of a head and left from anywhere on it
  const doorsOf = (part: readonly DesignObject[]) => {
    const into: Vec2[][] = [], out: Vec2[][] = [];
    for (const o of part) {
      const three = isPiece3d(o), r = o.stitch.type === "satin" || three ? rails(o) : null, heads = r && [0, 1].map((k) => r.map((l) => l[k ? l.length - 1 : 0]));
      const lines: Vec2[][] = heads && r && d2(heads[0][0], heads[1][0]) > 1e-3 ? heads : r ? r : o.paths.flatMap((q) => { const l = linePoints(q as Parameters<typeof linePoints>[0]); return !l.length ? [] : q.closed ? [[...l, l[0]]] : [[l[0]], [l[l.length - 1]]]; });
      append(out, lines);
      append(into, three && heads ? heads.map((h): Vec2[] => [[(h[0][0] + h[1][0]) / 2, (h[0][1] + h[1][1]) / 2]]) : lines);
    }
    return { into, out };
  };
  // a part is gone through in two ways, one the other turned (node 2i and 2i + 1): a column or a line alone comes in at one
  // end and goes out at the other; a part with ways in sight, at its two ends (ApartPart); another may do both anywhere
  // (its two are the same)
  const single: boolean[] = [];
  const doors = parts.flatMap((part, i) => {
    const all = doorsOf(part), two = ends?.[i]?.map((ids) => doorsOf(part.filter((o) => ids.includes(o.id))));
    const alone = part.length === 1 && all.into.length === 2 && all.out.length === 2 && all.out.every((l) => l.length < 3);
    single.push(!!two || alone);
    if (two) return [{ into: two[0].into, out: two[1].out }, { into: two[1].into, out: two[0].out }];
    return alone ? [0, 1].map((w) => ({ into: [all.into[w]], out: [all.out[1 - w]] })) : [all, all];
  });
  const boxOf = (l: Vec2[]) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const q of l) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); } return b; };
  const boxed = doors.map((x) => ({ into: x.into.map((l) => ({ l, bb: boxOf(l) })), out: x.out.map((l) => ({ l, bb: boxOf(l) })) }));
  const known = new Map<number, { d: number; at: Vec2 }>(), n = parts.length, same = (x: number) => (single[x >> 1] ? x : x & ~1);
  /** From one part to another, each in its way: the shortest trim, and where it leaves the first. */
  const gap = (x0: number, y0: number) => {
    const i = same(x0), j = same(y0), was = known.get(i * 2 * n + j);
    if (was) return was;
    let best = { d: Infinity, at: [0, 0] as Vec2 };
    for (const x of boxed[i].out) for (const y of boxed[j].into) {
      if (Math.hypot(Math.max(0, x.bb[0] - y.bb[2], y.bb[0] - x.bb[2]), Math.max(0, x.bb[1] - y.bb[3], y.bb[1] - x.bb[3])) >= best.d) continue;
      for (const q of x.l) { const d = d2(q, proj(q, y.l)); if (d < best.d) best = { d, at: q }; }
      for (const q of y.l) { const z = proj(q, x.l), d = d2(q, z); if (d < best.d) best = { d, at: z }; }
    }
    known.set(i * 2 * n + j, best);
    return best;
  };
  const D = (x: number, y: number) => gap(x, y).d, all = parts.flatMap((_, i) => (single[i] ? [2 * i, 2 * i + 1] : [2 * i]));
  const from = (at: Vec2, x: number) => Math.min(...boxed[x].into.map(({ l }) => d2(at, proj(at, l)))), far = (x: number) => from(start!, x);
  // (the thread before ends at `near`: the way there is made with the thread cut too)
  const come = (x: number) => (near ? from(near, x) : 0);
  const firsts = start ? [all.reduce((b, x) => (far(x) < far(b) ? x : b), 0)] : all.filter((x) => x >> 1 < CHAIN_STARTS);
  let best: number[] = [], bestL = Infinity;
  for (const f of firsts) {
    const way = [f], left = new Set(all.filter((x) => x >> 1 !== f >> 1));
    while (left.size) { const at = way[way.length - 1]; let b = -1; for (const x of left) if (b < 0 || D(at, x) < D(at, b)) b = x; way.push(b); left.delete(b); left.delete(b ^ 1); }
    // a stretch turned round where that is shorter, until none is
    for (let again = true; again; ) {
      again = false;
      // the way so far, as it goes and turned round
      const go = [0], back = [0];
      for (let i = 1; i < n; i++) { go.push(go[i - 1] + D(way[i - 1], way[i])); back.push(back[i - 1] + D(way[i] ^ 1, way[i - 1] ^ 1)); }
      turn: for (let i = start ? 1 : 0; i < n; i++) for (let j = i; j < n; j++) {
        const now = (i ? D(way[i - 1], way[i]) : come(way[i])) + go[j] - go[i] + (j + 1 < n ? D(way[j], way[j + 1]) : 0);
        const turned = (i ? D(way[i - 1], way[j] ^ 1) : come(way[j] ^ 1)) + back[j] - back[i] + (j + 1 < n ? D(way[i] ^ 1, way[j + 1]) : 0);
        if (turned < now - 1e-6) { way.splice(i, j - i + 1, ...way.slice(i, j + 1).reverse().map((x) => x ^ 1)); again = true; break turn; }
      }
    }
    const L = way.reduce((s, x, i) => (i ? s + D(way[i - 1], x) : s), come(way[0]));
    if (L < bestL - 1e-6) (best = way), (bestL = L);
  }
  return best.map((x, k) => ({ part: parts[x >> 1], ...(k ? { from: gap(best[k - 1], x).at } : {}), ...(k + 1 < n ? { to: boxed[best[k + 1]].into.map((y) => y.l), gap: D(x, best[k + 1]) } : {}) }));
}
/** A way to sew a part: the candidate, where it begins and ends, and the trims' length inside it. */
export type PartWay = { i: number; S: Vec2; E: Vec2; w: number };
/** Two ways of a part that begin and end as near as this (mm) are the same for the line. */
const SAME_END = 0.1;
/** Rev 3094, 2443: the parts and the way of each, in the order with the shortest trims: from `near` (where the thread before
 *  ends), the first kept first when `pinned`. A stretch of the line moved, or turned round, until nothing gets shorter. */
export function inLine(ways: readonly PartWay[][], near?: Vec2, pinned = false): { part: number; way: PartWay }[] {
  const n = ways.length;
  // the best way of each for an order: from the last back, each way with the shortest rest
  const walk = (order: readonly number[]) => {
    let rest = ways[order[n - 1]].map((x) => x.w);
    const next: number[][] = [];
    for (let k = n - 2; k >= 0; k--) {
      const to = ways[order[k + 1]], pick: number[] = [];
      rest = ways[order[k]].map((x) => {
        let b = 0, bd = Infinity;
        for (let y = 0; y < to.length; y++) { const d = d2(x.E, to[y].S) + rest[y]; if (d < bd - 1e-9) (bd = d), (b = y); }
        pick.push(b);
        return x.w + bd;
      });
      next[k] = pick;
    }
    const all = rest.map((d, x) => d + (near ? d2(near, ways[order[0]][x].S) : 0)), first = all.reduce((b, d, x) => (d < all[b] - 1e-9 ? x : b), 0);
    return { d: all[first], first, next };
  };
  const improve = (order: number[]) => {
    let d = walk(order).d;
    for (let again = true; again; ) {
      again = false;
      for (let i = pinned ? 1 : 0; i < n; i++) for (let j = i; j < n; j++) {
        const piece = order.slice(i, j + 1), left = [...order.slice(0, i), ...order.slice(j + 1)], tries = [[...order.slice(0, i), ...piece.slice().reverse(), ...order.slice(j + 1)]];
        if (piece.length <= MOVED_PARTS) for (let k = pinned ? 1 : 0; k <= left.length; k++) if (k !== i) tries.push([...left.slice(0, k), ...piece, ...left.slice(k)]);
        for (const t of tries) { const got = walk(t).d; if (got < d - 1e-6) { order = t; d = got; again = true; break; } }
      }
    }
    return { order, d };
  };
  // from the order it comes in, and from the nearest part each time, beginning at some of them
  let best = improve(ways.map((_, i) => i));
  for (let f = 0; f < (pinned ? 1 : Math.min(n, CHAIN_STARTS)); f++) {
    const order = [f], left = new Set(ways.map((_, i) => i).filter((i) => i !== f));
    const gap = (i: number, j: number) => Math.min(...ways[i].flatMap((x) => ways[j].map((y) => d2(x.E, y.S))));
    while (left.size) { const at = order[order.length - 1], to = [...left].reduce((b, j) => (gap(at, j) < gap(at, b) - 1e-9 ? j : b)); order.push(to); left.delete(to); }
    const got = improve(order);
    if (got.d < best.d - 1e-6) best = got;
  }
  const { first, next } = walk(best.order);
  let x = first;
  return best.order.map((part, k) => { const way = ways[part][x]; if (k < n - 1) x = next[k][x]; return { part, way }; });
}
/** An object's fields always in the same order: two designs equal in all but that are written the same. */
const sameOrder = (_: string, v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
/** A text by its fingerprint, 106 bits: designs are too long to be kept whole as keys. */
export function fingerprint(text: string): string {
  const one = (seed: number) => {
    let a = 0xdeadbeef ^ seed, b = 0x41c6ce57 ^ seed;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  };
  return `${one(0)}.${one(1)}`;
}
const printed = new WeakMap<object, string>();
const printOf = (o: DesignObject): string => { let p = printed.get(o); if (!p) printed.set(o, (p = fingerprint(JSON.stringify(o)))); return p; };
/** An island this much (mm) nearer than the farthest is an end of its part too. */
const END_NEAR = 0.25;
/** The parts tried as the first of the chain (nearestChain, inLine). */
const CHAIN_STARTS = 12;
/** At most this many parts are moved together in the line (inLine). */
const MOVED_PARTS = 3;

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
export function realCovers(objects: readonly DesignObject[], plan: PlanData): Record<string, [Vec2, Vec2, Vec2][]> {
  const top = new Map<number, Vec2[]>();
  for (let i = 0; i < plan.flags.length; i++) {
    if (plan.flags[i] & (FLAG.COMMANDS | FLAG.UNDERLAY | FLAG.TRAVEL)) continue;
    const k = plan.objects[i];
    if (objects[k]?.stitch.type !== "satin") continue;
    (top.get(k) ?? top.set(k, []).get(k)!).push([plan.coords[2 * i], plan.coords[2 * i + 1]]);
  }
  const out: Record<string, [Vec2, Vec2, Vec2][]> = {};
  for (const [k, st] of top) { const t: [Vec2, Vec2, Vec2][] = []; for (let j = 0; j + 2 < st.length; j++) t.push([st[j], st[j + 1], st[j + 2]]); out[objects[k].id] = t; }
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
  opts: StradaAParams & { centreOf?: (docJson: string, id: string) => EngineCentre | null; visitStartsOf?: (docJson: string, id: string, exit?: Vec2, entry?: Vec2) => VisitStarts | null; joinPointsOf?: (docJson: string, ways: number[]) => Vec2[][]; objectTrimsOf?: (docJson: string, id: string, entry?: Vec2) => ObjectTrims | null; planOf?: (doc: StitchDocument) => PlanData; send?: ProgressSend; realCover?: boolean; endOf?: (doc: StitchDocument) => { side: NetSide; reds: string[] }; rowEnds?: boolean },
  banned: Set<string> | null,
): { doc: StitchDocument; threads: DesignA["threads"]; engineCalls: number; used: { id: string; line: Vec2[] }[]; outside: DesignA["outside"] } {
  const { links, underlays, partUnderlays } = linksOf(doc);
  const { routed: routed0, sewnAfter } = contourPieces(doc);
  // board B151: a locked letter is sewn as it was written, the connections the program put in it too (theirs are not made
  // again: the letter's columns are not in the route), locked with it or not
  const letterOf = (o: DesignObject) => `${o.text?.group}|${o.text?.letter}`;
  const loose = new Set(doc.objects.filter((o) => o.text?.letter !== undefined && !links.has(o.id) && !heldByOptimize(o)).map(letterOf));
  const shut = new Set(doc.objects.filter((o) => o.text?.letter !== undefined && !loose.has(letterOf(o))).map((o) => o.id));
  for (const id of shut) links.delete(id);
  // board B82 (rev 1881, 1935: the order of the colours stays as the user drew it): one route for each block of colour, the
  // visible objects of one thread in a row; a colour that comes back is another block, sewn in its place (before, all of
  // a thread went into its first block: a black pupil on the white of an eye was sewn under the white)
  const blocks: string[] = [], blockOf = new Map<string, number>();
  for (const o of doc.objects) if (o.visible !== false) { if (blocks[blocks.length - 1] !== o.thread) blocks.push(o.thread); blockOf.set(o.id, blocks.length - 1); }
  const rules = edgesOf(doc.objects.filter((o) => o.visible !== false));
  let engineCalls = 0;
  const docJson = opts.centreOf ? JSON.stringify(doc) : "";
  const outside: DesignA["outside"] = { satinCentre: { n: 0, ms: 0 }, stretches: { n: 0, ms: 0 }, plan: { n: 0, ms: 0 }, measure: { n: 0, ms: 0 } };
  const timed = <T>(k: keyof DesignA["outside"], f: () => T): T => { const t = Date.now(); const r = f(); outside[k].n++; outside[k].ms += Date.now() - t; return r; };
  // the engine's centre of a column, asked once: for the rows (rowSnap) and as the centre line of route and visits
  const asked = new Map<string, EngineCentre | null>();
  const ask = (id: string) => {
    if (!asked.has(id)) { engineCalls++; asked.set(id, timed("satinCentre", () => opts.centreOf!(docJson, id))); }
    return asked.get(id)!;
  };
  const snap = opts.centreOf ? rowSnap(ask) : undefined;
  // rev 2222: the columns' real cover and real ends, from one plan of the design as given
  const drawnPlan = ((opts.realCover ?? true) || opts.rowEnds) && opts.planOf ? timed("plan", () => opts.planOf!(doc)) : undefined;
  const cover = (opts.realCover ?? true) && drawnPlan ? realCovers(doc.objects, drawnPlan) : undefined;
  // rev 3038: a group covers what its pieces really sew, as the columns do (the engine goes a little past the drawn outline)
  if (cover && opts.planOf) for (const w of opts.wholes?.by.values() ?? []) cover[w.id] = Object.values(realCovers(w.own, timed("plan", () => opts.planOf!({ ...doc, objects: w.own })))).flat();
  const centres0: Centres | undefined = opts.centreOf ? engineCentres(ask) : undefined;
  const centres: Centres | undefined = opts.rowEnds && drawnPlan ? rowEnded(centres0 ?? centre, topStitches(doc.objects, drawnPlan), doc.objects) : centres0;
  // rev 2326 point c (with 0): the engine's starts of a visit (wasm visitStarts), on the column alone with its span, its
  // ends put where the visits' are (rowSnap)
  const vsOf = opts.visitStartsOf;
  const visitStarts = vsOf
    ? (id: string, from: Vec2, to: Vec2, way?: VisitWay): VisitStarts | null => {
        const o = doc.objects.find((x) => x.id === id), c = o && (centres ?? centre)(o);
        if (!o || !c) return null;
        const at = (q: Vec2, toward?: Vec2) => {
          const first = d2(q, c[0]) < 1e-3, last = d2(q, c[c.length - 1]) < 1e-3;
          return snap ? snap.place(id, q, first || last, toward, false, first && last ? undefined : { u: first ? 0 : last ? 1 : undefined, start: c[0] }) : { p: q, k: null };
        };
        const a = at(from), b = at(to, way?.toward);
        // a column's first visit sews the column's underlay first («column», asStretches); the others none
        const v = { ...o, span: { from: a.p, to: b.p, underlay: way?.first ? ("column" as const) : ("none" as const), ...snap?.written(o, c[0], a.k, b.k) }, visitOf: id };
        engineCalls++;
        return vsOf(JSON.stringify({ ...doc, objects: [v] }), id, way?.exit, way?.entry);
      }
    : undefined;
  // the needle points of a straight way between two visits, asked once a way
  const jpOf = opts.joinPointsOf, jpAsked = new Map<string, number[]>();
  const needles = jpOf
    ? (a: Vec2, b: Vec2) => {
        const k = `${a.join()}|${b.join()}`;
        if (!jpAsked.has(k)) { engineCalls++; jpAsked.set(k, jpOf(docJson || JSON.stringify(doc), [...a, ...b])[0].map((q) => d2(a, q))); }
        return jpAsked.get(k)!;
      }
    : undefined;
  // rev 2443: the ends of a piece sewn whole from one of its heads (postman gives it the head as its S)
  const etOf = opts.objectTrimsOf, etAsked = new Map<string, { first: Vec2; last: Vec2 } | null>();
  const objectEnds = etOf
    ? (id: string, from: Vec2) => {
        const o = doc.objects.find((x) => x.id === id), k = `${id}|${from.join()}`;
        if (!o) return null;
        if (!etAsked.has(k)) { engineCalls++; etAsked.set(k, etOf(JSON.stringify({ ...doc, objects: [{ ...o, start: from, end: undefined }] }), id, from)); }
        return etAsked.get(k)!;
      }
    : undefined;
  // rev 2443: the last way of a fill sewn alone, from its last row to its E: what the engine sews over the finished rows
  // (without an S the engine begins nearest the needle: where the sewing before this route ends, `needle`)
  let needle: Vec2 | undefined;
  const ftAsked = new Map<string, number>(), r2 = (q: Vec2): Vec2 => [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100];
  const fillTail = opts.planOf && vsOf
    ? (id: string, s: Vec2 | undefined, e: Vec2) => {
        const k = `${id}|${s ? r2(s).join() : `~${needle ? r2(needle).join() : ""}`}|${r2(e).join()}`;
        let v = ftAsked.get(k);
        if (v === undefined) {
          v = 0;
          // a group ends where its own way does
          const o = opts.wholes?.by.has(id) ? undefined : doc.objects.find((x) => x.id === id);
          if (o) {
            engineCalls++;
            const from = !s && needle ? [{ ...o, id: `${o.id}-near`, stitch: { type: "running", length: 2.5 } as DesignObject["stitch"], paths: [{ closed: false, nodes: [{ p: [needle[0] - 1, needle[1]] as Vec2 }, { p: needle }] }], start: undefined, end: undefined, trimAfter: true, stopAfter: false, ties: "none" as const, link: undefined }] : [];
            const pl = timed("plan", () => opts.planOf!({ ...doc, objects: [...from, { ...o, start: s, end: e, ties: "none", trimAfter: false, stopAfter: false, link: undefined }] }));
            const XY = pl.coords;
            let i = pl.flags.length - 1;
            while (i > 0 && pl.flags[i] & FLAG.COMMANDS) i--;
            for (; i > 0 && pl.flags[i] & FLAG.TRAVEL; i--) v += Math.hypot(XY[2 * i] - XY[2 * i - 2], XY[2 * i + 1] - XY[2 * i - 1]);
          }
          ftAsked.set(k, v);
        }
        return v;
      }
    : undefined;
  // the sparse copy as postman writes it: its span as the judge gives it
  const sparseEnds = vsOf
    ? (id: string, from: Vec2, to: Vec2) => {
        const o = doc.objects.find((x) => x.id === id);
        if (!o) return null;
        engineCalls++;
        const e = vsOf(JSON.stringify({ ...doc, objects: [{ ...o, span: { from, to, underlay: "none" as const, sparse: true } }] }), id);
        return e?.lastAsIs ? { first: e.asIs, last: e.lastAsIs } : null;
      }
    : undefined;
  // per thread: the objects that stay, and the route's candidates (made into visits and passages when asked)
  const parts: { fixed: DesignObject[]; r: StradaAResult | null; satins: DesignObject[]; fills: DesignObject[]; lines: DesignObject[]; th: string; block: number; made: Map<number, DesignObject[]>; pick: number; sibling?: number; cut?: number; turned?: (S: Vec2, E: Vec2) => StradaAResult | null; again0?: boolean; to?: Vec2[][]; begins?: boolean; first?: number; seen?: { i: number; s: number[] }[]; exact?: () => StradaAResult | null; again?: () => StradaAResult | null; cloth?: () => StradaAResult | null }[] = [];
  // the lines of a held lettering with a filled letter: covers only. As ways, every pair of nodes near a row was a way of
  // its own along metres of to and fro (400 nodes on a line of 12 m: Optimize did not end)
  const held = doc.objects.filter((o) => heldByOptimize(o) && o.text?.group !== undefined), rows = held.length ? filledLetterings({ ...doc, objects: held }) : new Set<string>();
  const stillOf = (o: DesignObject) => (heldByOptimize(o) && rows.has(o.text?.group ?? "") ? { still: true } : {});
  /** The covers an object lays down for the threads before it (rev 1923): columns and fills; running and triple nothing. */
  const coverOf = (o: DesignObject): NonNullable<StradaAParams["later"]>[number] | null => {
    // rev 2090 (rule rev 2059 in the route): a running or triple line (plain: no ripple, stem, motif or zig-zag)
    // covers along its line when sewn after
    if (o.stitch.type === "running") {
      const q = o.paths[0], P = q ? linePoints(q as Parameters<typeof linePoints>[0]) : [];
      // contract rev 2164–2165: a curved line too, its points the engine's (linePoints)
      if (!plainLine(o) || o.paths.length !== 1 || P.length < 2) return null;
      return { rings: [], fill: false, line: q.closed ? [...P, P[0]] : P, id: o.id, ...stillOf(o) };
    }
    // PR 4 (contract rev 2164–2165, point 4): a manual line, its nodes the needle points (the engine: no closing, no
    // handles), covers along them as a running line
    if (isManualLine(o)) return { rings: [], fill: false, line: asLine(o).paths[0].nodes.map((n) => n.p as Vec2), id: o.id, ...stillOf(o) };
    if (o.stitch.type === "fill") { const rings = fillRings(o.paths); return rings.length ? { rings, fill: true, id: o.id } : null; }
    if (o.stitch.type === "satin") { const r = rails(o), ring = drawnRing(o); return r && ring ? { rings: [ring], fill: false, centre: centre(o) ?? undefined, rails: r, id: o.id } : null; }
    return null;
  };
  // rev 2186: the order rule reads where each object is in the design
  const drawn: Record<string, number> = Object.fromEntries(doc.objects.map((o, i) => [o.id, i]));
  const objectsOf = (q: (typeof parts)[number], i: number): DesignObject[] => {
    if (!q.r) return q.lines.length ? doc.objects.filter((o) => q.fills.includes(o) || q.satins.includes(o) || q.lines.includes(o)) : [...q.fills, ...q.satins];
    let m = q.made.get(i);
    if (!m) { const r = q.r; m = timed("stretches", () => asStretches(doc, translate(doc, r.candidates[i].route, centres), snap, centres) as DesignObject[]); if (q.sibling !== undefined && m.length) { m = [...m]; if (q.again0) m[0] = { ...m[0], ties: tiedAtStart(m[0].ties) }; const k = m.length - 1; if (q.cut !== undefined) m[k] = { ...m[k], link: undefined, trimAfter: true, ties: tiedAtEnd(m[k].ties) }; } q.made.set(i, m); }
    return m;
  };
  /** Where a part searched by itself begins and ends, on the engine's plan. */
  const endsOfPart = (q: (typeof parts)[number], i: number): { S: Vec2; E: Vec2 } | undefined => {
    const so = opts.planOf ? groupPieces(objectsOf(q, i), opts.wholes) : [], e = so.length ? ends(timed("plan", () => opts.planOf!({ ...doc, objects: so }))) : null;
    const S = e?.first.get(0), E = e?.last.get(so.length - 1);
    return S && E && { S, E };
  };
  const endOfPart = (q: (typeof parts)[number], i: number) => endsOfPart(q, i)?.E;
  const send = opts.send ?? (() => {});
  send("read", 1);
  for (const [ti, th] of blocks.entries()) {
    const out: DesignObject[] = [];
    // rev 2187-2188 (m's contract): a part standing apart (the dot of an «i») is sewn right after its own contour
    // underlay, part by part: the group's pieces of the main part first, then each part apart after its underlay, in the
    // group's order of the underlays. The underlay is a fixed object, so the route is broken there (rev 2061): no way
    // back and forth between the parts
    const mine = byParts(doc, doc.objects.filter((o) => blockOf.get(o.id) === ti), new Set([...partUnderlays].filter((id) => !routed0.has(id))));
    // rev 2058: a satin the route cuts into visits; locked ones and those over 3D foam stay as drawn, and one without
    // two rails (one line: no centre) stayed as it is, among the fixed ones (before, the first two were cut into visits
    // and the third left the design); contract rev 2164–2165: a satin of one line enters, its centre the line, its rails
    // the engine's (postman lineRails). Rev 2060: bisatin and multi-column ones too, like foam: the engine cannot cut
    // them (satin_span: sewn whole), two visits sewed them twice (the «E»'s spine, 208 → 408 points)
    // the satins Ottimizza leaves as they are (foam, bisatin, multi-column): the one list, stitchKept (module m, B103)
    const uncut = (o: DesignObject) => stitchKept(o) !== null;
    const satins = mine.filter((o) => o.stitch.type === "satin" && !links.has(o.id) && !heldByOptimize(o) && !uncut(o) && centre(o) !== null);
    const satinSet = new Set(satins.map((o) => o.id));
    // the fills the route sews (rev 1922): not locked, no S or E of the user's, with an outline
    // PR 5 (contract rev 2164–2165 point 4): a fill with the user's S or E enters the route too, both ignored (the route
    // sets where it is entered and left; «De-ottimizza» brings them back, the design before is in the record)
    // rev 2371 (B5): only tatami and its varieties (tipiRiempimento.ts, routeFill); every other fill stays as drawn,
    // like a locked one
    // rev 2515: with an outline as the engine reads it (fillRings): an open path is closed by the engine, and enters too
    const fills = mine.filter((o) => o.stitch.type === "fill" && routeFill(o) && !heldByOptimize(o) && !underlays.has(o.id) && !links.has(o.id) && fillRings(o.paths).length > 0);
    const fillSet = new Set(fills.map((o) => o.id));
    // study rev 2058–2059: the running and triple lines the route sews (option «Ottimizza anche punto dritto e triplo»,
    // on by default): the user's own, in a group or a lettering too (rev 2544, 2551; not k's or m's connections: drawnLines), one path (contract rev 2164–2165: with handles too, its points the engine's: linePoints), not
    // locked (rev 2078: a line with the user's S and E too, the route sets where it starts). Rev 1981: a line over another object of its thread (a sample of it inside a
    // column or a fill) stays where it is, sewn after that object
    const RUNS = opts.runs ?? doc.nova?.optimizer?.optimizeRuns ?? true;
    // rev 2091–2092: case A, the move hidden along a line sewn after beyond «Cucitura dritta» (option, on by default)
    // rev 2095–2096 (the human decision-maker): two options; the second (other colours) only with the first (the same colour) on
    const nopt = doc.nova?.optimizer as { hiddenAlongLines?: boolean; hiddenAlongOtherLines?: boolean } | undefined;
    const ALONG = opts.alongLines ?? nopt?.hiddenAlongLines ?? true;
    const ALONG_OTHER = ALONG && (opts.alongOtherLines ?? nopt?.hiddenAlongOtherLines ?? true);
    const outlines = mine.flatMap((o) => (o.stitch.type === "satin" ? (() => { const ring = drawnRing(o); return ring ? [{ id: o.id, rings: [ring] }] : []; })() : o.stitch.type === "fill" ? [{ id: o.id, rings: fillRings(o.paths) }] : []));
    // rev 2090 (the human decision-maker, prova 1a): a point on another object's border (within FILO) is not inside it, and an
    // open line's points within LINE_END of its ends do not count (a triple starting on a column's end touches it, it
    // is not sewn over it)
    const overOther = (o: DesignObject) => o.paths.some((path) => {
      const P = linePoints(path as Parameters<typeof linePoints>[0]);
      const closed = path.closed, pts = closed ? [...P, P[0]] : P;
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
    });
    // rev 2440 (B40 point 4): an open line with a motif or a stem enters too (the engine turns it with the motif on the
    // same side, rev 2305); a ripple never (rev 2297), a zigzag not (turned, its points change), a closed one as drawn
    const routeRun = (o: DesignObject) => o.stitch.type === "running" && (plainLine(o) || (stitchKept(o) === null && !o.paths[0]?.closed)); // ripple, zigzag: stitchKept (module m, B103)
    // rev 2597: sewn an even number of times, a line of several paths goes there and back on each of them (it ends in its
    // last one's first node), and one with a motif or a stem covers nothing of a way under it: neither is a ring; as drawn
    const unknownEnd = (o: DesignObject) => o.stitch.type === "running" && (o.stitch.repeats ?? 1) > 1 && (o.stitch.repeats ?? 1) % 2 === 0 && (o.paths.length > 1 || !plainLine(o));
    // PR 4 (contract rev 2164–2165, point 4): a manual line enters as the running lines, as the engine sews it: its nodes
    // the needle points, open (the engine does not close it), the handles not looked at; turned when sewn backward.
    // A plain running line curved or straight (contract rev 2164–2165, point 2: PR 2)
    const lines = RUNS ? mine.filter((o) => (isManualLine(o) || (isSplitLine(o) ? plainLine(o) : routeRun(o) && o.paths.length === 1 && o.paths[0].nodes.length >= 2)) && !unknownEnd(o) && !heldByOptimize(o) && !shut.has(o.id) && (!(o.group || o.text) || drawnLines(doc).has(o.id)) && !links.has(o.id) && !underlays.has(o.id) && !overOther(asLine(o))) : [];
    // rev 2166–2168 (module 0's PR B): a layered 3D piece enters the route whole, from one of its heads (not locked, no S or
    // E of the user's: the engine sews those as the user set them; not a link nor m's underlay). Whatever the option for
    // the running lines: it is no running line
    const pieces = mine.filter((o) => isPiece3d(o) && !heldByOptimize(o) && !o.start && !o.end && !links.has(o.id) && !underlays.has(o.id) && centre(o) !== null);
    for (const o of pieces) lines.push(o);
    for (const o of mine) if (routed0.has(o.id)) lines.push(o);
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
    const later = doc.objects.filter((o) => (blockOf.get(o.id) ?? -1) > ti).flatMap((o) => { const c = coverOf(o); return c ? [c] : []; });
    const earlier = doc.objects.filter((o) => (blockOf.get(o.id) ?? ti) < ti && !links.has(o.id));
    // rev 2066 B: a fill of another colour sewn before: in sight, not «over the sewing»
    const earlierCov = earlier.flatMap((o) => { const c = coverOf(o); return c && !c.line ? [{ rings: c.rings, fill: c.fill, sight: c.fill }] : []; });
    append(out, mine.filter((o) => underlays.has(o.id) && !routed0.has(o.id)));
    // the font's travel runs (k's map) go: the route makes its own passages (-rpN); a locked lettering keeps its own
    const lettered = mine.filter((o) => o.text?.letter !== undefined), locked = new Set(lettered.filter((o) => heldByOptimize(o) || shut.has(o.id)).map((o) => o.id));
    // (not of a letter that is locked whole: no piece of it is in the route, and a filling's map takes seconds)
    const free = lettered.filter((o) => !shut.has(o.id)), maps = free.length ? lettersMaps(free) ?? [] : [];
    const travel = new Set(maps.flatMap((m) => m.travel.map((t) => t.id)).filter((id) => !locked.has(id)));
    // rev 2061 (the human decision-maker; the intent of rev 1867, 1981): the fixed objects stay in their place in the thread's
    // order and the route is broken there: the route of the objects before it, the fixed object, the route of those
    // after it (before, all the fixed ones went first in their thread). Segments: [fixed…, then a route of satins and
    // fills]; m's contour underlay stays first (m's contract)
    const segs: { fixed: DesignObject[]; route: DesignObject[] }[] = [{ fixed: out, route: [] }];
    // the user's order rules (nova.order, rev 1904; board B81): the design comes in an order that keeps them (inOrder),
    // and the route is broken before an object that must come after one already in it
    const needs = (o: DesignObject, route: DesignObject[]) => rules.some((e) => e.b === unitOf(o) && route.some((x) => unitOf(x) === e.a));
    for (const o of mine) {
      if ((underlays.has(o.id) && !routed0.has(o.id)) || links.has(o.id) || travel.has(o.id)) continue;
      const cur = segs[segs.length - 1];
      if (satinSet.has(o.id) || fillSet.has(o.id) || lineSet.has(o.id)) { if (rules.length && needs(o, cur.route)) segs.push({ fixed: [], route: [o] }); else cur.route.push(o); }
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
      if (u && u.length && mine.some((o) => o.id === gg.underlay!.id && !routed0.has(o.id))) start = u[u.length - 1];
    }
    for (const m of maps) for (const j of m.joints) joints.push({ a: j.a, b: j.b, at: j.at });
    const sewThrough = opts.sewThrough ?? TRIM_BASE;
    const thread = { index: ti + 1, of: blocks.length };
    // a new thread is sent at once, as a new phase (0's window names it)
    send("order", ti / blocks.length, thread, true);
    segs.forEach((sg, k) => {
      const roundsDone = (f: number) => send("order", (ti + (k + f) / segs.length) / blocks.length, thread);
      let sSat = satins.filter((o) => sg.route.includes(o)), sFill = fills.filter((o) => sg.route.includes(o)), sLine = lines.filter((o) => sg.route.includes(o));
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
        const so = groupPieces([...parts.flatMap((q) => [...q.fixed, ...objectsOf(q, 0)]), ...sg.fixed], opts.wholes);
        const real = ends(timed("plan", () => opts.planOf!({ ...doc, objects: so }))).last.get(so.length - 1);
        if (real) endAt = real;
      }
      if (!(k === 0 && opts.start) && endAt && sSat.some((o) => { const r = rails(o); return !!r && !isOver(plDist([endAt], [...r[0], ...[...r[1]].reverse(), r[0][0]]), sewThrough); })) st = endAt;
      // rev 2062: what is sewn before this segment: the threads before and this thread's segments before
      const before = [...earlierCov, ...[...segs.slice(0, k).flatMap((x) => [...x.fixed, ...x.route]), ...sg.fixed].flatMap((o) => { const c = coverOf(o); return c && !c.line ? [{ rings: c.rings, fill: c.fill }] : []; })];
      // rev 2443: where the needle is before this route (a fill at its start, left to the engine, begins nearest it)
      needle = undefined;
      if (fillTail && sFill.length && (parts.length || sg.fixed.length)) {
        const so = groupPieces([...parts.flatMap((q) => [...q.fixed, ...objectsOf(q, 0)]), ...sg.fixed], opts.wholes);
        if (so.length) needle = ends(timed("plan", () => opts.planOf!({ ...doc, objects: so }))).last.get(so.length - 1);
      }
      const mine = { sSat, sFill, sLine }, whole = before;
      /** The covers a part can come to: from its box, box after box as near as a move may be long. The others change nothing. */
      const reach = <T extends { rings: Vec2[][]; line?: Vec2[] }>(own: readonly DesignObject[], near: readonly T[], through: readonly { rings: Vec2[][]; line?: Vec2[] }[]): T[] => {
        type B = [number, number, number, number];
        const grow = (b: B, q: Vec2) => { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); };
        const box = (ls: readonly Vec2[][]): B => { const b: B = [Infinity, Infinity, -Infinity, -Infinity]; for (const l of ls) for (const q of l) grow(b, q); return b; };
        const of = (c: { rings: Vec2[][]; line?: Vec2[] }) => box(c.line ? [...c.rings, c.line] : c.rings);
        const touch = (a: B, b: B) => !isOver((Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3]) - STEP) / 2, sewThrough);
        const got: B[] = own.flatMap((o) => { const c = coverOf(o); return [c ? of(c) : box(o.paths.map((q) => q.nodes.flatMap((n) => [n.p, n.i, n.o].filter((v): v is Vec2 => !!v))))]; });
        const left = new Set(through.map(of));
        for (let k = 0; k < got.length; k++) for (const b of left) if (touch(got[k], b)) { got.push(b); left.delete(b); }
        return near.filter((c) => { const b = of(c); return got.some((x) => touch(x, b)); });
      };
      // rev 3094 (the human decision-maker): the parts no way joins but a trim are searched one by one, in the
      // order with the shortest trims (nearestChain): together the search has to try them all in every order, and ends hours
      // later where each alone takes seconds
      let own: ApartPart[] = [];
      const sibling = k * 1000 + ti, routeAll = (more: Partial<StradaAParams>) => stradaA(sSat, { ...opts, alongLines: ALONG, alongOtherLines: ALONG_OTHER, joints, start: st, end: k === segs.length - 1 ? opts.end : undefined, centres, fills: sFill, lines: sLine.map(asLine), pieceSame, drawn, ...(routed0.size ? { sewnAfter } : {}), roundsDone, later: [...after, ...later], before, ...(cover ? { cover } : {}), runLength: passageLength(doc.objects), ...(visitStarts ? { visitStarts, sparseEnds } : {}), ...(objectEnds ? { objectEnds } : {}), ...(fillTail ? { fillTail } : {}), candidates: opts.planOf ? (opts.candidates ?? CANDIDATES_BASE) : 1, ...more });
      const needle0 = needle, splits = sg.route.length > 1 && !opts.start && !opts.end && !opts.parts && !opts.whole;
      /** What a search is given: the same again, the same answer (opts.made). */
      const keyOf = (sat: DesignObject[], fill: DesignObject[], line: DesignObject[], jn: typeof joints, from: Vec2 | undefined, over: unknown[], more: Partial<StradaAParams>) => {
        const all = new Set([...sat, ...fill, ...line]);
        return JSON.stringify([sg.route.filter((o) => all.has(o)), over, jn, from, fill.length ? needle : null, more.from, more.to, !!more.needles, !!more.cloth], sameOrder);
      };
      // (a group's own ways change as they are asked for: never remembered)
      const made = opts.wholes ? undefined : opts.made;
      const key0 = made && splits ? keyOf(sSat, sFill, sLine, joints, st, [after, later, whole], {}) : "", known = made?.get(key0);
      const together = !splits ? null : known !== undefined ? known : routeAll({ apart: (x) => { own = x; return x.length > 1; } });
      if (own.length > 1) needle = needle0;
      else if (splits) made?.set(key0, together);
      const endBefore = own.length > 1 && !sg.fixed.length && parts.length ? endOfPart(parts[parts.length - 1], 0) : undefined;
      const chain = own.length > 1 ? nearestChain(own.map((x) => { const ids = new Set(x.ids); return sg.route.filter((o) => ids.has(o.id)); }), st, own.map((x) => x.ends), endBefore) : null;
      const sets = chain ? chain.map((x) => new Set(x.part.map((o) => o.id))) : [null];
      sets.forEach((set, n) => {
      if (set) { [sSat, sFill, sLine] = [mine.sSat, mine.sFill, mine.sLine].map((l) => l.filter((o) => set.has(o.id))); }
      if (n) st = undefined;
      const fixedHere = n ? [] : sg.fixed;
      const sat0 = sSat, fill0 = sFill, line0 = sLine, st0 = st, ownNow = [...sSat, ...sFill, ...sLine], later0 = reach(ownNow, [...after, ...later], [...after, ...later]), before0 = reach(ownNow, whole, [...after, ...later]), ids = new Set([...sSat, ...sFill, ...sLine].map((o) => o.id)), joints0 = set ? joints.filter((j) => ids.has(j.a) && ids.has(j.b)) : joints;
      // (where the part before really ends: on the engine's plan, else on the model)
      const ended = ((): Vec2 | undefined => {
        const q = chain && n ? parts[parts.length - 1] : undefined;
        if (!q?.r) return undefined;
        return endOfPart(q, 0) ?? q.r.route.E;
      })();
      const cuts: { from?: Vec2; to?: Vec2[][] } = chain ? { ...(n ? { from: ended ?? chain[n].from } : endBefore ? { from: endBefore } : {}), to: chain[n].to } : {};
      const route = (more: Partial<StradaAParams>) => {
        [sSat, sFill, sLine, st] = [sat0, fill0, line0, st0];
        const progress = (f: number) => roundsDone((n + f) / sets.length);
        const search = () => routeAll({ later: later0, before: before0, joints: joints0, start: st0, ...cuts, ...(set ? { roundsDone: progress } : {}), ...more });
        if (!made) return search();
        const key = keyOf(sat0, fill0, line0, joints0, st0, [later0, before0], { ...cuts, ...more });
        const was = made.get(key);
        if (was !== undefined) { if (!("roundsDone" in more)) progress(1); return was; }
        const got = search();
        made.set(key, got);
        return got;
      };
      const r = sSat.length || sFill.length || sLine.length ? (together ?? route({})) : null, from = needle;
      // the same search with the joints as the engine sews them (needles): only where the real plan shows it is needed
      const exact = r && needles ? () => ((needle = from), route({ needles, roundsDone: undefined })) : undefined;
      parts.push({ ...(set ? { sibling, cut: chain![n].gap, again0: n > 0, to: chain![n].to, begins: !n && (!!st0 || !!fixedHere.length) } : {}), fixed: fixedHere, r, satins: sSat, fills: sFill, lines: sLine, th, block: ti, made: new Map(), pick: 0, ...(exact ? { exact } : {}), ...(set && ownNow.length === 1 ? { turned: (S: Vec2, E: Vec2) => ((needle = from), route({ from: E, to: [[S, S]], roundsDone: undefined })) } : {}), ...(r ? { again: () => ((needle = from), route({ roundsDone: undefined })), cloth: () => ((needle = from), route({ cloth: true, roundsDone: undefined })) } : {}) });
      });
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
  // rev 2187-2188: a part standing apart is entered at its contour underlay. The thread goes there straight; over «Sew
  // straight up to», from border to border, tratti.ts cuts it (board B245.4: before, a jump without a trim, however long);
  // where going there straight comes out worse on the engine's plan (over the sewing, rev 1978) it is cut (`cutInto`)
  const cutInto = new Set<string>();
  const intoParts = (objects: DesignObject[]): DesignObject[] =>
    partUnderlays.size
      ? objects.map((o, i) => {
          const u = objects[i + 1];
          return !u || !partUnderlays.has(u.id) || u.thread !== o.thread || o.link || o.trimAfter || o.stopAfter ? o : cutInto.has(u.id) ? { ...o, trimAfter: true } : { ...o, link: "join" };
        })
      : objects;
  // rev 2515: a route's last fill leaves toward the object kept as drawn after it (uscitaFerma.ts); `steer` false: as before
  const steered = opts.planOf ? towardKept(doc, (d) => timed("plan", () => opts.planOf!(d))) : null, routed = new Set(parts.flatMap((q) => [...q.fills, ...q.satins, ...q.lines].map((o) => o.id)));
  let steer = true;
  const docOf = (upTo?: (typeof parts)[number]) => {
    // (a part searched by itself is judged by itself: no way joins it to the others)
    const last = upTo?.sibling === undefined ? -1 : parts.indexOf(upTo);
    const list = (last < 0 ? parts : parts.filter((q, i) => q.sibling !== upTo!.sibling || i === last)).flatMap((q) => [...q.fixed, ...objectsOf(q, q.pick)]);
    return withGroupPieces({ ...doc, objects: asSaved(intoParts(withHidden(steer && steered ? steered(list, routed) : list)), (o) => heldByOptimize(o) || shut.has(o.id)) }, opts.wholes);
  };
  // the check on the real plan (after rev 1928, the go of the human decision-maker: «verificata sul piano vero»): each thread's
  // candidates planned by the engine and measured with b's metro, the rest of the design as chosen so far; the best by
  // pieces over the sewing beyond thresholds.overMax (the design's, rev 1989), then trims, then in sight, then over
  // rev 2209: «links», the candidates made into visits and passages (each once, kept: the same objects as before, made
  // here rather than when first planned)
  {
    const todo = parts.flatMap((q) => (q.r ? (opts.planOf && q.r.candidates.length > 1 ? q.r.candidates.flatMap((c, i) => (c.more ? [] : [[q, i] as const])) : [[q, 0] as const]) : []));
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
    // (a group's own ways change as they are asked for: never remembered, as in `made`)
    const scored = opts.wholes || opts.parts ? undefined : opts.scored;
    const base = scored ? fingerprint(JSON.stringify([{ ...doc, objects: [] }, OV, opts.sewThrough, [...drawnLines(doc)]])) : "";
    const score = (d: StitchDocument, q?: (typeof parts)[number]): number[] => {
      if (!scored) return scoreOf(d, q);
      const own = q?.sibling === undefined ? [] : objectsOf(q, q.pick);
      const key = [base, own.length ? [!!q!.again0, !!q!.to, own[0].id, own[own.length - 1].id].join() : "", ...d.objects.map(printOf)].join("|");
      let n = scored.get(key);
      if (!n) scored.set(key, (n = scoreOf(d, q)));
      return n;
    };
    const scoreOf = (d: StitchDocument, q?: (typeof parts)[number]): number[] => {
      planned++;
      const pl = timed("plan", () => opts.planOf!(d)), m = timed("measure", () => measurePlan(d.objects, pl, { overMax: OV, sewThrough: opts.sewThrough, drawn: drawnLines(doc) }));
      if (!opts.parts) {
        const n = candidateScore(m);
        if (q?.sibling !== undefined && pl.flags.length) {
          const own = ends(pl), at = objectsOf(q, q.pick), where = (o: DesignObject | undefined) => d.objects.findIndex((x) => x.id === o?.id), k0 = where(at[0]), k1 = where(at[at.length - 1]), a = own.first.get(k0), b = own.last.get(k1);
          // the parts beside it are not in this plan: its trims from what is sewn before them and to what comes after are none
          // of the design's (the true ones are lined up at the end, inLine)
          const cutHere = (i: number, j: number) => d.objects[i].thread !== d.objects[j].thread || !!d.objects[i].trimAfter;
          const i0 = Math.max(-1, ...[...own.last.keys()].filter((i) => i < k0)), i1 = Math.min(Infinity, ...[...own.first.keys()].filter((i) => i > k1));
          const none = (q.again0 && a && i0 >= 0 && cutHere(i0, k0) ? d2(own.last.get(i0)!, a) : 0) + (q.to && b && i1 < Infinity && cutHere(k1, i1) ? d2(b, own.first.get(i1)!) : 0);
          n[NET_KEYS.findIndex((k) => k.key === "cutTravel")] -= none;
        }
        return n;
      }
      const n = withCuts(m);
      // rev 2224: the spare trims (between parts of the group) not counted
      const spare = opts.parts ? routeTrims(d.objects).filter((t) => opts.parts!.has(t.from) && opts.parts!.has(t.to) && opts.parts!.get(t.from) !== opts.parts!.get(t.to)).length : 0;
      return NET_KEYS.map(({ key }) => (key === "trims" ? n.trims - spare : n[key] ?? 0));
    };
    const less = candidateLess;
    // up to 0.9 of «check»: the rest is the net's plans before and after (stradaAAnswer), which ends it
    // board B270 (rev 2904, 2946): trims are left (the thread's last one aside), and there are ways with less than «Cucitura
    // dritta fino a» on the cloth that the search was not given
    const cutsLess = (q: (typeof parts)[number], i: number) => !!q.cloth && (q.r!.timing.clothMoves ?? 0) > 0 && q.r!.candidates[i].tot.trims > 1;
    // rev 3038: a way through a group is always tried, also when it is the only one: where the group really begins and ends
    // is known only then
    const grouped = (q: (typeof parts)[number]) => !!opts.wholes && q.fills.some((o) => opts.wholes!.by.has(o.id));
    const firstOnes = (r: StradaAResult) => r.candidates.filter((c) => !c.more).length;
    let toCheck = parts.reduce((n, q) => n + (q.r && (q.r.candidates.length > 1 || cutsLess(q, 0) || grouped(q)) ? firstOnes(q.r) : 0), 0);
    let checked = 0;
    send("check", 0);
    for (const q of parts) {
      if (!q.r || (q.r.candidates.length < 2 && !cutsLess(q, 0) && !grouped(q))) continue;
      let bestS = null as number[] | null, bestI = 0;
      const thread = { index: q.block + 1, of: blocks.length };
      send("check", (0.9 * checked) / toCheck, thread, true);
      // rev 2221 (passes): a candidate with a column visited more often than allowed only when every one has
      const minExtra = Math.min(...q.r.candidates.map((c) => c.tot.extra ?? 0));
      const check = (from: number, more = false) => { for (let i = from; i < q.r!.candidates.length; i++) { if (!!q.r!.candidates[i].more !== more) continue; if ((q.r!.candidates[i].tot.extra ?? 0) > minExtra) { send("check", (0.9 * ++checked) / toCheck, thread); continue; } q.pick = i; const sc = score(docOf(q), q); (q.seen ??= []).push({ i, s: sc }); if (!bestS || less(sc, bestS)) (bestS = sc), (bestI = i); send("check", (0.9 * ++checked) / toCheck, thread); } };
      check(0);
      // the best still has a piece over the sewing not allowed: the way is searched again, once, with the joints as the
      // engine sews them, and those candidates are checked too; the best of all stays
      const over = () => bestS![NET_KEYS.findIndex((k) => k.key === "piecesLen")] > NET_TOL;
      if (q.exact && over()) {
        const n = q.r.candidates.length, more = q.exact()?.candidates ?? [];
        q.r = { ...q.r, candidates: [...q.r.candidates, ...more] };
        toCheck += more.filter((c) => !c.more).length;
        check(n);
      }
      // board B262: the search only estimates the thread in sight, so every other walk it found is tried too, as the engine
      // sews it. While a piece over the sewing is left, only a walk with none is taken (board B270): one with a shorter
      // piece would win here and lose at the end
      // rev 3038: the groups' own ways, now known for these candidates, begin or end far from where the search put them:
      // the way is searched again, once, with what they really cost
      if (grouped(q) && q.r.candidates.some((c, i) => !c.more && objectsOf(q, i).some((o) => { const g = opts.wholes!.by.get(o.id)?.gaps(o.start, o.end); return !!g && g.some((x) => isOver(x, opts.sewThrough ?? TRIM_BASE)); }))) {
        for (const o of q.fills) opts.wholes!.by.get(o.id)?.more();
        const n = q.r.candidates.length, more = q.again!()?.candidates ?? [];
        q.r = { ...q.r, candidates: [...q.r.candidates, ...more] };
        toCheck += more.filter((c) => !c.more).length;
        check(n);
      }
      const others = (from: number) => {
        const was = { s: bestS, i: bestI, over: over() };
        toCheck += q.r!.candidates.slice(from).filter((c) => c.more).length;
        check(from, true);
        if (was.over && over()) (bestS = was.s), (bestI = was.i);
      };
      const wasOver = over();
      q.first = bestI;
      others(0);
      if (!wasOver) q.first = bestI;
      // searched again with those, and the best of all stays
      if (cutsLess(q, bestI)) {
        const n = q.r.candidates.length, more = q.cloth!()?.candidates ?? [];
        q.r = { ...q.r, candidates: [...q.r.candidates, ...more] };
        toCheck += more.filter((c) => !c.more).length;
        check(n);
        others(n);
      }
      q.pick = bestI;
    }
    // the walks were compared as the route leaves them; the last steps may take away what made the first one lose (a piece
    // over the sewing gone with the other side of a column): the two again as they come out, and the first stays if better
    if (opts.endOf) for (const q of parts) {
      if (q.first === undefined || q.first === q.pick) continue;
      const last = q.pick, now = opts.endOf(docOf());
      q.pick = q.first;
      const was = opts.endOf(docOf());
      if (!now.reds.length && neverWorse(now.side, was.side, was.reds).keep !== "after") q.pick = last;
    }
    // board B278 (human decision-maker, rev 2969): a way with a piece over the sewing is cut there alone, in those last steps. The
    // ways that would then have fewer trims than the one chosen are taken to the end too, the most promising first
    if (opts.endOf) for (const q of parts) {
      const at = (key: string) => NET_KEYS.findIndex((k) => k.key === key), [P, T, V] = [at("pieces"), at("trims"), at("sight")];
      const mended = (s: number[]) => s[P] + s[T], own = q.seen?.find((x) => x.i === q.pick);
      if (!own) continue;
      const tries = q.seen!.filter((x) => x.s[P] > 0 && x.i !== q.pick && mended(x.s) < mended(own.s)).sort((a, b) => mended(a.s) - mended(b.s) || a.s[V] - b.s[V]).slice(0, MENDED_TRIES);
      if (!tries.length) continue;
      let best = opts.endOf(docOf()), pick = q.pick;
      for (const { i } of tries) {
        q.pick = i;
        const one = opts.endOf(docOf());
        if (!one.reds.length && neverWorse(best.side, one.side, one.reds).keep === "after") (best = one), (pick = i);
      }
      q.pick = pick;
    }
    // rev 3094, 2443: the parts no way joins in line for the shortest trims, now that how each is sewn is known. Of each, the
    // walk chosen and those as good in everything but the trims' length, each with where the engine begins and ends it
    for (const s of new Set(parts.flatMap((q) => q.sibling ?? []))) {
      const at = parts.findIndex((q) => q.sibling === s), line = parts.filter((q) => q.sibling === s), T = NET_KEYS.findIndex((k) => k.key === "cutTravel");
      // rev 2443: a piece sewn alone between two trims may be sewn the other way round, and a column begun on either rail of the
      // end it begins at. The search gives one of these ways, by itself: here they are all told, each on the engine's plan
      for (const q of line) {
        const now = q.pick, e = q.turned && q.r && !q.begins ? endsOfPart(q, now) : undefined;
        if (!e || d2(e.S, e.E) <= SAME_END) continue;
        const r = q.satins.length ? rails(q.satins[0]) : null, heads = r ? [0, 1].map((k) => r.map((l) => l[k ? l.length - 1 : 0])) : [];
        const other = q.turned!(e.S, e.E)?.candidates[0], ways = [q.r!.candidates[now], ...(other ? [other] : [])];
        const more = [...(other ? [other] : []), ...ways.flatMap((c) => {
          const i = c.route.route.findIndex((x) => x.kind === "satin"), at = heads.find((h) => h.some((p) => d2(p, c.route.S) <= Math.min(...heads.flat().map((z) => d2(z, c.route.S))) + 1e-6));
          return i < 0 || !at ? [] : at.map((S) => ({ ...c, route: { ...c.route, route: c.route.route.map((x, k) => (k === i ? { ...x, whole: S } : x)) } }) as typeof c);
        })];
        if (!q.seen?.some((x) => x.i === now)) (q.seen ??= []).push({ i: now, s: score(docOf(q), q) });
        for (const c of more) {
          q.r = { ...q.r!, candidates: [...q.r!.candidates, c] };
          q.pick = q.r.candidates.length - 1;
          q.seen!.push({ i: q.pick, s: score(docOf(q), q) });
        }
        q.pick = now;
      }
      const flat = (v: readonly number[]) => v.map((x, i) => (i === T ? 0 : x));
      const ways = line.map((q) => {
        const own = q.seen?.find((x) => x.i === q.pick), out: PartWay[] = [];
        for (const x of own ? [own, ...q.seen!.filter((y) => y !== own && !less(flat(y.s), flat(own.s)) && !less(flat(own.s), flat(y.s)))] : [{ i: q.pick, s: [] as number[] }]) {
          const e = endsOfPart(q, x.i), w = e && { i: x.i, ...e, w: x.s[T] ?? 0 };
          if (w && !out.some((y) => d2(y.S, w.S) < SAME_END && d2(y.E, w.E) < SAME_END && y.w <= w.w + 1e-6)) out.push(w);
        }
        return out;
      });
      if (ways.some((w) => !w.length)) continue;
      const near = at ? endsOfPart(parts[at - 1], parts[at - 1].pick)?.E : undefined, got = inLine(ways, near, !!line[0].begins);
      got.forEach(({ part, way }, k) => {
        const q = line[part], next = got[k + 1];
        q.pick = way.i;
        q.again0 = k > 0;
        q.cut = next && d2(way.E, next.way.S);
        q.made.clear();
        parts[at + k] = q;
      });
    }
    if (partUnderlays.size) {
      let now = score(docOf());
      for (const id of partUnderlays) {
        cutInto.add(id);
        const cut = score(docOf());
        if (less(cut, now)) now = cut; else cutInto.delete(id);
      }
    }
    // rev 2515: with the net's numbers the fills keep the end they had where the new one is worse
    const list = parts.flatMap((q) => [...q.fixed, ...objectsOf(q, q.pick)]);
    if (steered && steered(list, routed) !== list) {
      const toward = score(docOf());
      steer = false;
      if (!less(score(docOf()), toward)) steer = true;
    }
  }
  const used: { id: string; line: Vec2[] }[] = [];
  const report: DesignA["threads"] = [];
  for (const q of parts) {
    if (!q.r) continue;
    const c = q.r.candidates[q.pick];
    append(used, c.corners);
    report.push({ thread: q.th, columns: q.satins.length, fills: q.fills.length, nodes: q.r.nodes, tot: q.cut === undefined ? c.tot : { ...c.tot, trims: c.tot.trims + 1 }, timing: { ...q.r.timing, candidates: q.r.candidates.length, chosen: q.pick }, moves: q.cut === undefined ? c.moves : [...c.moves, { kind: "trim", w: q.cut, a: c.route.E, b: parts[parts.indexOf(q) + 1].r?.candidates[parts[parts.indexOf(q) + 1].pick].route.S ?? c.route.E }], roundsLog: q.r.roundsLog });
  }
  return { doc: docOf(), threads: report, engineCalls: engineCalls + planned, used, outside };
}
