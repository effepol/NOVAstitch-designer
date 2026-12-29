// NOVAstitch (module m, B115 / B138: the human decision-maker's yes to the sketch): the pen's column.
//   pe.1 the width at each node, passing smoothly between two nodes
//   pe.2 a flat end is cut square on the node; a round end closes round it, half a width beyond
//   pe.3 a sharp corner meets in a point outside; a round one goes round the node; inside, never a loop
//   pe.4 where the line bends tighter than half its width: told at that node, the column not changed
//   pe.5 a rung at each node, each crossing both rails once
import { check, done } from "../core/testkit";
import type { SubPath, Vec2 } from "../../types";
import { penColumn, penPaths, type PenShape } from "./pen";
import { shapeProblems } from "../../lib/shapeCheck";
import { defaultStitch } from "../../lib/geometry";
import { t } from "../core/i18n";
import { emptyDoc } from "../font-creator/recipe/emptyDoc";
import { readProject } from "../format/read";
import { nsdBytes } from "../format/serialize";
import { penChanged, penRecordOf, penShapeOf, PEN_KEY, withPenRecord } from "./penRecord";

const line = (pts: Vec2[]): SubPath => ({ closed: false, nodes: pts.map((p) => ({ p })) });
const gap = (c: { rails: [Vec2[], Vec2[]] }, x: number) => {
  // the column's width across x (both rails at that x)
  const at = (r: Vec2[]) => {
    for (let i = 0; i + 1 < r.length; i++) {
      const [a, b] = [r[i], r[i + 1]];
      if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
    }
    return NaN;
  };
  return Math.abs(at(c.rails[0]) - at(c.rails[1]));
};
const selfCrossings = (r: Vec2[]) => {
  let n = 0;
  const cr = (a: Vec2, b: Vec2, c: Vec2, d: Vec2) => {
    const o = (p: Vec2, q: Vec2, s: Vec2) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  };
  for (let i = 0; i + 1 < r.length; i++) for (let j = i + 2; j + 1 < r.length; j++) if (cr(r[i], r[i + 1], r[j], r[j + 1])) n++;
  return n;
};

// pe.1, pe.2: a straight line 0 → 20 mm, widths 2 / 4 / 2
const straight: PenShape = { line: line([[0, 0], [10, 0], [20, 0]]), widths: [2, 4, 2], start: "flat", end: "flat" };
const c = penColumn(straight)!;
const w = [1, 5, 10, 15, 19].map((x) => gap(c, x));
check(Math.abs(gap(c, 10) - 4) < 0.05 && Math.abs(gap(c, 0.01) - 2) < 0.1 && Math.abs(gap(c, 5) - 3) < 0.1 && w[0] < w[1] && w[1] < w[2] && w[2] > w[3] && w[3] > w[4], `pe.1 the widths at the nodes, smooth between (${w.map((x) => x.toFixed(2)).join(" ")})`);
const xs = (k: 0 | 1) => c.rails[k].map((p) => p[0]);
check(Math.min(...xs(0), ...xs(1)) > -1e-6 && Math.max(...xs(0), ...xs(1)) < 20 + 1e-6, "pe.2 flat ends: cut square on the first and the last node");
const round = penColumn({ ...straight, start: "round", end: "round" })!;
const rx = [...round.rails[0], ...round.rails[1]].map((p) => p[0]);
check(Math.min(...rx) < -0.9 && Math.min(...rx) > -1.01 && Math.max(...rx) > 20.9 && Math.max(...rx) < 21.01, `pe.2 round ends: half a width beyond (${Math.min(...rx).toFixed(2)}, ${Math.max(...rx).toFixed(2)})`);

// pe.3: an L, 3 mm wide
const L: PenShape = { line: line([[0, 0], [10, 0], [10, 10]]), widths: [3, 3, 3], start: "flat", end: "flat" };
const sharp = penColumn({ ...L, sharp: [1] })!, soft = penColumn(L)!;
// how far the outside reaches from the node, towards the outer corner (11.5, -1.5)
const far = (col: typeof sharp) => Math.max(...[...col.rails[0], ...col.rails[1]].map((p) => ((p[0] - 10) - p[1]) / Math.SQRT2));
check(Math.abs(far(sharp) - 1.5 * Math.SQRT2) < 0.05 && Math.abs(far(soft) - 1.5) < 0.05, `pe.3 the corner outside: a point (${far(sharp).toFixed(2)} mm) or round (${far(soft).toFixed(2)} mm)`);
check([sharp, soft].every((col) => col.rails.every((r) => selfCrossings(r) === 0)), "pe.3 inside: no loop, the sides cut where they cross");

// pe.4: a bend of radius about 1 mm with a 3 mm width (half 1.5)
// down, a half circle of radius about 1 mm round the bottom, up again
const u: SubPath = { closed: false, nodes: [{ p: [1, -5] }, { p: [1, 0], o: [1, 1.333] }, { p: [-1, 0], i: [-1, 1.333] }, { p: [-1, -5] }] };
const bend = penColumn({ line: u, widths: [3, 3, 3, 3], start: "flat", end: "flat" })!;
const easy = penColumn({ line: u, widths: [1.5, 1.5, 1.5, 1.5], start: "flat", end: "flat" })!;
check(bend.tight.length > 0 && bend.tight.every((x) => x.radius < 1.5 && x.half === 1.5) && easy.tight.length === 0, `pe.4 tighter than half the width: told (${bend.tight.map((x) => `${x.node}:${x.radius.toFixed(2)}`).join(" ")}), not at 1.5 mm`);

// pe.5: and the program's own check of the rungs finds none off (a rung through a point of a rail does not count
// as crossing it): the straight ones, and an «S» with round start, square end and widths changing
const S: PenShape = {
  line: { closed: false, nodes: [{ p: [12, -12] }, { p: [0, -18], i: [6, -18], o: [-6, -18] }, { p: [-10, -10], i: [-10, -15], o: [-10, -5] }, { p: [0, 0], i: [-6, -5], o: [6, 5] }, { p: [10, 10], i: [10, 5], o: [10, 15] }, { p: [0, 18], i: [6, 18], o: [-6, 18] }, { p: [-12, 12] }] },
  widths: [0.6, 2.4, 3.2, 3.6, 3.2, 2.4, 0.6],
  start: "round",
  end: "flat",
};
const offRungs = [straight, { ...straight, start: "round" as const, end: "round" as const }, S].map((sh) => {
  const out = penPaths(sh)!;
  return shapeProblems({ id: "p", name: "p", paths: out.paths, stitch: { ...defaultStitch("satin"), width: out.width } } as never).filter((x) => x.title === t("filum.messaggi.rung_misses_a_rail")).length;
});
check(offRungs.every((n) => n === 0), `pe.5 the program's check: no rung off a rail (${offRungs.join(", ")})`);
check(c.rungs.length === 3 && round.rungs.length === 5 && sharp.rungs.length >= 2, `pe.5 a rung at each node, two more on round ends (${c.rungs.length}, ${round.rungs.length}, ${sharp.rungs.length})`);
// pe.6 (B145): saved in nova.ext and opened again, the same line, widths and ends; another program's key in nova.ext
// (here on the pen's column and on another object) comes out as it went in
{
  const out = penPaths(S)!;
  const col = withPenRecord({ id: "pen", name: "Penna", paths: out.paths, stitch: { ...defaultStitch("satin"), width: out.width }, nova: { ext: { "org.example.other": { a: [1, 2] } } } } as never, S);
  const other = { id: "o", name: "o", paths: [line([[0, 0], [5, 0]])], stitch: defaultStitch("running"), nova: { ext: { "org.example.other": "x" } } } as never;
  const doc = { ...emptyDoc(), objects: [col, other] };
  const back = readProject("penna.nsd", nsdBytes(doc)).doc;
  const [c2, o2] = back.objects;
  const r = penRecordOf(c2);
  const sh = r && penShapeOf(r);
  const same = !!sh && JSON.stringify(sh.line.nodes) === JSON.stringify(S.line.nodes) && JSON.stringify(sh.widths) === JSON.stringify(S.widths) && sh.start === S.start && sh.end === S.end;
  check(same && !penChanged(c2, r!), "pe.6 saved and opened again: the same line, widths and ends; not changed by another tool");
  // a line whose print, rounded once by the file and once by the print, fell the other way (before the fix: changed)
  const L: PenShape = {
    line: { closed: false, nodes: [{ p: [1.8151268664817914, 5.674489918944654] }, { p: [8.576033851400034, 0.8018809607261238] }, { p: [16.606653461980937, 4.049471027240842] }] },
    widths: [1.729777418416821, 2.369071331512682, 3.981868733643493],
    start: "round",
    end: "flat",
  };
  const lo = penPaths(L)!;
  const l2 = readProject("l.nsd", nsdBytes({ ...emptyDoc(), objects: [withPenRecord({ id: "l", name: "l", paths: lo.paths, stitch: { ...defaultStitch("satin"), width: lo.width } } as never, L)] })).doc.objects[0];
  check(!penChanged(l2, penRecordOf(l2)!), "pe.6 a line the file rounds near a micron's half: not changed after saving");
  check(
    JSON.stringify(c2.nova?.ext?.["org.example.other"]) === JSON.stringify({ a: [1, 2] }) && o2.nova?.ext?.["org.example.other"] === "x" && Object.keys(c2.nova!.ext!).sort().join() === ["org.example.other", PEN_KEY].sort().join(),
    "pe.6 an unknown key in nova.ext comes out as it went in",
  );
}
check(penColumn({ ...straight, widths: [2, 0, 2] }) === null && penColumn({ ...straight, widths: [2, 2] }) === null, "pe.0 a width not above zero, or not one per node: no column");
done("La penna: la colonna (B115)");
