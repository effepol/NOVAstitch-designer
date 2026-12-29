// «Fratello minore» of the engine for the «Dividi e dirigi» groups (contract rev 2175–2176, plan approved rev 2219).
// Step 2: the tests, before the code. On the bench's groups (tribali 03/04/05 from tribal.json, the letters a, k, b, t,
// i of the bench, the shapes R, L, U, S, Y, the corner files with a group), each made with the brother and today's:
//   f.1 the rule of zero (rev 1898–1899): in the group alone, on the engine's real plan, no trim but the last (and a
//       spare one where no piece can hide a crossing, rev 2224), no
//       jump (but into a part standing apart, as today), no thread in sight, over the sewing only along the satin under it (RULE);
//   f.2 no zero reachable: the brother's route when better than today's in every number (in sight, over, trims, jumps;
//       rev 2226), else today's route, exactly (the fallback);
//   f.3 never worse than today's (the net's verdict, as «Ottimizza disegno»);
//   f.4 the same shapes, cuts, lines, corner types and contour underlays, and every column of today's sewn whole
//       (b's «manca» check, points found again within 0.6 mm): the columns may be sewn in more passes (16/12: the
//       tribal in a generic professional program breaks them and runs hidden under the pieces sewn after), the
//       stitched shape stays;
//   f.5 the same group twice: the same route;
//   f.6 the preview (pieces only) as today;
//   f.7 the time it adds to Enter, printed against 1 s on a typical group (rev 2224), 8 s on a big one (more than
//       10 columns, as the tribals; rev 2227): a measure of the bench, not checked (B33);
//   f.8 in the app: the group made at once with today's route, the brother's after, in the same undo step;
//   f.9 an E set by the user stays exact;
//   f.10 start and end set by the user elsewhere (as a generic professional program, contenuti a9b3999
//        passi/programma-generico-lettere): still at zero.
// The rule of zero (rev 2222, strada P): no sparse satin, no new object; a run over a column already sewn is allowed
// only along the stitches of the satin under it (within ±20°), up to 5 mm a passage. Rev 2227: a passage over the
// sewing across admitted up to ACROSS_MAX (2.5 mm) each, never longer; rev 2229, 2233: never more trims nor jumps than
// today; between parts that do not touch a jump with the ties allowed (as today), none inside a part.

import { check, done } from "../core/testkit";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { emptyDoc, useStore } from "../../store";
import { FLAG, type DesignObject, type SplitGroup, type StitchDocument } from "../../types";
import { runCommand } from "../core/commands";
import { readProject } from "../format/read";
import { measurePlan, unsewn } from "../optimizer/planMeasure";
import { overAlong, runsAlong, wayUnder } from "../optimizer/nelVerso";
import { ACROSS_MAX, TOUCH, zeroAlong, type GroupMeasure } from "../optimizer/gruppo";
import { netSide, neverWorse, type NetSide } from "../optimizer/maiPeggio";
import { planWith } from "../optimizer/stradaAEngine";
import { machineOf, overMaxOf } from "../optimizer/doc";
import { registerSatinToolCommands } from "./commands";
import { groupPlan } from "./group";
import { applySplit, clearSplitMemory, snapToOutline, type Line } from "./split";
import { cornerTypes } from "./corners";
import { brotherDoc } from "./fratello";
import { brotherWatch } from "./fratelloWatch";
import type { StradaAEngine } from "../optimizer/stradaAEngine";
import tribal from "./tribal.json";
import lettere from "./fratello-lettere.json";
import forme from "./fratello-forme.json";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
// NOVAstitch (modulo r, B67): il motore come nel programma (fratello.worker.ts)
const engine = optimizerEngine();
const eng: StradaAEngine = engine;
const off = registerSatinToolCommands();
const s = () => useStore.getState();

// --- the bench's groups ------------------------------------------------------------------------------------------
type Lines = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Lines; sinistra: Lines; destra: Lines };
const tribalDoc = (name: "sua" | "sinistra" | "destra"): StitchDocument => {
  const shape: DesignObject = {
    id: "tri",
    name: "Tribale",
    thread: "T1",
    visible: true,
    locked: false,
    paths: T.paths,
    stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
    trimAfter: false,
    stopAfter: false,
  };
  const base: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [shape] };
  return applySplit(base, { id: "tri", cuts: T[name].cuts, directions: T[name].directions });
};
/** The shapes R, L, U, S, Y (contenuti b5268bb, banco/forme-m): a fill split on its cuts, no direction lines. */
const shapeDoc = (k: string): StitchDocument => {
  const f = (forme as unknown as Record<string, { outer: [number, number][]; holes: [number, number][][]; cuts: Line[] }>)[k];
  const ring = (pts: [number, number][]) => ({ closed: true, nodes: pts.map((p) => ({ p })) });
  const shape: DesignObject = {
    id: `forma-${k}`,
    name: `Forma ${k}`,
    thread: "T1",
    visible: true,
    locked: false,
    paths: [ring(f.outer), ...f.holes.map(ring)],
    stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
    trimAfter: false,
    stopAfter: false,
  };
  const base: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [shape] };
  return applySplit(base, { id: shape.id, cuts: f.cuts, directions: [] });
};
const ANGOLI = path.join(process.cwd(), "src", "nova", "satin-tools", "angoli-banco");
const benches: { name: string; doc: StitchDocument }[] = [
  ...(["sua", "sinistra", "destra"] as const).map((n, i) => ({ name: `0${i + 3}-tribale-${n}`, doc: tribalDoc(n) })),
  ...Object.entries(lettere as unknown as Record<string, StitchDocument>).map(([name, doc]) => ({ name, doc })),
  ...["R", "L", "U", "S", "Y"].map((k) => ({ name: `forma-${k}`, doc: shapeDoc(k) })),
  ...readdirSync(ANGOLI)
    .filter((f) => f.endsWith(".nsd"))
    .sort()
    .map((f) => ({ name: f.replace(/\.nsd$/, ""), doc: readProject(f, readFileSync(path.join(ANGOLI, f))).doc }))
    .filter((b) => (b.doc.nova?.splitGroups ?? []).length > 0),
];
check(benches.length === 18, `the bench's 18 groups are here (${benches.map((b) => b.name).join(", ")})`);

// --- helpers -------------------------------------------------------------------------------------------------------
const groupOf = (d: StitchDocument): SplitGroup => d.nova!.splitGroups![0];
/** The group made again, with the brother (on) or with today's sequence (off). */
const make = (d: StitchDocument, on: boolean, over: { piecesOnly?: boolean } = {}): StitchDocument | null => {
  const p = groupPlan(d, groupOf(d), over);
  if (!p || p.blocked.length) return null;
  // the brother follows today's making (off the main thread in the app, sync here with the engine at hand)
  return on && !over.piecesOnly ? (brotherDoc(p.doc, groupOf(p.doc).id, eng) ?? p.doc) : p.doc;
};
const alone = (d: StitchDocument): DesignObject[] => {
  const g = groupOf(d);
  return d.objects.filter((o) => o.group === g.id);
};
const ZERO = 0.05; // mm: a stretch the metro reads but no needle sees (module r's ZERO_TOL)
/**
 * The rule of zero (contract rev 2222, the human decision-maker: strada P). `sparse`: the sparse satin allowed (no: no sparse
 * copy, no new object, rev 2219); `along`: a run over a column already sewn allowed only along the stitches of the
 * satin under it, within ±`angle`°, up to `length` mm a passage. Every other over is forbidden.
 */
const RULE = { sparse: false, along: { angle: 20, length: 5 } };
type Rule = typeof RULE;
/** The group's measure, with its over split: `along` (mm) the passages that keep to RULE.along, `other` the rest. */
type Measure = NetSide & { along: number; other: number; across: number[] };
const segDist = (q: [number, number], s: number[]) => {
  const dx = s[2] - s[0], dy = s[3] - s[1], L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((q[0] - s[0]) * dx + (q[1] - s[1]) * dy) / L2)) : 0;
  return Math.hypot(q[0] - s[0] - t * dx, q[1] - s[1] - t * dy);
};
// «Over along» read by module r's judge (nelVerso.ts, the same as b's metro, rev 2224: stretch by stretch, tried every
// 0.01 mm): judge, tests and metro read one thing (Architect 16/12)
const measure = (d: StitchDocument, rule: Rule = RULE): Measure => {
  const objects = alone(d);
  const limits = { overMax: overMaxOf(d), sewThrough: machineOf(d).sewThrough, bySeg: true };
  const plan = planWith(engine, { ...d, objects });
  const m = measurePlan(objects, plan, limits);
  const n = netSide(m);
  const o = overAlong(objects, plan, m, n, rule.along);
  return { ...n, along: o.overAlong, other: o.other, across: o.across };
};
/** Rev 2226 (the human decision-maker): the numbers a route is weighed by, in sight (the over along out of it), over not along,
 *  trims, jumps; better: none worse (beyond ZERO), one at least better. */
const numbers = (n: Measure) => [Math.max(0, n.sight - n.along), n.other, n.trims, n.jumps];
const betterThan = (was: Measure, now: Measure) => {
  const a = numbers(was), b = numbers(now);
  return b.every((v, k) => v <= a[k] + ZERO) && b.some((v, k) => v < a[k] - ZERO);
};
/** The rule of zero; `jumps`: the jumps allowed (into the parts standing apart, as today). */
/** `spare` (rev 2224): the trims allowed besides the last, one for each crossing no piece can hide (spareTrims). The
 *  over along the stitches is in sight for the metro (over columns sewn), allowed: it is taken out of it (as r's
 *  zeroAlong). */
const zeroOk = (n: Measure, jumps: number, spare = 0, rule: Rule = RULE) =>
  n.trims <= 1 + spare &&
  n.jumps <= jumps &&
  n.sight - n.along <= ZERO &&
  (n.fillPieces ?? 0) === 0 &&
  (rule.sparse || (n.sparse ?? 0) <= ZERO) &&
  n.other <= ZERO;
/** The measure as module r's GroupMeasure, for its rule of zero (zeroAlong: spare trims, passages across, and since
 *  rev 2233 the jumps allowed between parts apart, its fourth argument). */
const asGroup = (n: Measure): GroupMeasure => ({ ...n, overAlong: n.along, overAlongPieces: 0, other: n.other, across: n.across });
/** Rev 2233: the rule of zero as r's zeroAlong, strict or with the short passages across (ACROSS_MAX) admitted. */
const zeroRule = (n: Measure, jumps: number, spare = 0) =>
  zeroAlong(asGroup(n), spare, 0, jumps) || zeroAlong(asGroup(n), spare, ACROSS_MAX, jumps);
/** Rev 2227: the passages over the sewing across longer than ACROSS_MAX (their sum, mm). */
const longAcrossOf = (n: Measure) => n.across.reduce((x, l) => x + (l > ACROSS_MAX ? l : 0), 0);
/** Rev 2227: the rule of zero with the short passages across admitted (each up to ACROSS_MAX). */
const admittedOk = (n: Measure, jumps: number, spare = 0) =>
  n.trims <= 1 + spare && n.jumps <= jumps && n.sight - n.along - n.other <= ZERO && (n.fillPieces ?? 0) === 0 && (n.sparse ?? 0) <= ZERO && longAcrossOf(n) <= ZERO;
/**
 * The spare trims a group may have (rev 2224, agreed with r): one for each part of its columns standing apart from
 * the rest, less one. Two columns are of one part when their outlines touch or overlap (within TOUCH), or through a
 * chain of such: then a move between them can go under a piece; between columns apart it crosses bare fabric. The dot of
 * the «i» stands apart: the way to it may be a trim (or a jump, as today).
 */
const partsOf = (d: StitchDocument) => {
  const cols = alone(d).filter((o) => o.stitch.type === "satin");
  const ring = (o: DesignObject) => [...o.paths[0].nodes.map((x) => x.p), ...[...o.paths[1].nodes].reverse().map((x) => x.p)] as [number, number][];
  // the same answer as every point against every side, sooner: a point within w of a side (the first found is enough),
  // and two outlines whose boxes, w larger, do not meet are not near (P17: the test's own time)
  const within = (q: [number, number], r: [number, number][], w: number) => {
    for (let i = 0; i < r.length; i++) if (segDist(q, [...r[i], ...r[(i + 1) % r.length]]) <= w) return true;
    return false;
  };
  const near = (a: [number, number][], b: [number, number][], w: number) => a.some((q) => within(q, b, w)) || b.some((q) => within(q, a, w));
  const w = TOUCH;
  const rings = cols.map(ring);
  const box = rings.map((r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))]);
  const apart = (i: number, j: number) => box[i][0] > box[j][2] + w || box[j][0] > box[i][2] + w || box[i][1] > box[j][3] + w || box[j][1] > box[i][3] + w;
  const up = cols.map((_, i) => i);
  const top = (i: number): number => (up[i] === i ? i : (up[i] = top(up[i])));
  for (let i = 0; i < rings.length; i++) for (let j = i + 1; j < rings.length; j++) if (top(i) !== top(j) && !apart(i, j) && near(rings[i], rings[j], w)) up[top(i)] = top(j);
  return { cols, rings, top };
};
const spareTrims = (d: StitchDocument): number => {
  const { cols, top } = partsOf(d);
  return new Set(cols.map((_, i) => top(i))).size - 1;
};
/**
 * Rev 2233 (the human decision-maker): the jumps inside a part of the group (none allowed; between parts apart, as today). A jump:
 * the needle moved by jump stitches with no trim, from the last point sewn to the next; each end's part is the part of
 * the column nearest it.
 */
const jumpsInPart = (d: StitchDocument): number => {
  const { rings, top } = partsOf(d);
  const plan = planWith(engine, { ...d, objects: alone(d) });
  const partAt = (q: [number, number]) => {
    let best = [Infinity, -1];
    rings.forEach((r, i) => { const m = Math.min(...r.map((p, k) => segDist(q, [...p, ...r[(k + 1) % r.length]]))); if (m < best[0]) best = [m, top(i)]; });
    return best[1];
  };
  let n = 0, from: [number, number] | null = null, jumped = false, trimmed = false;
  for (let i = 0; i < plan.flags.length; i++) {
    const f = plan.flags[i], q: [number, number] = [plan.coords[2 * i], plan.coords[2 * i + 1]];
    if (f & FLAG.TRIM) trimmed = true;
    if (f & FLAG.JUMP) { jumped = true; continue; }
    if (f & FLAG.COMMANDS) continue;
    if (jumped && !trimmed && from && partAt(from) === partAt(q)) n++;
    from = q;
    jumped = trimmed = false;
  }
  return n;
};
/** The group's objects without their ids (made again, every object has a new id). */
const route = (d: StitchDocument) => {
  // the ids made anew: each object's, and the column a visit is of (by its place among the group's objects)
  const objs = alone(d);
  const at = new Map(objs.map((o, k) => [o.id, k]));
  const src = new Map(objs.filter((o) => o.visitOf).map((o) => [o.visitOf!, o.name]));
  return JSON.stringify(objs.map(({ id: _id, visitOf, ...o }) => ({ ...o, ...(visitOf ? { visitOf: src.get(visitOf) ?? at.get(visitOf) } : {}) })));
};
/** The satins as a set: each one's rails and settings (its way aside). */
const pieces = (d: StitchDocument) =>
  JSON.stringify(
    alone(d)
      .filter((o) => o.stitch.type === "satin")
      .map((o) => {
        const { reverse: _r, ...st } = o.stitch as DesignObject["stitch"] & { reverse?: boolean };
        return JSON.stringify({ paths: o.paths, stitch: st, name: o.name.replace(/ \d+$/, "") });
      })
      .sort(),
  );
/** Every column of `was` sewn whole in `now` (b's «manca»: no column with points lost), the group alone. */
const allSewn = (was: StitchDocument, now: StitchDocument) => {
  const side = (d: StitchDocument) => {
    const objects = alone(d);
    return { objects, plan: planWith(engine, { ...d, objects }) };
  };
  return !unsewn(side(was), side(now)).some((m) => m.missing);
};
/** The record without the ids of what it made. */
const record = (d: StitchDocument) => {
  const { pieceIds: _p, linkIds: _l, contourUnderlayId: _u, contourUnderlayIds: _us, ...r } = groupOf(d);
  return JSON.stringify(r);
};
const underlays = (d: StitchDocument) => {
  const ids = groupOf(d).contourUnderlayIds ?? [];
  return JSON.stringify(ids.map((id) => d.objects.find((o) => o.id === id)?.paths ?? null));
};
const corners = (d: StitchDocument) => {
  const first = alone(d).find((o) => o.stitch.type === "satin");
  return first ? JSON.stringify(cornerTypes(d, first.id)) : "";
};
const ms = (f: () => unknown) => {
  let best = Infinity;
  for (let k = 0; k < 2; k++) {
    const t0 = performance.now();
    f();
    best = Math.min(best, performance.now() - t0);
  }
  return Math.round(best);
};
// f.7 (contract rev 2224, 2227): under 1 s on a typical group, up to 8 s on a big one like the tribals: a measure of the
// bench, not a rule of the program, which has no time ceiling (B27–B29: senza-tempo.test). A group is big with
// more than BIG_COLUMNS satin columns made today (the bench: letters, shapes and corners 2–6, the tribals 16–19)
const CEILING = 1000;
const CEILING_BIG = 8000; // rev 2227
const BIG_COLUMNS = 10;
const r1 = (v: number) => Math.round(v * 10) / 10;
const show = (n: Measure) => `rasafili ${n.trims}, salti ${n.jumps}, vista ${r1(n.sight)}, sopra ${r1(n.other)} mm, nel verso ${r1(n.along)} mm`;

// --- the judge of «along» (rev 2222) on its own: a column of stitches from y -1 to y 3, every 0.4 mm from x -2 to x 2 -
{
  const way = wayUnder(Array.from({ length: 11 }, (_, k) => [-2 + 0.4 * k, -1, -2 + 0.4 * k, 3, 0]));
  const tilt = (deg: number): [[number, number], [number, number]][] => [[[0, 0], [2 * Math.sin((deg * Math.PI) / 180), 2 * Math.cos((deg * Math.PI) / 180)]]];
  check(runsAlong(tilt(0), way, 20) && runsAlong(tilt(15), way, 20), "along: a run along the stitch, or 15° off it, is along");
  check(!runsAlong(tilt(25), way, 20) && !runsAlong(tilt(90), way, 20), "along: 25° off the stitch, or across it, is not");
  check(!runsAlong([[[3, 0], [3, 2]]], way, 20), "along: a run where no satin lies is not along");
}

// --- the spare trims on their own: the «i» (the dot apart) one, the «k» none ---------------------------------------
{
  const L = lettere as unknown as Record<string, StitchDocument>;
  const i = make(L["10-lettera-i"], false), k = make(L["07-lettera-k"], false);
  check(!!i && !!k && spareTrims(i) === 1 && spareTrims(k) === 0, `spare trims: the «i» 1, the «k» 0 (${i && spareTrims(i)}, ${k && spareTrims(k)})`);
}

// --- f.1–f.7 on every group -----------------------------------------------------------------------------------------
for (const b of benches) {
  clearSplitMemory();
  const today = make(b.doc, false);
  // the brother on today's making itself (the same ids: the columns are found again by id)
  const mine = today && (brotherDoc(today, groupOf(today).id, eng) ?? today);
  check(!!today && !!mine, `${b.name}: the group is made, with the brother and without`);
  if (!today || !mine) continue;
  const was = measure(today), now = measure(mine);
  console.log(`     ${b.name}: oggi ${show(was)}; fratello ${show(now)}`);
  // rev 2233: between parts apart a jump with the ties, as today; never more jumps than today, none inside a part
  const spare = spareTrims(today);
  const jumps = spare ? was.jumps : 0;
  if (spare) console.log(`     ${b.name}: ${spare} rasafili di riserva ammessi`);
  const zero = zeroRule(now, jumps, spare);
  check(zero === (zeroOk(now, jumps, spare) || admittedOk(now, jumps, spare)), `f.1 ${b.name}: r's zeroAlong and the test's rule agree`);
  if (zero && !zeroAlong(asGroup(now), spare, 0, jumps)) console.log(`     ${b.name}: a zero con passaggi corti di traverso (${now.across.map((l) => l.toFixed(2)).join(", ")} mm)`);
  // rev 2226: zero is the aim; a route not at zero but better than today's in every number is taken, not an error
  const taken = route(mine) !== route(today);
  const better = betterThan(was, now);
  if (!zero && taken) console.log(`     ${b.name}: non a zero, preso (${show(was)} → ${show(now)})`);
  check(zero || (taken && better), `f.1 ${b.name}: the rule of zero inside the group, or better than today's in every number (${show(now)})`);
  check(zero || better || route(mine) === route(today), `f.2 ${b.name}: not at zero and not better: today's route, exactly`);
  check(!taken || zero || better, `f.2 ${b.name}: a route not at zero taken only when better than today's in every number`);
  check(!taken || longAcrossOf(now) <= ZERO, `f.1 ${b.name}: no passage across longer than ${ACROSS_MAX} mm (${now.across.map((l) => l.toFixed(2)).join(", ")})`);
  check(now.trims <= was.trims && now.jumps <= was.jumps, `f.1 ${b.name}: no more trims nor jumps than today's (rasafili ${was.trims} → ${now.trims}, salti ${was.jumps} → ${now.jumps}; rev 2229, 2233)`);
  check(jumpsInPart(mine) === 0, `f.1 ${b.name}: no jump inside a part (${jumpsInPart(mine)}; rev 2233)`);
  check(neverWorse(was, now).why !== "worse", `f.3 ${b.name}: never worse than today's (${neverWorse(was, now).why})`);
  check(allSewn(today, mine), `f.4 ${b.name}: every column of today's sewn whole`);
  check(record(mine) === record(today), `f.4 ${b.name}: the same record: cuts, lines, start, end, overlap, laps, corners`);
  check(underlays(mine) === underlays(today), `f.4 ${b.name}: the same contour underlays`);
  check(corners(mine) === corners(today), `f.4 ${b.name}: the same corner types`);
  const again = make(b.doc, true);
  check(!!again && route(again) === route(mine), `f.5 ${b.name}: the same group twice, the same route`);
  const pv = make(b.doc, true, { piecesOnly: true }), pt = make(b.doc, false, { piecesOnly: true });
  check(!!pv && !!pt && pieces(pv) === pieces(pt), `f.6 ${b.name}: the preview as today`);
  const tOn = ms(() => make(b.doc, true)), tOff = ms(() => make(b.doc, false));
  const cols = alone(today).filter((o) => o.stitch.type === "satin").length;
  const ceiling = cols > BIG_COLUMNS ? CEILING_BIG : CEILING;
  // NOVAstitch (module m, B33, rev 2437): printed, not checked: a test that depends on the computer's speed is the
  // fault the brother had (B27–B29); the time is a measure of the bench
  console.log(`     f.7 ${b.name}: ${cols} colonne; Invio oggi ${tOff} ms, con il fratello ${tOn} ms (+${tOn - tOff} ms, misura del banco: ${ceiling} ms)`);
}

// --- f.9 an E set by the user stays: the brother's route ends there or today's stays ------------------------------
{
  const d = (lettere as unknown as Record<string, StitchDocument>)["07-lettera-k"];
  const today = make(d, false)!;
  const objs = alone(today), last = objs[objs.length - 1];
  const E = (last.end ?? last.paths[last.paths.length - 1].nodes.at(-1)!.p) as [number, number];
  const g = groupOf(today);
  const withE: StitchDocument = { ...today, nova: { ...today.nova!, splitGroups: [{ ...g, end: E }] } };
  const mine = brotherDoc(withE, g.id, eng);
  const out = mine ? alone(mine) : objs;
  const l2 = out[out.length - 1];
  const ends = l2.stitch.type === "satin" ? [l2.paths[0].nodes, l2.paths[1].nodes].flatMap((n) => [n[0].p, n[n.length - 1].p]) : [(l2.end ?? l2.paths[0].nodes.at(-1)!.p)];
  check(ends.some((q) => Math.hypot(q[0] - E[0], q[1] - E[1]) <= 0.05), `f.9 E set by the user: the group still ends there (${mine ? "brother" : "today's"})`);
}

// --- f.10 start and end set by the user elsewhere (a generic professional program, contenuti a9b3999
// passi/programma-generico-lettere: k versions 5 and 8, b versions 7 and 10): the route still at zero, starting at S
// and ending at E -------------------------------------------------------------------------------------------------------
{
  const L = lettere as unknown as Record<string, StitchDocument>;
  // points as fractions of the shape's box (y up), on its outline
  const cases: { name: string; key: string; S: [number, number]; E: [number, number] }[] = [
    { name: "k: S on the arm's tip, E at the foot of the stem (version 5)", key: "07-lettera-k", S: [1, 0.78], E: [0, 0] },
    { name: "k: S and E both on the arm (version 8)", key: "07-lettera-k", S: [1, 0.78], E: [0.85, 0.66] },
    { name: "b: S on the bowl's side, E on the stem (version 7)", key: "08-lettera-b", S: [1, 0.25], E: [0, 0.62] },
    { name: "b: S and E both on the bowl's side (version 10)", key: "08-lettera-b", S: [1, 0.25], E: [1, 0.35] },
  ];
  for (const c of cases) {
    const d = L[c.key];
    const g = groupOf(d);
    const pts = g.source.paths.flatMap((sp) => sp.nodes.map((n) => n.p));
    const x0 = Math.min(...pts.map((q) => q[0])), x1 = Math.max(...pts.map((q) => q[0]));
    const y0 = Math.min(...pts.map((q) => q[1])), y1 = Math.max(...pts.map((q) => q[1]));
    const at = (f: [number, number]) => snapToOutline(g.source, [x0 + f[0] * (x1 - x0), y0 + f[1] * (y1 - y0)]);
    const S = at(c.S), E = at(c.E);
    const p = groupPlan(d, g, { start: S, end: E });
    check(!!p && !p.blocked.length, `f.10 ${c.name}: the group is made`);
    if (!p || p.blocked.length) continue;
    const mine = brotherDoc(p.doc, groupOf(p.doc).id, eng) ?? p.doc;
    const now = measure(mine);
    check(zeroRule(now, 0, spareTrims(p.doc)), `f.10 ${c.name}: at zero (${show(now)}; oggi ${show(measure(p.doc))})`);
    // where the sewing starts and ends: S, E (the group's first and last needle points)
    const objs = alone(mine);
    const pl = planWith(engine, { ...mine, objects: objs });
    const pts2: [number, number][] = [];
    for (let i = 0; i < pl.flags.length; i++) if (!(pl.flags[i] & 3)) pts2.push([pl.coords[2 * i], pl.coords[2 * i + 1]]);
    const d2 = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    check(d2(pts2[0], S) <= 0.6 && d2(pts2[pts2.length - 1], E) <= 0.6, `f.10 ${c.name}: starts at S and ends at E (${r1(d2(pts2[0], S))}, ${r1(d2(pts2[pts2.length - 1], E))} mm)`);
  }
}

// --- f.8 in the app: the command at once, the brother after, one undo step -------------------------------------------
void (async () => {
  const waits: Promise<void>[] = [];
  const stop = brotherWatch((d, g) => Promise.resolve(brotherDoc(d, g, eng)), (p) => waits.push(p));
  // the «b» of the bench: the brother takes it to zero (the «t» is at zero already with the over along, rev 2222)
  const d = (lettere as unknown as Record<string, StitchDocument>)["08-lettera-b"];
  // opened as loadDoc opens a design: set, then the undo list emptied
  s().setDoc(d);
  s().set({ past: [], future: [] });
  const tick = () => new Promise((r) => setTimeout(r, 0));
  await tick();
  check(waits.length === 0, "f.8 a design opened starts nothing");
  const before = s().doc, past = s().past.length;
  const g = groupOf(before);
  runCommand("m.split.edit", { group: g.id, cuts: g.cuts, rungs: g.rungs });
  const madeToday = s().doc;
  const gToday = groupOf(madeToday);
  s().select([...gToday.pieceIds, ...gToday.linkIds]);
  check(madeToday !== before && s().past.length === past + 1, "f.8 the group made again at once (today's route), one step");
  await tick();
  await Promise.all(waits);
  check(waits.length === 1 && s().doc !== madeToday && s().past.length === past + 1, "f.8 the brother's route takes its place, in the same step");
  const was = measure(madeToday), now = measure(s().doc);
  const gNow = groupOf(s().doc);
  check(s().selection.length === gNow.pieceIds.length + gNow.linkIds.length && gNow.pieceIds.every((id) => s().selection.includes(id)), "f.8 the group selected stays selected, by its new pieces (the «Angoli» tool, rev 2267)");
  check(zeroOk(now, 0) && !zeroOk(was, 0), `f.8 the group at zero after the brother (${show(was)} → ${show(now)})`);
  check(allSewn(madeToday, s().doc) && record(s().doc) === record(madeToday), "f.8 every column sewn whole, the same record");
  s().undo();
  check(s().doc === before, "f.8 one undo brings the group back as it was");
  await tick();
  check(waits.length === 1, "f.8 the undo starts nothing");
  s().redo();
  await tick();
  check(waits.length === 1 && zeroOk(measure(s().doc), 0), "f.8 the redo brings the brother's route back, and starts nothing");
  // the group changed while the brother worked: its answer is dropped
  const releases: (() => void)[] = [];
  const late: Promise<void>[] = [];
  stop();
  const stop2 = brotherWatch((dd, gg) => new Promise((ok) => void releases.push(() => ok(brotherDoc(dd, gg, eng)))), (p) => late.push(p));
  runCommand("m.split.edit", { group: g.id, cuts: g.cuts, rungs: g.rungs });
  runCommand("m.split.edit", { group: g.id, cuts: g.cuts, rungs: [] });
  const changed = s().doc;
  await tick();
  // the answer for the first making arrives after the second: dropped
  releases[0]();
  await late[0];
  check(releases.length === 2 && s().doc === changed, "f.8 an answer for a group changed meanwhile is dropped");
  releases[1]();
  await Promise.all(late);
  stop2();
  off();
  done("Fratello minore: il percorso interno dei gruppi Dividi e dirigi (rev 2219)");
})();
