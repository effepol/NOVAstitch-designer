// Module m — the satin's corners, Normale / Mitred / Capped (contract, «Angoli
// del satin», 0.3, the human decision-maker's sketch of 02/12): tests m.22–m.26 on the
// command m.corners.apply, run through runCommand. m.27 (Filum's «Angoli»
// button gone, the three buttons in its place) on SatinGuides.tsx.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SatinParams, StitchDocument, Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "./commands";
import { splitGroupOf, splitGroupState } from "./group";
import { lineStatus, type Line } from "./split";
import { cornerCount, cornerStyleOf } from "./corners";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
type Plan = { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
const JUMP = 1;
const TRIM = 2;

const s = () => useStore.getState();
const doc = () => s().doc;
const off = registerSatinToolCommands();

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const near = (a: Vec2, b: Vec2, e = 1e-3) => len(sub(a, b)) < e;
const sameLine = (l: Line, a: Vec2, b: Vec2, e = 1e-3) => (near(l[0], a, e) && near(l[1], b, e)) || (near(l[0], b, e) && near(l[1], a, e));
/** Angle between two lines' directions, 0–90°. */
const between = (u: Vec2, v: Vec2) => {
  const c = Math.abs(u[0] * v[0] + u[1] * v[1]) / (len(u) * len(v));
  return (Math.acos(Math.min(1, c)) * 180) / Math.PI;
};
const dirOf = (l: Line): Vec2 => sub(l[1], l[0]);
/** Distance from q to the infinite line through l. */
const offLine = (q: Vec2, l: Line) => {
  const d = dirOf(l);
  return Math.abs(d[0] * (q[1] - l[0][1]) - d[1] * (q[0] - l[0][0])) / len(d);
};

const W = 4;
const rad = (d: number) => (d * Math.PI) / 180;
/** A centre-line satin («su percorso») through the points, W wide. */
function centreSatin(id: string, pts: Vec2[]): DesignObject {
  return {
    id,
    name: id,
    thread: "T1",
    visible: true,
    locked: false,
    paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }],
    stitch: { type: "satin", width: W, density: 0.4, pullComp: 0, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false } as unknown as DesignObject["stitch"],
    trimAfter: false,
    stopAfter: false,
  };
}
function start(objects: DesignObject[]): void {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects };
  s().setDoc(d);
  s().select(objects.length ? [objects[0].id] : []);
}

// A symmetric 60° corner: arm 1 along the x axis into (0,0), arm 2 out at 60°.
const V: Vec2 = [0, 0];
const A1: Vec2 = [20, 0];
const A2: Vec2 = [20 * Math.cos(rad(60)), 20 * Math.sin(rad(60))];
// the sides meet W/2 / sin 30° = W from the vertex, along the bisector (30°): inside and outside
const INNER: Vec2 = [W * Math.cos(rad(30)), W * Math.sin(rad(30))];
const OUTER: Vec2 = [-W * Math.cos(rad(30)), -W * Math.sin(rad(30))];
const RUNG1: Vec2 = [0, 1]; // arm 1's rungs (across the x axis)
const RUNG2: Vec2 = [-Math.sin(rad(60)), Math.cos(rad(60))]; // arm 2's rungs
const BISECTOR: Vec2 = [Math.cos(rad(30)), Math.sin(rad(30))];

// The same corner as a two-rail satin («a forma»): its two sides by hand.
function twoRail(id: string): DesignObject {
  const o = centreSatin(id, [A1, V, A2]);
  const h = W / 2;
  const rail1: Vec2[] = [[20, h], INNER, [A2[0] - h * Math.sin(rad(60)) * -1 * -1, A2[1] - h * Math.cos(rad(60)) * -1 * -1]];
  // rail 1: the inner side (y = +2 on arm 1); rail 2: the outer side
  rail1[2] = [A2[0] + h * Math.sin(rad(60)), A2[1] - h * Math.cos(rad(60))];
  const rail2: Vec2[] = [[20, -h], OUTER, [A2[0] - h * Math.sin(rad(60)), A2[1] + h * Math.cos(rad(60))]];
  return { ...o, paths: [rail1, rail2].map((r) => ({ closed: false, nodes: r.map((p) => ({ p })) })) };
}

const satins = () => doc().objects.filter((o) => o.stitch.type === "satin");
const groupOf = () => splitGroupOf(doc(), satins()[0]?.id ?? "");
const pieceHolding = (q: Vec2) =>
  satins().findIndex((o) => {
    const ring = [...o.paths[0].nodes.map((n) => n.p), ...[...o.paths[1].nodes].reverse().map((n) => n.p)];
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [a, b] = [ring[i], ring[j]];
      if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  });

for (const [kind, make] of [
  ["su percorso", () => centreSatin("S", [A1, V, A2])],
  ["a forma", () => twoRail("S")],
] as [string, () => DesignObject][]) {
  // --- m.22 Normale: one direction line from the inner vertex to the outer one, no cut
  start([make()]);
  runCommand("m.corners.apply", { id: "S", style: "normal" });
  const o = doc().objects.find((x) => x.id === "S");
  const guides = ((o?.stitch as SatinParams | undefined)?.guides ?? []) as Line[];
  check(doc().objects.length === 1 && !(doc().nova?.splitGroups ?? []).length, `m.22 (${kind}) Normale: no cut, the satin stays one (${doc().objects.length} objects)`);
  check(guides.length === 1 && sameLine(guides[0], INNER, OUTER), `m.22 (${kind}) Normale: one direction line from the inner vertex to the outer one (${JSON.stringify(guides)})`);

  // --- m.23 Mitred: one cut from the outer vertex to the inner one; each piece parallel to its arm
  start([make()]);
  runCommand("m.corners.apply", { id: "S", style: "mitred" });
  let g = groupOf();
  check(!!g && g.cuts.length === 1 && sameLine(g.cuts[0], OUTER, INNER), `m.23 (${kind}) Mitred: one cut from the outer vertex to the inner one (${JSON.stringify(g?.cuts)})`);
  check(satins().length === 2, `m.23 (${kind}) Mitred: two pieces (${satins().length})`);
  if (g) {
    const st = lineStatus(g.source, { cuts: g.cuts, directions: g.rungs });
    const r1 = g.rungs.filter((l) => between(dirOf(l), RUNG1) < 0.5);
    const r2 = g.rungs.filter((l) => between(dirOf(l), RUNG2) < 0.5);
    check(st.directions.every(Boolean) && r1.length >= 1 && r2.length >= 1 && r1.length + r2.length === g.rungs.length, `m.23 (${kind}) Mitred: every direction line is parallel to its arm's rungs (${g.rungs.length} lines)`);
    // in each piece the corner's stitches go on parallel to the arm
    const p1 = pieceHolding([INNER[0] / 3 + (OUTER[0] * 2) / 3 + 0.3, (INNER[1] + 2 * OUTER[1]) / 3 - 0.3]);
    check(r1.every((l) => pieceHolding([(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2]) === p1) && r2.every((l) => pieceHolding([(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2]) !== p1), `m.23 (${kind}) Mitred: each arm's direction lies in its own piece`);
    const corner = (piece: DesignObject, rung: Vec2) => {
      const a = piece.paths[0].nodes.map((n) => n.p);
      const b = piece.paths[1].nodes.map((n) => n.p);
      // rungs inside the corner (near the cut; not the tip at the outer vertex, under 1 mm): how far from the arm's
      const worst = a.map((p, i) => [p, b[i]] as Line).filter((l) => len(sub(l[0], V)) < W * 1.2 && len(sub(l[1], V)) < W * 1.2 && len(dirOf(l)) > 1);
      return Math.max(0, ...worst.map((l) => between(dirOf(l), rung)));
    };
    const pieces = satins();
    const e1 = corner(pieces[p1], RUNG1);
    const e2 = corner(pieces[1 - p1], RUNG2);
    check(e1 < 8 && e2 < 8, `m.23 (${kind}) Mitred: the pieces' rungs in the corner stay parallel to their arm's (within ${e1.toFixed(1)}°, ${e2.toFixed(1)}°)`);
  }

  // --- m.24 Capped: a cut through the inner vertex, across the bisector, edge to edge; three pieces
  start([make()]);
  runCommand("m.corners.apply", { id: "S", style: "capped" });
  g = groupOf();
  check(!!g && g.cuts.length === 1, `m.24 (${kind}) Capped: one cut (${g?.cuts.length})`);
  if (g) {
    const c = g.cuts[0];
    check(offLine(INNER, c) < 1e-3 && between(dirOf(c), BISECTOR) > 89.5, `m.24 (${kind}) Capped: the cut goes through the inner vertex, across the bisector`);
    // edge to edge: its ends on the outer sides, the inner vertex its centre
    const mid: Vec2 = [(c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2];
    check(near(mid, INNER, 1e-3) && lineStatus(g.source, { cuts: [c], directions: [] }).cuts[0], `m.24 (${kind}) Capped: from outer edge to outer edge, the inner vertex in its middle`);
    check(satins().length === 3, `m.24 (${kind}) Capped: three pieces (${satins().length})`);
    const tri = g.rungs.filter((l) => between(dirOf(l), dirOf(c)) < 0.5 && pieceHolding([(l[0][0] + l[1][0]) / 2, (l[0][1] + l[1][1]) / 2]) === pieceHolding([OUTER[0] * 0.8 + INNER[0] * 0.2, OUTER[1] * 0.8 + INNER[1] * 0.2]));
    check(tri.length === 1, `m.24 (${kind}) Capped: the triangle towards the outer vertex is sewn parallel to the cut`);
    check(g.rungs.some((l) => between(dirOf(l), RUNG1) < 0.5) && g.rungs.some((l) => between(dirOf(l), RUNG2) < 0.5), `m.24 (${kind}) Capped: the two arms keep their directions`);
  }
}

// --- m.25 three corners: the choice holds for all of them
const ZIG: Vec2[] = [
  [0, 0],
  [20, 0],
  [10, 15],
  [30, 15],
  [20, 30],
];
start([centreSatin("Z", ZIG)]);
runCommand("m.corners.apply", { id: "Z", style: "normal" });
check((((doc().objects[0].stitch as SatinParams).guides ?? []) as Line[]).length === 3, "m.25 Normale on a satin with three corners: three direction lines");
start([centreSatin("Z", ZIG)]);
runCommand("m.corners.apply", { id: "Z", style: "mitred" });
check(groupOf()?.cuts.length === 3 && satins().length === 4, `m.25 Mitred on three corners: three cuts, four pieces (${groupOf()?.cuts.length}, ${satins().length})`);
start([centreSatin("Z", ZIG)]);
runCommand("m.corners.apply", { id: "Z", style: "capped" });
check(groupOf()?.cuts.length === 3 && satins().length === 7, `m.25 Capped on three corners: three cuts, seven pieces (${groupOf()?.cuts.length}, ${satins().length})`);

// the buttons show the style the corners have
start([centreSatin("S", [A1, V, A2])]);
check(cornerStyleOf(doc(), "S") === "normal", "the buttons: before a choice the corners are Normale, as they are sewn (rev 2270)");
for (const style of ["capped", "mitred", "normal"] as const) {
  runCommand("m.corners.apply", { id: satins()[0].id, style });
  check(cornerStyleOf(doc(), satins()[0].id) === style, `the buttons: «${style}» shows as chosen`);
}
start([centreSatin("L", [
  [0, 0],
  [20, 0],
])]);
check(cornerCount(doc(), "L") === 0, "a satin without sharp corners: none (the buttons say so)");

// --- m.26 the result is a «Dividi e dirigi» group: editable, no thread cut, no jump
start([centreSatin("S", [A1, V, A2])]);
runCommand("m.corners.apply", { id: "S", style: "mitred" });
let g = groupOf()!;
check(!!g && splitGroupState(doc(), g).state === "ok", "m.26 Mitred makes a «Dividi e dirigi» group");
const plan = engine.plan(JSON.stringify(doc())) as Plan;
let n = plan.flags.length;
while (n > 0 && plan.flags[n - 1] & (JUMP | TRIM | 16)) n--;
let first = 0;
while (first < n && plan.flags[first] & (JUMP | TRIM)) first++;
let cmds = 0;
for (let i = first; i < n; i++) if (plan.flags[i] & (JUMP | TRIM)) cmds++;
check(cmds === 0 && doc().objects.every((o, k, all) => k === all.length - 1 || o.link === "join"), `m.26 inside the group no thread cut and no jump (${cmds})`);
// a cut drawn by hand on arm 1, then Capped: the corner's cut changes, the hand cut stays
const hand: Line = [
  [12, -3],
  [12, 3],
];
runCommand("m.split.edit", { group: g.id, cuts: [...g.cuts, hand], rungs: g.rungs });
g = groupOf()!;
check(g.cuts.length === 2 && satins().length === 3, `m.26 the group takes a cut by hand like any «Dividi e dirigi» group (${satins().length} pieces)`);
runCommand("m.corners.apply", { id: satins()[0].id, style: "capped" });
g = groupOf()!;
check(g.cuts.length === 2 && g.cuts.some((c) => sameLine(c, hand[0], hand[1])) && !g.cuts.some((c) => sameLine(c, OUTER, INNER)), "m.26 choosing again replaces the corner's cut, not the one drawn by hand");
check(satins().length === 4 && splitGroupState(doc(), g).state === "ok", `m.26 Capped on the group: four pieces, the group still whole (${satins().length})`);
runCommand("m.corners.apply", { id: satins()[0].id, style: "normal" });
g = groupOf()!;
check(g.cuts.length === 1 && sameLine(g.cuts[0], hand[0], hand[1]) && g.rungs.some((l) => sameLine(l, INNER, OUTER)), "m.26 Normale on the group: the corner's cuts gone, its line inner→outer; the hand cut stays");
s().undo();
check(groupOf()?.cuts.length === 2, "m.26 one choice is one undo step");

// the three buttons are module m's (data-nova="m"), with their texts in both catalogues
const buttonsUi = readFileSync(path.join(process.cwd(), "src", "nova", "satin-tools", "CornerButtons.tsx"), "utf8");
const cat = (l: string) => JSON.parse(readFileSync(path.join(process.cwd(), "src", "nova", "satin-tools", `${l}.json`), "utf8"));
check(/data-nova="m"/.test(buttonsUi) && /\["normal", "mitred", "capped", "overlap"\]/.test(buttonsUi) && ["it", "en"].every((l) => ["normal", "mitred", "capped", "overlap"].every((k) => cat(l)[`m.corners.${k}`] && cat(l)[`m.corners.${k}.title`])), "the buttons Normale / Mitred / Capped / Overlap are module m's, with their texts in both languages");

// --- m.27 Filum's «Angoli» button is gone; the three are in its place
const guidesUi = readFileSync(path.join(process.cwd(), "src", "components", "SatinGuides.tsx"), "utf8");
check(!guidesUi.includes("filum.pannelli.corners") && !/autoGuides\(/.test(guidesUi), "m.27 Filum's «Angoli» button is no longer there");
check(/<CornerButtons id=\{o\.id\} \/>/.test(guidesUi), "m.27 the three buttons Normale / Mitred / Capped are in its place");

off();
done("module m — satin corners (m.22–m.27)");
