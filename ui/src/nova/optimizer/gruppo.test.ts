// Module r for module m (contract rev 2221–2224, m's «fratello minore»): strada A on a group, strada P.
// - gr.1 a «T» (the stem's top inside the bar): every column sewn, at most `passes` visits each, the rule of zero with
//   P on the real plan, not worse than as drawn; the objects made again from visits and links (visitObjects) measure the same;
// - gr.2 start and end are constraints: the first passage begins at the start (or the first visit), the last visit ends
//   at the end;
// - gr.3 an «H» (two posts, a bar between them 2 mm under their tops): from one post's foot to the other's, every
//   column, no more than 2 visits each, at zero;
// - gr.4 rev 2224 (spare trim): two columns 6 mm apart, two parts of the group: at zero with one spare trim between
//   them, listed (`spareTrims`: the columns, where the thread is cut and where it goes on), kept by visitObjects
//   (`visit.trim`); one part, no spare trim; rev 2231: none unless `spare: true`;
// - gr.5 nelVerso (b's metro, m's judge): a run along the stitches of the satin under it, or 15° off, is along;
//   25° or across is not; off the satin it is not; a passage is split where the run turns back;
// - gr.6 zeroAlong: the over along is taken out of the sight (planMeasure's sight holds the over), the rest of the over
//   (`other`) is not allowed;
// - gr.7 `along: null`: no over at all allowed (every over is `other`);
// - gr.8 rev 2226: the answer even when not at zero (zero false), the passages across listed by length;
//   rev 2227 (gr.6): passages across up to 2.5 mm each admitted (`admitted`), not at strict zero;
// - gr.9 rev 2229 partFixed: a part's underlay right before its first visit, and again from visits and links;
// - gr.10 (m's f.10): an E on the outline off the last node: a last passage, the needle ends at E;
// - gr.11 rev 2318: between parts apart the general rule: a passage under the threshold, a trim beyond (no jump due).

import { check, done } from "../core/testkit";
import { FLAG, type DesignObject, type StitchDocument, type Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import type { StradaAEngine } from "./stradaAEngine";
import { ACROSS_MAX, groupParts, groupRoute, visitObjects, zeroAlong, type GroupMeasure } from "./gruppo";
import { runsAlong, wayUnder } from "./nelVerso";
import { planWith } from "./stradaAEngine";
import { measurePlan } from "./planMeasure";
import { netSide } from "./maiPeggio";

const eng = new StitchEngine() as unknown as StradaAEngine;
const d2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), objects: objects.map((o) => ({ ...o, thread: emptyDoc().threads[0]?.id ?? o.thread })) });
const perColumn = (vs: { id: string }[]) => Math.max(0, ...[...vs.reduce((m, v) => m.set(v.id, (m.get(v.id) ?? 0) + 1), new Map<string, number>()).values()]);
const line = (r: { measure: GroupMeasure } | null) => (r ? `trims ${r.measure.trims}, jumps ${r.measure.jumps}, sight ${r.measure.sight.toFixed(2)}, along ${r.measure.overAlong.toFixed(2)}, other ${r.measure.other.toFixed(2)}` : "null");

const stem = satin("stem", 5, 0, 5, 10, 2), bar = satin("bar", 0, 10, 10, 10, 2);
const T = docOf([stem, bar]);

// gr.1
{
  const r = groupRoute(T, ["stem", "bar"], eng);
  check(!!r && new Set(r.visits.map((v) => v.id)).size === 2 && perColumn(r.visits) <= 2, `gr.1 every column, at most 2 visits each (${r?.visits.map((v) => v.id).join(" ")})`);
  check(!!r && r.zero && zeroAlong(r.measure), `gr.1 the rule of zero with P on the real plan (${line(r)})`);
  if (r) {
    const again = visitObjects(T, r.visits, r.links), m = netSide(measurePlan(again, planWith(eng, { ...T, objects: again }), { overMax: 1, sewThrough: 7 }));
    check(m.trims === r.measure.trims && Math.abs(m.sight - r.measure.sight) < 0.05, `gr.1 visitObjects: the same measure (trims ${m.trims}, sight ${m.sight.toFixed(2)})`);
  }
}

// gr.2
for (const [start, end] of [[[5, 0], [10, 10]], [[5, 0], [0, 10]], [[0, 10], [5, 0]]] as [Vec2, Vec2][]) {
  const r = groupRoute(T, ["stem", "bar"], eng, { start, end });
  const first = r?.links[0]?.[0]?.[0] ?? r?.visits[0]?.from, last = r?.visits[r.visits.length - 1]?.to;
  check(!!r && !!first && !!last && d2(first, start) < 0.6 && d2(last, end) < 0.6 && r.zero, `gr.2 from ${start} to ${end}: begins at the start, ends at the end, at zero (${first?.map((x) => x.toFixed(2))} … ${last?.map((x) => x.toFixed(2))}; ${line(r)})`);
}

// gr.3
{
  const H = docOf([satin("left", 0, 0, 0, 12, 2), satin("right", 10, 0, 10, 12, 2), satin("cross", 0, 6, 10, 6, 2)]);
  const r = groupRoute(H, ["left", "right", "cross"], eng, { start: [0, 0], end: [10, 0] });
  check(!!r && new Set(r.visits.map((v) => v.id)).size === 3 && perColumn(r.visits) <= 2 && r.zero, `gr.3 «H» foot to foot: every column, at most 2 visits, at zero (${r?.visits.map((v) => v.id).join(" ")}; ${line(r)})`);
}

// gr.4
{
  const far = docOf([satin("a", 0, 0, 0, 10, 2), satin("b", 6, 0, 6, 10, 2)]);
  const r = groupRoute(far, ["a", "b"], eng, { spare: true });
  const t = r?.spareTrims[0];
  check(!!r && r.zero && r.measure.trims === 2 && r.spareTrims.length === 1 && !!t && new Set([t.from, t.to]).size === 2, `gr.4 two columns 6 mm apart (two parts): at zero with one spare trim between them (${line(r)}; ${JSON.stringify(r?.spareTrims)})`);
  check(!!t && d2(t.a, t.b) > 2, `gr.4 the spare trim's two points, the thread cut at a and going on at b (${t?.a} → ${t?.b})`);
  // rev 2226: m makes the objects again from visits and links: the spare trim goes with them (visit.trim)
  const again = r ? visitObjects(far, r.visits, r.links) : [];
  const ma = netSide(measurePlan(again, planWith(eng, { ...far, objects: again }), { overMax: 0.5, sewThrough: 7 }));
  check(!!r && r.visits.filter((v) => v.trim).length === 1 && ma.trims === 2, `gr.4 visitObjects keeps the spare trim (visits with trim ${r?.visits.filter((v) => v.trim).length}, trims ${ma.trims})`);
  const parts = groupParts([satin("a", 0, 0, 0, 10, 2), satin("b", 6, 0, 6, 10, 2), satin("c", 0, 5, 6, 5, 2), satin("d", 20, 0, 20, 5, 2)]);
  check(parts.get("a") === parts.get("b") && parts.get("a") === parts.get("c") && parts.get("d") !== parts.get("a"), "gr.4 groupParts: a and b joined by c that touches both, d apart");
  // rev 2231 (m's rule): no spare trim unless asked; a trim between the two columns apart is then a trim like any other (not at zero)
  const off = groupRoute(far, ["a", "b"], eng);
  check(!!off && off.spareTrims.length === 0 && !off.zero && !off.admitted, `gr.4 rev 2231: without spare, no spare trim and not at zero (${line(off)})`);
  const T1 = groupRoute(T, ["stem", "bar"], eng);
  check(!!T1 && T1.spareTrims.length === 0 && T1.measure.trims === 1, "gr.4 one part (the «T»): no spare trim, the last only");
}

// gr.5: the satin's stitches across a column along x (rungs along y), a stitch there and back every 0.4 mm
{
  const st: number[][] = [];
  for (let k = 0; k <= 25; k++) st.push(k % 2 ? [k * 0.4, 2, k * 0.4 + 0.4, -2, 0] : [k * 0.4, -2, k * 0.4 + 0.4, 2, 0]);
  const way = wayUnder(st);
  const tilt = (deg: number): [Vec2, Vec2][] => { const a = (deg * Math.PI) / 180; return [[[5 - 1.5 * Math.sin(a), -1.5 * Math.cos(a)], [5 + 1.5 * Math.sin(a), 1.5 * Math.cos(a)]]]; };
  check(runsAlong(tilt(0), way, 20) && runsAlong(tilt(15), way, 20), "gr.5 along the stitches, or 15° off them: along");
  check(!runsAlong(tilt(25), way, 20) && !runsAlong(tilt(90), way, 20), "gr.5 25° off, or across: not along");
  check(!runsAlong([[[30, 0], [30, 1]]], way, 20), "gr.5 off the satin: not along");
}

// gr.6, gr.7
{
  const n = { trims: 1, jumps: 0, sight: 3, pieces: 0, piecesLen: 0, overOk: 3, fillPieces: 0, fillPiecesLen: 0, sparse: 0, cutTravel: 0, across: [] as number[] };
  check(zeroAlong({ ...n, overAlong: 3, overAlongPieces: 1, other: 0 }), "gr.6 the sight all over along: at zero");
  check(!zeroAlong({ ...n, overAlong: 2.5, overAlongPieces: 1, other: 0.5 }), "gr.6 half a mm of the over not along: not at zero");
  check(!zeroAlong({ ...n, sight: 3.5, overAlong: 3, overAlongPieces: 1, other: 0 }), "gr.6 half a mm in sight besides the over along: not at zero");
  // rev 2227: passages across up to ACROSS_MAX (2.5 mm) each admitted; one longer, not; the bare thread still not
  check(zeroAlong({ ...n, overAlong: 1, overAlongPieces: 1, other: 2, across: [1.2, 0.8] }, 0, ACROSS_MAX), "gr.6 rev 2227: two passages across of 1.2 and 0.8 mm admitted");
  check(!zeroAlong({ ...n, overAlong: 1, overAlongPieces: 1, other: 2, across: [1.2, 0.8] }), "gr.6 rev 2227: the same not at strict zero");
  check(!zeroAlong({ ...n, overAlong: 0, overAlongPieces: 0, other: 3, across: [3] }, 0, ACROSS_MAX), "gr.6 rev 2227: one passage across of 3 mm not admitted");
  check(!zeroAlong({ ...n, sight: 3.5, overAlong: 1, overAlongPieces: 1, other: 2, across: [2] }, 0, ACROSS_MAX), "gr.6 rev 2227: half a mm bare in sight besides the short passage: not admitted");
  const r = groupRoute(T, ["stem", "bar"], eng, { along: null, always: true });
  check(!!r && r.measure.overAlong === 0 && Math.abs(r.measure.other - (r.measure.piecesLen + r.measure.overOk)) < 1e-9 + (r.measure.pieces ? 1 : 0), `gr.7 along null: every over is other (${line(r)})`);
}

// gr.8 (rev 2226): the answer even when not at zero, with its measures; the passages across listed by length
{
  const H = docOf([satin("left", 0, 0, 0, 12, 2), satin("right", 10, 0, 10, 12, 2), satin("cross", 0, 6, 10, 6, 2)]);
  const r = groupRoute(H, ["left", "right", "cross"], eng, { start: [0, 0], end: [10, 0], passes: 1 });
  check(!!r && !r.zero && r.visits.length >= 3 && Array.isArray(r.measure.across), `gr.8 «H» with one visit a column (no route at zero): the answer, zero false (${line(r)}; across ${JSON.stringify(r?.measure.across.map((x) => +x.toFixed(2)))})`);
  check(!!r && r.measure.across.every((x, i, a) => x > 0 && (i === 0 || a[i - 1] >= x)), "gr.8 the passages across, each its length, longest first");
}

// gr.9 rev 2229 (m): a part's own underlay (partFixed) sewn right before the first visit of that part, kept by visitObjects
{
  const a = satin("a", 0, 0, 0, 10, 2), b = satin("b", 6, 0, 6, 10, 2);
  const ub: DesignObject = { ...b, id: "ub", name: "ub", stitch: { type: "running", length: 2, tolerance: 0.2, repeats: 1, beanRepeats: 0 } as DesignObject["stitch"], paths: [{ closed: false, nodes: [{ p: [6, 9] }, { p: [6, 1] }] }] };
  const far = docOf([a, b, ub]);
  const r = groupRoute(far, ["a", "b"], eng, { partFixed: [{ part: "b", objects: [ub] }] });
  const k = r ? r.objects.findIndex((o) => o.id === "ub") : -1, next = r?.objects[k + 1] as (DesignObject & { visitOf?: string }) | undefined;
  check(!!r && k >= 0 && next?.visitOf === "b" && r.objects.slice(0, k).every((o) => (o as { visitOf?: string }).visitOf !== "b"), `gr.9 the underlay of b right before b's first visit (at ${k}: ${r?.objects.map((o) => o.id).join(" ")})`);
  const again = r ? visitObjects(far, r.visits, r.links) : [];
  check(!!r && again.map((o) => o.id).join(" ") === r.objects.map((o) => o.id).join(" ") && r.visits.some((v) => v.before?.includes("ub")), `gr.9 visitObjects puts it back (visit.before): ${again.map((o) => o.id).join(" ")}`);
}

// gr.10 (m's f.10): an E on the outline, off the centre where the route's last node is: the needle ends there
{
  const E: Vec2 = [9, 11];
  const r = groupRoute(T, ["stem", "bar"], eng, { end: E, endExact: true });
  const pl = r ? planWith(eng, { ...T, objects: r.objects }) : null;
  let i = pl ? pl.flags.length - 1 : -1;
  while (pl && i >= 0 && pl.flags[i] & FLAG.COMMANDS) i--;
  const q: Vec2 = pl && i >= 0 ? [pl.coords[2 * i], pl.coords[2 * i + 1]] : [NaN, NaN];
  check(!!r && d2(q, E) <= 0.05, `gr.10 E on the outline: the needle's last point there (${q.map((v) => v.toFixed(2))}; ${line(r)})`);
}

// gr.11 rev 2318 (Signor Poletti, the «i»; was rev 2233, a jump with the ties): between parts apart the general rule,
// a passage under the threshold («Cucitura dritta fino a», 3 mm here), a trim beyond it; the jump with the ties no
// longer due. The stem and the dot 2 mm apart: one passage (1.79 mm in sight), one trim (the final), no jump
{
  const stemI = satin("stemI", 1, 0, 1, 8, 2), dot = satin("dot", 1, 10, 1, 12, 2);
  const iDoc = docOf([stemI, dot]);
  const today = [{ ...iDoc.objects[0], link: "jump" as const }, iDoc.objects[1]];
  const r = groupRoute(iDoc, ["stemI", "dot"], eng, { before: today });
  const again = r ? visitObjects(iDoc, r.visits, r.links) : [];
  const pass = again.filter((o) => o.stitch.type === "running");
  check(!!r && r.measure.trims === 1 && r.measure.jumps === 0 && r.partJumps === 0 && r.spareTrims.length === 0 && r.measure.sight > 1 && r.measure.sight < 3 && r.measure.piecesLen === 0,
    `gr.11 the «i»: a passage under the threshold between stem and dot, one trim, no jump (${line(r)}; partJumps ${r?.partJumps})`);
  check(pass.length === 1 && !again.some((o) => o.link === "jump") && again.slice(0, -1).every((o) => o.link === "join" && !o.trimAfter), `gr.11 visitObjects: the passage joined, no jump, no trim between (${again.map((o) => `${o.id}:${o.link ?? "-"}`).join(" ")})`);
  const cut = groupRoute(iDoc, ["stemI", "dot"], eng, { before: [{ ...today[0], link: undefined, trimAfter: true }, today[1]] });
  check(!!cut && cut.measure.trims === 1 && cut.measure.trims < cut.before.trims && cut.measure.jumps === 0, `gr.11 today with a trim there: one trim less than today (${line(cut)}; today's trims ${cut?.before.trims})`);
}

done("gruppo");
