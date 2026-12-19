// Guide dai righelli (rev 2333, 2336), the data and the snaps: guides live in the file's «nova» space
// (nova.guides, like nova.optimizer), never in the embroidery files; a point snaps to guides, nodes, the grid,
// objects' edges and centres and the hoop (edges and centre), each switchable.
//   gd.1 add, move, remove and clear guides: nova.guides in mm, the list gone when the last one goes;
//   gd.2 a Filum design with no nova block gets one (schema version) when a guide is added;
//   gd.3 saved with the design (nsdText) and read back the same; the objects and threads are untouched;
//   gd.4 a point near a guide snaps on that axis only; past the tolerance it does not;
//   gd.5 a node found first wins over everything (the whole point);
//   gd.6 the grid only while it is shown, on its lines from the hoop's centre;
//   gd.7 the hoop: its edges and centre; objects: their edges and centres;
//   gd.8 each snap switched off does nothing; settings are remembered;
//   gd.9 moving objects: targets from guides, objects and the hoop as switched; none at all → null;
//   gd.10 the ruler a press is in: top ruler → a horizontal guide (axis y), left ruler → vertical (axis x).

import { check, done } from "../core/testkit";
import type { StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { shape } from "./fixtures";
import { addGuide, clearGuides, guidesOf, moveGuide, removeGuide, rulerAxis, snapOn, setSnapOn, snapPointWith, moveTargetsWith, type SnapOn } from "./guide";
import { nsdText } from "../format/serialize";

const blank = (): StitchDocument => ({ ...emptyDoc(), nova: { schemaVersion: 1 } });
const objWith = (pts: [number, number][]) => shape("R", [pts]);
const doc0 = blank();
const a = addGuide(doc0, { axis: "x", at: 40 });
const b = addGuide(a, { axis: "y", at: 25.5 });
check(guidesOf(b).length === 2 && guidesOf(b)[1].axis === "y" && guidesOf(b)[1].at === 25.5 && !guidesOf(doc0).length, "gd.1 two guides added, the design before untouched");
const c = moveGuide(b, 0, 12.3);
check(guidesOf(c)[0].at === 12.3 && guidesOf(c)[0].axis === "x", "gd.1 a guide moved");
const d = removeGuide(c, 0);
check(guidesOf(d).length === 1 && guidesOf(d)[0].axis === "y", "gd.1 a guide removed");
const e = clearGuides(b);
check(!guidesOf(e).length && !("guides" in (e.nova ?? {})), "gd.1 all guides cleared: no list left in nova");

const filum = { ...blank() } as StitchDocument;
delete (filum as { nova?: unknown }).nova;
const f = addGuide(filum, { axis: "x", at: 5 });
check(!!f.nova && f.nova.schemaVersion >= 1 && guidesOf(f).length === 1, "gd.2 a Filum design gets a nova block with the guide");

const withObj: StitchDocument = { ...b, objects: [objWith([[10, 10], [30, 10], [30, 20], [10, 20]])] };
const saved = JSON.parse(nsdText(withObj));
check(JSON.stringify(saved.nova.guides) === JSON.stringify(guidesOf(b)), "gd.3 nova.guides saved as they are");
check(JSON.stringify(saved.objects) === JSON.stringify(JSON.parse(nsdText({ ...withObj, nova: { ...withObj.nova!, guides: undefined } })).objects), "gd.3 the objects are the same with or without guides");

const ALL: SnapOn = { guides: true, nodes: true, grid: true, objects: true, hoop: true };
const NONE: SnapOn = { guides: false, nodes: false, grid: false, objects: false, hoop: false };
const hoopDoc: StitchDocument = { ...b, hoop: { ...b.hoop, width: 100, height: 100 } };
const grid = { show: false, step: 0, scale: 4 };
const tol = 1;
const s1 = snapPointWith(hoopDoc, [40.6, 70.2], tol, { ...NONE, guides: true }, grid, null);
check(!!s1 && s1[0] === 40 && s1[1] === 70.2, `gd.4 near the vertical guide: x snaps, y stays (${s1})`);
const s2 = snapPointWith(hoopDoc, [41.6, 70.2], tol, { ...NONE, guides: true }, grid, null);
check(s2 === null, "gd.4 past the tolerance: no snap");
const s3 = snapPointWith(hoopDoc, [40.6, 25.9], tol, { ...NONE, guides: true }, grid, null);
check(!!s3 && s3[0] === 40 && s3[1] === 25.5, "gd.4 near both guides: both axes");

const s4 = snapPointWith(hoopDoc, [40.6, 70.2], tol, ALL, grid, [41, 70.5]);
check(!!s4 && s4[0] === 41 && s4[1] === 70.5, "gd.5 a node wins (the whole point)");

const s5 = snapPointWith(hoopDoc, [61.7, 33.3], tol, { ...NONE, grid: true }, { show: true, step: 2.5, scale: 4 }, null);
check(!!s5 && s5[0] === 62.5 && s5[1] === 32.5, `gd.6 the grid's lines, from the hoop's centre (${s5})`);
const s6 = snapPointWith(hoopDoc, [61.7, 33.3], tol, { ...NONE, grid: true }, { show: false, step: 2.5, scale: 4 }, null);
check(s6 === null, "gd.6 a hidden grid does not snap");
const s6b = snapPointWith(hoopDoc, [59.4, 33.3], tol, { ...NONE, grid: true }, { show: true, step: 0, scale: 4 }, null);
check(!!s6b && s6b[0] === 60 && s6b[1] === 33.3, `gd.6 automatic step (10 mm at this zoom, from the centre 50): ${s6b}`);

const s7 = snapPointWith(hoopDoc, [50.4, 99.3], tol, { ...NONE, hoop: true }, grid, null);
check(!!s7 && s7[0] === 50 && s7[1] === 100, "gd.7 the hoop's centre and edge");
const objDoc: StitchDocument = { ...hoopDoc, objects: [objWith([[10, 10], [30, 10], [30, 20], [10, 20]])] };
const s8 = snapPointWith(objDoc, [19.5, 20.6], tol, { ...NONE, objects: true }, grid, null);
check(!!s8 && s8[0] === 20 && s8[1] === 20, `gd.7 an object's centre (x) and bottom edge (y): ${s8}`);

check(snapPointWith(objDoc, [40.6, 99.3], tol, NONE, { show: true, step: 2.5, scale: 4 }, null) === null, "gd.8 every snap off: nothing");
const before = snapOn();
setSnapOn({ grid: false });
check(snapOn().grid === false && snapOn().guides === before.guides, "gd.8 one switch changed, the others kept");
check(JSON.parse(localStorage.getItem("nova.m.snap") ?? "{}").grid === false, "gd.8 remembered");
setSnapOn({ grid: before.grid });

const t1 = moveTargetsWith(objDoc, new Set(), { ...NONE, guides: true });
check(!!t1 && t1.xs.some((x) => x.v === 40) && t1.ys.some((y) => y.v === 25.5) && t1.xs.length === 1, "gd.9 moving: the guides");
const t2 = moveTargetsWith(objDoc, new Set(), { ...NONE, hoop: true });
check(!!t2 && [0, 50, 100].every((v) => t2.xs.some((x) => x.v === v)), "gd.9 moving: the hoop's edges and centre");
const t3 = moveTargetsWith(objDoc, new Set([objDoc.objects[0].id]), { ...NONE, objects: true });
check(t3 === null, "gd.9 the only object is the one moving: no targets");
check(moveTargetsWith(objDoc, new Set(), NONE) === null, "gd.9 all off: null");

check(rulerAxis(100, 10, 22) === "y" && rulerAxis(10, 100, 22) === "x" && rulerAxis(100, 100, 22) === null && rulerAxis(5, 5, 22) === null, "gd.10 the ruler a press is in (the corner: none)");

done("guide — dati e agganci");
