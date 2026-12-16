// «Fratello minore» of the engine for the «Dividi e dirigi» groups (contract rev 2175–2176, plan approved rev 2219).
// Step 2: the tests, before the code. On the bench's groups (tribali 03/04/05 from tribal.json, the letters a, k, b, t,
// i of the bench, the shapes R, L, U, S, Y, the corner files with a group), each made with the brother and today's:
//   f.1 the rule of zero (rev 1898–1899): in the group alone, on the engine's real plan, no trim but the last, no
//       jump (but into a part standing apart, as today), no thread in sight, over the sewing only as RULE allows;
//   f.2 no zero reachable: today's route, exactly (the fallback);
//   f.3 never worse than today's (the net's verdict, as «Ottimizza disegno»);
//   f.4 the same shapes, cuts, lines, corner types and contour underlays, and every column of today's sewn whole
//       (b's «manca» check, points found again within 0.6 mm): the columns may be sewn in more passes (16/12: the
//       tribal in Pulse breaks them and runs hidden under the pieces sewn after), the stitched shape stays;
//   f.5 the same group twice: the same route;
//   f.6 the preview (pieces only) as today;
//   f.7 the time it adds to Enter within the ceiling (proposed: 1 s on a group of the letters' size, 2 s on the tribal,
//       on this machine; to be fixed with the Architect after the measures, contenuti passi/m-fratello-misure);
//   f.8 in the app: the group made at once with today's route, the brother's after, in the same undo step;
//   f.9 an E set by the user stays exact;
//   f.10 start and end set by the user elsewhere (as Pulse, contenuti ca1c90c passi/pulse-lettere): still at zero.
// The rule of zero has two open values (RULE: the sparse satin allowed, the over allowed), given by the Architect.

import { check, done } from "../core/testkit";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument } from "../../types";
import { runCommand } from "../core/commands";
import { readProject } from "../format/read";
import { measurePlan, unsewn } from "../optimizer/planMeasure";
import { netSide, neverWorse, type NetSide } from "../optimizer/maiPeggio";
import { planWith } from "../optimizer/stradaAEngine";
import { machineOf, overMaxOf } from "../optimizer/doc";
import { registerSatinToolCommands } from "./commands";
import { groupPlan } from "./group";
import { applySplit, clearSplitMemory, regionsOf, snapToOutline, type Line } from "./split";
import { cornerTypes } from "./corners";
import { brotherDoc } from "./fratello";
import { brotherWatch } from "./fratelloWatch";
import type { StradaAEngine } from "../optimizer/stradaAEngine";
import tribal from "./tribal.json";
import lettere from "./fratello-lettere.json";
import forme from "./fratello-forme.json";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
const eng = engine as unknown as StradaAEngine;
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
const benches: { name: string; doc: StitchDocument; big: boolean }[] = [
  ...(["sua", "sinistra", "destra"] as const).map((n, i) => ({ name: `0${i + 3}-tribale-${n}`, doc: tribalDoc(n), big: true })),
  ...Object.entries(lettere as unknown as Record<string, StitchDocument>).map(([name, doc]) => ({ name, doc, big: false })),
  ...["R", "L", "U", "S", "Y"].map((k) => ({ name: `forma-${k}`, doc: shapeDoc(k), big: false })),
  ...readdirSync(ANGOLI)
    .filter((f) => f.endsWith(".nsd"))
    .sort()
    .map((f) => ({ name: f.replace(/\.nsd$/, ""), doc: readProject(f, readFileSync(path.join(ANGOLI, f))).doc, big: false }))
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
const measure = (d: StitchDocument): NetSide => {
  const objects = alone(d);
  const limits = { overMax: overMaxOf(d), sewThrough: machineOf(d).sewThrough };
  return netSide(measurePlan(objects, planWith(engine, { ...d, objects }), limits));
};
const ZERO = 0.05; // mm: a stretch the metro reads but no needle sees (module r's ZERO_TOL)
/**
 * The rule of zero's two open values (Architect 16/12: how to pass over the sewing where needed is still to be chosen,
 * strada A's sparse satin or a run along the stitches as Pulse does; the values come from the Architect):
 * `sparse` the sparse satin over a column already sewn allowed, `over` the straight stitch over the sewing allowed (mm,
 * in all). Until then: neither.
 */
const RULE = { sparse: false, over: 0 };
/** The rule of zero; `jumps`: the jumps allowed (into the parts standing apart, as today). */
const zeroOk = (n: NetSide, jumps: number, rule: { sparse: boolean; over: number } = RULE) =>
  n.trims <= 1 &&
  n.jumps <= jumps &&
  n.sight <= ZERO &&
  (n.fillPieces ?? 0) === 0 &&
  (rule.sparse || (n.sparse ?? 0) <= ZERO) &&
  n.piecesLen + n.overOk <= Math.max(ZERO, rule.over) &&
  (rule.over > ZERO || n.pieces === 0);
/** The group's objects without their ids (made again, every object has a new id). */
const route = (d: StitchDocument) => JSON.stringify(alone(d).map(({ id: _id, ...o }) => o));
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
const CEILING = 1000;
const CEILING_BIG = 2000;
const r1 = (v: number) => Math.round(v * 10) / 10;
const show = (n: NetSide) => `rasafili ${n.trims}, salti ${n.jumps}, vista ${r1(n.sight)}, sopra ${r1(n.piecesLen + n.overOk)} mm`;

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
  // a shape of more parts (the dot of the «i»): the jumps into them stay as today
  const jumps = regionsOf(groupOf(today).source).length > 1 ? was.jumps : 0;
  const zero = zeroOk(now, jumps);
  check(zero, `f.1 ${b.name}: the rule of zero inside the group (${show(now)})`);
  check(zero || route(mine) === route(today), `f.2 ${b.name}: no zero reached: today's route, exactly`);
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
  const ceiling = b.big ? CEILING_BIG : CEILING;
  console.log(`     ${b.name}: Invio oggi ${tOff} ms, con il fratello ${tOn} ms`);
  check(tOn - tOff <= ceiling, `f.7 ${b.name}: the brother adds at most ${ceiling} ms to Enter (${tOn - tOff} ms)`);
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

// --- f.10 start and end set by the user elsewhere (Pulse, contenuti ca1c90c passi/pulse-lettere: k versions 5 and 8,
// b versions 7 and 10): the route still at zero, starting at S and ending at E ------------------------------------------
{
  const L = lettere as unknown as Record<string, StitchDocument>;
  // points as fractions of the shape's box (y up), on its outline
  const cases: { name: string; key: string; S: [number, number]; E: [number, number] }[] = [
    { name: "k: S on the arm's tip, E at the foot of the stem (Pulse 5)", key: "07-lettera-k", S: [1, 0.78], E: [0, 0] },
    { name: "k: S and E both on the arm (Pulse 8)", key: "07-lettera-k", S: [1, 0.78], E: [0.85, 0.66] },
    { name: "b: S on the bowl's side, E on the stem (Pulse 7)", key: "08-lettera-b", S: [1, 0.25], E: [0, 0.62] },
    { name: "b: S and E both on the bowl's side (Pulse 10)", key: "08-lettera-b", S: [1, 0.25], E: [1, 0.35] },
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
    check(zeroOk(now, 0), `f.10 ${c.name}: at zero (${show(now)}; oggi ${show(measure(p.doc))})`);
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
  // the «t» of the bench: the brother takes it to zero
  const d = (lettere as unknown as Record<string, StitchDocument>)["09-lettera-t"];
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
  check(madeToday !== before && s().past.length === past + 1, "f.8 the group made again at once (today's route), one step");
  await tick();
  await Promise.all(waits);
  check(waits.length === 1 && s().doc !== madeToday && s().past.length === past + 1, "f.8 the brother's route takes its place, in the same step");
  const was = measure(madeToday), now = measure(s().doc);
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
