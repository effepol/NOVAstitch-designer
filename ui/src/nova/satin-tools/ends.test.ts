// Module m — the group's S and E, and its thread (contract, «Correzioni della build
// 0.3.0-4», the human decision-maker, 04/12).
// a. The group's first stitch is on S, its last on E (within 0.05 mm); an S or an E on the middle of a column's testata:
//    on a corner of that testata (B189.1, the human decision-maker, 30/12). E in the
//    middle of a piece: the piece is cut there, unseen (not a line of the group);
//    its part towards the start is sewn up to the cut, running stitches go down
//    the middle of the rest to its testata, its satin comes back over them and
//    ends on E. No jump, no trim, no link over a satin already sewn; one object,
//    one row in Sequenza.
// b. The group takes its thread from its pieces, as its settings: after a change
//    of colour, every making again (corners, S/E, overlap, lines, the automatic
//    ends) keeps it on pieces, links and contour, also after saving and opening.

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
import { groupPins, selectedBranch } from "../sequence/groupEnds";
import { fullPlan } from "../sequence/dst";
import { groupThread, splitGroupState } from "./group";
import { chooseCorner } from "./CornerButtons";
import { K_CUTS, K_OUT, shape } from "./fixtures";
import { cornersOf, type Line } from "./split";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
const s = () => useStore.getState();
const doc = () => s().doc;
const off = installSatinTools();
installSequence();
const enc = new TextEncoder();
const THREADS = [
  { id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" },
  { id: "T2", name: "Blu", color: "#0000cc", brand: "", code: "" },
];
const start = (objects: DesignObject[]) => {
  s().setDoc({ ...emptyDoc(), threads: THREADS, objects });
  s().set({ toasts: [] } as never);
};
const groups = (d: StitchDocument = doc()): SplitGroup[] => d.nova?.splitGroups ?? [];
const reopen = () => s().setDoc(readProject("Prova.nsd", enc.encode(nsdText(doc()))).doc);

// --- geometry -------------------------------------------------------------------
const len = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r = (p: Vec2) => `(${p[0].toFixed(2)}, ${p[1].toFixed(2)})`;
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

/** Links over a satin already sewn (as the program's warning: 0.3 mm or more, not along the last stitch before). */
function overSewn(d: StitchDocument): string[] {
  const bad: string[] = [];
  d.objects.forEach((o, k) => {
    if (o.stitch.type === "satin") return;
    const later = d.objects.slice(k + 1).filter((x) => x.stitch.type === "satin");
    const prev = d.objects[k - 1];
    const lastStitch =
      prev && prev.stitch.type === "satin"
        ? (() => {
            const i = (prev.stitch as { reverse?: boolean }).reverse ? 0 : prev.paths[0].nodes.length - 1;
            return [prev.paths[0].nodes[i].p, prev.paths[1].nodes[i].p] as Vec2[];
          })()
        : null;
    const pts = o.paths[0].nodes.map((n) => n.p);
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
    // (the last stitch onto an E within half a millimetre of a testata: on the satin's end, as the lock stitches)
    const last = k === d.objects.length - 1;
    if (longest >= (last ? 0.6 : 0.3)) bad.push(`${o.name} (${longest.toFixed(2)} mm)`);
  });
  return bad;
}

type Plan = { coords: Float32Array; flags: Uint8Array };
/** The design as the machine sews it: its first and last needle point, and the jumps and trims between. */
function sewn(d: StitchDocument): { first: Vec2; last: Vec2; breaks: number } {
  const p = engine.plan(JSON.stringify(d)) as Plan;
  let n = p.flags.length;
  while (n > 0 && p.flags[n - 1] & (1 | 2 | 16)) n--;
  let first = 0;
  while (first < n && p.flags[first] & (1 | 2)) first++;
  let breaks = 0;
  for (let i = first; i < n; i++) if (p.flags[i] & 2 || (p.flags[i] & 1 && !(p.flags[i - 1] & 1))) breaks++;
  const at = (i: number): Vec2 => [p.coords[2 * i], p.coords[2 * i + 1]];
  return { first: at(first), last: at(n - 1), breaks };
}

/** One object: one group, whole, in one row of Sequenza, with one S and one E. */
function oneObject(): string | null {
  const gs = groups();
  const rows = branches(doc());
  const g = gs[0];
  const all = g ? [...g.pieceIds, ...g.linkIds] : [];
  if (gs.length !== 1 || rows.length !== 1 || rows[0].ids.length !== all.length) return `${gs.length} groups, ${rows.length} rows`;
  if (splitGroupState(doc(), g).state !== "ok") return "the group is broken";
  const b = selectedBranch(doc(), all);
  const pins = b ? groupPins(doc(), fullPlan(doc()) as never, b) : [];
  if (pins.length !== 2 || !pins.some((m) => m.kind === "start") || !pins.some((m) => m.kind === "end")) return `${pins.length} pins`;
  return null;
}

/** Everything (a) asks of the group just made, as a list of what is wrong. */
function exact(S: Vec2, E: Vec2): string[] {
  const bad: string[] = [];
  const w = sewn(doc());
  // B189.1 (the human decision-maker): an S or an E on the middle of a column's testata is the nearest corner of that
  // testata (either, at the same distance), where a column's rows end
  const pieces = doc().objects.filter((o) => o.stitch.type === "satin");
  const on = (q: Vec2, at: Vec2) => (cornersOf(pieces, q) ?? [q]).some((c) => len(at, c) <= 0.05);
  if (!on(S, w.first)) bad.push(`first stitch ${r(w.first)}, S ${r(S)}`);
  if (!on(E, w.last)) bad.push(`last stitch ${r(w.last)}, E ${r(E)}`);
  if (w.breaks) bad.push(`${w.breaks} jumps/trims`);
  const over = overSewn(doc());
  if (over.length) bad.push(`over a sewn satin: ${over.join(", ")}`);
  const one = oneObject();
  if (one) bad.push(one);
  const g = groups()[0];
  if (g && (len(g.start ?? [NaN, NaN], S) > 1e-5 || len(g.end ?? [NaN, NaN], E) > 1e-5)) bad.push("the pins moved");
  return bad;
}

// --- a. the «k» of the human decision-maker: S halfway up the stem on its left side, E halfway down the leg
{
  const S: Vec2 = [0, 10];
  const E: Vec2 = [7.4, 3.5];
  start([shape("k", [K_OUT])]);
  runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], start: S, end: E });
  const bad = exact(S, E);
  check(bad.length === 0, `a «k»: S halfway up the stem, E halfway down the leg: the group starts on S and ends on E, no jump, no trim, one object${bad.length ? ` (${bad.join("; ")})` : ""}`);
  const g = groups()[0];
  check(g.cuts.length === K_CUTS.length, "a «k»: the cut at E is not a line of the group");
  // the leg: sewn down to E's height, running stitches down the rest, its satin back up to E
  const objs = doc().objects;
  const sat = objs.filter((o) => o.stitch.type === "satin");
  const [legTop, legFoot] = sat.slice(-2);
  const ends = (o: DesignObject): [Vec2, Vec2] => {
    const a = o.paths[0].nodes.map((n) => n.p);
    const b = o.paths[1].nodes.map((n) => n.p);
    const k = Math.min(a.length, b.length) - 1;
    const m0: Vec2 = [(a[0][0] + b[0][0]) / 2, (a[0][1] + b[0][1]) / 2];
    const m1: Vec2 = [(a[k][0] + b[k][0]) / 2, (a[k][1] + b[k][1]) / 2];
    return (o.stitch as { reverse?: boolean }).reverse ? [m1, m0] : [m0, m1];
  };
  const run = objs[objs.indexOf(legFoot) - 1];
  const runPts = run && run.stitch.type !== "satin" ? run.paths[0].nodes.map((n) => n.p) : [];
  check(
    sat.length === 6 &&
      ends(legTop)[0][1] > 7 &&
      Math.abs(ends(legTop)[1][1] - E[1]) < 0.6 &&
      runPts.length > 1 &&
      runPts.every((q) => inPiece(legFoot, q)) &&
      runPts[runPts.length - 1][1] < 0.6 &&
      ends(legFoot)[0][1] < 0.6 &&
      Math.abs(ends(legFoot)[1][1] - E[1]) < 0.6 &&
      objs[objs.length - 1].stitch.type !== "satin",
    `a «k»: the leg sewn to E's height, running stitches down the rest, its satin back up, a stitch onto E (${sat.length} satins; ${sat.slice(-2).map((o) => ends(o).map(r).join(" → ")).join(" | ")})`,
  );
  // saved and opened again: the same
  reopen();
  const again = exact(S, E);
  check(again.length === 0, `a «k», saved and opened again: still from S to E${again.length ? ` (${again.join("; ")})` : ""}`);
}

// every start and end at the tips and middles of the letter, and E halfway along stem, arm and leg
{
  const SPOTS: Vec2[] = [
    [1, 14],
    [1, 0.5],
    [7.75, 0.5],
    [7.25, 11.5],
    [1, 6],
  ];
  const MIDS: Vec2[] = [
    [1, 3], // halfway down the lower stem
    [1, 10.5], // halfway up the upper stem
    [5.3, 9.6], // halfway along the arm
    [7.4, 3.5], // halfway down the leg
    [6.6, 2], // lower on the leg
  ];
  const bad: string[] = [];
  for (const a of [...SPOTS, ...MIDS])
    for (const b of [...SPOTS, ...MIDS]) {
      if (len(a, b) < 1) continue;
      start([shape("k", [K_OUT])]);
      runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], start: a, end: b });
      const wrong = exact(a, b);
      if (wrong.length) bad.push(`${r(a)}→${r(b)}: ${wrong.join("; ")}`);
    }
  check(bad.length === 0, `a «k», every start and end (tips, middles, halfway along stem, arm and leg): from S to E, no jump, no trim, no link over a sewn satin, one object${bad.length ? ` (${bad.length}: ${bad.slice(0, 4).join(" | ")})` : ""}`);
}

// the corner groups: Mitred, Capped, Overlap, with E on a testata and halfway along an arm
const f = (p: Vec2): Vec2 => [p[0] * 1.37 + 3.1234567, p[1] * 1.37 + 7.654321];
const zSatin = (thread = "T1"): DesignObject => ({
  id: "Z",
  name: "Z",
  thread,
  visible: true,
  locked: false,
  paths: [{ closed: false, nodes: ([[40, 10], [10, 10], [40, 40], [10, 40]] as Vec2[]).map((p) => ({ p: f(p) })) }],
  stitch: { type: "satin", width: 4, density: 0.4, pullComp: 0, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false } as unknown as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
{
  const bad: string[] = [];
  const S = f([40, 10]);
  for (const style of ["mitred", "capped", "overlap"] as const)
    for (const [where, E] of [
      ["on the far testata", f([10, 40])],
      ["halfway along the diagonal", f([25, 25])],
      ["halfway along the top arm", f([25, 10])],
      ["halfway along the bottom arm", f([25, 40])],
    ] as [string, Vec2][]) {
      start([zSatin()]);
      s().select(["Z"]);
      chooseCorner("Z", style);
      const g = groups()[0];
      if (!g) {
        bad.push(`${style}: no group`);
        continue;
      }
      runCommand("m.split.setEnds", { group: g.id, start: S, end: E });
      const wrong = exact(S, E);
      if (wrong.length) bad.push(`${style}, E ${where}: ${wrong.join("; ")}`);
      else if (groups()[0].cuts.length !== g.cuts.length) bad.push(`${style}, E ${where}: the cut at E became a line of the group`);
    }
  check(bad.length === 0, `a corners (Mitred, Capped, Overlap), E on a testata and halfway along an arm: from S to E, no jump, no trim, one object${bad.length ? ` (${bad.join(" | ")})` : ""}`);
}

// --- b. the thread: changed on the pieces, kept by every making again ---------------
/** Pieces, links and contour of the group all in `thread`, and the shape it was made from too. */
function allIn(thread: string): string | null {
  const g = groups()[0];
  if (!g) return "no group";
  const ids = new Set([...g.pieceIds, ...g.linkIds]);
  const objs = doc().objects.filter((o) => ids.has(o.id));
  const wrong = objs.filter((o) => o.thread !== thread);
  if (wrong.length) return `${wrong.length} of ${objs.length} objects in ${wrong.map((o) => o.thread).join(",")}`;
  if (g.source.thread !== thread) return `the source in ${g.source.thread}`;
  return null;
}
const recolour = (ids: string[], thread: string) => s().commit((d) => ({ ...d, objects: d.objects.map((o) => (ids.includes(o.id) ? { ...o, thread } : o)) }));
for (const pieceOnly of [true, false])
  for (const saved of [false, true]) {
    const tag = `b (${pieceOnly ? "the satins recoloured" : "the whole group recoloured"}${saved ? ", saved and opened again after each change" : ""})`;
    const bad: string[] = [];
    const step = (what: string, act: () => void, made = true) => {
      act();
      if (saved) reopen();
      // (the colour changed by hand makes nothing again: the pieces have it, the rest follows at the next making)
      const g = groups()[0];
      const wrong = made ? allIn("T2") : g && doc().objects.some((o) => g.pieceIds.includes(o.id) && o.thread !== "T2") ? "a piece not in the new thread" : null;
      if (wrong) bad.push(`${what}: ${wrong}`);
      const one = oneObject();
      if (one) bad.push(`${what}: ${one}`);
    };
    const recolourGroup = () => {
      const g = groups()[0];
      recolour(pieceOnly ? g.pieceIds : [...g.pieceIds, ...g.linkIds], "T2");
    };
    // a corner group
    start([zSatin()]);
    s().select(["Z"]);
    chooseCorner("Z", "mitred");
    step("recoloured", recolourGroup, false);
    step("corners to Capped", () => chooseCorner(groups()[0].pieceIds[0], "capped"));
    step("corners to Overlap", () => chooseCorner(groups()[0].pieceIds[0], "overlap"));
    step("S and E moved", () => runCommand("m.split.setEnds", { group: groups()[0].id, start: f([39, 10]), end: f([25, 25]) }));
    step("overlap changed", () => runCommand("m.split.setOverlap", { group: groups()[0].id, overlap: 0.7 }));
    step("lines changed", () => {
      const g = groups()[0];
      runCommand("m.split.edit", { group: g.id, cuts: g.cuts, rungs: [...g.rungs, [f([30, 8]), f([30, 12])] as Line], laps: g.laps });
    });
    step("corners to Mitred", () => chooseCorner(groups()[0].pieceIds[0], "mitred"));
    // a «Dividi e dirigi» group with automatic ends (made again by the program after a change)
    start([shape("k", [K_OUT])]);
    runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [] });
    step("«k» recoloured (automatic ends)", recolourGroup, false);
    step("«k» S and E moved", () => runCommand("m.split.setEnds", { group: groups()[0].id, start: [0, 10], end: [7.4, 3.5] }));
    step("«k» overlap changed", () => runCommand("m.split.setOverlap", { group: groups()[0].id, overlap: 0.5 }));
    step("«k» lines changed", () => {
      const g = groups()[0];
      runCommand("m.split.edit", { group: g.id, cuts: g.cuts, rungs: [...g.rungs, [[-0.5, 12], [2.5, 12]] as Line] });
    });
    check(bad.length === 0, `${tag}: after every change pieces, links and contour keep the new colour${bad.length ? ` (${bad.join(" | ")})` : ""}`);
  }
// the most pieces' thread; on a tie, the first piece sewn's
{
  s().setDoc({ ...emptyDoc(), threads: [...THREADS, { id: "T3", name: "Verde", color: "#00cc00", brand: "", code: "" }], objects: [shape("k", [K_OUT])] });
  runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [] });
  const g = groups()[0];
  // the pieces in sewing order
  const p = doc().objects.filter((o) => g.pieceIds.includes(o.id)).map((o) => o.id);
  check(p.length === 5, `b: the «k» has five pieces (${p.length})`);
  recolour([p[1], p[2], p[4]], "T2");
  check(groupThread(doc(), groups()[0]) === "T2", "b: pieces in different threads: the group takes the most pieces' thread");
  runCommand("m.split.setOverlap", { group: g.id, overlap: 0.5 });
  check(allIn("T2") === null, "b: …and made again, every object of it in that thread");
  // (made again: new pieces, in sewing order)
  const q = doc().objects.filter((o) => groups()[0].pieceIds.includes(o.id)).map((o) => o.id);
  recolour([q[0]], "T1");
  recolour([q[1], q[3]], "T3");
  // T1: the first; T2: the third and fifth; T3: the second and fourth — a tie, and the second is sewn before the third
  check(groupThread(doc(), groups()[0]) === "T3", `b: …on a tie, the first piece sewn's (${groupThread(doc(), groups()[0])})`);
}

off();
done("module m — the group's S, E and thread");
