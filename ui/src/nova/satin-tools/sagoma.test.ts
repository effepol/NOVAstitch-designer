// Guides with their ends on the column's edges (decision of 06/12) and the stitches: Filum
// lengthened its guide 0.6 mm beyond the edges; the engine still reads a guide from edge to edge,
// at the same angle. The same guide from edge to edge and 0.6 mm longer at both ends gives the
// same stitches, on a satin on a path (straight and curved) and on a two-rail satin.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { defaultSatin } from "../../lib/geometry";
import { guideAcross } from "../../lib/satinGuides";
import { clipToEdges, guideOnEdges, satinEdges } from "./edges";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
type Plan = { coords: Float32Array };
type Guide = [Vec2, Vec2];

const satin = (id: string, paths: DesignObject["paths"], guides: Guide[], width = 4): DesignObject => ({
  id,
  name: id,
  thread: "T1",
  visible: true,
  locked: false,
  paths,
  stitch: { type: "satin", ...defaultSatin(), width, guides } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
const stitches = (o: DesignObject): number[] => {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#000000", brand: "", code: "" }], objects: [o] };
  return Array.from((engine.plan(JSON.stringify(d)) as Plan).coords);
};
/** The guide lengthened by `by` mm at both ends, along itself (as Filum's 0.6 mm). */
const longer = (g: Guide, by: number): Guide => {
  const l = Math.hypot(g[1][0] - g[0][0], g[1][1] - g[0][1]);
  const u: Vec2 = [(g[1][0] - g[0][0]) / l, (g[1][1] - g[0][1]) / l];
  return [
    [g[0][0] - u[0] * by, g[0][1] - u[1] * by],
    [g[1][0] + u[0] * by, g[1][1] + u[1] * by],
  ];
};
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

const line = (pts: Vec2[]) => ({ closed: false, nodes: pts.map((p) => ({ p })) });
const arc = (c: Vec2, r: number, a0: number, a1: number, n: number): Vec2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as Vec2;
  });

const cases: { name: string; paths: DesignObject["paths"]; at: Vec2[]; slant?: Guide[] }[] = [
  // across a straight column the guides are square to it: two slanting ones drawn too, so the stitches turn
  { name: "a straight satin on a path", paths: [line([[0, 0], [10, 0], [20, 0], [30, 0]])], at: [[10, 0], [21, 0.5]], slant: [[[3, -3], [7, 3]], [[25, -3], [23, 3]]] },
  { name: "a curved satin on a path", paths: [line(arc([0, 0], 20, 180, 360, 24))], at: [[-14.14, -14.14], [0, -20], [17, -10.5]] },
  { name: "a two-rail satin", paths: [line([[0, 0], [15, 1], [30, 0]]), line([[0, 5], [15, 6.5], [30, 5]])], at: [[8, 3], [22, 3]] },
];
for (const c of cases) {
  const o = satin("S", c.paths, []);
  const edges = satinEdges(o)!;
  // Filum's guides across the column there (0.6 mm beyond the edges), and the same from edge to edge
  const filum = c.at.map((p) => guideAcross(o, p)!);
  const slant = (c.slant ?? []).map((g) => clipToEdges(edges, g[0], g[1])!);
  filum.push(...slant.map((g) => longer(g, 0.6)));
  const onEdges = filum.map((g) => clipToEdges(edges, g[0], g[1])!);
  check(onEdges.every((g) => !!g && guideOnEdges(edges, g)), `${c.name}: the guides from edge to edge keep the rule`);
  const plain = stitches(o);
  const a = stitches(satin("S", c.paths, onEdges));
  const b = stitches(satin("S", c.paths, onEdges.map((g) => longer(g, 0.6))));
  const f = stitches(satin("S", c.paths, filum));
  check(a.length > 0 && !same(a, plain), `${c.name}: the engine reads the guides from edge to edge (the stitches turn: ${a.length / 2} points)`);
  check(same(a, b), `${c.name}: from edge to edge, or 0.6 mm longer at both ends: the same stitches`);
  check(same(a, f), `${c.name}: the same stitches as Filum's guide across the column`);
}
done("guides with their ends on the column's edges: the same stitches");
