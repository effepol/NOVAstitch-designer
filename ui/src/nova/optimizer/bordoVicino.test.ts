// Module r (board B174, rev 2709): the outline looked at by groups of sides gives the answers of looking at every side in
// order, to the last bit: on outlines of few and of many sides, with holes, with sides of no length, with points on the
// outline, on its corners, as near to two sides, level with its points; and in much less time.
import { check, done } from "../core/testkit";
import type { Vec2 } from "../../types";
import { boxAround, cellsOf, insideRings, nearRing, ringNear } from "./bordoVicino";

// every side in order, as it was
const inside = (q: Vec2, poly: Vec2[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > q[1] !== yj > q[1] && q[0] < ((xj - xi) * (q[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const insideAll = (q: Vec2, rings: Vec2[][]) => rings.reduce((c, r) => c !== inside(q, r), false);
function nearAll(q: Vec2, rings: Vec2[][]): { d: number; p: Vec2; n: Vec2 } {
  let best = { d: Infinity, p: q, n: [0, 0] as Vec2 };
  for (const r of rings)
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
      if (!l) continue;
      const u = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l));
      const p: Vec2 = [a[0] + u * dx, a[1] + u * dy], dd = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (dd < best.d) {
        const L = Math.sqrt(l), n: Vec2 = [-dy / L, dx / L];
        const t: Vec2 = [(a[0] + b[0]) / 2 + n[0] * 0.01, (a[1] + b[1]) / 2 + n[1] * 0.01];
        best = { d: dd, p, n: insideAll(t, rings) ? n : [-n[0], -n[1]] };
      }
    }
  return best;
}

function nearRingAll(q: Vec2, poly: Vec2[], m: number): boolean {
  for (let i = 0; i < poly.length; i++) {
    const p0 = poly[i], p1 = poly[(i + 1) % poly.length], dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = dx * dx + dy * dy;
    const u = l ? Math.max(0, Math.min(1, ((q[0] - p0[0]) * dx + (q[1] - p0[1]) * dy) / l)) : 0;
    if (Math.hypot(q[0] - p0[0] - u * dx, q[1] - p0[1] - u * dy) <= m) return true;
  }
  return false;
}

let seed = 7;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const round = (n: number, r: number, wave: number, c: Vec2 = [0, 0], turn = 0): Vec2[] => Array.from({ length: n }, (_, k): Vec2 => { const a = (2 * Math.PI * k) / n + turn, q = r + wave * Math.sin(9 * a); return [c[0] + q * Math.cos(a), c[1] + q * Math.sin(a)]; });
const square: Vec2[] = [[-20, -20], [20, -20], [20, 20], [-20, 20]];
const shapes: [string, Vec2[][]][] = [
  ["a square", [square]],
  ["a square with a square hole", [square, [[-5, -5], [5, -5], [5, 5], [-5, 5]]]],
  ["a square, sides of no length", [square.flatMap((p) => [p, [...p] as Vec2, p])]],
  ["a circle of 800 sides", [round(800, 20, 0)]],
  ["a wavy outline of 601 sides with two holes", [round(601, 20, 3), round(97, 4, 0.5, [8, 0]), round(33, 4, 0, [-8, 0], 0.3)]],
  ["a scribble that crosses itself", [Array.from({ length: 300 }, (): Vec2 => [40 * rnd() - 20, 40 * rnd() - 20])]],
  ["a grid of steps", [[...Array.from({ length: 80 }, (_, k): Vec2 => [(k >> 1) - 20, ((k + 1) >> 1) % 2 ? 5 : -5]), [20, -20], [-20, -20]]]],
  ["no outline", []],
];
const same = (a: number, b: number) => Object.is(a, b);
for (const [name, rings] of shapes) {
  const pts: Vec2[] = Array.from({ length: 300 }, (): Vec2 => [60 * rnd() - 30, 60 * rnd() - 30]);
  for (let x = -21; x <= 21; x += 3) for (let y = -21; y <= 21; y += 3) pts.push([x, y]); // the middle of a square, its diagonals, level with its corners
  for (const r of rings) for (let i = 0; i < r.length; i += 1 + (r.length >> 6)) { const a = r[i], b = r[(i + 1) % r.length]; pts.push(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
  let wrong = 0;
  for (const q of pts) {
    const a = nearAll(q, rings), b = ringNear(q, rings);
    if (!same(a.d, b.d) || !same(a.p[0], b.p[0]) || !same(a.p[1], b.p[1]) || !same(a.n[0], b.n[0]) || !same(a.n[1], b.n[1]) || insideAll(q, rings) !== insideRings(q, rings) || rings.some((r) => [0, 0.05, 1].some((m) => nearRingAll(q, r, m) !== nearRing(q, r, m)))) wrong++;
  }
  check(wrong === 0, `bv.1 ${name}: ${pts.length} points, ${wrong} answers different`);
}

{
  const rings = [round(1200, 20, 3)], pts = Array.from({ length: 200 }, (): Vec2 => [60 * rnd() - 30, 60 * rnd() - 30]);
  const time = (f: (q: Vec2, r: Vec2[][]) => unknown) => { const t = performance.now(); for (const q of pts) f(q, rings); return performance.now() - t; };
  const all = Math.min(time(nearAll), time(nearAll)), groups = Math.min(time(ringNear), time(ringNear));
  check(groups * 4 < all, `bv.2 1,200 sides, 200 points: ${all.toFixed(0)} ms every side, ${groups.toFixed(1)} ms by groups`);
}

// things by the squares they meet: the ones that say yes are the same as asking them all, small and wide, on the squares' own lines
{
  const things = Array.from({ length: 200 }, (_, k) => { const a: Vec2 = [Math.round(80 * rnd() - 40) / 2, Math.round(80 * rnd() - 40) / 2], r = k % 20 ? 3 : 60; return { bb: boxAround([a, [a[0] + r * rnd(), a[1] - r * rnd()]], k % 3 ? 0.1 : 0) }; });
  const has = (q: Vec2, t: (typeof things)[number]) => q[0] >= t.bb[0] && q[0] <= t.bb[2] && q[1] >= t.bb[1] && q[1] <= t.bb[3];
  const near = cellsOf(things), pts: Vec2[] = [...Array.from({ length: 4000 }, (): Vec2 => [100 * rnd() - 50, 100 * rnd() - 50]), ...things.flatMap((t): Vec2[] => [[t.bb[0], t.bb[1]], [t.bb[2], t.bb[3]], [t.bb[0], t.bb[3]]])];
  const wrong = pts.filter((q) => things.some((t) => has(q, t)) !== near(q, (t) => has(q, t))).length;
  const alone = pts.filter((q, i) => { const t = things[i % things.length]; return has(q, t) !== near(q, (x) => x === t && has(q, x)); }).length;
  check(wrong === 0 && alone === 0, `bv.3 200 things by squares, ${pts.length} points: ${wrong} and ${alone} answers different`);
}

done("bordoVicino");
