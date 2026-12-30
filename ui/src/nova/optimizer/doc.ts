// Module r (optimizer): from a design to the optimizer's model, and the route back into the design
// (phase 2; contract rev 1888, 1891, 1896).
//
// Into the model:
// - The objects in scope, visible, in the design's order. Satins (two rails), straight-stitch lines and
//   fills are pieces; everything else is a fixed piece left as it is, its place in the order included:
//   satin over 3D foam (module j), locked objects, appliqué, objects of several lines.
// - The connections the optimizer makes again are left out: its own passages (-rpN), the links of a
//   «Dividi e dirigi» group (module m), the links module k adds inside a letter (-ltrN / -rtlN). A
//   group's contour underlay stays, a fixed piece in its place.
// - A start or end set by hand (an object's start/end not set by an earlier optimization) is kept,
//   unless the user chose to override it.
// - A piece that lies on one drawn before it (a fill, or another thread) stays after it.
//
// Back into the design (applyRoute):
// - The pieces in the route's order, each with its start and end (satins also with their direction).
// - Every run the route makes is a real running-stitch object «-rpN» after the piece before it, sewn
//   in stitches of at most 2.5 mm (the human decision-maker on #318), except a straight one no longer than «Sew
//   straight up to»: the machine sews that straight by itself.
// - Jumps and trims are the machine's: nothing is set on the objects (the user's choices stay).
// - The objects outside the scope do not move. The objects in scope take the place of the first one.
// - nova.optimizations gets one entry for what was optimized (the earlier ones on the same objects go).

import { contradiction, edgesOf, repair } from "./vincoli";
import type {
  DesignObject,
  StitchDocument,
  StitchParams,
  Vec2,
} from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { satinRailsOnce } from "../core/railsOnce";
import { isFilled, isLetterLink, travelRuns } from "../font-creator/lettering";
import { groupGraph } from "../satin-tools/group";
import { hasFilling } from "./lettereFerme";
import { dist, distToRings, insideRings, pathLength } from "./cover";
import { FILL_END_INSET } from "./internals";
import { thresholdsOf, type Machine, type Model, type Piece } from "./graph";
import type { Step } from "./order";
import {
  PRESET,
  OVER_MAX,
  VISIT_STEP,
  VISIT_STEP_MAX,
  PRESET_ID,
  withDefaults,
  type OptimizerParams,
} from "./params";
import { t } from "./texts";
import { FLAT, fillRings, flattenSubPath } from "./outline";
import { isPassage } from "./passaggio"; // alone in its file: the Issues panel reads it too (B311)
import { append } from "./lists";
import { isOver, limitOf, tooFar } from "../core/trattoScoperto";
import { derivedName } from "../../lib/objectName"; // NOVAstitch (module m, B14): a name made from an object with no name stays none (rev 2385)
import { heldByOptimize } from "../core/noOptimize"; // module m, B96: locked or «Non ottimizzare»

// --- the record in the design (nsd.schema.json, nova.optimizations; agreed with module a) ---------------

export interface FillEnd {
  letter: number;
  piece: number;
  start?: number;
  end?: number;
}

export interface Optimization {
  id: string;
  level: "group" | "design";
  objectIds: string[];
  group?: string;
  algorithm: string;
  params: OptimizerParams;
  status: "optimized" | "following";
  dontAsk?: boolean;
  text?: { fillEnds: FillEnd[] };
  /** The design before (standard b8f3839, optional; rev 2031): for strada A («r/A», level design) every object as it
   *  was, in the user's order, for «De-ottimizza». */
  before?: { objects: DesignObject[] };
}

/** The algorithm written in the record. */
export const ALGORITHM = "r/1";
/** The algorithm of «Ottimizza disegno» on strada A (rev 1947; its record with the design before: rev 2031). */
export const ALGORITHM_A = "r/A";
/** The longest stitch of a passage the optimizer adds (mm; the human decision-maker on #318). */
export const PASSAGE_STITCH_MAX = 2.5;

type NovaWithR = NonNullable<StitchDocument["nova"]> & {
  optimizations?: Optimization[];
};

export const optimizationsOf = (doc: StitchDocument): Optimization[] =>
  (doc.nova as NovaWithR | undefined)?.optimizations ?? [];

/** The optimizer's parameters of a design: its own, else the preset's. */
export function paramsOf(doc: StitchDocument): OptimizerParams {
  const o = (doc.nova?.optimizer ?? {}) as Partial<OptimizerParams> & {
    preset?: unknown;
  };
  const { preset: _p, ...rest } = o;
  void _p;
  // rev 2051 (standard nsd-format ec6d4b3): options.coverMinWidth is gone from the standard; the narrowest column that
  // covers is r's own parameter only (nova.optimizer.coverMinWidth, base 1.5 mm, the engine's base value)
  return withDefaults(rest);
}

/** The design's «pieces over the sewing» limit (mm, rev 1989): nova.optimizer.thresholds.overMax, else OVER_MAX (1). */
export function overMaxOf(doc: StitchDocument): number {
  const t = doc.nova?.optimizer?.thresholds;
  return typeof t?.overMax === "number" && Number.isFinite(t.overMax) && t.overMax >= 0 ? t.overMax : OVER_MAX;
}

/** «Distance between stops» of a design (mm, rev 3025): nova.optimizer.visitStep within its limits, else VISIT_STEP (1). */
export function visitStepOf(doc: StitchDocument): number {
  const v = doc.nova?.optimizer?.visitStep;
  return typeof v === "number" && Number.isFinite(v) ? Math.min(VISIT_STEP_MAX, Math.max(VISIT_STEP, v)) : VISIT_STEP;
}

/** The machine's two thresholds of a design (Machine section). */
export function machineOf(doc: StitchDocument): Required<Machine> {
  const m = doc.machine as unknown as
    | { trimDistance?: number }
    | undefined;
  return thresholdsOf({
    sewThrough: limitOf(doc),
    trimDistance: m?.trimDistance,
  });
}

// --- links the optimizer makes again -------------------------------------------------------------------

export { isPassage };

/**
 * Ids of the connections the optimizer leaves out and makes again; the groups' contour underlays (kept, sewn first);
 * and the contour underlays of the parts standing apart (kept, each sewn just before its part: m's rev 2187-2188).
 */
export function linksOf(doc: StitchDocument): {
  links: Set<string>;
  underlays: Set<string>;
  partUnderlays: Set<string>;
} {
  const links = new Set<string>();
  const underlays = new Set<string>();
  const partUnderlays = new Set<string>();
  for (const o of doc.objects)
    if (isPassage(o) || (o.text && isLetterLink(o))) links.add(o.id);
  for (const g of doc.nova?.splitGroups ?? []) {
    const gg = groupGraph(doc, g.id);
    // rev 2151: the group's contour underlay is the object m's groupGraph names (from the group's contourUnderlayId,
    // or by its shape in a group made before it), not one found here by its first point
    const under = gg?.underlay?.id ?? null;
    // rev 2187-2188: a part's contour underlay is in linkIds during the passage; it is not a connection
    for (const u of gg?.partUnderlays ?? []) partUnderlays.add(u.id);
    for (const id of g.linkIds) if (id !== under && !partUnderlays.has(id)) links.add(id);
    if (under) underlays.add(under);
  }
  return { links, underlays, partUnderlays };
}

const drawnOf = new WeakMap<StitchDocument, ReadonlySet<string>>();
const fontTravel = (o: DesignObject, satins: DesignObject[], filled: boolean): boolean => satins.length > 0 && ((!filled && travelRuns([...satins, o]).length > 0) || mostlyInside(o, satins));
const TRAVEL_INSIDE = 0.5; // of the run's length
const SATIN_EDGE = 0.3; // mm: k's INSIDE (lettering.ts)
function mostlyInside(run: DesignObject, satins: readonly DesignObject[]): boolean {
  const { all, inside } = insideOf(run, satins);
  return all > 0 && inside >= all * TRAVEL_INSIDE;
}

/** A line's length (mm), and how much of it lies in the satins. */
function insideOf(run: DesignObject, satins: readonly DesignObject[]): { all: number; inside: number } {
  // speed (module 0, B155): a point outside a column's box, SATIN_EDGE and 0.01 mm wider, is neither in it nor near it: same answer
  const m = SATIN_EDGE + 0.01;
  const rings = satins.flatMap((o) => {
    const r = satinRailsOnce(o);
    if (!r) return [];
    const ring = [...r[0], ...[...r[1]].reverse()];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return [{ r: [ring], has: (p: Vec2) => p[0] >= x0 - m && p[0] <= x1 + m && p[1] >= y0 - m && p[1] <= y1 + m }];
  });
  let all = 0, inside = 0;
  for (const sp of run.paths) {
    const line = flattenSubPath(sp, 0.1);
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]], L = dist(a, b), n = Math.max(1, Math.ceil(L / 0.25));
      all += L;
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, p: Vec2 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
        if (rings.some(({ r, has }) => has(p) && (insideRings(r, p) || distToRings(r, p) <= SATIN_EDGE))) inside += L / n;
      }
    }
  }
  return { all, inside };
}

/**
 * Ids of the running lines drawn in a group or a lettering (rev 2544, 2549): sewing, as any line drawn outside one. All
 * but the connections: the passages (-rpN), the letters' links, the groups' own links and contour underlays (linksOf)
 * and the font's travel runs: k's travelRuns, run by run (a run lying wholly inside its letter's satins), and the runs that
 * leave the satins for less than half of their length (AGS Garamond's J: 7.5 mm of 23.8). A letter's embroidered line lies
 * mostly out of its satins; in a letter with a filling that alone tells (its rows end under the border). In doubt a run is a passage, as before: the measure never hides thread in sight.
 */
export function drawnLines(doc: StitchDocument): ReadonlySet<string> {
  const had = drawnOf.get(doc);
  if (had) return had;
  const out = new Set<string>();
  const runs = doc.objects.filter((o) => o.stitch.type === "running" && (o.group || o.text) && !isPassage(o) && !(o.text && isLetterLink(o)) && !/underlay|sottopunto/i.test(o.name ?? ""));
  if (runs.length) {
    const { links, underlays, partUnderlays } = linksOf(doc);
    const satins = new Map<string, DesignObject[]>(), letters = new Map<string, DesignObject[]>(), letter = (o: DesignObject) => `${o.text?.group}/${o.text?.letter}`;
    for (const o of doc.objects) if (o.text) letters.set(letter(o), [...(letters.get(letter(o)) ?? []), o]);
    const fillings = new Map<string, boolean>();
    // a letter with a grid or rows in it: they start and end under its border, as a travel run does
    const filled = (o: DesignObject): boolean => { const k = letter(o), had = fillings.get(k); if (had !== undefined) return had; const is = hasFilling(letters.get(k) ?? []); fillings.set(k, is); return is; };
    for (const o of doc.objects) if (o.text && o.stitch.type === "satin") satins.set(letter(o), [...(satins.get(letter(o)) ?? []), o]);
    for (const o of runs)
      if (!links.has(o.id) && !underlays.has(o.id) && !partUnderlays.has(o.id) && !(o.text && fontTravel(o, satins.get(letter(o)) ?? [], filled(o)))) out.add(o.id);
  }
  drawnOf.set(doc, out);
  return out;
}

/** The letterings with a filled letter (module q's isFilled, or hasFilling), or with a line the machine stops
 *  after, by group. Such a line is sewn for the stop (an appliqué's placement and tack-down lines): the border covers it,
 *  and it was read as the font's travel run, taken away with its stop. */
export function filledLetterings(doc: StitchDocument): Set<string> {
  const letters = new Map<string, DesignObject[]>();
  for (const o of doc.objects) {
    if (o.text?.letter === undefined || !o.text.group || o.visible === false || isPassage(o) || isLetterLink(o)) continue;
    const k = JSON.stringify([o.text.group, o.text.letter]);
    (letters.get(k) ?? letters.set(k, []).get(k)!).push(o);
  }
  return new Set([...letters.values()].filter((l) => l.some((o) => o.stitch.type === "running" && o.stopAfter) || isFilled(l) || hasFilling(l)).map((l) => l[0].text!.group!));
}

/** A line out of the satins for more than this (mm) counts as lost: shorter, it is a travel run's end. */
const LOST_LINE = 3;
/** The lines gone from a letter are its filling when they are this many times as long as the space they span: a travel run
 *  goes from one place to another (1 to 1.5 in the fonts with travel runs in sight), a filling goes to and fro (2.2 and up). */
const LOST_FILL = 2;

/**
 * The letters whose filling, embroidered in `before`, is gone in `after` (told by the objects' ids, and the route's copies of
 * them): one object of the filling for each, for its name and its lettering. The route takes a font's travel runs away (letterMap's `travel`), told by the nodes alone; a filling's
 * lines have them under the border, and went with them. Here the thread is asked, not that map: the net must not repeat
 * the question the route got wrong. Lines: most of their length out of the letter's satins, and together, letter by letter,
 * LOST_FILL times the diagonal of the box they lie in (a filling can be one line to and fro or a line for every row).
 */
export function lostLines(before: readonly DesignObject[], after: readonly DesignObject[]): DesignObject[] {
  const letter = (o: DesignObject) => `${o.text?.group}/${o.text?.letter}`, there = new Set(after.map((o) => o.id));
  const gone = before.filter((o) => o.text?.letter !== undefined && o.visible !== false && o.stitch.type !== "satin" && !isPassage(o) && !isLetterLink(o) && !there.has(o.id) && !after.some((x) => x.id.startsWith(`${o.id}-`)));
  const lost: DesignObject[] = [], lines = new Map<string, { first: DesignObject; mm: number; box: [number, number, number, number] }>();
  for (const o of gone) {
    if (o.stitch.type !== "running") { lost.push(o); continue; }
    const { all, inside } = insideOf(o, before.filter((x) => x.stitch.type === "satin" && letter(x) === letter(o)));
    if (all - inside <= LOST_LINE || inside >= all * TRAVEL_INSIDE) continue;
    const l = lines.get(letter(o)) ?? { first: o, mm: 0, box: [Infinity, Infinity, -Infinity, -Infinity] };
    l.mm += all;
    for (const { p } of o.paths.flatMap((sp) => sp.nodes)) l.box = [Math.min(l.box[0], p[0]), Math.min(l.box[1], p[1]), Math.max(l.box[2], p[0]), Math.max(l.box[3], p[1])];
    lines.set(letter(o), l);
  }
  for (const { first, mm, box } of lines.values()) if (mm >= LOST_FILL * Math.hypot(box[2] - box[0], box[3] - box[1])) lost.push(first);
  return [...new Map(lost.map((o) => [letter(o), o])).values()];
}

// --- pieces --------------------------------------------------------------------------------------------

const pts = (o: DesignObject, k: number): Vec2[] =>
  (o.paths[k]?.nodes ?? []).map((n) => [n.p[0], n.p[1]] as Vec2);

/** A line resampled to n points evenly along its length. */
function resample(line: Vec2[], n: number): Vec2[] {
  const L = pathLength(line);
  if (n < 2 || L < 1e-12) return line.slice(0, n);
  const out: Vec2[] = [];
  let seg = 0;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const want = (L * i) / (n - 1);
    while (seg < line.length - 2 && acc + dist(line[seg], line[seg + 1]) < want)
      acc += dist(line[seg], line[++seg]);
    const a = line[seg];
    const b = line[seg + 1] ?? a;
    const l = dist(a, b);
    const tt = l < 1e-12 ? 0 : Math.min(1, Math.max(0, (want - acc) / l));
    out.push([a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt]);
  }
  return out;
}

/** A satin's two rails with as many nodes each (the shorter list resampled). Rev 2323: curved sides flattened as the engine does. */
function railsOf(o: DesignObject): [Vec2[], Vec2[]] | null {
  if (o.paths.length < 2 || o.paths[0].closed || o.paths[1].closed) return null;
  const a = flattenSubPath(o.paths[0], FLAT.satin);
  const b = flattenSubPath(o.paths[1], FLAT.satin);
  if (a.length < 2 || b.length < 2) return null;
  if (a.length === b.length) return [a, b];
  const n = Math.max(a.length, b.length);
  return [resample(a, n), resample(b, n)];
}

/** One object as a piece of the model. */
export function pieceOfObject(o: DesignObject, manual: boolean): Piece {
  const common = {
    id: o.id,
    spool: o.thread,
    ...(o.trimAfter ? { trimAfter: true } : {}),
    ...(o.stopAfter ? { stopAfter: true } : {}),
    ...(o.minJump !== undefined ? { minJump: o.minJump } : {}),
    ...(manual && o.start ? { start: o.start } : {}),
    ...(manual && o.end ? { end: o.end } : {}),
  };
  const st = o.stitch;
  const fixedLine = (): Piece => ({
    ...common,
    kind: "run",
    line:
      pts(o, 0).length >= 2
        ? pts(o, 0)
        : [pts(o, 0)[0] ?? [0, 0], pts(o, 0)[0] ?? [0, 0]],
    fixed: true,
    start: o.start ?? null,
    end: o.end ?? null,
  });
  if (st.type === "satin") {
    const rails = railsOf(o);
    if (!rails) return fixedLine();
    const satin: Piece = { ...common, kind: "satin", rails };
    // satin over 3D foam (module j) and locked objects: as drawn, its place and its stitches included
    return (st as { foam?: unknown }).foam || heldByOptimize(o)
      ? pinned(satin, o)
      : satin;
  }
  if (heldByOptimize(o)) return fixedLine();
  if (st.type === "running") {
    if (o.paths.length !== 1 || o.paths[0].closed || pts(o, 0).length < 2)
      return fixedLine();
    return { ...common, kind: "run", line: pts(o, 0) };
  }
  if (st.type === "fill") {
    const rings = fillRings(o.paths); // rev 2323: the drawn outline with its curves (outline.ts)
    return rings.length ? { ...common, kind: "fill", rings } : fixedLine();
  }
  return fixedLine();
}

/** A piece kept as drawn: its place in the order, its start and end. */
function pinned(p: Piece, o: DesignObject): Piece {
  let start = o.start ?? null;
  let end = o.end ?? null;
  // a satin sewn the other way (as drawn): from end 1 to end 0
  if (
    p.kind === "satin" &&
    p.rails &&
    (o.stitch as { reverse?: boolean }).reverse
  ) {
    const mid = (i: number): Vec2 => [
      (p.rails![0][i][0] + p.rails![1][i][0]) / 2,
      (p.rails![0][i][1] + p.rails![1][i][1]) / 2,
    ];
    const last = p.rails[0].length - 1;
    start ??= mid(last);
    end ??= mid(0);
  }
  return { ...p, fixed: true, start, end };
}

/** The outline a piece lies over (for what lies on what): a satin's two rails, a fill's outer ring. */
function areaOf(p: Piece): Vec2[][] | null {
  if (p.kind === "fill" && p.rings) return p.rings;
  if (p.kind === "satin" && p.rails)
    return [[...p.rails[0], ...[...p.rails[1]].reverse()]];
  return null;
}
function pointsOf(p: Piece): Vec2[] {
  if (p.kind === "fill" && p.rings) return p.rings.flat();
  if (p.kind === "satin" && p.rails) return [...p.rails[0], ...p.rails[1]];
  return p.line ?? [];
}
/** Whether b lies over a (some point of one well inside the other). */
function overlaps(a: Piece, b: Piece): boolean {
  const A = areaOf(a);
  const B = areaOf(b);
  const deep = (rings: Vec2[][], q: Vec2) => insideRings(rings, q);
  if (A && pointsOf(b).some((q) => deep(A, q))) return true;
  if (B && pointsOf(a).some((q) => deep(B, q))) return true;
  return false;
}

export interface Built {
  model: Model;
  /** The design's objects of the pieces, by id. */
  objects: Map<string, DesignObject>;
  /** The objects in scope, in the design's order (pieces, links left out, hidden ones). */
  scope: DesignObject[];
  /** Links in scope left out (made again). */
  links: Set<string>;
  /** Pieces with a start or end set by hand. */
  manual: Set<string>;
}

/** The model of the objects in scope (null: the whole design). */
export function docModel(
  doc: StitchDocument,
  scopeIds: ReadonlySet<string> | null,
  opts: { manualSE?: "keep" | "override" } = {},
): Built {
  const params = paramsOf(doc);
  const { links } = linksOf(doc);
  const earlier = new Set(optimizationsOf(doc).flatMap((x) => x.objectIds));
  const scope = doc.objects.filter((o) => !scopeIds || scopeIds.has(o.id));
  const manualSE =
    opts.manualSE ?? (params.manualSE === "override" ? "override" : "keep");
  const pieces: Piece[] = [];
  const objects = new Map<string, DesignObject>();
  const manual = new Set<string>();
  for (const o of scope) {
    if (!o.visible || links.has(o.id)) continue;
    const isManual = !!(o.start || o.end) && !earlier.has(o.id);
    if (isManual) manual.add(o.id);
    pieces.push(pieceOfObject(o, isManual && manualSE === "keep"));
    objects.set(o.id, o);
  }
  // a connection chosen by hand (the object's link: join or jump) stays: the object and the next one keep their places
  for (let i = 0; i < pieces.length; i++) {
    const o = objects.get(pieces[i].id)!;
    if (!o.link) continue;
    for (const k of [i, i + 1])
      if (pieces[k] && !pieces[k].fixed)
        pieces[k] = pinned(pieces[k], objects.get(pieces[k].id)!);
  }
  // what lies on what drawn before it stays after it (not between pieces of one thread that only join)
  for (let j = 0; j < pieces.length; j++) {
    const b = pieces[j];
    if (b.fixed) continue;
    const after: string[] = [];
    for (let i = 0; i < j; i++) {
      const a = pieces[i];
      if (a.fixed) continue;
      if (a.spool === b.spool && a.kind !== "fill" && b.kind !== "fill")
        continue;
      if (overlaps(a, b)) after.push(a.id);
    }
    if (after.length) pieces[j] = { ...b, after };
  }
  // the user's order constraints (nova.order, rev 1904): every «a before b» as b sewn after a, the way stacking is
  // kept; the drawn order is first changed as little as the rules need, so that the search starts from a valid one.
  // Two rules against each other: not here (optimize refuses with the warning)
  const inModel = scope.filter((o) => objects.has(o.id));
  const rules = edgesOf(inModel);
  if (rules.length && !contradiction(inModel)) {
    const order =
      repair(
        inModel,
        pieces.map((p) => p.id),
      ) ?? [];
    const at = new Map(order.map((id, k) => [id, k]));
    if (!pieces.some((p) => p.fixed))
      pieces.sort((a, b) => (at.get(a.id) ?? 0) - (at.get(b.id) ?? 0));
    for (const e of rules) {
      const k = pieces.findIndex((p) => p.id === e.b);
      if (k < 0 || pieces[k].fixed || !objects.has(e.a)) continue;
      const after = pieces[k].after ?? [];
      if (!after.includes(e.a))
        pieces[k] = { ...pieces[k], after: [...after, e.a] };
    }
  }
  const m = machineOf(doc);
  return {
    model: {
      pieces,
      sewThrough: m.sewThrough,
      trimDistance: m.trimDistance,
      params,
    },
    objects,
    scope,
    links,
    manual,
  };
}

/** How the objects in scope are sewn today, as the optimizer's steps (to compare with the route). */
export function todayOfDoc(built: Built): Step[] {
  const { model, scope, links } = built;
  const byId = new Map(model.pieces.map((p) => [p.id, p]));
  const out: Step[] = [];
  let at: Vec2 | null = null;
  let atPiece: Piece | undefined;
  let spool: string | null = null;
  for (const o of scope) {
    if (!o.visible) continue;
    if (links.has(o.id)) {
      const path = pts(o, 0);
      if (path.length >= 2) {
        if (at && dist(at, path[0]) > 1e-6)
          out.push(gap(model, at, path[0], atPiece));
        out.push({ kind: "run", path, sight: 0 });
        at = path[path.length - 1];
      }
      continue;
    }
    const p = byId.get(o.id);
    if (!p) continue;
    if (spool !== null && p.spool !== spool) {
      out.push({ kind: "color" });
      at = null;
    }
    spool = p.spool;
    const line =
      p.kind === "fill"
        ? (p.rings?.[0] ?? [])
        : p.kind === "run"
          ? (p.line ?? [])
          : p.rails![0].map(
              (a, i): Vec2 => [
                (a[0] + p.rails![1][i][0]) / 2,
                (a[1] + p.rails![1][i][1]) / 2,
              ],
            );
    const reverse =
      o.stitch.type === "satin" &&
      !!(o.stitch as { reverse?: boolean }).reverse;
    const nearestOf = (q: Vec2 | null) =>
      q
        ? line.reduce((b, x) => (dist(x, q) < dist(b, q) ? x : b), line[0])
        : line[0];
    // the engine follows a fill's start only inside the shape; elsewhere it starts near the previous object
    const own = (q: Vec2 | undefined) =>
      q && (p.kind !== "fill" || insideRings(p.rings!, q)) ? q : undefined;
    const start: Vec2 =
      own(o.start) ??
      (p.kind === "fill"
        ? nearestOf(at)
        : reverse
          ? line[line.length - 1]
          : line[0]);
    const end: Vec2 =
      own(o.end) ??
      (p.kind === "fill" ? start : reverse ? line[0] : line[line.length - 1]);
    if (at && dist(at, start) > 1e-6) out.push(gap(model, at, start, atPiece));
    out.push({ kind: "sew", piece: p.id, reverse, start, end });
    at = end;
    atPiece = p;
  }
  return out;
}

/** A gap between two objects as the machine sews it: straight up to sewThrough, else a trim (or a jump within the object's «Minimum jump»). */
function gap(
  model: Model,
  from: Vec2,
  to: Vec2,
  prev: Piece | undefined,
): Step {
  const d = dist(from, to);
  if (prev && (prev.trimAfter || prev.stopAfter))
    return { kind: "jump", from, to, trim: true };
  if (!isOver(d, model.sewThrough))
    return { kind: "run", path: [from, to], sight: 0 };
  return {
    kind: "jump",
    from,
    to,
    trim: isOver(d, prev?.minJump ?? model.sewThrough),
  };
}

// --- back into the design ------------------------------------------------------------------------------

/** A passage the optimizer adds after `from`: running stitch along `path`. */
export function passage(
  from: DesignObject,
  n: number,
  path: Vec2[],
  thread: string,
  runLength: number,
): DesignObject {
  return {
    id: `${from.id}-rp${n}`,
    name: derivedName(from.name, `${from.name} – ${t("r.passage")} ${n}`),
    thread,
    visible: true,
    locked: false,
    paths: [
      { closed: false, nodes: path.map((p) => ({ p: [p[0], p[1]] as Vec2 })) },
    ],
    stitch: {
      ...defaultStitch("running"),
      length: Math.min(runLength, PASSAGE_STITCH_MAX),
    } as StitchParams,
    trimAfter: false,
    stopAfter: false,
    ...(from.group ? { group: from.group } : {}),
    ...(from.text ? { text: from.text } : {}),
  } as DesignObject;
}

/** A point of a fill's border moved inside it by FILL_END_INSET (the engine follows a start inside the shape). */
function inside(rings: Vec2[][], q: Vec2): Vec2 {
  if (insideRings(rings, q) && distToRings(rings, q) >= FILL_END_INSET - 1e-9)
    return [q[0], q[1]];
  let best: Vec2 | null = null;
  let bd = Infinity;
  for (let k = 0; k < 32; k++) {
    const a = (k * Math.PI) / 16;
    const c: Vec2 = [
      q[0] + Math.cos(a) * FILL_END_INSET * 1.5,
      q[1] + Math.sin(a) * FILL_END_INSET * 1.5,
    ];
    if (!insideRings(rings, c) || distToRings(rings, c) < FILL_END_INSET - 1e-9)
      continue;
    const d = dist(c, q);
    if (d < bd) ((best = c), (bd = d));
  }
  return best ?? [q[0], q[1]];
}

/** Whether a run needs an object of its own (not a straight one the machine sews by itself). */
const needsObject = (model: Model, path: Vec2[]) =>
  !(path.length === 2 && !tooFar(path[0], path[1], model.sewThrough));

/** The objects of the route, in order: the pieces with their starts and ends, and the passages. */
export function routeObjects(
  built: Built,
  steps: Step[],
  whole = false,
): DesignObject[] {
  const { model, objects } = built;
  const byId = new Map(model.pieces.map((p) => [p.id, p]));
  const out: DesignObject[] = [];
  const counts = new Map<string, number>();
  let prev: DesignObject | null = null;
  let pending: Vec2[][] = [];
  const flush = (next: DesignObject | null) => {
    for (const path of pending) {
      const from = prev ?? next;
      if (!from) continue;
      const n = (counts.get(from.id) ?? 0) + 1;
      counts.set(from.id, n);
      out.push(
        passage(from, n, path, (next ?? from).thread, model.params.runLength),
      );
    }
    pending = [];
  };
  // a fill between trims: where it starts and ends changes nothing, and a start and an end set
  // there only make the engine travel inside it: left to the engine
  // (one kept by hand stays: the piece carries it)
  // the route's two ends: free on the whole design, tied to the objects around a group
  const cut = (x: Step | undefined) =>
    x ? x.kind === "color" || (x.kind === "jump" && x.trim) : whole;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.kind === "run") {
      if (needsObject(model, s.path)) pending.push(s.path);
    } else if (s.kind === "sew") {
      const o = objects.get(s.piece);
      const p = byId.get(s.piece);
      if (!o || !p) continue;
      flush(o);
      let next: DesignObject = o;
      if (!p.fixed) {
        const at = (q: Vec2): Vec2 =>
          p.kind === "fill" && p.rings ? inside(p.rings, q) : [q[0], q[1]];
        const free = p.kind === "fill";
        next = {
          ...o,
          start:
            free && cut(steps[i - 1]) && !p.start ? undefined : at(s.start),
          end: free && cut(steps[i + 1]) && !p.end ? undefined : at(s.end),
        };
        if (o.stitch.type === "satin")
          next = {
            ...next,
            stitch: { ...o.stitch, reverse: s.reverse } as StitchParams,
          };
      }
      out.push(next);
      prev = next;
    } else if (s.kind === "color") {
      flush(null);
      prev = null;
    }
  }
  flush(null);
  return out;
}

/** The design with the route applied to the objects in scope, and the record of it. */
export function applyRoute(
  doc: StitchDocument,
  built: Built,
  steps: Step[],
  rec: { level: "group" | "design"; group?: string },
): StitchDocument {
  const made = routeObjects(built, steps, rec.level === "design");
  const inScope = new Set(built.scope.map((o) => o.id));
  const hidden = built.scope.filter(
    (o) => !o.visible && !built.links.has(o.id),
  );
  const block = [...made, ...hidden];
  const objects: DesignObject[] = [];
  let placed = false;
  for (const o of doc.objects) {
    if (!inScope.has(o.id)) {
      objects.push(o);
      continue;
    }
    if (!placed) {
      append(objects, block);
      placed = true;
    }
  }
  if (!placed) append(objects, block);
  const ids = made.map((o) => o.id);
  const idSet = new Set(ids);
  const kept = optimizationsOf(doc).filter(
    (x) => !x.objectIds.some((id) => idSet.has(id) || inScope.has(id)),
  );
  const n =
    Math.max(
      0,
      ...optimizationsOf(doc).map((x) =>
        Number(/^r-(\d+)$/.exec(x.id)?.[1] ?? 0),
      ),
    ) + 1;
  const entry: Optimization = {
    id: `r-${n}`,
    level: rec.level,
    objectIds: ids,
    ...(rec.group ? { group: rec.group } : {}),
    algorithm: ALGORITHM,
    params: { ...built.model.params },
    status: "optimized",
    dontAsk: false,
  };
  const nova = {
    ...(doc.nova ?? { schemaVersion: 1 }),
    optimizations: [...kept, entry],
  } as NovaWithR;
  if (!nova.optimizer?.preset)
    nova.optimizer = {
      ...nova.optimizer,
      preset: { ...PRESET_ID },
    } as NovaWithR["optimizer"];
  return { ...doc, objects, nova: nova as StitchDocument["nova"] };
}

/** The scope of «Optimize this group» from some of its objects: the whole «Dividi e dirigi» group, the
 *  whole lettering, or the objects grouped together; else just those objects. */
export function groupScope(
  doc: StitchDocument,
  ids: readonly string[],
): { ids: Set<string>; group?: string } {
  const want = new Set(ids);
  const first = doc.objects.find((o) => want.has(o.id));
  if (!first) return { ids: new Set() };
  const split = (doc.nova?.splitGroups ?? []).find(
    (g) => g.pieceIds.includes(first.id) || g.linkIds.includes(first.id),
  );
  if (split)
    return {
      ids: new Set([...split.pieceIds, ...split.linkIds]),
      group: split.id,
    };
  if (first.text) {
    const g = first.text.group;
    return {
      ids: new Set(
        doc.objects.filter((o) => o.text?.group === g).map((o) => o.id),
      ),
      group: g,
    };
  }
  if (first.group)
    return {
      ids: new Set(
        doc.objects.filter((o) => o.group === first.group).map((o) => o.id),
      ),
      group: first.group,
    };
  return { ids: want };
}

export { PRESET };

/** An object without what a font's recipe wrote on it (nova.letterPiece, SPEC §8): a passage copied from a letter's piece
 *  is no piece, and a letter the route sews again no longer has its recipe. */
export function noLetterPiece(o: DesignObject): DesignObject {
  if (!o.nova?.letterPiece) return o;
  const { nova, ...rest } = o, { letterPiece: _, ...kept } = nova;
  void _;
  return Object.keys(kept).length ? { ...rest, nova: kept } : rest;
}
