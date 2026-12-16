// Module r for module m (contract rev 2219, m's «fratello minore»): strada A on a group, each piece whole.
// - pi.1 a «T» (the stem's top inside the bar): every piece once, whole (no visit, no sparse copy: the objects for the
//   real plan are the pieces and the links only), the rule of zero kept on the real plan (no trim but the last, no
//   jump, nothing in sight, nothing over the sewing), not worse than the group as drawn;
// - pi.2 start and end: from the stem's foot to the bar's left end, and to its right end: the bar sewn toward the end;
//   the links begin at the start and end at the end; the link from the stem to the bar the short way (5 mm), not under the whole bar;
// - pi.3 stradaA `end` alone (no `start`): the route ends at the piece end nearest it;
// - pi.4 the rule of zero is hard: two columns 6 mm apart (any route trims or leaves thread in sight): null;
// - pi.5 rounds, tries and candidates are parameters: one round, one try, one candidate gives a route too;
// - pi.6 `whole` absent: stradaA as before (a column cut into nodes every mm: more than one piece of it in the route).

import { check, done } from "../core/testkit";
import type { StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { defaultStitch } from "../../lib/geometry";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import type { StradaAEngine } from "./stradaAEngine";
import { stradaA } from "./stradaA";
import { groupObjects, wholePieces, zeroOk } from "./pezziInteri";

void defaultStitch;
const eng = new StitchEngine() as unknown as StradaAEngine;
const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const docOf = (objects: ReturnType<typeof satin>[]): StitchDocument => ({ ...emptyDoc(), objects: objects.map((o) => ({ ...o, thread: emptyDoc().threads[0]?.id ?? o.thread })) });

// the «T»: a stem from (5,0) to (5,10), 2 mm wide; a bar from (0,10) to (10,10), 2 mm wide, over the stem's top
const stem = satin("stem", 5, 0, 5, 10, 2), bar = satin("bar", 0, 10, 10, 10, 2);
const T = docOf([stem, bar]);

// pi.1
{
  const r = wholePieces(T, ["stem", "bar"], eng);
  check(!!r && r.order.length === 2 && new Set(r.order.map((x) => x.id)).size === 2, `pi.1 every piece once (${r?.order.map((x) => `${x.id}${x.reverse ? "←" : "→"}`).join(" ")})`);
  const objs = r ? groupObjects(T, r.order, r.links) : [];
  check(objs.every((o) => o.id === "stem" || o.id === "bar" || o.id.startsWith("link-")) && !objs.some((o) => (o as { span?: unknown }).span), `pi.1 whole: no visit, no sparse copy (${objs.map((o) => o.id).join(" ")})`);
  check(!!r && zeroOk(r.measure), `pi.1 the rule of zero on the real plan (trims ${r?.measure.trims}, jumps ${r?.measure.jumps}, sight ${r?.measure.sight.toFixed(2)}, over ${r?.measure.overOk.toFixed(2)}, pieces ${r?.measure.pieces})`);
  check(!!r && r.measure.trims <= r.before.trims && r.measure.sight <= r.before.sight + 0.1, `pi.1 not worse than as drawn (trims ${r?.before.trims} → ${r?.measure.trims}, sight ${r?.before.sight.toFixed(2)} → ${r?.measure.sight.toFixed(2)})`);
}

// pi.2
for (const [name, end, rev] of [["to the bar's right end", [10, 10] as Vec2, false], ["to the bar's left end", [0, 10] as Vec2, true]] as const) {
  const start: Vec2 = [5, 0];
  const r = wholePieces(T, ["stem", "bar"], eng, { start, end });
  const b = r?.order.find((x) => x.id === "bar");
  check(!!r && r.order[0].id === "stem" && !r.order[0].reverse && b?.reverse === rev, `pi.2 ${name}: the stem up, the bar toward the end (${r?.order.map((x) => `${x.id}${x.reverse ? "←" : "→"}`).join(" ")})`);
  const first = r?.links[0] ?? [], last = r?.links[r.links.length - 1] ?? [];
  const lenOf = (l: Vec2[]) => l.slice(1).reduce((s, q, i) => s + d2(q, l[i]), 0), mid = r ? lenOf(r.links[1]) : Infinity;
  check(mid < 6, `pi.2 ${name}: the link from the stem's top to the bar, the short way (${mid.toFixed(2)} mm, not under the whole bar)`);
  check(!!r && r.links.length === 3 && (!first.length || d2(first[0], start) < 1e-6) && (!last.length || d2(last[last.length - 1], end) < 1e-6) && zeroOk(r.measure), `pi.2 ${name}: the links from the start and to the end, the rule of zero (${r?.links.map((l) => l.length).join(",")})`);
}

// pi.3
{
  const r = stradaA([stem, bar], { whole: true, end: [0, 10], rounds: 5, tries: 10 });
  const route = r?.route.route ?? [], z = route[route.length - 1]?.line;
  check(!!z && d2(z[z.length - 1], [0, 10]) < 0.05, `pi.3 stradaA end alone: the route ends at [0,10] (${JSON.stringify(z?.[z.length - 1])})`);
}

// pi.4
{
  const far = docOf([satin("a", 0, 0, 0, 10, 2), satin("b", 6, 0, 6, 10, 2)]);
  const r = wholePieces(far, ["a", "b"], eng);
  check(r === null, `pi.4 two columns 6 mm apart: no route keeps to the rule of zero (${r ? r.order.map((x) => x.id).join(" ") : "null"})`);
}

// pi.5
{
  const r = wholePieces(T, ["stem", "bar"], eng, { rounds: 1, tries: 1, candidates: 1 });
  check(!!r && r.order.length === 2, `pi.5 one round, one try, one candidate: a route (${r?.order.map((x) => x.id).join(" ")})`);
}

// pi.6
{
  const r = stradaA([stem, bar], { rounds: 5, tries: 10 });
  const pieces = (r?.route.route ?? []).filter((e) => e.kind === "satin" && !e.hidden).length;
  const w = stradaA([stem, bar], { whole: true, rounds: 5, tries: 10 });
  const wp = (w?.route.route ?? []).filter((e) => e.kind === "satin" && !e.hidden).length;
  check(pieces > 2 && wp === 2, `pi.6 without whole the columns in pieces of 1 mm (${pieces} sewn items), with it one each (${wp})`);
}

done("pezziInteri");
