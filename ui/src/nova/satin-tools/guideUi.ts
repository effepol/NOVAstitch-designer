// Guide dai righelli (rev 2333, 2336), on screen: the guides drawn across the canvas, dragged out of the rulers
// (the canvas hands a press on a ruler to rulerPress), moved with the select tool, removed by dragging them back
// onto their ruler; View ▸ «Snap to», «Show guides», «Clear all guides»; the snapped point marked with a pink cross.

import { useStore } from "../../store";
import type { StitchDocument, Vec2 } from "../../types";
import type { MenuItem } from "../../components/menuModel";
import { canvasPointer, onCanvasPointer, redrawCanvas, registerCanvasLayer, setCanvasSnapped, type LayerInfo } from "../core/registry";
import { RULER } from "../../canvas/render";
import type { SnapTargets } from "../../canvas/transform";
import { t } from "../core/i18n";
import { addGuide, guidesOf, moveGuide, moveTargetsWith, removeGuide, clearGuides, setSnapOn, snapOn, snapPointWith, type NovaGuide, type SnapOn } from "./guide";

const now = useStore.getState;

/** The guide colour: cyan, apart from the selection's blue, the cross's red, green and pink. */
const GUIDE = "#0EA5E9";
const PINK = "#EC4899";
/** Pixels from a guide's line that still take it. */
const GRAB = 5;
/** Pixels a guide snaps from. */
const SNAP = 6;

/** Every switch as it is now: module m's three and Filum's two (snap to points, smart guides). */
export function snapNow(): SnapOn {
  const s = now();
  const k = snapOn();
  // hidden guides do not snap (w, rev 2351)
  return { guides: k.guides && k.show, nodes: s.prefs.snapPoints, grid: k.grid, objects: s.smartGuides, hoop: k.hoop };
}

const gridNow = () => {
  const s = now();
  return { show: s.showGrid && s.viewMode !== "realistic", step: s.gridStep, scale: s.view.scale };
};

/**
 * Where a point placed on the canvas lands (the pen, curve and satin tools' clicks, the node tool's drags): `node`
 * is the canvas's own node snap (null when off or none). The canvas is told (pink cross). Null: not snapped.
 */
export function pointSnap(p: Vec2, tol: number, node: Vec2 | null, exclude?: Set<string>): Vec2 | null {
  const q = snapPointWith(now().doc, p, tol, snapNow(), gridNow(), node, exclude);
  setCanvasSnapped(q);
  return q;
}

/** Targets for moving and scaling objects: guides, other objects, the hoop, as switched (null: none). */
export const moveTargets = (doc: StitchDocument, exclude: Set<string>): SnapTargets | null => moveTargetsWith(doc, exclude, snapNow());

/** A move or scale snapped (canvas/transform.ts snapBox gave guides): the pink cross at the pointer. */
export function boxSnapped(snapped: boolean, p: Vec2): void {
  setCanvasSnapped(snapped ? p : null);
}

// ---------------------------------------------------------------------------------------------------------------
// the drag: out of a ruler (index null) or of a guide on the canvas

interface Drag {
  index: number | null;
  axis: "x" | "y";
  at: number;
  /** Over its ruler: let go there, no guide (a new one is not made, a moved one goes). */
  out: boolean;
}
let drag: Drag | null = null;

export const guideDragging = (): boolean => drag !== null;

/** A press on a ruler: axis "y" from the top one (a horizontal guide), "x" from the left one. */
export function rulerPress(axis: "x" | "y", p: Vec2): void {
  drag = { index: null, axis, at: p[axis === "x" ? 0 : 1], out: true };
  redrawCanvas();
}

/** The pointer at `p` (mm) and `px` (canvas px); `ctrl`: no snapping. */
export function guideDragTo(p: Vec2, px: { x: number; y: number }, ctrl: boolean): void {
  if (!drag) return;
  const k = drag.axis === "x" ? 0 : 1;
  drag.out = (drag.axis === "x" ? px.x : px.y) < RULER;
  const doc = now().doc;
  // the guide being moved is not a target for itself
  const others = drag.index === null ? doc : removeGuide(doc, drag.index);
  const tol = SNAP / now().view.scale;
  const q = ctrl || drag.out ? null : snapPointWith(others, p, tol, { ...snapNow(), nodes: false }, gridNow(), null);
  const v = q && q[k] !== p[k] ? q[k] : null;
  drag.at = round(v ?? p[k]);
  setCanvasSnapped(v === null ? null : k === 0 ? [v, p[1]] : [p[0], v]);
  redrawCanvas();
}

/** Let go: a new guide is added, a moved one moves, over its ruler it goes; each one undo step. */
export function guideDragEnd(p: Vec2, px: { x: number; y: number }, ctrl: boolean): void {
  if (!drag) return;
  guideDragTo(p, px, ctrl);
  const d = drag;
  drag = null;
  const doc = now().doc;
  const was = d.index === null ? null : guidesOf(doc)[d.index];
  if (d.index === null) {
    if (!d.out) now().commit((x) => addGuide(x, { axis: d.axis, at: d.at }));
  } else if (d.out) now().commit((x) => removeGuide(x, d.index!));
  else if (was && was.at !== d.at) now().commit((x) => moveGuide(x, d.index!, d.at));
  setCanvasSnapped(null);
  redrawCanvas();
}

const round = (v: number) => Math.round(v * 100) / 100;

/** The guide whose line is within `tol` mm of `p`, the nearest. */
function guideAt(doc: StitchDocument, p: Vec2, tol: number): number | null {
  let best: number | null = null;
  let bd = tol;
  guidesOf(doc).forEach((g, i) => {
    const d = Math.abs(p[g.axis === "x" ? 0 : 1] - g.at);
    if (d <= bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}

// ---------------------------------------------------------------------------------------------------------------
// drawn on the canvas

function drawGuides(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  const px = 1 / info.scale;
  const x0 = -info.ox / info.scale;
  const x1 = ((info.width ?? 0) - info.ox) / info.scale;
  const y0 = -info.oy / info.scale;
  const y1 = ((info.height ?? 0) - info.oy) / info.scale;
  const line = (g: NovaGuide, live: boolean, out: boolean) => {
    ctx.strokeStyle = out ? "rgba(14, 165, 233, 0.45)" : GUIDE;
    ctx.lineWidth = (live ? 1.5 : 1) * px;
    ctx.setLineDash?.(out ? [4 * px, 4 * px] : []);
    ctx.beginPath();
    if (g.axis === "x") {
      ctx.moveTo(g.at, y0);
      ctx.lineTo(g.at, y1);
    } else {
      ctx.moveTo(x0, g.at);
      ctx.lineTo(x1, g.at);
    }
    ctx.stroke();
  };
  ctx.save?.();
  guidesOf(now().doc).forEach((g, i) => {
    if (drag && drag.index === i) return;
    line(g, false, false);
  });
  if (drag) line({ axis: drag.axis, at: drag.at }, true, drag.out);
  ctx.setLineDash?.([]);
  ctx.restore?.();
}

/** The pink cross at the snapped point (with or without module c's cross on). */
function drawSnapped(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  const at = canvasPointer().snapped;
  if (!at) return;
  const px = 1 / info.scale;
  const r = 9 * px;
  ctx.save?.();
  ctx.strokeStyle = PINK;
  ctx.lineWidth = 2 * px;
  ctx.beginPath();
  ctx.moveTo(at[0] - r, at[1]);
  ctx.lineTo(at[0] + r, at[1]);
  ctx.moveTo(at[0], at[1] - r);
  ctx.lineTo(at[0], at[1] + r);
  ctx.stroke();
  ctx.restore?.();
}

// ---------------------------------------------------------------------------------------------------------------
// View menu

/** View ▸ «Snap to», each switch a tick (Ctrl while dragging: none). */
export function snapMenu(): MenuItem {
  const s = now();
  const k = snapOn();
  const tick = (key: string, on: boolean, flip: () => void, hint?: string): MenuItem => ({ label: t(`m.snap.${key}`), checked: on, run: flip, hint, nova: "m" });
  return {
    label: t("m.snap.menu"),
    hint: t("m.snap.ctrlHint"),
    nova: "m",
    sub: [
      tick("guides", k.guides, () => setSnapOn({ guides: !snapOn().guides })),
      tick("nodes", s.prefs.snapPoints, () => now().setPrefs({ snapPoints: !now().prefs.snapPoints })),
      tick("grid", k.grid, () => setSnapOn({ grid: !snapOn().grid }), t("m.snap.gridHint")),
      tick("objects", s.smartGuides, () => now().set({ smartGuides: !now().smartGuides })),
      tick("hoop", k.hoop, () => setSnapOn({ hoop: !snapOn().hoop })),
    ],
  };
}

/** View ▸ «Show guides» and «Clear all guides». */
export function guideMenu(): MenuItem[] {
  const none = !guidesOf(now().doc).length;
  return [
    {
      label: t("m.guide.show"),
      hint: t("m.guide.showHint"),
      checked: snapOn().show,
      nova: "m",
      run: () => {
        setSnapOn({ show: !snapOn().show });
        redrawCanvas();
      },
    },
    { label: t("m.guide.clear"), disabled: none, nova: "m", run: () => !none && now().commit((d) => clearGuides(d)) },
  ];
}

/** The guides' canvas layer (drawn, pressed with the select tool) and the snapped point's pink cross. */
export function registerGuides(): () => void {
  const offs = [
    registerCanvasLayer({
      id: "m.guides",
      module: "m",
      z: "over",
      visible: () => snapOn().show,
      draw: drawGuides,
      hit: (p, info) => snapOn().show && guideAt(now().doc, p, Math.max(info.tol, GRAB / info.scale)) !== null,
      onDrag: (e) => {
        const px = { x: e.p[0] * e.info.scale + e.info.ox, y: e.p[1] * e.info.scale + e.info.oy };
        if (e.kind === "start") {
          const i = guideAt(now().doc, e.p, Math.max(e.info.tol, GRAB / e.info.scale));
          if (i === null) return false;
          const g = guidesOf(now().doc)[i];
          drag = { index: i, axis: g.axis, at: g.at, out: false };
          return true;
        }
        if (e.kind === "move") guideDragTo(e.p, px, false);
        else guideDragEnd(e.p, px, false);
      },
    }),
    registerCanvasLayer({ id: "m.snapped", module: "m", z: "over", draw: drawSnapped }),
    // the pink cross goes with the snap (the pointer left the canvas, or moved away): draw again
    (() => {
      let had = false;
      return onCanvasPointer((p) => {
        const has = !!p.snapped;
        if (had && !has) redrawCanvas();
        had = has;
      });
    })(),
  ];
  return () => offs.forEach((off) => off());
}
