// Operazioni fra forme on screen (rev 2268, 2276): the four buttons and «Scambia» in the selection bar
// (module 0's registerSelectionButton), who commands and who undergoes on the canvas (A blue solid,
// B orange dashed, each with its word), and Filum's combineShapes (the Forma menu, the Shape Builder's
// buttons) through the rule (registerShapeBoolean).

import { createElement } from "react";
import { useStore } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { flatten } from "../../lib/geometry";
import { registerCanvasLayer, registerSelectionButton, registerShapeBoolean, type LayerInfo } from "../core/registry";
import { t } from "../core/i18n";
import { FormeIcon } from "./icons";
import { shapeOp, shapeOpOff, swapCommander, unitsOf, type ShapeOp } from "./forme";
import { splitGroupOf } from "./group";
import { satinOutline } from "./outline";
import { hoveredButton } from "./rigaHover";

export const A_COLOR = "#1f6feb";
export const B_COLOR = "#e8590c";
const OPS: ShapeOp[] = ["unite", "minusFront", "intersect", "exclude"];

/** The lines that show a shape: a fill's outlines, a satin's outline, a running stitch's line; a group: its shape. */
export function unitLines(doc: StitchDocument, unit: string[]): { pts: Vec2[]; closed: boolean }[] {
  const g = splitGroupOf(doc, unit[0]);
  const objs: DesignObject[] = g ? [g.source] : unit.map((id) => doc.objects.find((o) => o.id === id)!).filter(Boolean).slice(0, 1);
  return objs.flatMap((o) => {
    if (o.stitch.type === "satin") {
      const r = satinOutline(o);
      return r ? [{ pts: r, closed: true }] : [];
    }
    return o.paths.map((sp) => ({ pts: flatten(sp, 16), closed: !!sp.closed }));
  });
}

/** Who commands and who undergoes (shown while two shapes or more are selected and the pointer is on an operation, rev 2338). */
function drawRoles(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  const s = useStore.getState();
  const units = unitsOf(s.doc, s.selection);
  if (units.length < 2) return;
  const px = 1 / info.scale;
  units.forEach((u, k) => {
    const a = k === 0;
    const col = a ? A_COLOR : B_COLOR;
    const lines = unitLines(s.doc, u);
    if (!lines.length) return;
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = (a ? 3.5 : 3) * px;
    ctx.setLineDash(a ? [] : [7 * px, 5 * px]);
    for (const l of lines) {
      ctx.beginPath();
      l.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      if (l.closed) ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
    // the word above the shape: A's at its top-right corner, B's at its top-left (two shapes side by side don't share it)
    const pts = lines.flatMap((l) => l.pts);
    const x = a ? Math.max(...pts.map((p) => p[0])) : Math.min(...pts.map((p) => p[0]));
    const y = Math.min(...pts.map((p) => p[1]));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(px, px);
    ctx.setLineDash([]);
    const text = t(a ? "m.forme.commands" : "m.forme.undergoes");
    ctx.font = "bold 13px sans-serif";
    const w = ctx.measureText(text).width + 18;
    if (a) ctx.translate(-w + 8, 0);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(-4, -30, w, 24, 12);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 5, -18);
    ctx.restore();
  });
}

/** The selection bar's buttons, the canvas layer and the hook; returns the function that removes them. */
export function registerFormeUi(): () => void {
  const now = () => useStore.getState();
  const offs = [
    ...OPS.map((op) =>
      registerSelectionButton({
        id: `m.forme.${op}`,
        module: "m",
        label: `m.forme.${op}`,
        title: `m.forme.tip.${op}`,
        icon: ({ size }) => createElement(FormeIcon, { op, size: size ?? 15 }),
        enabled: (selection) => shapeOpOff(now().doc, selection, op),
        run: () => void shapeOp(op),
      }),
    ),
    registerSelectionButton({
      id: "m.forme.swap",
      module: "m",
      label: "m.forme.swap",
      title: "m.forme.tip.swap",
      icon: ({ size }) => createElement(FormeIcon, { op: "swap", size: size ?? 15 }),
      enabled: (selection) => (unitsOf(now().doc, selection).length < 2 ? t("m.forme.pickTwo") : null),
      run: () => now().select(swapCommander(now().doc, now().selection)),
    }),
    registerCanvasLayer({ id: "m.forme.roles", module: "m", z: "over", draw: drawRoles, visible: () => now().tool === "select" && !!hoveredButton()?.startsWith("m.forme.") && unitsOf(now().doc, now().selection).length > 1 }),
    // rev 2332: Object ▸ Combine shapes and the Shape Builder's buttons with the bar's names, tips and rule
    registerShapeBoolean({
      id: "m.forme",
      module: "m",
      run: (op) => shapeOp(op),
      label: (op) => t(`m.forme.${op}`),
      tip: (op) => t(`m.forme.tip.${op}`),
      off: (op) => shapeOpOff(now().doc, now().selection, op),
    }),
  ];
  return () => offs.forEach((off) => off());
}
