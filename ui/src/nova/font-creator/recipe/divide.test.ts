// Module u (board U31, U34): a letter sewn in one go by dividing its columns (divide.ts). Letters made up here, and some
// of a bundled font on the real engine.
//   u.80 a column alone: whole, no cut, no span; the other way round too
//   u.81 a bar and a stem: the stretches touch at the very same point, cover each column once, come in sewing order
//   u.82 who lies on top in the drawing stays on top; the runs join the pieces; no route rather than a wrong one
//   u.83 a middle piece under both its neighbours, that stay on top; the second choice, and the route says so
//   u.84 a serif is sewn in two halves, one after the other, and that is no cut more than whole
//   u.85 an end left on top stops at the edge of the column it lies on, and goes in by two pairs
//   u.86 the tries: too few, no route and «not complete»; the same answer twice; the columns not touched
//   u.87 no route: a letter in two pieces, a place off the letter, a column that is not one
//   u.90 a short piece drawn on top of a wide column is never hidden by it
//   u.92 a piece inside another one is never shortened past itself
//   u.91 a letter prepared once: any pair of ends, in any order, the answer of `divideLetter`, tries and all
//   u.93 an arm that ends edge to edge on a stem over 5 mm wide, its stitches straight or slanted: there is a route, in the drawing's order
//   u.96 while the user writes: the same route where the drawing's order gives one, none where only the second choice does
//   u.97 what lies under another goes first only where it is covered: the letter may end in the rest
//   u.98 a dot is sewn from the body and back, by the nearest points
//   u.95 a stem too thin for a run 0.15 mm from its edges: the route goes 0.10 mm from them
//   u.94 a slanted column that leans on another at its end is not shortened where nothing else covers it
//   u.88 a column that closes on itself: `at` tells which of the two times a point is meant
//   u.89 on the engine: one trim, no thread in sight, no hole along a column that was cut

import { check, done } from "../../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadFont, type EmbroideryFont } from "../../../lib/fonts";
import { emptyDoc } from "../../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { groupMeasure } from "../../optimizer/gruppo";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { rails } from "../../optimizer/postman";
import { planWith } from "../../optimizer/stradaAEngine";
import { satin, wireAppEngine } from "../fontkit";
import { DIVIDE_LIVE, divideLetter, prepareLetter, type DivideColumn, type DividedRoute } from "./divide";
import { OUR, serveOurFonts } from "../ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };
const f0 = g.fetch;
g.fetch = async (u: string) => (u.startsWith("/embroidery-fonts/") ? new Response(readFileSync(path.join(process.cwd(), "public", u))) : f0(u));
serveOurFonts();

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 400)} instead of ${b?.slice(0, 400)}`);
};
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const at = (a: Vec2, b: Vec2, t: number): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** A straight column `w` wide, its points 0.5 mm apart; `cap`: how its ends lie, the way across by default. */
function col(id: string, a: Vec2, b: Vec2, w: number, cap?: Vec2): DivideColumn {
  const l = dist(a, b), n = Math.ceil(l / 0.5), x: Vec2 = cap ?? [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  const side = (s: number) => Array.from({ length: n + 1 }, (_, i): Vec2 => at([a[0] + (x[0] * w * s) / 2, a[1] + (x[1] * w * s) / 2], [b[0] + (x[0] * w * s) / 2, b[1] + (x[1] * w * s) / 2], i / n));
  return { id, left: side(1), right: side(-1) };
}
const mids = (c: DivideColumn) => c.left.map((p, i) => at(p, c.right[i], 0.5));
const ends = (c: DivideColumn): [Vec2, Vec2] => [mids(c)[0], mids(c)[c.left.length - 1]];

/** How far along a straight column a point is, 0–1. */
const place = (c: DivideColumn, q: Vec2) => {
  const [a, b] = ends(c);
  return ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / dist(a, b) ** 2;
};
/** The stretches of each straight column, whole ones too: they start at one end and stop at the other, with no hole. */
function tiles(cols: DivideColumn[], r: DividedRoute): boolean {
  return cols.every((c) => {
    const st = r.steps.map((s, i) => ({ s, i })).filter(({ s }) => s.object === c.id);
    const spans = st.map(({ s, i }) => {
      const p = s.span ? [s.span.from, s.span.to] : dist(s.start, ends(c)[0]) < dist(s.end, ends(c)[0]) ? ends(c) : [...ends(c)].reverse();
      const t = p.map((q) => place(c, q)), top = (e: string) => r.joints.some((j) => j.step === i && j.end === e && j.pairs === 2);
      // an end left on top stops short of the column's own: counted as there
      return ([[t[0], top("from")], [t[1], top("to")]] as [number, boolean][]).map(([v, short]) => (short ? Math.round(v) : v)).sort((x, y) => x - y);
    });
    spans.sort((x, y) => x[0] - y[0]);
    // the very same number where two stretches touch
    return Math.abs(spans[0][0]) < 1e-9 && Math.abs(spans[spans.length - 1][1] - 1) < 1e-9 && spans.every((x, i) => !i || x[0] === spans[i - 1][1]);
  });
}

/** The largest part (mm²) that a stretch of `under` hides of a stretch of `over` sewn before it: upright and level columns. */
function hidden(cols: DivideColumn[], r: DividedRoute, under: string, over: string): number {
  const box = (s: DividedRoute["steps"][number]) => {
    const c = cols.find((x) => x.id === s.object)!, [a, b] = s.span ? [s.span.from, s.span.to] : ends(c), h = dist(c.left[0], c.right[0]) / 2, level = Math.abs(a[1] - b[1]) < 1e-6;
    return [Math.min(a[0], b[0]) - (level ? 0 : h), Math.min(a[1], b[1]) - (level ? h : 0), Math.max(a[0], b[0]) + (level ? 0 : h), Math.max(a[1], b[1]) + (level ? h : 0)];
  };
  return Math.max(0, ...r.steps.flatMap((s, i) => (s.object !== under ? [] : r.steps.slice(0, i).filter((o) => o.object === over).map((o) => {
    const [p, q] = [box(s), box(o)];
    return Math.max(0, Math.min(p[2], q[2]) - Math.max(p[0], q[0])) * Math.max(0, Math.min(p[3], q[3]) - Math.max(p[1], q[1]));
  }))));
}

(async () => {
  // u.80
  const one = [col("a", [0, 0], [0, -20], 3)];
  const up = divideLetter(one, [0, 0], [0, -20]), down = divideLetter(one, [0, -20], [0, 0]);
  same("u.80 up: one step, whole", [up.route?.steps.map((s) => [s.object, s.start, s.end, s.via, s.span]), up.route?.cuts, up.complete], [[["a", [0, 0], [0, -20], undefined, undefined]], 0, true]);
  same("u.80 down: the other way", down.route?.steps.map((s) => [s.start, s.end]), [[[0, -20], [0, 0]]]);
  const same2 = divideLetter(one, [0, 0], [0, 0]).route!;
  same("u.80 back to where it began: a run under it, then the column", [same2.steps.length, same2.steps[0].via?.length ? "run" : "", same2.steps[0].end], [1, "run", [0, 0]]);

  // u.81: the bar drawn first, the stem over it in the middle
  const tee = [col("bar", [-8, -20], [8, -20], 3), col("stem", [0, 0], [0, -21], 3)];
  const t = divideLetter(tee, [0, 0], [0, 0]).route!;
  same("u.81 from the foot and back: every piece once", tiles(tee, t), true);
  same("u.81 the bar before the stem that lies on it", [t.steps.map((s) => s.object), t.turned], [["bar", "bar", "stem"], []]);
  same("u.81 one cut, the bar's, at the same point", [t.cuts, JSON.stringify(t.steps[0].span?.to) === JSON.stringify(t.steps[1].span?.to)], [1, true]);
  same("u.81 the half sewn first goes a pair further", t.joints.filter((j) => j.pairs === 1), [{ step: 0, end: "to", pairs: 1 }]);
  const across = divideLetter(tee, [-8, -20], [8, -20]);
  same("u.81 from one arm to the other: the bar ends beside the stem, not over it", [!!across.route && tiles(tee, across.route), across.route?.turned, hidden(tee, across.route!, "bar", "stem") < 0.1], [true, [], true]);

  // u.82: a cross, one arm over the other; each run starts where the needle is and ends where the next piece begins
  const plus = [col("low", [-8, 0], [8, 0], 3), col("high", [0, 8], [0, -8], 3)];
  const cross = divideLetter(plus, [0, 8], [0, -8]).route!;
  same("u.82 the lower one, in two, then the upper one", [cross.steps.map((s) => s.object), tiles(plus, cross), cross.on, cross.turned], [["low", "low", "high"], true, 0, []]);
  check(cross.steps.every((s, i) => dist(s.via ? s.via[0] : s.start, i ? cross.steps[i - 1].end : [0, 8]) < 1e-9 && (!s.via || dist(s.via[s.via.length - 1], s.start) < 1e-9)), "u.82 the runs join the pieces");
  const side = divideLetter(plus, [-8, 0], [8, 0]).route!;
  same("u.82 from side to side: the lower one goes on after the upper one, where it comes out", [!!side && tiles(plus, side), side?.steps.map((s) => s.object), side?.turned, hidden(plus, side, "low", "high") < 0.1], [true, ["low", "high", "high", "low"], [], true]);

  // u.83: the middle bar drawn first, both stems over its ends
  const aitch = [col("mid", [-5.4, 0], [5.4, 0], 3), col("l", [-6, 10], [-6, -10], 4), col("r", [6, 10], [6, -10], 4)];
  const h = divideLetter(aitch, [-6, 10], [6, 10]);
  same("u.83 from one stem to the other: every piece once, the stems on top", [!!h.route && tiles(aitch, h.route), h.route?.turned, ["l", "r"].every((x) => hidden(aitch, h.route!, "mid", x) < 0.1)], [true, [], true]);
  // the stems so near that no piece of the bar is free between them: the second choice
  const close = [col("mid", [-2.2, 0], [2.2, 0], 3), col("l", [-2.2, 10], [-2.2, -10], 4), col("r", [2.2, 10], [2.2, -10], 4)];
  const near = divideLetter(close, [-2.2, 0], [-2.2, 10]).route;
  same("u.83 the second choice says which, and on which step", [near?.turned.map((x) => x[0]), near?.steps.filter((s) => s.second).map((s) => s.object)], [["mid"], ["mid"]]);

  // u.84: a stem ending edge to edge on the side of its serif
  const foot = [col("serif", [-3.5, 0.6], [3.5, 0.6], 1.2), col("stem", [0, 0], [0, -18], 3)];
  const f = divideLetter(foot, [0, -18], [0, -18]).route!;
  same("u.84 two halves, one after the other, then the stem", [f.steps.map((s) => s.object), tiles(foot, f)], [["serif", "serif", "stem"], true]);
  same("u.84 they meet in the middle", dist(f.steps[0].span!.to, [0, 0.6]) < 0.01, true);

  // u.85: the arm ends inside a stem already sewn
  const arm = [col("stem", [0, 0], [0, -20], 4), col("arm", [-1, -10], [10, -10], 3)];
  const r = divideLetter(arm, [0, 0], [10, -10]).route!, k = r.steps.findIndex((s) => s.object === "arm"), j = r.joints.filter((x) => x.pairs === 2);
  same("u.85 the stem in two, then the arm on top", [r.steps.map((x) => x.object), r.on], [["stem", "stem", "arm"], 1]);
  same("u.85 it stops at the edge, two pairs further in", [j.map((x) => [r.steps[x.step].object, x.end]), Math.abs(r.steps[k].span!.from[0] - 2) < 0.05], [[["arm", "from"]], true]);

  // u.90: a short piece drawn on top of a wide column, all of it inside: never sewn before what would hide it
  const base = col("base", [0, 0], [0, -20], 8);
  for (const l of [0.8, 1, 1.2, 1.3, 2.4]) {
    const on = col("on", [0, -10 + l / 2], [0, -10 - l / 2], 2), x = divideLetter([base, on], [0, 0], [0, -20]).route, y = divideLetter([base, on], [0, 0], [0, -10]).route;
    same(`u.90 ${l} mm: from end to end the short piece stays in sight`, [!!x && hidden([base, on], x, "base", "on") < 0.25, x?.turned], [true, []]);
    check(!y || y.steps[y.steps.length - 1].object === "on", `u.90 ${l} mm: ending in the middle, it comes last`);
  }

  // u.91: a letter prepared once
  const A = [col("left", [0, 0], [6, 20], 3), col("right", [6, 20], [12, 0], 3), col("bar", [2, 7], [10, 7], 2)];
  const spots: Vec2[] = [[0, 0], [12, 0], [6, 20], [2, 7], [10, 7], [6, 7], [3, 10], [9, 10], [30, 30]], pairs = spots.flatMap((p) => spots.map((q) => [p, q] as const));
  for (const limits of [undefined, { tries: 12, refine: 5 }]) {
    const ask = prepareLetter(A, limits), alone = pairs.map(([p, q]) => JSON.stringify(divideLetter(A, p, q, limits))), name = limits ? "few tries" : "all tries";
    same(`u.91 every pair, ${name}`, pairs.filter(([p, q], i) => JSON.stringify(ask(p, q)) !== alone[i]), []);
    // what is given out is not what is kept
    for (const [p, q] of pairs) for (const x of ask(p, q).route?.steps ?? []) for (const v of [x.start, x.end, ...(x.via ?? [])]) v[0] = 99;
    same(`u.91 backwards, after somebody has changed the answers, ${name}`, [...pairs.keys()].reverse().filter((i) => JSON.stringify(ask(...pairs[i])) !== alone[i]), []);
    check(limits ? alone.some((x) => x.includes('"complete":false')) : alone.filter((x) => !x.includes('"route":null')).length > 20, `u.91 ${name}: the pairs say something`);
  }
  same("u.91 a column that is not one", prepareLetter([{ id: "a", left: [], right: [] }])([0, 0], [0, 1]), { route: null, complete: true, tried: 0 });

  // u.92: a piece that lies inside another, shortened at both ends: never past itself
  const wide = col("base", [0, 0], [0, -20], 8), bad: string[] = [];
  let asked = 0;
  for (const l of [0.8, 1.7, 3, 4, 5, 6, 8, 12, 19])
    for (const across of [false, true]) {
      const h = l / 2, on = across ? col("on", [-h, -10], [h, -10], 2) : col("on", [0, -10 + h], [0, -10 - h], 2), two = [wide, on];
      const spots: Vec2[] = two.flatMap((c) => { const m = mids(c); return [m[0], m[Math.floor(m.length / 2)], m[m.length - 1]]; }), ask = prepareLetter(two);
      for (const p of spots)
        for (const q of spots) {
          const r = ask(p, q).route;
          if (!r) continue;
          asked++;
          for (const c of two) {
            const s = r.steps.filter((x) => x.object === c.id), v = s.map((x) => [...(x.at ?? [0, 1])].sort((a, b) => a - b)).sort((a, b) => a[0] - b[0]);
            const start = v[0][0], end = v[v.length - 1][1], short = r.joints.some((x) => x.pairs === 2 && r.steps[x.step].object === c.id);
            if (start < 0 || end > 1 || v.some((x, i) => x[1] <= x[0] || (i && Math.abs(x[0] - v[i - 1][1]) > 1e-9)) || (!short && (start || end !== 1))) bad.push(`${c.id} ${l} ${across} ${p} ${q} ${JSON.stringify(v)}`);
          }
        }
    }
  check(asked > 100, `u.92 routes looked at: ${asked}`);
  same("u.92 the stretches stay on the column, touch, and do not lie on each other", bad.slice(0, 5), []);

  // u.93: an arm that ends edge to edge on the side of a wide stem; slanted, the stitch that reaches the arm is not the one level with it
  for (const [name, w, slant] of [["5.6 mm wide", 5.6, 0], ["5 mm wide, slanted", 5, 0.5]] as const) {
    const wide = [col("stem", [0, 10], [0, -10], w, [1, slant]), col("arm", [6, 0], [w / 2 + 0.05, 0], 2)];
    const ask = prepareLetter(wide), last = ask([0, -10], [6, 0]), first = ask([6, 0], [0, 10]);
    same(`u.93 ${name}, ending on the arm: every piece once`, !!last.route && tiles(wide, last.route), true);
    same(`u.93 ${name}, beginning on the arm`, first.route?.steps[0].object, "arm");
    same(`u.93 ${name}: nothing turned over`, [last.route?.turned, first.route?.turned], [[], []]);
  }

  // u.96: while the user writes: the drawing's order only
  const live = (cols: DivideColumn[], p: Vec2, q: Vec2) => divideLetter(cols, p, q, DIVIDE_LIVE).route;
  same("u.96 the same route where the drawing's order gives one", [live(plus, [0, 8], [0, -8]), live(arm, [0, 0], [10, -10])], [cross, r]);
  same("u.96 none where only the second choice does", live(close, [-2.2, 0], [-2.2, 10]), null);

  // u.97: an arch that goes under its stem, from the foot of the stem to the foot of the arch and back
  const arch = [col("arch", [0, -14], [12, -14], 3), col("stem", [0, 0], [0, -16], 4)];
  for (const [p, q] of [[[0, 0], [12, -14]], [[12, -14], [0, 0]]] as [Vec2, Vec2][]) {
    const x = live(arch, p, q);
    same(`u.97 from ${p} to ${q}: every piece once, the stem on top`, [!!x && tiles(arch, x), x?.turned, hidden(arch, x!, "arch", "stem") < 0.1], [true, [], true]);
  }

  // u.98: a dot over a stem: from the body and back, never a start or an end
  const eye = [col("stem", [0, 0], [0, -12], 3), col("dot", [0, -14.5], [0, -17.5], 3)];
  for (const [p, q] of [[[0, 0], [0, 0]], [[0, 0], [0, -12]], [[0, -12], [0, 0]]] as [Vec2, Vec2][]) {
    const x = live(eye, p, q)!, hops = x?.steps.filter((s) => s.hop) ?? [];
    same(`u.98 from ${p} to ${q}: there and back, 2.5 mm each`, [!!x && tiles(eye, x), hops.length, hops.every((s) => Math.abs(s.hop!.mm - 2.5) < 0.2 && s.hop!.after < s.via!.length - 1)], [true, 2, true]);
  }
  same("u.98 no start and no end in the dot", [live(eye, [0, -17.5], [0, 0]), live(eye, [0, 0], [0, -17.5])], [null, null]);

  // u.95: the stem hangs from the middle of the bar, and has to be sewn on the way back up, over the run
  for (const [w, there] of [[0.34, true], [0.18, false]] as const) {
    const thin = [col("bar", [-4, 0], [4, 0], 2), col("stem", [0, 1], [0, 8], w)], r95 = divideLetter(thin, ends(thin[0])[0], ends(thin[0])[1]).route;
    same(`u.95 a stem ${w} mm wide: a route`, !!r95, there);
    if (r95) same("u.95 every piece once", tiles(thin, r95), true);
  }

  // u.94: the slanted one leaves the stem sideways, stitch by stitch, long before its centre line does
  const lean = [col("stem", [0, 0], [0, -30], 5), col("slant", [0.5, -29], [8, 0], 5, [1, 0])];
  const l94 = [ends(lean[0])[1], ends(lean[0])[0]].flatMap((s) => ends(lean[1]).map((e) => divideLetter(lean, s, e).route)).filter((r) => !!r);
  check(l94.length > 0, `u.94 routes looked at: ${l94.length}`);
  const off94 = l94.flatMap((r) => r!.joints.filter((j) => j.pairs === 2 && r!.steps[j.step].object === "slant").map((j) => r!.steps[j.step].at![j.end === "from" ? 0 : 1] * dist(...ends(lean[1])) - 0.8));
  // l mm along, the stitch reaches 0.5 + 0.25 l + 2.5 mm from the middle of the stem, which is 2.5 mm from its edge
  check(off94.every((l) => l <= 0 || 0.5 * l + 0.125 * l * l < 0.55), `u.94 next to nothing bare: taken off ${off94.map((l) => l.toFixed(2)).join(", ")} mm`);

  // u.88: a ring that goes 0.8 mm past its beginning, begun and left on the side away from its ends
  const turn = (r: number) => Array.from({ length: 81 }, (_, i): Vec2 => [r * Math.sin((i / 80) * (2 * Math.PI + 0.1)), r * Math.cos((i / 80) * (2 * Math.PI + 0.1))]);
  const ring: DivideColumn = { id: "ring", left: turn(9.5), right: turn(6.5) }, o = divideLetter([ring], [0, -8], [0, -8]).route!;
  const got = o.steps.filter((s) => s.at).map((s) => s.at!), low = got.map((x) => [...x].sort((p, q) => p - q)).sort((p, q) => p[0] - q[0]);
  same("u.88 a ring: `at` tells its two ends apart, and its stretches touch", [low.length > 1, low[0]?.[0], low[low.length - 1]?.[1], low.every((x, i) => !i || x[0] === low[i - 1][1])], [true, 0, 1, true]);
  const on = (v: number) => at(turn(8)[Math.min(79, Math.floor(v * 80))], turn(8)[Math.min(79, Math.floor(v * 80)) + 1], v * 80 - Math.min(79, Math.floor(v * 80)));
  check(o.steps.every((s) => !s.at || (dist(on(s.at[0]), s.span!.from) < 0.01 && dist(on(s.at[1]), s.span!.to) < 0.01)), "u.88 `at` and the points say the same place");

  // u.86
  const before = JSON.stringify(aitch), few = divideLetter(aitch, [-6, 10], [6, 10], { tries: 3, refine: 3 });
  same("u.86 three tries: no route, and not complete", [few.route, few.complete], [null, false]);
  same("u.86 the same answer twice", JSON.stringify(divideLetter(aitch, [-6, 10], [6, 10])), JSON.stringify(h));
  same("u.86 the columns not touched", JSON.stringify(aitch), before);

  // u.87
  same("u.87 two pieces apart: none, and that is certain", divideLetter([one[0], col("b", [20, 0], [20, -20], 3)], [0, 0], [20, 0]).route, null);
  same("u.87 a place off the letter", divideLetter(one, [9, 9], [0, 0]).route, null);
  same("u.87 no column, a side with a point more", [divideLetter([], [0, 0], [0, 0]).route, divideLetter([{ id: "x", left: [[0, 0], [0, 5]], right: [[1, 0]] }], [0, 0], [0, 5]).route], [null, null]);

  // u.89
  await wireAppEngine();
  const eng = optimizerEngine(), font = (await loadFont(OUR.base)) as EmbroideryFont;
  const even = (p: Vec2[], n: number): Vec2[] => {
    const l = [0];
    for (let i = 1; i < p.length; i++) l.push(l[i - 1] + dist(p[i - 1], p[i]));
    return Array.from({ length: n + 1 }, (_, m) => {
      const x = (l[l.length - 1] * m) / n;
      let i = 1;
      while (i < p.length - 1 && l[i] < x) i++;
      return at(p[i - 1], p[i], (x - l[i - 1]) / (l[i] - l[i - 1] || 1));
    });
  };
  let cut = 0;
  for (const c of "HLn") {
    const x = (await font.glyph(c, font.variant))!;
    const cols = x.objects.filter((o) => o.stitch.type === "satin").map((o, i): DivideColumn => {
      const [a, b] = rails(o)!;
      return { id: `${c}${i}`, left: even(a, 60), right: even(b, 60) };
    });
    const caps = cols.flatMap(ends).sort((p, q) => p[0] - q[0]);
    const res = divideLetter(cols, caps[0], caps[caps.length - 1]), route = res.route;
    check(!!route, `u.89 ${c}: a route`);
    if (!route) continue;
    cut += route.cuts;
    const objects: DesignObject[] = [], own = new Map<string, number[]>();
    route.steps.forEach((s, i) => {
      const like = satin("x", 0, 0, 0, 5, 2), q = cols.find((y) => y.id === s.object)!, m = mids(q);
      if (s.via) objects.push({ ...like, id: `run${i}`, start: s.via[0], end: s.via[s.via.length - 1], trimAfter: false, paths: [{ closed: false, nodes: s.via.map((p) => ({ p })) }], stitch: { type: "running", length: 2.5, tolerance: 0.2 } as DesignObject["stitch"] });
      // the points between the two ends of the stretch, each end moved on by its pairs
      const far = m.map((_, h) => m.slice(1, h + 1).reduce((v, p, z) => v + dist(m[z], p), 0)), whole = far[far.length - 1];
      const mm = (p: Vec2) => far[m.reduce((b, y, h) => (dist(y, p) < dist(m[b], p) ? h : b), 0)];
      let [a, b] = s.span ? [mm(s.span.from), mm(s.span.to)] : dist(s.start, m[0]) + dist(s.end, m[60]) <= dist(s.start, m[60]) + dist(s.end, m[0]) ? [0, whole] : [whole, 0];
      const way = Math.sign(b - a), more = (e: string) => 0.4 * (route.joints.find((y) => y.step === i && y.end === e)?.pairs ?? 0);
      a -= way * more("from");
      b += way * more("to");
      const lo = Math.max(0, Math.min(a, b)), hi = Math.min(whole, Math.max(a, b)), pick = (side: Vec2[]) => side.filter((_, h) => far[h] >= lo - 0.05 && far[h] <= hi + 0.05).map((p) => ({ p }));
      own.set(s.object, [...(own.get(s.object) ?? []), objects.length]);
      objects.push({ ...like, id: `col${i}`, start: s.start, end: s.end, trimAfter: false, paths: [{ closed: false, nodes: pick(q.left) }, { closed: false, nodes: pick(q.right) }], stitch: { ...like.stitch, spacing: 0.4, reverseRails: "none" } as DesignObject["stitch"] });
    });
    const inText = objects.map((o) => ({ ...o, thread: "k1", text: { group: "g", letter: 0, glyph: c } }) as unknown as DesignObject);
    const doc = { ...emptyDoc(), threads: [{ id: "k1", name: "", color: "#000000", brand: "", code: "" }], objects: inText } as StitchDocument;
    const n = groupMeasure(doc, inText, eng), plan = planWith(eng, doc);
    same(`u.89 ${c}: one trim, no jump`, [n.trims, n.jumps], [1, 0]);
    check(n.sight < 0.3, `u.89 ${c}: no thread in sight (${n.sight.toFixed(2)} mm)`);
    // along each column cut, the stitches of all its pieces: no gap longer than three rows
    for (const [id, parts] of own) {
      if (parts.length < 2) continue;
      const m = mids(cols.find((y) => y.id === id)!), far = [0], hits: number[] = [];
      for (let i = 1; i < m.length; i++) far.push(far[i - 1] + dist(m[i - 1], m[i]));
      for (let i = 0; i < plan.objects.length; i++) {
        if (!parts.includes(plan.objects[i])) continue;
        const p: Vec2 = [plan.coords[2 * i], plan.coords[2 * i + 1]];
        let b = Infinity, l = 0;
        for (let z = 1; z < m.length; z++) {
          const u = Math.max(0, Math.min(1, ((p[0] - m[z - 1][0]) * (m[z][0] - m[z - 1][0]) + (p[1] - m[z - 1][1]) * (m[z][1] - m[z - 1][1])) / dist(m[z - 1], m[z]) ** 2)), d = dist(p, at(m[z - 1], m[z], u));
          if (d < b) (b = d), (l = far[z - 1] + u * (far[z] - far[z - 1]));
        }
        hits.push(l);
      }
      hits.sort((x, y) => x - y);
      const gap = Math.max(...hits.map((x, i) => (i ? x - hits[i - 1] : 0)));
      check(gap < 1.2, `u.89 ${c} ${id}: no hole along the column (${gap.toFixed(2)} mm)`);
    }
  }
  check(cut > 0, "u.89 some column was cut");
  done("divide");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
