// Guide dai righelli (rev 2333, 2336), what the user sees and does: the View menu and the drags.
//   gu.1 View ▸ «Snap to» (in place of Filum's «Snapping»): Guides, Nodes, Grid, Object edges and centres, Hoop
//        (edges and centre), in this order, each a tick; nodes and objects are Filum's own switches;
//   gu.2 View ▸ «Show guides» (a tick) and «Clear all guides» (off with no guides; one undo step);
//   gu.3 a drag out of the top ruler makes a horizontal guide where it is let go, one undo step; let go on the ruler: none;
//   gu.4 a guide dragged (select tool, on its line) moves; dragged back onto its ruler it goes; hidden guides take no press;
//   gu.5 the dragged guide snaps (an object's edge) and tells the canvas it is snapped (the pink cross);
//   gu.6 a pointer move starts unsnapped; module c's cross turns pink when snapped;
//   gu.7 the i.3 tour: Filum's «Snapping» keeps its place in View (before «Zoom in»), so the submenus after it keep
//        Filum 0.2.1's numbers; its old submenu menu/6/6 is a removed screen;
//   gu.8 the pink cross goes when the snap goes (the pointer left the canvas): the canvas is drawn again.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { StitchDocument } from "../../types";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import { canvasLayers, canvasPointer, onCanvasRedraw, setCanvasPointer, setCanvasSnapped } from "../core/registry";
import { setLanguage, t } from "../core/i18n";
import { shape } from "./fixtures";
import { guidesOf, setSnapOn, snapOn } from "./guide";
import { guideDragEnd, guideDragging, guideDragTo, registerGuides, rulerPress } from "./guideUi";
import { CROSS_COLORS, crossFor } from "../view-aids/cross";
import "./texts";
import { removedMenuGaps } from "../i18n/filum/tolte.mjs";
import eccezioni from "../i18n/filum/eccezioni-i3.json";
import { readFileSync } from "node:fs";

setLanguage("en");
const off = registerGuides();
type Item = Exclude<MenuItem, "-">;
const view = (): Item[] => buildMenus().View.filter((x): x is Item => x !== "-");
const find = (label: string) => view().find((x) => x.label === label);

const snap = find(t("m.snap.menu"));
const names = ["guides", "nodes", "grid", "objects", "hoop"].map((k) => t(`m.snap.${k}`));
const subs = (snap?.sub ?? []).filter((x): x is Item => x !== "-");
check(!!snap && JSON.stringify(subs.map((x) => x.label)) === JSON.stringify(names) && subs.every((x) => typeof x.checked === "boolean" && x.nova === "m"), `gu.1 «Snap to» with its five ticks (${subs.map((x) => x.label).join(", ")})`);
check(!view().some((x) => x.label === "Snapping"), "gu.1 Filum's «Snapping» gone");
const flip = (i: number) => (find(t("m.snap.menu"))!.sub!.filter((x): x is Item => x !== "-")[i]).run!();
const p0 = useStore.getState().prefs.snapPoints;
flip(1);
check(useStore.getState().prefs.snapPoints === !p0, "gu.1 Nodes is Filum's «snap to points»");
flip(1);
const sg = useStore.getState().smartGuides;
flip(3);
check(useStore.getState().smartGuides === !sg, "gu.1 Object edges and centres is Filum's smart guides");
flip(3);
const h0 = snapOn().hoop;
flip(4);
check(snapOn().hoop === !h0, "gu.1 Hoop switches module m's own");
flip(4);

const doc: StitchDocument = { ...emptyDoc(), objects: [shape("R", [[[10, 10], [30, 10], [30, 20], [10, 20]]])] };
useStore.setState({ doc, past: [], future: [], tool: "select", showGrid: false, view: { ...useStore.getState().view, scale: 4, ox: 40, oy: 40 } });
check(!!find(t("m.guide.show"))?.checked === snapOn().show && find(t("m.guide.clear"))?.disabled === true, "gu.2 «Show guides» ticked, «Clear all guides» off with none");

// gu.3: out of the top ruler (y px < 22), let go at y = 50 mm on the canvas
const px = (mm: [number, number]) => ({ x: mm[0] * 4 + 40, y: mm[1] * 4 + 40 });
rulerPress("y", [60, -5]);
check(guideDragging(), "gu.3 a press on the ruler starts a guide");
guideDragTo([60, 50.3], px([60, 50.3]), false);
guideDragEnd([60, 50.3], px([60, 50.3]), false);
const g1 = guidesOf(useStore.getState().doc);
check(g1.length === 1 && g1[0].axis === "y" && g1[0].at === 50 && useStore.getState().past.length === 1, `gu.3 a horizontal guide at 50 mm (the hoop's centre), one undo step (${JSON.stringify(g1)})`);
rulerPress("x", [-5, 60]);
guideDragTo([-2, 60], { x: 10, y: 280 }, false);
guideDragEnd([-2, 60], { x: 10, y: 280 }, false);
check(guidesOf(useStore.getState().doc).length === 1 && !guideDragging(), "gu.3 let go on the ruler: no guide");

// gu.4: the layer takes a press on the guide's line
const layer = canvasLayers().find((l) => l.id === "m.guides")!;
const info = { scale: 4, ox: 40, oy: 40, tol: 1.5, width: 800, height: 600 };
check(!!layer.hit?.([70, 50.5], info) && !layer.hit?.([70, 55], info), "gu.4 a press on the guide hits it, away from it not");
check(layer.onDrag?.({ kind: "start", p: [70, 50.5], info }) === true, "gu.4 the drag is the layer's");
layer.onDrag?.({ kind: "move", p: [70, 70.2], info });
layer.onDrag?.({ kind: "end", p: [70, 70.2], info });
check(guidesOf(useStore.getState().doc)[0].at === 70.2 && useStore.getState().past.length === 2, `gu.4 moved to 70.2 (${guidesOf(useStore.getState().doc)[0].at})`);
layer.onDrag?.({ kind: "start", p: [70, 70.2], info });
layer.onDrag?.({ kind: "move", p: [70, -6], info });
layer.onDrag?.({ kind: "end", p: [70, -6], info });
check(guidesOf(useStore.getState().doc).length === 0, "gu.4 dragged back onto the top ruler: removed");
useStore.getState().undo();
check(guidesOf(useStore.getState().doc).length === 1, "gu.4 Undo brings it back");
setSnapOn({ show: false });
check(!layer.hit?.([70, 70.2], info) && layer.visible?.() === false, "gu.4 hidden guides: not drawn, no press");
setSnapOn({ show: true });

// gu.5: the object's bottom edge is at y 20
useStore.setState({ smartGuides: true });
rulerPress("y", [60, -5]);
setCanvasPointer("select", [60, 20.6]);
guideDragTo([60, 20.6], px([60, 20.6]), false);
check(!!canvasPointer().snapped && canvasPointer().snapped![1] === 20, "gu.5 the guide snaps to the object's edge: the canvas is told");
guideDragEnd([60, 20.6], px([60, 20.6]), false);
check(guidesOf(useStore.getState().doc).some((g) => g.axis === "y" && g.at === 20), "gu.5 let go there: at 20 mm");
rulerPress("y", [60, -5]);
guideDragTo([60, 20.6], px([60, 20.6]), true);
check(!canvasPointer().snapped, "gu.5 Ctrl: no snap");
guideDragEnd([60, 20.6], px([60, 20.6]), true);

setCanvasSnapped([1, 1]);
setCanvasPointer("pen", [3, 3]);
check(!canvasPointer().snapped && !("snapped" in canvasPointer()), "gu.6 each move starts unsnapped (no field: module 0's pointer as before)");
setCanvasSnapped([3, 3]);
const cr = crossFor(canvasPointer());
check(cr.normal === CROSS_COLORS.snapped && canvasPointer().cursor![0] === 3, "gu.6 module c's cross: pink when snapped, through the snapped point");
check(crossFor({ tool: "pen", cursor: [3, 3], last: null }).normal !== CROSS_COLORS.snapped, "gu.6 not snapped: its usual colour");

const giro = readFileSync("src/nova/i18n/filum/giro.mjs", "utf8");
let redraws = 0;
const offR = onCanvasRedraw(() => redraws++);
setCanvasPointer("pen", [3, 3]);
setCanvasSnapped([3, 3]);
const r0 = redraws;
setCanvasPointer("pen", null);
check(redraws > r0, "gu.8 the snap gone (pointer off the canvas): drawn again, no pink cross left");
offR();

const tolte = (eccezioni as { tolte: { chiave?: string; schermata?: string }[] }).tolte;
check(removedMenuGaps(tolte, "menu/6").join() === "filum.menu.zoom_in" && removedMenuGaps(tolte, "menu/6/4").length === 0, "gu.7 the gap: before «Zoom in», only in View's own level");
check(tolte.some((x) => x.schermata === "menu/6/6") && /removedMenuGaps\(json\("eccezioni-i3\.json"\)\.tolte, id\)/.test(giro), "gu.7 the old submenu is a removed screen; the giro uses the gap");

off();
done("guide — menu e trascinamenti");
