// Satin rails (npm run test:match): the UI picks the same rails as the
// engine and Ink/Stitch — a rung crosses two paths, a rail one (with one rung).

import { defaultStitch, railsAgainst, satinOutline, satinRailIndices } from "./geometry";
import { autoSatin } from "./autoSatin";
import type { DesignObject, SubPath, Vec2 } from "../types";

let failed = 0;
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) failed++;
};
const line = (a: Vec2, b: Vec2): SubPath => ({ closed: false, nodes: [{ p: a }, { p: b }] });

// Barstitch's "t" crossbar: short rails, a longer rung (listed first here)
const bar = [line([9.55, 15], [9.55, 21.88]), line([11.88, 16.4], [7.37, 16.35]), line([11.88, 20.37], [7.48, 20.37])];
check(satinRailIndices(bar)?.join() === "1,2", "a rung longer than the rails stays a rung");
// "#": two rails, two rungs → the longest
const hash = [line([5, -1], [5, 5]), line([0, 0], [20, 0]), line([15, -1], [15, 5]), line([0, 4], [20, 4])];
check(satinRailIndices(hash)?.join() === "1,3", "a # takes the longest as rails");
// many rungs: the rails cross more than two paths
const ladder = [line([0, 0], [10, 0]), line([2, -1], [2, 3]), line([0, 2], [10, 2]), line([5, -1], [5, 3]), line([8, -1], [8, 3])];
check(satinRailIndices(ladder)?.join() === "0,2", "a ladder's rails cross every rung");
// NOVAstitch (module 0, B136): a font's "J": the rung joins the rails' feet, 0.0007 mm short of the first
const [ja, jb, jr] = [line([5, 0], [0, 17]), line([9.1, 0], [3.5, 17.1]), line([3.5, 17.1], [0.0007, 17.0001])];
check(satinRailIndices([ja, jb, jr])?.join() === "0,1", "a rung a rounding short of a rail stays a rung");
check(satinRailIndices([jr, ja, jb])?.join() === "1,2", "whatever the order of the paths");
check(satinRailIndices([line([0, 0], [1, 0]), line([0, 1], [1, 1])])?.join() === "0,1", "two paths are the rails");
check(satinRailIndices([line([0, 0], [1, 0])]) === null, "one path: a centre line, no rails");

// NOVAstitch (module r): a column that comes back near where it began, as the bowl of a «P»: its rails run the same way,
// though their ends are nearer crossed. The outline on the canvas is the column, and the automatic route's middle line
// stays in it (before: both went across its hole)
const poly = (q: Vec2[]): SubPath => ({ closed: false, nodes: q.map((p) => ({ p })) });
const out: Vec2[] = [[1, 0], [12, 0], [12, -12], [0, -12], [0, -2.7]], inn: Vec2[] = [[1, -2.2], [9.8, -2.2], [9.8, -9.8], [2.6, -9.8], [2.6, -2.7]];
const area = (r: Vec2[]) => Math.abs(r.reduce((t, p, i) => t + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) / 2);
const inHole = (q: Vec2) => q[0] > 3 && q[0] < 9.4 && q[1] < -2.6 && q[1] > -9.4;
const drawn: Vec2[] = [];
(globalThis as { Path2D?: unknown }).Path2D = class { moveTo(x: number, y: number) { drawn.push([x, y]); } lineTo(x: number, y: number) { drawn.push([x, y]); } closePath() {} };
for (const second of [inn, [...inn].reverse()]) {
  const o = { id: "p", name: "p", thread: "k", visible: true, locked: false, paths: [poly(out), poly(second)], stitch: defaultStitch("satin") } as unknown as DesignObject;
  drawn.length = 0;
  satinOutline(o);
  const whole = area([...out, ...[...inn].reverse()]);
  check(Math.abs(area(drawn) - whole) < 0.01, `a bowl's outline is its column: ${area(drawn).toFixed(1)} mm² of ${whole.toFixed(1)}`);
  const line = (autoSatin([o], {}) ?? []).filter((x) => x.stitch.type === "running").flatMap((x) => x.paths.flatMap((q) => q.nodes.map((n) => n.p)));
check(line.length > 1 && !line.some(inHole), `and its automatic route's travel stays in it (${line.length} points, ${line.filter(inHole).length} in the hole)`);
}
check(railsAgainst([[0, 0], [9, 0]], [[0, 2], [9, 2]], "second") && !railsAgainst([[0, 0], [9, 0]], [[9, 2], [0, 2]], "none"), "a direction set by the satin itself holds");

if (failed) throw new Error(`${failed} satin rail check(s) failed`);
