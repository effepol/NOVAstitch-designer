// Module r for module m: strada A on a group of pieces, each sewn whole (contract rev 2219, m's «fratello minore»).
// - Whole pieces: every piece sewn once, whole, the way that suits; no visits, no sparse copies (stradaA `whole`).
// - `start` and `end`: where the route must begin and end (the same meaning as StradaAParams.start); the route ends on
//   the piece end nearest `end`, with no link after it (nothing sewn after would cover it).
// - The rule of zero as a hard constraint: a route with a trim, a jump, thread in sight or a passage over the sewing is
//   no candidate (on the engine's real plan of the group alone, within ZERO_TOL).
// - The judge as «Ottimizza disegno»: measurePlan on the real plan, the group alone (`fixed` sewn first), then neverWorse
//   against the reference (`before`: the group as made today; absent, as drawn); no candidate passing both: null.
// - The answer: the pieces' order (id and way) and the lines of the links between them; no objects of its own.
// The pieces: columns (satin with two rails) and open running lines (plain or manual), as «Ottimizza disegno» takes them.
// Rounds, tries and candidates are parameters (stradaA's, absent its own).

import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { defaultRunning } from "../../lib/geometry";
import { centre } from "./postman";
import { stradaA, asLine, isManualLine, linePoints, ROUNDS_BASE, TRIES_BASE, CANDIDATES_BASE } from "./stradaA";
import { measurePlan } from "./planMeasure";
import { netSide, neverWorse, type NetSide } from "./maiPeggio";
import { drawnLines, overMaxOf } from "./doc";
import { limitOf } from "../core/trattoScoperto";
import { planWith, type StradaAEngine } from "./stradaAEngine";
import { groupMeasure, judged, zeroAlong, type GroupMeasure } from "./gruppo";
import type { AlongRule } from "./nelVerso";

export interface WholePiecesParams {
  /** Where the route must begin (the nearest end of a piece). */
  start?: Vec2;
  /** Where the route must end, the same meaning as `start`: the route ends on the piece end nearest it (no link after
   *  the last piece: nothing sewn after would cover it). */
  end?: Vec2;
  /** Rounds (absent: ROUNDS_BASE). */
  rounds?: number;
  /** Walks per round (absent: TRIES_BASE). */
  tries?: number;
  /** Candidates checked on the real plan (absent: CANDIDATES_BASE). */
  candidates?: number;
  /** The judge's reference (m, rev 2219): the group as made today (underlays, pieces, links), measured as it is. Absent:
   *  `fixed` and the pieces as drawn. */
  before?: DesignObject[];
  /** Objects sewn before the pieces (m: the contour underlay), in front of every candidate on the real plan: they cover
   *  and change what lies over the sewing. Not in the answer. */
  fixed?: DesignObject[];
  /** A link over a column already sewn is allowed where it runs along it, as groupRoute does (ALONG, nelVerso.ts); in
   *  the measure as `overAlong`. Tried only when no route has nothing over the sewing. Absent: never over the sewing. */
  along?: AlongRule;
}

export interface WholePiecesResult {
  /** The pieces in the order sewn, each whole: `reverse` sewn from its last end (a column: the end of its centre line;
   *  a line: its last node) to its first. */
  order: { id: string; reverse: boolean }[];
  /** The links: `links[k]` the way from where the needle is (the start, or the end of piece k − 1) to the start of piece
   *  k (one per piece, none after the last). Hidden ones run under a piece sewn after. Empty where none is needed. */
  links: Vec2[][];
  /** The group alone on the real plan, `fixed` first, with these links (the net's numbers). */
  measure: NetSide;
  /** The reference (`before`, or `fixed` and the pieces as drawn), the same way. */
  before: NetSide;
}

/** Lengths under this are zero (mm): a stretch the metro reads but no needle sees. */
export const ZERO_TOL = 0.05;

const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const isColumn = (o: DesignObject) => o.stitch.type === "satin" && centre(o) !== null;
const isOpenLine = (o: DesignObject) => {
  if (isManualLine(o)) return true;
  const st = o.stitch as { ripple?: unknown; stem?: unknown; motif?: unknown; zigzag?: unknown };
  return o.stitch.type === "running" && !st.ripple && !st.stem && !st.motif && !st.zigzag && o.paths.length === 1 && !o.paths[0].closed && o.paths[0].nodes.length >= 2;
};
/** A piece's two ends, first and last. */
const endsOf = (o: DesignObject): [Vec2, Vec2] => {
  const pts = isColumn(o) ? centre(o)! : linePoints(asLine(o).paths[0] as Parameters<typeof linePoints>[0]);
  return [pts[0], pts[pts.length - 1]];
};

/** The rule of zero on a measure: no trim but the last, no jump, nothing in sight, nothing over the sewing. */
export const zeroOk = (n: NetSide): boolean =>
  n.trims <= 1 && n.jumps === 0 && n.sight <= ZERO_TOL && n.pieces === 0 && n.piecesLen <= ZERO_TOL && n.overOk <= ZERO_TOL && (n.fillPieces ?? 0) === 0 && (n.sparse ?? 0) <= ZERO_TOL;

/** The group's objects in an order, each from its first end to its last or turned, the links as running passages. */
export function groupObjects(doc: StitchDocument, order: WholePiecesResult["order"], links: Vec2[][]): DesignObject[] {
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const out: DesignObject[] = [];
  const long = (l?: Vec2[]) => !!l && l.length >= 2 && l.some((q, i) => i > 0 && d2(l[i - 1], q) > 1e-9);
  // the id as a passage's (-rpN): the metro reads it as thread, not as embroidery, whatever the pieces are (a link left
  // bare between pieces with no `text` nor `group` counted as nothing in sight)
  const run = (k: number, l: Vec2[]): DesignObject => ({ ...byId.get(order[Math.min(k, order.length - 1)].id)!, id: `link-${k}-rp${k}`, name: `link ${k}`, stitch: { type: "running", ...defaultRunning() } as DesignObject["stitch"], paths: [{ closed: false, nodes: l.map((p) => ({ p })) }], start: undefined, end: undefined, span: undefined, visitOf: undefined, trimAfter: false, stopAfter: false, ties: "none", lock: undefined, link: "join" });
  order.forEach(({ id, reverse }, k) => {
    if (long(links[k])) out.push(run(k, links[k]));
    const o = byId.get(id)!, [a, b] = endsOf(o);
    out.push({ ...o, start: reverse ? b : a, end: reverse ? a : b, ...(k || out.length ? { link: "join" as const } : {}) });
  });
  return out;
}

/**
 * Strada A on the group `ids` of `doc` (one thread), each piece whole. `eng`: the engine for the real plan. Null when no
 * route keeps to the rule of zero and is not worse than the group as drawn (or a piece is no column nor open line).
 */
export function wholePieces(doc: StitchDocument, ids: readonly string[], eng: StradaAEngine, p: WholePiecesParams = {}): WholePiecesResult | null {
  const group = ids.map((id) => doc.objects.find((o) => o.id === id)).filter((o): o is DesignObject => !!o);
  if (!group.length || group.length !== ids.length || group.some((o) => !isColumn(o) && !isOpenLine(o))) return null;
  // a route with nothing over the sewing first: `along` only where there is none
  if (p.along) { const strict = wholePieces(doc, ids, eng, { ...p, along: undefined }); if (strict) return strict; }
  const columns = group.filter(isColumn), lines = group.filter((o) => !isColumn(o));
  const r = stradaA(columns, {
    whole: true, start: p.start, end: p.end, lines: lines.map(asLine),
    rounds: p.rounds ?? ROUNDS_BASE, tries: p.tries ?? TRIES_BASE, candidates: p.candidates ?? CANDIDATES_BASE,
    over: overMaxOf(doc), sewThrough: limitOf(doc), ...(p.along ? { along: p.along } : {}),
  });
  if (!r) return null;
  const limits = { overMax: overMaxOf(doc), sewThrough: limitOf(doc), drawn: drawnLines(doc) };
  const measureOf = (objs: DesignObject[]): NetSide => p.along ? groupMeasure(doc, objs, eng, { along: p.along }) : netSide(measurePlan(objs, planWith(eng, { ...doc, objects: objs }), limits));
  // the group as drawn, measured only when a candidate keeps to the rule of zero (the metro is slow on a group whose
  // pieces the engine joins with long stretches in sight: 2.9 s on a tribal of 19 pieces)
  let before: NetSide | null = null;
  const fixed = p.fixed ?? [];
  const beforeOf = () => (before ??= measureOf(p.before ?? [...fixed, ...doc.objects.filter((o) => ids.includes(o.id))]));
  // the measures are groupMeasure's with `along`: its own rule of zero and its own numbers for the net
  const kept = (n: NetSide) => (p.along ? zeroAlong(n as GroupMeasure) : zeroOk(n));
  const net = (n: NetSide) => (p.along ? judged(n as GroupMeasure) : n);
  let best: WholePiecesResult | null = null;
  for (const c of r.candidates) {
    // the model's own word first: a move it found in sight or over the sewing beyond the limit, or a trim, can never
    // keep to the rule of zero (and the metro is slow on long stretches in sight): no real plan for it
    if (c.moves.some((m) => m.kind === "sight" || (m.kind === "overNo" && !p.along) || m.kind === "trim")) continue;
    const read = readRoute(c.route.route, group, p.start);
    if (!read) continue;
    const measure = measureOf([...fixed, ...groupObjects(doc, read.order, read.links)]);
    // the rule of zero, hard; then never worse than the group as drawn (equal is fine: the order is m's to take)
    if (!kept(measure) || neverWorse(net(beforeOf()), net(measure)).why === "worse") continue;
    if (!best || neverWorse(best.measure, measure).keep === "after") best = { ...read, measure, before: beforeOf() };
  }
  return best;
}

/** The order and the links of a walk: each sewn piece (a column's pass not hidden, a line), the rest links. */
function readRoute(route: { kind: string; hidden?: boolean; line: Vec2[]; id?: string }[], group: DesignObject[], start?: Vec2): Pick<WholePiecesResult, "order" | "links"> | null {
  const ends = group.map((o) => ({ o, e: endsOf(o) }));
  const order: WholePiecesResult["order"] = [], links: Vec2[][] = [];
  let cur: Vec2[] = start ? [start] : [];
  const add = (l: Vec2[]) => { for (const q of l) if (!cur.length || d2(cur[cur.length - 1], q) > 1e-9) cur.push(q); };
  for (const it of route) {
    const sewn = (it.kind === "satin" && !it.hidden) || it.kind === "line";
    if (!sewn) { if (it.kind === "trim") return null; add(it.line); continue; }
    const a = it.line[0], b = it.line[it.line.length - 1];
    const hit = it.id ? ends.find((x) => x.o.id === it.id) : ends.find((x) => (d2(x.e[0], a) < 0.01 && d2(x.e[1], b) < 0.01) || (d2(x.e[1], a) < 0.01 && d2(x.e[0], b) < 0.01));
    if (!hit || order.some((x) => x.id === hit.o.id)) return null;
    const reverse = d2(hit.e[1], a) < d2(hit.e[0], a);
    if (cur.length) add([a]);
    links.push(cur.length >= 2 ? cur : []);
    order.push({ id: hit.o.id, reverse });
    cur = [b];
  }
  if (order.length !== group.length) return null;
  return { order, links };
}
