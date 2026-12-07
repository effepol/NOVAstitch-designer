// Pointed ends (decision of the Signor Poletti, 07/12, choice A): an end of a column the program
// chooses goes on a sharp tip of the outline near it, so the satin sews the tip and covers the
// contour underlay that runs into it. On the tribal shape «sua» (his cuts and directions): the
// tips sewn, the underlay there under a satin. A group already saved stays as it is until changed.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { registerSatinToolCommands } from "./commands";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { planSplit, type Line } from "./split";
import tribal from "./tribal.json";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
type Set = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Set };
const shape: DesignObject = {
  id: "tri",
  name: "Tribale",
  thread: "T1",
  visible: true,
  locked: false,
  paths: T.paths,
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
};
const doc0: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [shape] };

function inside(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const distSeg = (q: Vec2, a: Vec2, b: Vec2) => {
  const e: Vec2 = [b[0] - a[0], b[1] - a[1]];
  const l2 = e[0] * e[0] + e[1] * e[1];
  const t = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / l2));
  return Math.hypot(q[0] - a[0] - e[0] * t, q[1] - a[1] - e[1] * t);
};
const distPoly = (poly: Vec2[], q: Vec2) => Math.min(...poly.map((a, i) => distSeg(q, a, poly[(i + 1) % poly.length])));
const outlineOf = (o: DesignObject): Vec2[] => [...o.paths[0].nodes.map((n) => n.p), ...[...o.paths[1].nodes].reverse().map((n) => n.p)];

const plan = planSplit(doc0, { id: "tri", cuts: T.sua.cuts, directions: T.sua.directions })!;
check(!!plan && !plan.blocked.length, "the tribal «sua»: every piece a column");
const objs = plan.doc.objects;
const satins = objs.filter((o) => o.stitch.type === "satin");

// the tips that were left unsewn before (the column's end 0.2 to 2.5 mm short of them)
const TIPS: Vec2[] = [
  [8.75, 21.71875],
  [19.62, 15.12],
];
for (const tip of TIPS) {
  // the outline's corner nearest the point given
  const corner = T.paths.flatMap((sp) => sp.nodes.map((n) => n.p)).reduce((p, q) => (Math.hypot(q[0] - tip[0], q[1] - tip[1]) < Math.hypot(p[0] - tip[0], p[1] - tip[1]) ? q : p));
  const near = Math.min(...satins.map((o) => (inside(outlineOf(o), corner) ? 0 : distPoly(outlineOf(o), corner))));
  check(near <= 0.05, `the tip at [${corner.map((v) => v.toFixed(2))}] is sewn: a satin reaches it (${near.toFixed(3)} mm)`);
}

// the contour underlay (the group's first object) under a satin sewn after it, at the tips
const p = engine.plan(JSON.stringify(plan.doc)) as { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
const pt = (i: number): Vec2 => [p.coords[2 * i], p.coords[2 * i + 1]];
const polys = satins.map((o) => outlineOf(o));
let bare = 0;
let atTips = 0;
for (let i = 1; i < p.flags.length; i++) {
  if (p.objects[i] !== 0 || p.objects[i - 1] !== 0 || p.flags[i] & 0x1f) continue;
  const a = pt(i - 1);
  const b = pt(i);
  const m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (polys.some((poly) => inside(poly, m))) continue;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  bare += l;
  if (TIPS.some((t) => Math.hypot(m[0] - t[0], m[1] - t[1]) < 3)) atTips += l;
}
check(objs[0].stitch.type === "running" && atTips < 0.01, `the contour underlay at the tips is under a satin (${atTips.toFixed(2)} mm uncovered there)`);
// before: 13.6 mm uncovered; what is left is the narrow stalk at [63, 45] (a stretch 0.5 mm wide)
check(bare < 4, `the contour underlay of the whole shape: ${bare.toFixed(1)} mm uncovered (13.6 mm before)`);

// a group already saved stays as it is until changed
const off = registerSatinToolCommands();
const s = () => useStore.getState();
const old = plan.doc.objects.map((o) => (o.stitch.type === "satin" ? { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.slice(0, -1) })) } : o));
const saved: StitchDocument = { ...plan.doc, objects: old };
s().setDoc(readProject("Tribale.nsd", new TextEncoder().encode(nsdText(saved))).doc);
// (the .nsd keeps 6 decimals)
const flat = (o: DesignObject[]) => o.flatMap((x) => x.paths.flatMap((sp) => sp.nodes.flatMap((n) => n.p)));
const [reopened, kept] = [flat(s().doc.objects), flat(old)];
check(reopened.length === kept.length && reopened.every((v, i) => Math.abs(v - kept[i]) <= 2e-6), "a group saved before, opened again: its satins as they were");
const g = s().doc.nova!.splitGroups![0];
runCommand("m.split.setOverlap", { group: g.id, overlap: g.overlap ?? 0.2 });
const remade = s().doc.objects.filter((o) => o.stitch.type === "satin");
check(remade.length === satins.length && JSON.stringify(remade.map((o) => o.paths)) === JSON.stringify(satins.map((o) => o.paths)), "…changed, it is made again with the tips");
off();

done("pointed ends: the tips sewn, the contour underlay covered");
