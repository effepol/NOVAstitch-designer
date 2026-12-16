// Rev 2151 (module r, with m's contourUnderlayId): linksOf takes the group's contour underlay from m's groupGraph (its
// underlay.id), not from its first point. Made on cotton, then fleece or a contour underlay set by hand: with the field it
// stays the group's underlay (kept, sewn first), never one of the links the optimizer makes again; without the field (a
// file from before) as before: on the fabric it was made with, kept; on another, a link (and the net's red, rev 2149).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument } from "../../types";
import { planSplit, type Line } from "../satin-tools/split";
import tribal from "../satin-tools/tribal.json";
import { linksOf } from "./doc";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: { cuts: Line[]; directions: Line[] } };
const FILL = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"];
const base: StitchDocument = {
  ...emptyDoc(),
  fabric: "cotton",
  threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }],
  objects: [{ id: "s", name: "s", thread: "T1", visible: true, locked: false, paths: T.paths, stitch: FILL, trimAfter: false, stopAfter: false }],
};
const p = planSplit(base, { id: "s", cuts: T.sua.cuts, directions: T.sua.directions });
if (!p || p.blocked.length) throw new Error("the tribal «sua»: not made");
const cotton = p.doc;
const rec = (d: StitchDocument): SplitGroup => d.nova!.splitGroups![0];
const withRecord = (d: StitchDocument, change: (g: SplitGroup) => SplitGroup): StitchDocument => ({ ...d, nova: { ...d.nova!, splitGroups: [change(rec(d))] } });
const withoutField = (d: StitchDocument) => withRecord(d, ({ contourUnderlayId: _x, contourUnderlayIds: _y, ...g }) => (void _x, void _y, g));
const U = cotton.objects[0].id;
const kept = (d: StitchDocument) => { const { links, underlays } = linksOf(d); return underlays.has(U) && !links.has(U); };
const remade = (d: StitchDocument) => { const { links, underlays } = linksOf(d); return links.has(U) && !underlays.has(U); };
const g0 = rec(cotton);
const byHand = (d: StitchDocument): StitchDocument => ({
  ...d,
  objects: d.objects.map((o) =>
    g0.pieceIds.includes(o.id) ? { ...o, stitch: { ...o.stitch, underlayAuto: false, contourUnderlay: true } as DesignObject["stitch"], nova: { ...o.nova, edited: ["stitch.underlayAuto", "stitch.contourUnderlay"] } } : o,
  ),
});

check(cotton.objects[0].stitch.type === "running" && rec(cotton).contourUnderlayId === U, "made on cotton: the record names the group's contour underlay");
// with the field: the underlay is kept, whatever the fabric or the underlay set by hand
for (const fabric of ["cotton", "fleece", "knit", "silk"] as const) check(kept({ ...cotton, fabric }), `with the field, ${fabric}: the group's contour underlay is kept, not made again`);
check(kept(byHand(cotton)), "with the field, a contour underlay set by hand on the satins: kept");
// a field naming an object the design does not have: no underlay, the first object is one of the links as any other
check(remade(withRecord(cotton, ({ contourUnderlayIds: _y, ...g }) => (void _y, { ...g, contourUnderlayId: "nobody" }))), "a field naming no object: no underlay, the first object a link");
// without the field (a file from before): as before
check(kept(withoutField(cotton)) && kept(withoutField({ ...cotton, fabric: "polyester" })), "without the field, cotton or polyester (the threshold it was made with): kept, as before");
check(remade(withoutField({ ...cotton, fabric: "fleece" })) && remade(withoutField(byHand(cotton))), "without the field, fleece or by hand: a link, as before (rev 2149)");
// the other links of the group stay links
check(rec(cotton).linkIds.filter((id) => id !== U).every((id) => linksOf({ ...cotton, fabric: "fleece" }).links.has(id)), "the group's other links: made again, as before");
done("sottopuntoCampo");
