// Module r for module m (contract rev 2219, m's «fratello minore»): strada A on a group, each piece whole.
// - pi.1 a «T» (the stem's top inside the bar): every piece once, whole (no visit, no sparse copy: the objects for the
//   real plan are the pieces and the links only), the rule of zero kept on the real plan (no trim but the last, no
//   jump, nothing in sight, nothing over the sewing), not worse than the group as drawn;
// - pi.2 start and end: from the stem's foot to the bar's left end, and to its right end: the bar sewn toward the end;
//   the links begin at the start, none after the last piece (`end` picks the piece end the route ends on, rev 2219 with m's
//   groups: a link after everything sewn is always in sight); the link from the stem to the bar the short way (5 mm), not under the whole bar;
// - pi.3 stradaA `end` alone (no `start`): the route ends at the piece end nearest it;
// - pi.4 the rule of zero is hard: two columns 6 mm apart (any route trims or leaves thread in sight): null;
// - pi.5 rounds, tries and candidates are parameters: one round, one try, one candidate gives a route too;
// - pi.7 the join from a column's middle (rev 2219, m's «angoli-sovrapposto»): a stem whose top is 0.5 mm under the
//   bar's middle, from the bar's left end to its right end: every piece in the route (before, the join left the bar
//   from a node of its own the walk could not reach, and the stem was lost); with a third column under the stem,
//   wholePieces keeps to the rule of zero;
// - pi.8 (m, rev 2219) `fixed` sewn first in every measure, not in the answer; `before` the judge's reference as given;
// - pi.9 a link counts as thread whatever the pieces are (no `text`, no `group`); `along`: over a column, along it;
// - pi.6 `whole` absent: stradaA as before (a column cut into nodes every mm: more than one piece of it in the route).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { satin, wireAppEngine } from "../font-creator/fontkit";
import { defaultRunning, defaultStitch } from "../../lib/geometry";
import { optimizerEngine } from "./optimizerEngine";
import { stradaA } from "./stradaA";
import { groupObjects, wholePieces, zeroOk } from "./pezziInteri";
import { ALONG } from "./nelVerso";
import { zeroAlong, type GroupMeasure } from "./gruppo";
import { readFileSync } from "node:fs";
import { loadFont, type EmbroideryFont } from "../../lib/fonts";
import { install } from "../font-creator/install";
import { glyphEnds } from "../font-creator/rtl";
import { OUR, serveOurFonts } from "../font-creator/ourFonts"; // module w (B48): our fonts in place of the Ink/Stitch ones

void defaultStitch;
const eng = optimizerEngine();
const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const docOf = (objects: ReturnType<typeof satin>[]): StitchDocument => ({ ...emptyDoc(), objects: objects.map((o) => ({ ...o, thread: emptyDoc().threads[0]?.id ?? o.thread })) });

// the «T»: a stem from (5,0) to (5,10), 2 mm wide; a bar from (0,10) to (10,10), 2 mm wide, over the stem's top
const stem = satin("stem", 5, 0, 5, 10, 2), bar = satin("bar", 0, 10, 10, 10, 2);
const T = docOf([stem, bar]);
const runOf = (id: string, pts: Vec2[]): DesignObject => ({ ...T.objects[0], id, name: id, stitch: { type: "running", ...defaultRunning() } as DesignObject["stitch"], paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }], start: undefined, end: undefined });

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
for (const [name, end, rev] of [["to the bar's right end", [10, 10] as Vec2, false], ["to the bar's left end", [0, 10] as Vec2, true], ["to a point off the bar's left end (rev 2219, m: the group's last stitch)", [0.6, 9.2] as Vec2, true]] as const) {
  const start: Vec2 = [5, 0];
  const r = wholePieces(T, ["stem", "bar"], eng, { start, end });
  const b = r?.order.find((x) => x.id === "bar");
  check(!!r && r.order[0].id === "stem" && !r.order[0].reverse && b?.reverse === rev, `pi.2 ${name}: the stem up, the bar toward the end (${r?.order.map((x) => `${x.id}${x.reverse ? "←" : "→"}`).join(" ")})`);
  const first = r?.links[0] ?? [];
  const lenOf = (l: Vec2[]) => l.slice(1).reduce((s, q, i) => s + d2(q, l[i]), 0), mid = r ? lenOf(r.links[1]) : Infinity;
  check(mid < 6, `pi.2 ${name}: the link from the stem's top to the bar, the short way (${mid.toFixed(2)} mm, not under the whole bar)`);
  check(!!r && r.links.length === 2 && (!first.length || d2(first[0], start) < 1e-6) && zeroOk(r.measure), `pi.2 ${name}: a link before each piece, from the start; none after the last (nothing sewn after would cover it); the rule of zero (${r?.links.map((l) => l.length).join(",")})`);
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

// pi.7
{
  const bar7 = satin("bar7", 0, 10, 10, 10, 2), stem7 = satin("stem7", 5, 0, 5, 9.5, 2), foot7 = satin("foot7", 5, -10, 5, 0, 2);
  // from the bar's left end to its right end: the join leaves the bar from a node in its middle, toward the stem's top
  const r = stradaA([bar7, stem7], { whole: true, start: [0, 10], end: [10, 10], rounds: 5, tries: 10 });
  const sewn = (r?.route.route ?? []).filter((it) => it.kind === "satin" && !it.hidden).map((it) => it.id);
  check(sewn.length === 2 && new Set(sewn).size === 2, `pi.7 the join from the bar's middle: every piece sewn once (${sewn.join(" ")})`);
  const w = wholePieces(docOf([bar7, stem7, foot7]), ["bar7", "stem7", "foot7"], eng);
  check(!!w && w.order.length === 3 && zeroOk(w.measure), `pi.7 wholePieces, the bar first: three pieces, the rule of zero (${w?.order.map((x) => x.id).join(" ")})`);
}

// pi.8
{
  const start: Vec2 = [5, 0];
  // fixed: m's contour underlay, sewn first and measured with every candidate; under the stem's foot, covered
  const under = runOf("under", [[5, 3], [5, 0]]);
  const r = wholePieces(T, ["stem", "bar"], eng, { start, fixed: [under] });
  check(!!r && zeroOk(r.measure) && !r.order.some((x) => x.id === "under"), `pi.8 fixed under the stem: in the measure, not in the answer; the rule of zero (${r?.order.map((x) => x.id).join(" ")})`);
  // fixed far off (a link from its end to the first piece in sight): no candidate
  const far = runOf("far", [[30, 0], [40, 0]]);
  check(wholePieces(T, ["stem", "bar"], eng, { start: [40, 0], fixed: [far] }) === null, "pi.8 fixed 25 mm off, the start at its end: the link in sight, null");
  // before: the reference as given (here a group sewn with an object 25 mm off: a trim or thread in sight), as it is
  const b = wholePieces(T, ["stem", "bar"], eng, { before: [stem, bar, far] }), d = wholePieces(T, ["stem", "bar"], eng);
  const bad = (n?: { trims: number; sight: number; jumps: number }) => (n ? n.trims + n.sight + n.jumps : NaN);
  check(!!b && !!d && bad(b.before) > bad(d.before) && zeroOk(b.measure), `pi.8 before: the reference as given (${bad(b?.before).toFixed(2)} against ${bad(d?.before).toFixed(2)} as drawn), the answer at zero`);
}

// pi.9 `along`: the «n» of a font of the program (Base Largo Grassetto, module w, B48), its ends as the font has them: only a way along a column already sewn;
// allowed when asked, told in the measure; a group with a clean way keeps it
void (async () => {
  const net = globalThis.fetch, pub = `${process.cwd()}/public`;
  globalThis.fetch = (async (u: string) => (String(u).startsWith("/embroidery-fonts/") ? new Response(readFileSync(pub + u)) : net(u))) as typeof fetch;
  serveOurFonts(undefined, { list: false });
  install();
  await wireAppEngine();
  const font = (await loadFont(OUR.baseLargoGrassetto)) as EmbroideryFont;
  const glyph = await font.glyph("n", font.variant);
  const thread = emptyDoc().threads[0]?.id ?? "t1";
  const n = glyph!.objects.filter((o) => o.stitch.type !== "running").map((o, i) => ({ ...o, id: `n${i}`, thread, visible: true, trimAfter: false, stopAfter: false, link: undefined, minJump: undefined, forceLock: undefined })) as DesignObject[];
  const ids = n.map((o) => o.id), p = glyphEnds(n)!, d = docOf(n as ReturnType<typeof satin>[]);
  const no = wholePieces(d, ids, eng, p), yes = wholePieces(d, ids, eng, { ...p, along: ALONG });
  const over = (yes?.measure as { overAlong?: number } | undefined)?.overAlong ?? 0;
  check(no === null, `pi.9 the «n» without along: null (${no ? "a route" : "null"})`);
  check(!!yes && yes.order.length === n.length && over > 0.5 && zeroAlong(yes.measure as GroupMeasure), `pi.9 with along: every piece once, ${over.toFixed(1)} mm along a column in the measure, the rest at zero`);
  const a = wholePieces(T, ["stem", "bar"], eng), b = wholePieces(T, ["stem", "bar"], eng, { along: ALONG });
  check(!!a && JSON.stringify(a) === JSON.stringify(b), "pi.9 the «T», clean without it: the same answer");
  done("pezziInteri");
})();
