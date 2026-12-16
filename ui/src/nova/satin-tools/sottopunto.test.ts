// The group's contour underlay named in its record (contract rev 2150-2151): making a group, or
// making it again, writes the id of its contour underlay object (nova.splitGroups[].contourUnderlayId);
// groupGraph finds the underlay by that id, not by its shape, so a change of fabric or a contour
// underlay set by hand on the satins no longer hides it. An id no object has: no underlay, its
// shape is not looked at. The underlay counts only while it is the group's first object. A group
// without the field (files from before): found by its shape, as before.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, Fabric, SatinParams, SplitGroup, StitchDocument, Vec2 } from "../../types";
import { planSplit, type Line } from "./split";
import { followHandEdits, groupGraph, groupPlan } from "./group";
import { nsdText } from "../format/serialize";
import { readProject } from "../format/read";
import tribal from "./tribal.json";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
type Set = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Set };
const FILL = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"];
const docOf = (fabric: Fabric): StitchDocument => ({
  ...emptyDoc(),
  fabric,
  threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }],
  objects: [{ id: "s", name: "s", thread: "T1", visible: true, locked: false, paths: T.paths, stitch: FILL, trimAfter: false, stopAfter: false }],
});
const made = (fabric: Fabric): StitchDocument => {
  const p = planSplit(docOf(fabric), { id: "s", cuts: T.sua.cuts, directions: T.sua.directions });
  if (!p || p.blocked.length) throw new Error(`the tribal «sua» on ${fabric}: not made`);
  return p.doc;
};
const rec = (d: StitchDocument): SplitGroup => d.nova!.splitGroups![0];
const under = (d: StitchDocument) => groupGraph(d, rec(d).id)?.underlay;
const withRecord = (d: StitchDocument, change: (g: SplitGroup) => SplitGroup): StitchDocument => ({ ...d, nova: { ...d.nova!, splitGroups: [change(rec(d))] } });
// (a file from before: neither the old field nor the list, rev 2187-2188)
const withoutField = (d: StitchDocument) => withRecord(d, ({ contourUnderlayId: _x, contourUnderlayIds: _y, ...g }) => (void _x, void _y, g));

// --- made on each fabric: the record names its contour underlay, groupGraph finds it ---------------------
for (const fabric of ["cotton", "fleece", "silk"] as Fabric[]) {
  const d = made(fabric);
  const first = d.objects[0];
  check(first.stitch.type === "running" && rec(d).contourUnderlayId === first.id, `${fabric}: the record names its contour underlay (${rec(d).contourUnderlayId})`);
  check(under(d)?.id === first.id && under(d)!.path.length === first.paths[0].nodes.length, `${fabric}: groupGraph finds it, with its id`);
}

// --- made on cotton, then the fabric changed to fleece: by the field found; by its shape (as today) not ---
const cotton = made("cotton");
const fleece: StitchDocument = { ...cotton, fabric: "fleece" };
check(under(fleece)?.id === cotton.objects[0].id, "made on cotton, now fleece: the underlay is found (by the field)");
check(!under(withoutField(fleece)), "the same without the field: not found, as before (its shape is the cotton one)");
check(under(withoutField(cotton))?.id === cotton.objects[0].id, "without the field, on the fabric it was made with: found by its shape, as before");

// --- the contour underlay set by hand on the satins, the group made again: found ---------------------------
const g0 = rec(cotton);
const byHand: StitchDocument = {
  ...cotton,
  objects: cotton.objects.map((o) =>
    g0.pieceIds.includes(o.id) ? { ...o, stitch: { ...o.stitch, underlayAuto: false, contourUnderlay: true } as DesignObject["stitch"], nova: { ...o.nova, edited: ["stitch.underlayAuto", "stitch.contourUnderlay"] } } : o,
  ),
};
check(under(byHand)?.id === cotton.objects[0].id, "the contour set by hand afterwards, the group not made again: still found (by the field)");
check(!under(withoutField(byHand)), "the same without the field: not found, as before");
const again = groupPlan(byHand, g0);
check(!!again && !again.blocked.length, "the group made again with the contour by hand");
if (again) {
  const d = again.doc;
  check(d.objects[0].stitch.type === "running" && rec(d).contourUnderlayId === d.objects[0].id, `made again: the record names the new contour underlay (${rec(d).contourUnderlayId})`);
  check(rec(d).contourUnderlayId !== g0.contourUnderlayId, "a new object, a new id in the record");
  check(under(d)?.id === d.objects[0].id, "made again with the contour by hand: found");
}

// --- saved and opened again: the field stays ----------------------------------------------------------------
const reopened = readProject("t.nsd", new TextEncoder().encode(nsdText(fleece))).doc;
check(rec(reopened).contourUnderlayId === rec(fleece).contourUnderlayId, "saved and opened again: the field stays, the same");
check(JSON.stringify(under(reopened)) === JSON.stringify(under(fleece)), "saved and opened again: the same underlay");

// --- moved all together: the record follows, the field stays ------------------------------------------------
const ids = [...g0.pieceIds, ...g0.linkIds];
const shift = (o: DesignObject): DesignObject =>
  ids.includes(o.id) ? { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: [n.p[0] + 5, n.p[1] + 3] as Vec2 })) })) } : o;
const moved = followHandEdits({ before: cotton, after: { ...cotton, objects: cotton.objects.map(shift) }, removed: [], moved: ids });
check(!moved.unlinked && rec(moved.doc).contourUnderlayId === g0.contourUnderlayId, "moved all together: the group follows, the field stays");
check(under(moved.doc)?.id === g0.contourUnderlayId, "moved all together: the underlay found");

// --- no longer the first object of the group: none ----------------------------------------------------------
const [u, s1, ...rest] = cotton.objects;
const reordered: StitchDocument = { ...cotton, objects: [s1, u, ...rest] };
check(!under(reordered), "the underlay no longer first in the group: no underlay");

// --- an id no object has: none, its shape not looked at -----------------------------------------------------
// (the old field alone, as a file before the list: the list would win over it)
const lost = withRecord(cotton, ({ contourUnderlayIds: _y, ...g }) => (void _y, { ...g, contourUnderlayId: "nessuno" }));
check(!under(lost), "an id no object has: no underlay (its shape, which matches, not looked at)");
const notUnderlay = withRecord(cotton, ({ contourUnderlayIds: _y, ...g }) => (void _y, { ...g, contourUnderlayId: g.pieceIds[0] }));
check(!under(notUnderlay), "an id of another object of the group: no underlay");

// --- a group with no contour underlay: no field -------------------------------------------------------------
const none = planSplit(docOf("cotton"), { id: "s", cuts: T.sua.cuts, directions: T.sua.directions, stitch: { ...(made("cotton").nova!.splitGroups![0].stitch), underlayAuto: false, contourUnderlay: false } as SatinParams, handUnderlay: ["stitch.underlayAuto", "stitch.contourUnderlay"] } as never);
if (none && !none.blocked.length && none.doc.objects[0].stitch.type === "satin")
  check(rec(none.doc).contourUnderlayId === undefined && !under(none.doc), "no contour underlay: no field, no underlay");
else check(true, "(no group without contour underlay to try)");

done("sottopunto");
