// Module r: the pieces from module m's graph (a «Dividi e dirigi» group, satin-tools/pieceGraph.ts).
// On the «k» of m's tests: every satin of the group is a piece, the contour underlay is a fixed run sewn
// first, the route sews each piece once and is no worse than how the group is sewn today (the same
// measure for both), and the same group gives the same route twice.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup } from "../../types";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { groupGraph } from "../satin-tools/group";
import { K_CUTS, K_OUT, shape } from "../satin-tools/fixtures";
import { bestRoute, groupModel, piecesOf, todayOf, UNDERLAY } from "./input";
import { measure } from "./measure";
import { compare, optimizeModel } from "./order";

const off = registerSatinToolCommands();
const s = () => useStore.getState();
const THREADS = [
  { id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" },
];
s().setDoc({
  ...emptyDoc(),
  threads: THREADS,
  objects: [shape("k", [K_OUT]) as DesignObject],
});
runCommand("m.split.apply", {
  id: "k",
  cuts: K_CUTS,
  directions: [],
  start: [1, 0.5],
  end: [7, 0.5],
});
const g = (s().doc.nova?.splitGroups ?? [])[0] as SplitGroup;
const gg = groupGraph(s().doc, g.id)!;
check(!!gg, "the «k» group's graph from module m");

const m = groupModel(g.id, gg, "T1");
const satins = m.pieces.filter((p) => p.kind === "satin").map((p) => p.id);
check(
  satins.join() ===
    g.pieceIds.filter((id) => gg.pieces.some((p) => p.id === id)).join() &&
    m.left.length === 0,
  `every satin of the group is a piece (${satins.length})`,
);
check(
  !!gg.underlay ===
    m.pieces.some(
      (p) => p.id === UNDERLAY(g.id) && p.fixed && p.kind === "run",
    ),
  "the contour underlay: a fixed run",
);
check(
  m.pieces[0].id === (gg.underlay ? UNDERLAY(g.id) : satins[0]),
  "the underlay first",
);
check(
  piecesOf(
    {
      pieces: [{ id: "x", kind: "other" }],
      joints: [],
      parts: [["x"]],
      tol: 0.05,
    },
    "T1",
  ).left.join() === "x",
  "a piece with no usable shape is left out, and listed",
);

const r = optimizeModel(m);
const sewn = r.steps.flatMap((x) => (x.kind === "sew" ? [x.piece] : []));
check(
  sewn.length === m.pieces.length && new Set(sewn).size === m.pieces.length,
  `each piece sewn once (${sewn.length} of ${m.pieces.length})`,
);
if (gg.underlay)
  check(sewn[0] === UNDERLAY(g.id), "the underlay is still sewn first");

const today = todayOf(g.id, gg, m);
const before = measure(m, today);
const found = measure(m, r.steps);
const fmt = (x: {
  trims: number;
  jumps: number;
  sight: number;
  travel: number;
}) =>
  `${x.trims} trims, ${x.jumps} jumps, ${x.sight.toFixed(1)} mm in sight, ${x.travel.toFixed(1)} mm travel`;
check(
  found.trims === 0 && found.jumps === 0,
  `the route: no trim and no jump inside the group (${fmt(found)})`,
);
check(
  before.trims === 0 &&
    JSON.stringify(
      today
        .filter((x) => x.kind === "sew")
        .map((x) => x.kind === "sew" && x.piece),
    ) ===
      JSON.stringify([
        ...(gg.underlay ? [UNDERLAY(g.id)] : []),
        ...gg.steps.flatMap((x) => (x.kind === "satin" ? [x.id] : [])),
      ]),
  `today's sewing, from m's steps (${fmt(before)})`,
);
const best = bestRoute(m, today);
check(
  compare(best.cost, before) <= 0 && compare(best.cost, found) <= 0,
  `never worse than today: today ${fmt(before)}; route ${fmt(found)}; chosen ${fmt(best.cost)}${best.kept ? " (today's kept)" : ""}`,
);
check(
  best.kept === compare(before, found) <= 0,
  "today's sewing is kept exactly when it measures as well or better",
);
check(bestRoute(m, null).kept === false, "nothing to compare with: the route");
check(
  JSON.stringify(
    optimizeModel(groupModel(g.id, groupGraph(s().doc, g.id)!, "T1")).steps,
  ) === JSON.stringify(r.steps),
  "the same group: the same route",
);

off();
done("r input m");
