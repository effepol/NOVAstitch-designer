// Module m — branching: the sewing order of a group, and groups that do not come
// apart (contract, «Branching: ordine di cucitura e gruppi che non si sciolgono»,
// the human decision-maker, 04/12).
// A. From the start, each branch not yet sewn is reached with running stitches
//    along its middle and sewn coming back, covering them; links pass only under
//    columns sewn after, no jump and no trim inside the group. The «k» from the
//    top of its stem to the foot of its leg: upper stem down to the junction,
//    running down the lower stem, the lower stem sewn back up, the piece joining
//    the arm, running up the arm, the arm sewn back down, the leg to the end.
// B. Nothing the program works out again unlinks a group (moving S/E, the corner
//    style, a file saved and opened again); only a piece or a link deleted or
//    changed by hand does. Moved all together by hand, the group follows.
// C. The corners are a group as «Dividi e dirigi»: one object, one row in
//    Sequenza, one S and one E to drag, whatever style is chosen.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { installSatinTools } from "./install";
import { install as installSequence } from "../sequence/install";
import { branches } from "../sequence/branch";
import { groupPins, movedEnds, selectedBranch } from "../sequence/groupEnds";
import { fullPlan } from "../sequence/dst";
import { splitGroupState } from "./group";
import { chooseCorner } from "./CornerButtons";
import { cornerStyleOf } from "./corners";
import { K_CUTS, K_OUT, shape } from "./fixtures";
import type { Line } from "./split";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
const s = () => useStore.getState();
const doc = () => s().doc;
const off = installSatinTools();
installSequence();
const enc = new TextEncoder();
const THREADS = [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }];
const start = (objects: DesignObject[]) => {
  s().setDoc({ ...emptyDoc(), threads: THREADS, objects });
  s().set({ toasts: [] } as never);
};
const groups = (d: StitchDocument = doc()): SplitGroup[] => d.nova?.splitGroups ?? [];
const satins = (d: StitchDocument = doc()) => d.objects.filter((o) => o.stitch.type === "satin");

// --- geometry -------------------------------------------------------------------
const len = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function insidePoly(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [p, t] = [poly[i], poly[j]];
    if (p[1] > q[1] !== t[1] > q[1] && q[0] < ((t[0] - p[0]) * (q[1] - p[1])) / (t[1] - p[1]) + p[0]) c = !c;
  }
  return c;
}
function distTo(poly: Vec2[], q: Vec2, closed = true): number {
  let best = Infinity;
  const n = closed ? poly.length : poly.length - 1;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1)));
    best = Math.min(best, len([a[0] + e[0] * t, a[1] + e[1] * t], q));
  }
  return best;
}
const outline = (o: DesignObject): Vec2[] => [...o.paths[0].nodes.map((n) => n.p), ...o.paths[1].nodes.map((n) => n.p).reverse()];
const inPiece = (o: DesignObject, q: Vec2) => insidePoly(outline(o), q) || distTo(outline(o), q) <= 0.05;
const mid = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** Where a satin's stitches begin and end (the middles of its first and last rung, as sewn). */
function way(o: DesignObject): [Vec2, Vec2] {
  const a = o.paths[0].nodes.map((n) => n.p);
  const b = o.paths[1].nodes.map((n) => n.p);
  const k = Math.min(a.length, b.length) - 1;
  const first = mid(a[0], b[0]);
  const last = mid(a[k], b[k]);
  return (o.stitch as { reverse?: boolean }).reverse ? [last, first] : [first, last];
}
const runPoints = (o: DesignObject): Vec2[] => o.paths[0].nodes.map((n) => n.p);

/**
 * Links over a satin already sewn: stretches (0.3 mm or more, as the program's warning) of a
 * link neither under a satin sewn after it nor along the last stitch of the satin just before.
 */
function overSewn(d: StitchDocument): string[] {
  const bad: string[] = [];
  d.objects.forEach((o, k) => {
    if (o.stitch.type === "satin") return;
    const later = d.objects.slice(k + 1).filter((x) => x.stitch.type === "satin");
    const prev = d.objects[k - 1];
    const lastStitch = prev && prev.stitch.type === "satin" ? (() => {
      const i = (prev.stitch as { reverse?: boolean }).reverse ? 0 : prev.paths[0].nodes.length - 1;
      return [prev.paths[0].nodes[i].p, prev.paths[1].nodes[i].p] as Vec2[];
    })() : null;
    const pts = runPoints(o);
    let open = 0;
    let longest = 0;
    for (let i = 1; i < pts.length; i++) {
      const n = Math.max(1, Math.ceil(len(pts[i - 1], pts[i]) / 0.05));
      for (let j = 0; j < n; j++) {
        const q: Vec2 = [pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * (j + 0.5)) / n, pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (j + 0.5)) / n];
        const covered = later.some((x) => inPiece(x, q)) || (!!lastStitch && distTo(lastStitch, q, false) <= 0.1);
        open = covered ? 0 : open + len(pts[i - 1], pts[i]) / n;
        longest = Math.max(longest, open);
      }
    }
    // (the group's last stitch onto an E within half a millimetre of a testata, 04/12: on the
    // satin's end, where the lock stitches go too)
    const toE = k === d.objects.length - 1 && pts.slice(1).reduce((l, q, i) => l + len(q, pts[i]), 0) <= 0.6;
    if (longest >= 0.3 && !toE) bad.push(`${o.name} (${longest.toFixed(2)} mm)`);
  });
  return bad;
}

type Plan = { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
/** Jumps and trims between the design's first and last stitch. */
function breaks(d: StitchDocument): number {
  const p = engine.plan(JSON.stringify(d)) as Plan;
  let n = p.flags.length;
  while (n > 0 && p.flags[n - 1] & (1 | 2 | 16)) n--;
  let first = 0;
  while (first < n && p.flags[first] & (1 | 2)) first++;
  let k = 0;
  for (let i = first; i < n; i++) if (p.flags[i] & 2 || (p.flags[i] & 1 && !(p.flags[i - 1] & 1))) k++;
  return k;
}

/** One object: one group, every object of it in one row of Sequenza, with its S and E. */
function oneObject(tag: string): void {
  const gs = groups();
  const rows = branches(doc());
  const g = gs[0];
  const all = g ? [...g.pieceIds, ...g.linkIds] : [];
  check(gs.length === 1 && rows.length === 1 && rows[0].ids.length === all.length && all.every((id) => doc().objects.some((o) => o.id === id)), `${tag}: one group, one row in Sequenza (${gs.length} groups, ${rows.length} rows)`);
  check(!!g && splitGroupState(doc(), g).state === "ok", `${tag}: the group is whole`);
  s().select(all);
  const b = selectedBranch(doc(), s().selection);
  const pins = b ? groupPins(doc(), fullPlan(doc()) as never, b) : [];
  check(pins.length === 2 && pins.some((m) => m.kind === "start") && pins.some((m) => m.kind === "end"), `${tag}: one S and one E (${pins.length} pins)`);
}

// --- A: the «k», from the top of its stem to the foot of its leg -----------------
const S: Vec2 = [1, 14];
const E: Vec2 = [7.75, 0];
start([shape("k", [K_OUT])]);
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], start: S, end: E });
{
  const objs = doc().objects;
  const sat = satins();
  const at = (o: DesignObject) => objs.indexOf(o);
  const before = (o: DesignObject) => objs[at(o) - 1];
  check(sat.length === 5, `A «k»: five satins: upper stem, lower stem, the piece joining the arm, the arm, the leg (${sat.length})`);
  const [upper, lower, joint, arm, leg] = sat;
  const inStem = (q: Vec2) => q[0] >= -0.01 && q[0] <= 2.01;
  if (sat.length === 5) {
    const [u0, u1] = way(upper);
    check(inStem(u0) && inStem(u1) && u0[1] > 13.5 && u1[1] < 7.5 && u1[1] > 4.5, `A 1: the upper stem, sewn down to the junction (${u0.map((x) => x.toFixed(2))} → ${u1.map((x) => x.toFixed(2))})`);
    const r2 = before(lower);
    const p2 = r2 && r2.stitch.type !== "satin" ? runPoints(r2) : [];
    check(p2.length > 1 && at(r2) === at(upper) + 1 && p2.every((q) => inPiece(lower, q)) && p2[p2.length - 1][1] < 0.5 && p2[0][1] > 4, `A 2: running stitches down the middle of the lower stem (${p2.map((q) => q.map((x) => x.toFixed(2)).join(",")).join(" ")})`);
    const [l0, l1] = way(lower);
    check(inStem(l0) && inStem(l1) && l0[1] < 0.5 && l1[1] > 4.5 && l1[1] < 7.5, `A 3: the lower stem, sewn back up over them (${l0.map((x) => x.toFixed(2))} → ${l1.map((x) => x.toFixed(2))})`);
    const [j0, j1] = way(joint);
    check(at(joint) > at(lower) && at(joint) <= at(lower) + 2 && j0[0] < 2.5 && j1[0] > 2.5 && j1[1] > j0[1], `A 4: the piece joining stem and arm (${j0.map((x) => x.toFixed(2))} → ${j1.map((x) => x.toFixed(2))})`);
    const r5 = before(arm);
    const p5 = r5 && r5.stitch.type !== "satin" ? runPoints(r5) : [];
    const tip: Vec2 = [7.25, 11.5];
    check(p5.length > 1 && at(r5) === at(joint) + 1 && p5.every((q) => inPiece(arm, q)) && len(p5[p5.length - 1], tip) < 0.5, `A 5: running stitches up the middle of the arm (${p5.map((q) => q.map((x) => x.toFixed(2)).join(",")).join(" ")})`);
    const [a0, a1] = way(arm);
    check(len(a0, tip) < 0.5 && a1[1] < a0[1] && a1[0] < a0[0], `A 6: the arm, sewn back down over them (${a0.map((x) => x.toFixed(2))} → ${a1.map((x) => x.toFixed(2))})`);
    const [g0, g1] = way(leg);
    check(at(leg) > at(arm) && at(leg) <= at(arm) + 2 && len(g1, E) < 0.5 && g0[1] > g1[1], `A 7: the leg, to the end (${g0.map((x) => x.toFixed(2))} → ${g1.map((x) => x.toFixed(2))})`);
    check(objs.filter((o) => o.stitch.type === "satin").every((_o, k, arr) => arr[k] === [upper, lower, joint, arm, leg][k]), "A: in this order");
  }
  const over = overSewn(doc());
  check(over.length === 0, `A «k»: every link under a piece sewn after it, never over one already sewn${over.length ? ` (${over.join("; ")})` : ""}`);
  check(breaks(doc()) === 0, `A «k»: no jump and no trim inside the group (${breaks(doc())})`);
  check(groups()[0].cuts.length === K_CUTS.length, "A «k»: the junctions are the program's, not lines of the group");
}
// every start and end at the letter's tips and middles: no jump, no trim, no link over a sewn satin
{
  const SPOTS: Vec2[] = [
    [1, 14],
    [1, 0.5],
    [7.75, 0.5],
    [7.25, 11.5],
    [1, 6],
  ];
  const bad: string[] = [];
  for (const a of SPOTS)
    for (const b of SPOTS) {
      start([shape("k", [K_OUT])]);
      runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], start: a, end: b });
      const over = overSewn(doc());
      const k = breaks(doc());
      if (over.length || k || groups().length !== 1) bad.push(`${a}→${b}: ${k} jumps/trims, ${over.join("; ")}`);
    }
  check(bad.length === 0, `A «k», every start and end: no jump, no trim, no link over a sewn satin${bad.length ? ` (${bad.slice(0, 3).join(" | ")})` : ""}`);
}

// --- B: the pins moved again and again; the file saved and opened again ----------
// a «k» drawn where a hand would draw it: coordinates that are not round
const f = (p: Vec2): Vec2 => [p[0] * 3.3 + 3.1234567, p[1] * 3.3 + 7.654321];
for (const reopen of [false, true]) {
  const tag = reopen ? "B (saved and opened again)" : "B";
  start([shape("k", [K_OUT.map(f)])]);
  runCommand("m.split.apply", { id: "k", cuts: K_CUTS.map((l) => l.map(f) as Line), directions: [] });
  if (reopen) s().setDoc(readProject("Prova.nsd", enc.encode(nsdText(doc()))).doc);
  oneObject(`${tag}, made`);
  const moves: Vec2[] = [
    [0.4, -0.3],
    [-0.6, 0.2],
    [0.3, 0.5],
    [-0.2, -0.4],
    [0.5, 0.1],
    [-0.3, 0.3],
  ];
  let whole = true;
  moves.forEach((d, k) => {
    const g = groups()[0];
    if (!g) return void (whole = false);
    s().select([...g.pieceIds, ...g.linkIds]);
    const b = selectedBranch(doc(), s().selection);
    const pins = b ? groupPins(doc(), fullPlan(doc()) as never, b) : [];
    const pin = pins.find((m) => m.kind === (k % 2 ? "end" : "start"));
    if (!b || !pin) return void (whole = false);
    runCommand("m.split.setEnds", movedEnds(b, pin.kind, [pin.p[0] + d[0], pin.p[1] + d[1]]));
    if (groups().length !== 1 || branches(doc()).length !== 1) whole = false;
  });
  check(whole, `${tag}: S and E moved six times, the group never comes apart`);
  oneObject(`${tag}, after the moves`);
}

// --- C: the corners, one object whatever the style -------------------------------
const W = 4;
const zSatin = (): DesignObject => ({
  id: "Z",
  name: "Z",
  thread: "T1",
  visible: true,
  locked: false,
  paths: [{ closed: false, nodes: ([[40, 10], [10, 10], [40, 40], [10, 40]] as Vec2[]).map((p) => ({ p: [p[0] * 1.37 + 3.1234567, p[1] * 1.37 + 7.654321] as Vec2 })) }],
  stitch: { type: "satin", width: W, density: 0.4, pullComp: 0, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false } as unknown as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
for (const reopen of [false, true]) {
  start([zSatin()]);
  s().select(["Z"]);
  for (const style of ["mitred", "capped", "overlap", "normal", "mitred"] as const) {
    const tag = `C «${style}»${reopen ? " (saved and opened again)" : ""}`;
    const id = satins()[0].id;
    chooseCorner(id, style);
    const g = groups()[0];
    check(!!g && cornerStyleOf(doc(), satins()[0].id) === style, `${tag}: the style is on the corners`);
    check(!!g && s().selection.length === g.pieceIds.length + g.linkIds.length && s().selection.every((x) => [...g.pieceIds, ...g.linkIds].includes(x)), `${tag}: the group stays selected (its S and E show)`);
    oneObject(tag);
    check(breaks(doc()) === 0, `${tag}: no jump and no trim (${breaks(doc())})`);
    // the pins moved: still one object
    const b = selectedBranch(doc(), s().selection);
    const pin = b ? groupPins(doc(), fullPlan(doc()) as never, b)[0] : undefined;
    if (b && pin) runCommand("m.split.setEnds", movedEnds(b, pin.kind, [pin.p[0] + 0.5, pin.p[1] + 0.5]));
    oneObject(`${tag}, its start moved`);
    if (reopen) s().setDoc(readProject("Prova.nsd", enc.encode(nsdText(doc()))).doc);
  }
}

// --- B: by hand ----------------------------------------------------------------------
// a piece deleted by hand still unlinks the group (in the same step, with a note)
start([shape("k", [K_OUT])]);
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], start: S, end: E });
{
  const g = groups()[0];
  const past = s().past.length;
  s().commit((d) => ({ ...d, objects: d.objects.filter((o) => o.id !== g.pieceIds[1]) }));
  check(groups().length === 0 && s().past.length === past + 1, "B: a piece deleted by hand unlinks the group, in the same step");
  check(satins().length === 4, "B: …the other satins stay as they are");
  s().undo();
  check(groups().length === 1 && satins().length === 5, "B: one Annulla brings the piece and the group back");
}
// a piece reshaped by hand: unlinks
{
  const g = groups()[0];
  s().commit((d) => ({ ...d, objects: d.objects.map((o) => (o.id === g.pieceIds[0] ? { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: [n.p[0] + 0.5, n.p[1]] as Vec2 })) })) } : o)) }));
  check(groups().length === 0, "B: a piece reshaped by hand unlinks the group");
  s().undo();
}
// the whole group moved and turned by hand: it follows
{
  const g = groups()[0];
  const ids = new Set([...g.pieceIds, ...g.linkIds]);
  const turn = (p: Vec2): Vec2 => [-p[1] + 30, p[0] + 2];
  s().commit((d) => ({ ...d, objects: d.objects.map((o) => (ids.has(o.id) ? { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: turn(n.p) })) })) } : o)) }));
  const g2 = groups()[0];
  check(groups().length === 1 && !!g2 && len(g2.start!, turn(S)) < 1e-5 && len(g2.end!, turn(E)) < 1e-5, "B: the whole group moved and turned by hand: it follows, with its start and end");
  oneObject("B, moved by hand");
  // then the pins: the group is made again where it now is
  const b = selectedBranch(doc(), s().selection)!;
  runCommand("m.split.setEnds", movedEnds(b, "start", turn([1, 13])));
  const moved = satins().every((o) => outline(o).every((q) => q[0] > 15));
  check(groups().length === 1 && moved, "B: …and made again there when its start moves");
}

off();
done("module m — branching");
