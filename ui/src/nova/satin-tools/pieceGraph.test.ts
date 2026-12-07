// The graph of a «Dividi e dirigi» group for module r (contract rev 1888, «Piano del modulo r:
// decisioni»; the format agreed with r, also k's): pieceGraph() on the pieces, the joints
// sequence() goes by, the parts standing apart; groupGraph() on a group in the design, with
// its start, end, contour underlay and how it is sewn today.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "./commands";
import { groupGraph } from "./group";
import { pieceGraph, sequence } from "./sequence";
import type { GroupGraph } from "./pieceGraph";
import { K_CUTS, K_OUT, shape } from "./fixtures";

const off = registerSatinToolCommands();
const s = () => useStore.getState();
const doc = () => s().doc;
const THREADS = [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }];
const groups = (d: StitchDocument = doc()): SplitGroup[] => d.nova?.splitGroups ?? [];
const near = (p: Vec2, q: Vec2, tol = 1e-9) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol;
const start = (objects: DesignObject[]) => s().setDoc({ ...emptyDoc(), threads: THREADS, objects });
function inside(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const distTo = (poly: Vec2[], q: Vec2) =>
  Math.min(
    ...poly.map((a, i) => {
      const b = poly[(i + 1) % poly.length];
      const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
      const l2 = e[0] * e[0] + e[1] * e[1];
      const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / l2));
      return Math.hypot(q[0] - a[0] - e[0] * t, q[1] - a[1] - e[1] * t);
    }),
  );

// --- the «k», start and end of the user's ---------------------------------------------
const S: Vec2 = [1, 0.5];
const E: Vec2 = [7, 0.5];
start([shape("k", [K_OUT])]);
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [], start: S, end: E });
const g = groups()[0];
const gg = groupGraph(doc(), g.id) as GroupGraph;
check(!!gg, "groupGraph: the «k» group's graph");
const satins = doc().objects.filter((o) => g.pieceIds.includes(o.id));
check(gg.pieces.map((p) => p.id).join() === satins.map((o) => o.id).join(), "the pieces: the group's satins, in the design's order");
check(
  gg.pieces.every((p, k) => {
    const o = satins[k];
    const [a, b] = p.rails!;
    const mids = a.map((q, i) => [(q[0] + b[i][0]) / 2, (q[1] + b[i][1]) / 2] as Vec2);
    const L = p.middle!.slice(1).reduce((l, q, i) => l + Math.hypot(q[0] - p.middle![i][0], q[1] - p.middle![i][1]), 0);
    return (
      p.kind === "satin" &&
      JSON.stringify(p.rails) === JSON.stringify([o.paths[0].nodes.map((n) => n.p), o.paths[1].nodes.map((n) => n.p)]) &&
      near(p.middle![0], mids[0]) &&
      near(p.middle![p.middle!.length - 1], mids[mids.length - 1]) &&
      Math.abs(L - p.length!) < 1e-9 &&
      p.outline!.length === a.length + b.length
    );
  }),
  "each piece: kind satin, its rails, its middle line from end 0 to end 1, its length, its outline",
);
const byId = new Map(gg.pieces.map((p) => [p.id, p]));
check(gg.joints.length > 0 && gg.joints.every((j) => byId.has(j.a) && byId.has(j.b) && j.a !== j.b), "the joints: between two pieces of the group");
check(
  gg.joints.every((j) => [j.a, j.b].every((id) => inside(byId.get(id)!.outline!, j.at) || distTo(byId.get(id)!.outline!, j.at) <= gg.tol)),
  "each joint's point inside both pieces (or within the tolerance)",
);
check(
  gg.joints.every((j) => j.atA >= 0 && j.atA <= byId.get(j.a)!.length! + 1e-9 && j.atB >= 0 && j.atB <= byId.get(j.b)!.length! + 1e-9),
  "atA and atB: mm along each middle line, from end 0",
);
const kinds = new Set(gg.joints.map((j) => j.kind));
check(kinds.has("end-end") && kinds.has("end-side"), `the «k»: joints end to end and an arm on the stem's side (${[...kinds].join(", ")})`);
check(gg.parts.length === 1 && gg.parts[0].join() === gg.pieces.map((p) => p.id).join(), "one part: all the pieces joined");
check(gg.tol === 0.05, "the tolerance of touching: 0.05 mm");
check(near(gg.start, S, 1e-6) && near(gg.end, E, 1e-6), "start and end: the user's");
check(!!gg.underlay && near(gg.underlay.path[0], gg.start, 1e-6), "the contour underlay apart, from the start");
check(gg.steps[0]?.kind === "run" && JSON.stringify((gg.steps[0] as { path: Vec2[] }).path) === JSON.stringify(gg.underlay!.path), "…and first in the steps");
const sewn = gg.steps.filter((x) => x.kind === "satin").map((x) => (x as { id: string }).id);
check(sewn.join() === satins.map((o) => o.id).join() && gg.steps.every((x) => x.kind !== "jump"), "the steps: every satin in the design's order, no jump in a joined shape");
check(
  gg.steps.every((x) => x.kind !== "satin" || x.reverse === !!(doc().objects.find((o) => o.id === x.id)!.stitch as { reverse?: boolean }).reverse),
  "…each satin's way as it is sewn",
);
check(JSON.stringify(groupGraph(doc(), g.id)) === JSON.stringify(gg), "the same group, the same graph");

// pieceGraph() and sequence() on the same pieces
const pieces = satins.map((o) => ({ id: o.id, rails: [o.paths[0].nodes.map((n) => n.p), o.paths[1].nodes.map((n) => n.p)] as [Vec2[], Vec2[]] }));
const pg = pieceGraph(pieces);
check(JSON.stringify(pg.joints) === JSON.stringify(gg.joints) && JSON.stringify(pg.parts) === JSON.stringify(gg.parts), "pieceGraph() on the pieces: the same joints and parts");
const steps = sequence(pieces, S, E);
check(steps.some((x) => x.kind === "satin"), "sequence() on them still works");

// --- start and end the program's --------------------------------------------------------
start([shape("k", [K_OUT])]);
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [] });
const ga = groupGraph(doc(), groups()[0].id)!;
check(!!ga.underlay && near(ga.start, ga.underlay.path[0]), "start and end of the program's: the start is where the underlay starts");
const last = doc().objects[doc().objects.length - 1];
const lastPts = last.paths[0].nodes.map((n) => n.p);
check(
  last.stitch.type === "satin" || near(ga.end, (last as { end?: Vec2 }).end ?? lastPts[lastPts.length - 1]),
  "…the end where the last object ends",
);

// --- a part standing apart: the dot of an «i» ------------------------------------------
const STEM: Vec2[] = [
  [0, 0],
  [2, 0],
  [2, 8],
  [0, 8],
];
const DOT: Vec2[] = [
  [0, 10],
  [2, 10],
  [2, 12],
  [0, 12],
];
start([shape("i", [STEM, DOT])]);
runCommand("m.split.apply", { id: "i", cuts: [], directions: [] });
const gi = groups()[0] ? groupGraph(doc(), groups()[0].id) : null;
check(!!gi && gi.pieces.length === 2 && gi.parts.length === 2 && gi.joints.length === 0, `the «i»: two parts standing apart, no joint (${gi?.parts.length} parts)`);
check(!!gi && gi.steps.some((x) => x.kind === "jump"), "…its steps jump to the dot");

// --- no group ----------------------------------------------------------------------------
check(groupGraph(doc(), "nessuno") === null, "no such group: null");
start([shape("k", [K_OUT])]);
runCommand("m.split.apply", { id: "k", cuts: K_CUTS, directions: [] });
const gb = groups()[0];
s().setDoc({ ...doc(), objects: doc().objects.filter((o) => o.id !== gb.pieceIds[1]) });
check(groupGraph(doc(), gb.id) === null, "a group no longer whole: null");

off();
done("the graph of a «Dividi e dirigi» group for module r");
