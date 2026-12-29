// The contour underlay keeps the underlay threshold (decision of 07/12): where the shape is
// narrower than the width under which a column gets no underlay (Filum's thresholds: 1.2 mm,
// 1.0 on stretch fabrics, 1.5 on delicate ones) the group's contour underlay does not go in;
// it steps across, under the satin. On the tribal «sua»: the thin spike at [63, 45] (0.5 mm).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, Fabric, StitchDocument, Vec2 } from "../../types";
import { planSplit, type Line } from "./split";
import { groupPlan } from "./group";
import { ring } from "./fixtures";
import tribal from "./tribal.json";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
type Set = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Set };
const FILL = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"];
const docOf = (paths: DesignObject["paths"], fabric: Fabric = "cotton"): StitchDocument => ({
  ...emptyDoc(),
  fabric,
  threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }],
  objects: [{ id: "s", name: "s", thread: "T1", visible: true, locked: false, paths, stitch: FILL, trimAfter: false, stopAfter: false }],
});
const contourOf = (d: StitchDocument) => d.objects[0].paths[0].nodes.map((n) => n.p);

// a bar tapering to a thin stub: 4 mm wide to x 14, 0.5 mm at x 20, the stub to x 22
const BAR: Vec2[] = [[0, 0], [14, 0], [20, 1.75], [22, 1.75], [22, 2.25], [20, 2.25], [14, 4], [0, 4]];
/** Where the bar is `w` wide. */
const at = (w: number) => 14 + ((4 - w) / 3.5) * 6;
const reach: Partial<Record<Fabric, number>> = {};
for (const fabric of ["cotton", "knit", "silk"] as Fabric[]) {
  const p = planSplit(docOf([ring(BAR)], fabric), { id: "s", cuts: [], directions: [] });
  check(!!p && !p.blocked.length && p.doc.objects[0].stitch.type === "running", `the tapering bar on ${fabric}: one column, the contour underlay first`);
  if (p) reach[fabric] = Math.max(...contourOf(p.doc).map((q) => q[0]));
}
check(reach.cotton! < at(1.2) + 0.35 && reach.cotton! > at(1.2) - 0.6, `cotton: the contour underlay stops where the bar is 1.2 mm wide (x ${reach.cotton!.toFixed(2)}, 1.2 mm at ${at(1.2).toFixed(2)}; the stub's end at 22)`);
check(reach.knit! > reach.cotton! && reach.knit! < at(1.0) + 0.35, `a stretch fabric (1.0 mm): further in (x ${reach.knit!.toFixed(2)})`);
check(reach.silk! < reach.cotton! && reach.silk! < at(1.5) + 0.35, `a delicate fabric (1.5 mm): less far (x ${reach.silk!.toFixed(2)})`);

// the tribal «sua»: the contour underlay all under the satins, none in the thin spike
const plan = planSplit(docOf(T.paths), { id: "s", cuts: T.sua.cuts, directions: T.sua.directions })!;
check(!!plan && !plan.blocked.length, "the tribal «sua»: every piece a column");
const spike = contourOf(plan.doc).filter((q) => q[0] > 62.6 && q[0] < 63.7 && q[1] > 45.2 && q[1] < 46.4);
check(!spike.length, `the thin spike at [63, 45]: the contour underlay keeps out (${spike.length} points in it)`);
const outline = (o: DesignObject): Vec2[] => [...o.paths[0].nodes.map((n) => n.p), ...[...o.paths[1].nodes].reverse().map((n) => n.p)];
function inside(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const polys = plan.doc.objects.filter((o) => o.stitch.type === "satin").map(outline);
const e = engine.plan(JSON.stringify(plan.doc)) as { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
let bare = 0;
for (let i = 1; i < e.flags.length; i++) {
  if (e.objects[i] !== 0 || e.objects[i - 1] !== 0 || e.flags[i] & 0x1f) continue;
  const a: Vec2 = [e.coords[2 * i - 2], e.coords[2 * i - 1]];
  const b: Vec2 = [e.coords[2 * i], e.coords[2 * i + 1]];
  if (polys.some((poly) => inside(poly, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]))) continue;
  bare += Math.hypot(b[0] - a[0], b[1] - a[1]);
}
// before: 3.3 mm, in the spike
check(bare < 0.5, `the contour underlay of the whole shape: ${bare.toFixed(1)} mm uncovered (3.3 mm before)`);

// S on a narrow tip (the bench's start of the tribal, [8.75, 21.72]): the contour underlay goes out
// along the tip, not straight across it, and back the same way; S stays the satin's first stitch
const S0: Vec2 = T.paths.flatMap((sp) => sp.nodes.map((n) => n.p)).reduce((b, q) => (Math.hypot(q[0] - 8.75, q[1] - 21.72) < Math.hypot(b[0] - 8.75, b[1] - 21.72) ? q : b));
const tip = planSplit(docOf(T.paths), { id: "s", cuts: T.sua.cuts, directions: T.sua.directions, start: S0 })!;
const tipPolys = tip.doc.objects.filter((o) => o.stitch.type === "satin").map(outline);
const tc = contourOf(tip.doc);
const k0 = tc.findIndex((q) => Math.hypot(q[0] - S0[0], q[1] - S0[1]) > 1.2);
const lead = tc.slice(0, k0 + 1).every((q, i) => i === 0 || Math.hypot(q[0] - tc[i - 1][0], q[1] - tc[i - 1][1]) < 0.6);
check(Math.hypot(tc[0][0] - S0[0], tc[0][1] - S0[1]) < 1e-6 && lead, `S on the tip: the contour underlay starts on S and goes along the tip in short steps (${k0} points to 1.2 mm from S)`);
const te = engine.plan(JSON.stringify(tip.doc)) as { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
const firstSatin = tip.doc.objects.findIndex((o) => o.stitch.type === "satin");
const fi = [...te.objects].findIndex((k, i) => k === firstSatin && !(te.flags[i] & 0xff));
check(fi >= 0 && Math.hypot(te.coords[2 * fi] - S0[0], te.coords[2 * fi + 1] - S0[1]) < 0.01, `S on the tip: the first satin stitch is on S ([${fi >= 0 ? [te.coords[2 * fi], te.coords[2 * fi + 1]].map((v) => v.toFixed(2)) : "none"}])`);
let tipBare = 0;
for (let i = 1; i < te.flags.length; i++) {
  if (te.objects[i] !== 0 || te.objects[i - 1] !== 0 || te.flags[i] & 0x1f) continue;
  const a: Vec2 = [te.coords[2 * i - 2], te.coords[2 * i - 1]];
  const b: Vec2 = [te.coords[2 * i], te.coords[2 * i + 1]];
  if (Math.hypot(a[0] - S0[0], a[1] - S0[1]) > 6) continue;
  if (tipPolys.some((poly) => inside(poly, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]))) continue;
  tipBare += Math.hypot(b[0] - a[0], b[1] - a[1]);
}
check(tipBare < 0.05, `S on the tip: the contour underlay near S all inside the satins (${tipBare.toFixed(2)} mm out)`);

// The underlay chosen by hand wins (rev 1914, the human decision-maker 08/12): «by hand» is what nova.edited
// records; the threshold is only for the automatic underlay
const HAND = ["stitch.underlayAuto", "stitch.contourUnderlay"];
const handOn = planSplit(docOf([ring(BAR)]), { id: "s", cuts: [], directions: [], stitch: { underlayAuto: false, contourUnderlay: true } as never, handUnderlay: HAND })!;
const onReach = handOn.doc.objects[0].stitch.type === "running" ? Math.max(...contourOf(handOn.doc).map((q) => q[0])) : 0;
check(onReach > 21.5, `contour underlay on by hand: the whole contour, no threshold (x ${onReach.toFixed(2)}, the stub's end at 22)`);
const handOff = planSplit(docOf([ring(BAR)]), { id: "s", cuts: [], directions: [], stitch: { underlayAuto: false, contourUnderlay: false } as never, handUnderlay: HAND })!;
check(!handOff.doc.objects.some((o) => o.stitch.type === "running" && o.name.endsWith("contour underlay")), "contour underlay off by hand: no contour underlay in the group");
const noRecord = planSplit(docOf([ring(BAR)]), { id: "s", cuts: [], directions: [], stitch: { underlayAuto: false, contourUnderlay: false } as never })!;
const autoReach = Math.max(...contourOf(noRecord.doc).map((q) => q[0]));
check(noRecord.doc.objects[0].stitch.type === "running" && autoReach < at(1.2) + 0.35, `no record (the settings a design without a preset has): automatic, the threshold (x ${autoReach.toFixed(2)})`);
// made again from the pieces: the record on a piece counts
const cut = planSplit(docOf([ring(BAR)]), { id: "s", cuts: [[[7, -1], [7, 5]]], directions: [], stitch: { underlayAuto: false, contourUnderlay: false } as never })!;
const g0 = cut.doc.nova!.splitGroups![0];
const marked = { ...cut.doc, objects: cut.doc.objects.map((o) => (g0.pieceIds.includes(o.id) ? { ...o, stitch: { ...o.stitch, underlayAuto: false, contourUnderlay: true } as DesignObject["stitch"], nova: { edited: HAND } } : o)) };
const again = groupPlan(marked, g0)!;
const againReach = Math.max(...contourOf({ ...again.doc, objects: again.doc.objects.filter((o) => o.stitch.type === "running" && o.name.endsWith("contour underlay")) }).map((q) => q[0]));
check(againReach > 21.5, `the group made again, contour underlay on by hand on its pieces: the whole contour (x ${againReach.toFixed(2)})`);

// the record stays: the pieces made again carry it, so a second making again keeps the choice
const keptRecord = again.doc.objects.filter((o) => o.stitch.type === "satin").every((o) => HAND.every((k) => o.nova?.edited?.includes(k)));
check(keptRecord, "the group made again: its new pieces keep the record of the underlay chosen by hand");
const g1 = again.doc.nova!.splitGroups!.find((x) => x.id === g0.id)!;
const twice = groupPlan(again.doc, g1)!;
const twiceReach = Math.max(...contourOf({ ...twice.doc, objects: twice.doc.objects.filter((o) => o.stitch.type === "running" && o.name.endsWith("contour underlay")) }).map((q) => q[0]));
check(twiceReach > 21.5, `made again a second time: still the whole contour (x ${twiceReach.toFixed(2)})`);

done("the contour underlay keeps the underlay threshold");
