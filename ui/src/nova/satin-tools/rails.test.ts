// Module m, part 3 — the rails rule (the human decision-maker, 02/12): a cut across a
// piece is an end, the outline between the ends its rails, a cut along a
// piece's flank (within 30° of the outline either side) part of a rail. Tests:
// the letters of the Architect's drawings (k, b, a, t) without fans; the overlap
// (whole at an end against a flank, half each at an end against an end); Mitred
// and Capped as one object with one start and one end; a piece that is no
// column blocked, with a cut offered; a group from an older version; the
// overlap command; the program's start and end following the neighbours; the
// contour underlay first; an imported «ciao» parted letter by letter.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { railMap } from "../../lib/nodeOps";
import { registerSatinToolCommands } from "./commands";
import { planSplit, SIDE_DEG, type Line } from "./split";
import { followHandEdits, isOldGroup, refreshAutoEnds, splitGroupState } from "./group";
import { partsOf, separateParts } from "./parts";
import { A3_CUTS, A3_HOLE, A3_OUT, arc, B_CUTS, B_HOLE, B_OUT, K_CUTS, K_OUT, ring, shape, T_CUTS, T_OUT } from "./fixtures";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
const s = () => useStore.getState();
const doc = () => s().doc;
const off = registerSatinToolCommands();

const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects });
function start(objects: DesignObject[]): void {
  s().setDoc(docOf(objects));
  s().select(objects.length ? [objects[0].id] : []);
}
const satins = (d: StitchDocument = doc()) => d.objects.filter((o) => o.stitch.type === "satin");
const groups = (d: StitchDocument = doc()): SplitGroup[] => d.nova?.splitGroups ?? [];
const xs = (o: DesignObject) => o.paths.flatMap((sp) => sp.nodes.map((n) => n.p[0]));
const ys = (o: DesignObject) => o.paths.flatMap((sp) => sp.nodes.map((n) => n.p[1]));
function insidePoly(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [p, t] = [poly[i], poly[j]];
    if (p[1] > q[1] !== t[1] > q[1] && q[0] < ((t[0] - p[0]) * (q[1] - p[1])) / (t[1] - p[1]) + p[0]) c = !c;
  }
  return c;
}
const outline = (o: DesignObject): Vec2[] => [...o.paths[0].nodes.map((n) => n.p), ...o.paths[1].nodes.map((n) => n.p).reverse()];
const holding = (d: StitchDocument, q: Vec2) => satins(d).find((o) => insidePoly(outline(o), q));

/**
 * Rungs fanning out from one point: on either rail, two rungs in a row on the
 * same point (closer than 0.001 mm). None in a column.
 */
function fans(o: DesignObject): number {
  const m = railMap(o.paths[0], o.paths[1]);
  if (!m) return Infinity;
  const r0 = o.paths[0].nodes.map((n) => n.p);
  const r1 = o.paths[1].nodes.map((n) => n.p);
  let n = 0;
  for (let i = 1; i < r0.length; i++) {
    const a = r0[i - 1];
    const b = r0[i];
    const p = r1[m.at(i - 1)];
    const q = r1[m.at(i)];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-3 || Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-3) n++;
  }
  return n;
}

type Plan = { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
const JUMP = 1;
const TRIM = 2;
/** Jumps and trims between the design's first and last stitch. */
function breaks(d: StitchDocument): number {
  const p = engine.plan(JSON.stringify(d)) as Plan;
  let n = p.flags.length;
  while (n > 0 && p.flags[n - 1] & (JUMP | TRIM | 16)) n--;
  let first = 0;
  while (first < n && p.flags[first] & (JUMP | TRIM)) first++;
  let k = 0;
  for (let i = first; i < n; i++) if (p.flags[i] & TRIM || (p.flags[i] & JUMP && !(p.flags[i - 1] & JUMP))) k++;
  return k;
}

// --- the letters of the drawings ----------------------------------------------
// with these starts and ends (the branches of 04/12: a column the sewing has to leave at a
// side joint is parted there by the program; the «k» from the top of its stem to the foot of
// its leg: upper stem, lower stem, the piece joining the arm, the arm, the leg)
const LETTERS: [string, DesignObject, Line[], number, Vec2 | null, Vec2 | null][] = [
  ["k", shape("k", [K_OUT]), K_CUTS, 5, [1, 14], [7.75, 0]],
  ["b", shape("b", [B_OUT, B_HOLE]), B_CUTS, 2, [1, 13.5], [1, 0.5]],
  ["a", shape("a", [A3_OUT, A3_HOLE]), A3_CUTS, 2, null, null],
  ["t", shape("t", [T_OUT]), T_CUTS, 3, [1, 13.5], [4, -1]],
];
check(SIDE_DEG === 30, "m parte 3: «lungo il fianco» is within 30° of the outline either side");
for (const [name, o, cuts, want, S, E] of LETTERS) {
  start([o]);
  const plan = planSplit(doc(), { id: o.id, cuts, directions: [], start: S, end: E });
  check(!!plan && plan.blocked.length === 0 && plan.parts === want, `m parte 3 «${name}»: ${want} columns (${plan?.parts}, ${plan?.blocked.length} blocked)`);
  runCommand("m.split.apply", { id: o.id, cuts, directions: [], start: S, end: E });
  const made = satins();
  const f = made.map(fans);
  check(made.length === want && f.every((x) => x === 0), `m parte 3 «${name}»: no fan in any column (${f.join(", ")})`);
  check(groups().length === 1 && groups()[0].pieceIds.length === want, `m parte 3 «${name}»: one group`);
  const run = doc().objects.filter((x) => x.stitch.type !== "satin");
  check(doc().objects[0].stitch.type !== "satin" && run.length >= 1, `m parte 3 «${name}»: the contour underlay comes first`);
  check(breaks(doc()) === 0, `m parte 3 «${name}»: one object, no jump and no trim inside it (${breaks(doc())})`);
}

// «b»: the stem keeps the whole flank, the belly runs from the flank round to the flank
start([shape("b", [B_OUT, B_HOLE])]);
runCommand("m.split.apply", { id: "b", cuts: B_CUTS, directions: [], start: [1, 13.5], end: [1, 0.5] });
const bStem = holding(doc(), [1, 12]);
const bBelly = holding(doc(), [7.5, 4.5]);
check(!!bStem && !!bBelly && bStem !== bBelly && !!holding(doc(), [1, 1]) && holding(doc(), [1, 1]) === bStem, "m parte 3 «b»: the stem is one column from foot to top, the belly another");

// «t»: the bar in two pieces, either side of the stem; the stem runs on into the tail
start([shape("t", [T_OUT])]);
runCommand("m.split.apply", { id: "t", cuts: T_CUTS, directions: [], start: [1, 13.5], end: [4, -1] });
const tStem = holding(doc(), [1, 13]);
check(!!tStem && holding(doc(), [1, 5]) === tStem && holding(doc(), [1.9, 0]) === tStem, "m parte 3 «t»: stem and tail are one column");
const barL = holding(doc(), [-2, 10]);
const barR = holding(doc(), [4, 10]);
check(!!barL && !!barR && barL !== barR && barL !== tStem && barR !== tStem, "m parte 3 «t»: the bar is two pieces");

// --- the overlap ----------------------------------------------------------------
// an end against a flank: the whole overlap into the stem (0.2 mm without a preset)
const ov = groups()[0].overlap;
check(ov === 0.2, `m parte 3: overlap 0.2 mm without a preset (${ov})`);
check(!!barL && Math.abs(Math.max(...xs(barL)) - 0.2) < 0.02, `m parte 3: the bar's end goes 0.2 mm into the stem's flank on the left (${barL && Math.max(...xs(barL)).toFixed(3)})`);
check(!!barR && Math.abs(Math.min(...xs(barR)) - 1.8) < 0.02, `m parte 3: …and on the right (${barR && Math.min(...xs(barR)).toFixed(3)})`);
check(!!tStem && Math.min(...xs(tStem)) > -0.02 && Math.max(...xs(tStem)) < 6.02, "m parte 3: the stem keeps its flanks (a cut along them is its rail)");

// an end against an end: half each
const BAR = shape("bar", [
  [
    [0, 0],
    [10, 0],
    [10, 2],
    [0, 2],
  ],
]);
const MID: Line = [
  [5, 0],
  [5, 2],
];
start([BAR]);
runCommand("m.split.apply", { id: "bar", cuts: [MID], directions: [] });
const left = holding(doc(), [2, 1]);
const right = holding(doc(), [8, 1]);
check(!!left && !!right && Math.abs(Math.max(...xs(left)) - 5.1) < 0.01 && Math.abs(Math.min(...xs(right)) - 4.9) < 0.01, `m parte 3: end against end, 0.1 mm each (${left && Math.max(...xs(left)).toFixed(3)}, ${right && Math.min(...xs(right)).toFixed(3)})`);

// the overlap set in the panel: one command, one undo step, at most 6 decimals
const gid = groups()[0].id;
runCommand("m.split.setOverlap", { group: gid, overlap: 0.61234567 });
const l2 = holding(doc(), [2, 1]);
check(groups()[0].overlap === 0.612346, `m parte 3: the overlap set, at most 6 decimals (${groups()[0].overlap})`);
check(!!l2 && Math.abs(Math.max(...xs(l2)) - (5 + 0.612346 / 2)) < 0.01, "m parte 3: the pieces made again with it");
s().undo();
check(groups()[0].overlap === 0.2, "m parte 3: one Annulla gives the old overlap back");
runCommand("m.split.setOverlap", { group: gid, overlap: -1 });
check(groups()[0].overlap === 0, "m parte 3: an overlap below 0 is 0");

// --- Mitred and Capped: one object, one start and one end --------------------------
const W = 4;
const rad = (d: number) => (d * Math.PI) / 180;
const corner = (): DesignObject => ({
  id: "S",
  name: "S",
  thread: "T1",
  visible: true,
  locked: false,
  paths: [
    {
      closed: false,
      nodes: (
        [
          [20, 0],
          [0, 0],
          [20 * Math.cos(rad(60)), 20 * Math.sin(rad(60))],
        ] as Vec2[]
      ).map((p) => ({ p })),
    },
  ],
  stitch: { type: "satin", width: W, density: 0.4, pullComp: 0, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false } as unknown as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
for (const style of ["mitred", "capped"]) {
  start([corner()]);
  runCommand("m.corners.apply", { id: "S", style });
  const g = groups()[0];
  check(!!g && !!g.overlap || g?.overlap === 0, `m parte 3 ${style}: a group with its overlap`);
  check(!!g && splitGroupState(doc(), g).state === "ok" && breaks(doc()) === 0, `m parte 3 ${style}: one object, sewn without jumps or trims (${breaks(doc())})`);
  check(doc().objects[0].stitch.type !== "satin", `m parte 3 ${style}: the contour underlay first`);
}

// --- a piece that is no column: blocked, with a cut offered --------------------------
// the «t» with no cut: the bar crosses the stem (four ends of one piece)
start([shape("t", [T_OUT])]);
const bl = planSplit(doc(), { id: "t", cuts: [], directions: [] });
check(!!bl && bl.blocked.length === 1 && bl.made.length === 0 && bl.doc === doc(), `m parte 3: a crossing piece is blocked, nothing sewn (${bl?.blocked.length})`);
check(!!bl?.blocked[0]?.cut, "m parte 3: …and a cut is offered for it");
runCommand("m.split.apply", { id: "t", cuts: [], directions: [] });
check(doc().objects.length === 1 && doc().objects[0].id === "t", "m parte 3: applying it changes nothing");

// --- a group from an older version (no overlap) --------------------------------------
start([shape("bar", BAR.paths.map((sp) => sp.nodes.map((n) => n.p)))]);
runCommand("m.split.apply", { id: "bar", cuts: [MID], directions: [] });
const fresh = doc();
const oldDoc: StitchDocument = { ...fresh, nova: { ...fresh.nova!, splitGroups: groups(fresh).map(({ overlap: _o, ...g }) => (void _o, g as SplitGroup)) } };
s().setDoc(oldDoc);
const og = groups()[0];
check(isOldGroup(og) && splitGroupState(doc(), og).state === "ok", "m parte 3: an old group opens as it is, never broken by the new rule");
check(refreshAutoEnds(doc()) === doc(), "m parte 3: …and is not made again while nothing changes");
let told = "";
const toast0 = s().toast;
useStore.setState({ toast: ((m: string) => (told = m)) as typeof toast0 });
runCommand("m.split.edit", { group: og.id, cuts: [MID], rungs: [] });
check(groups()[0].overlap === 0.2, "m parte 3: its first change makes it again with the rule and the overlap");
// the notice comes as a toast right after the change (a microtask)
queueMicrotask(() => {
  useStore.setState({ toast: toast0 });
  check(/precedente|earlier/i.test(told), `m parte 3: the user is told once (${told})`);
  off();
  done("module m — the rails rule");
});

// --- the program's start and end follow the neighbours -----------------------------
const dot = (id: string, x: number): DesignObject => shape(id, [
  [
    [x, 0.8],
    [x + 0.4, 0.8],
    [x + 0.4, 1.2],
    [x, 1.2],
  ],
]);
start([dot("L", -6), shape("bar", BAR.paths.map((sp) => sp.nodes.map((n) => n.p))), dot("R", 16)]);
runCommand("m.split.apply", { id: "bar", cuts: [MID], directions: [] });
const firstSat = () => satins()[0];
check(!!firstSat() && Math.min(...xs(firstSat())) < 1, "m parte 3: with its neighbour on the left, the group starts on the left");
// the neighbours swap sides: made again in the same step
const swapped: StitchDocument = { ...doc(), objects: doc().objects.map((o) => (o.id === "L" ? dot("L", 16) : o.id === "R" ? dot("R", -6) : o)) };
const after = refreshAutoEnds(swapped);
check(after !== swapped && Math.min(...xs(satins(after)[0])) > 4, "m parte 3: its neighbours swapped, the program's start and end follow them");
check(splitGroupState(swapped, groups(swapped)[0]).state === "ok", "m parte 3: moving the neighbours does not break the group");
const linkId = groups(after)[0].linkIds[0];
const strayed: StitchDocument = { ...after, objects: after.objects.map((o) => (o.id === linkId ? { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: [n.p[0], n.p[1] + 5] as Vec2 })) })) } : o)) };
check(!!linkId && followHandEdits({ before: after, after: strayed, removed: [], moved: [linkId] }).unlinked, "m parte 3: a link dragged out of the shape by hand still unlinks it");
// the user's own start and end stay
const gU = groups()[0].id;
runCommand("m.split.setEnds", { group: gU, start: [0, 1], end: [10, 1] });
const mine: StitchDocument = { ...doc(), objects: doc().objects.map((o) => (o.id === "L" ? dot("L", 16) : o.id === "R" ? dot("R", -6) : o)) };
check(refreshAutoEnds(mine) === mine, "m parte 3: the user's start and end are never moved");

// --- SVG import: «ciao» parted letter by letter ---------------------------------------
const circle = (c: Vec2, r: number, n = 32) => arc(c, r, 0, 360, n).slice(0, -1);
const ciao: DesignObject = {
  ...shape("ciao", []),
  paths: [
    // c: an open ring
    ring([...arc([2, 2], 2, 40, 320, 24), ...arc([2, 2], 1.2, 320, 40, 24)]),
    // i: stem and dot
    ring([
      [5, 0],
      [5.8, 0],
      [5.8, 3.5],
      [5, 3.5],
    ]),
    ring(circle([5.4, 4.6], 0.45)),
    // a: a ring with its counter
    ring(circle([8.5, 2], 2)),
    ring(circle([8.5, 2], 1.1)),
    // o: a ring with its counter
    ring(circle([13.5, 2], 2)),
    ring(circle([13.5, 2], 1.1)),
  ],
};
const parts = partsOf(ciao);
check(!!parts && parts.length === 5 && parts.map((p) => p.length).join(",") === "1,1,1,2,2", `m parte 3: «ciao» is c, i, the dot, a and o (${parts?.map((p) => p.length).join(",")})`);
const sep = separateParts(docOf([ciao]));
check(sep.objects.length === 5 && sep.objects[0].id === "ciao" && sep.objects.every((o) => o.stitch.type === "fill" && o.thread === "T1"), "m parte 3: five objects after the import, in order, same thread and stitch");
check(separateParts(sep) === sep && partsOf(shape("o", [circle([0, 0], 2), circle([0, 0], 1)])) === null, "m parte 3: a single outline with its counter stays one object");
void ys;

// --- a piece about as wide as long, no cut (the dot of the «i», 16/12) ---------------
// its rails are two facing sides: the satin covers it all, not a short stretch of one side against the rest
start([shape("puntino", [[[0, 10], [2, 10], [2, 12], [0, 12]]])]);
const pd = planSplit(doc(), { id: "puntino", cuts: [], directions: [] });
const dotSat = pd?.doc.objects.find((o) => pd.made.includes(o.id) && o.stitch.type === "satin");
const railLen = (r: Vec2[]) => r.slice(1).reduce((t, q, k) => t + Math.hypot(q[0] - r[k][0], q[1] - r[k][1]), 0);
const dotRails = dotSat?.paths.map((sp) => sp.nodes.map((n) => n.p)) ?? [];
check(dotRails.length === 2 && dotRails.every((r) => Math.abs(railLen(r) - 2) < 1e-6), `m: the dot's rails are two facing sides of 2 mm (${dotRails.map((r) => railLen(r).toFixed(2)).join(", ")})`);
