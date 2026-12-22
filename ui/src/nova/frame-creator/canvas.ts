// Module q, Frame Creator, on the design: the hoop being tried, drawn over it
// while the step «Prova» is open; and the rounded corners of the design's own
// hoop, which the program draws square. Nothing here changes the design.

import { redrawCanvas, type LayerInfo } from "../core/registry";
import { hoopOfData, radiusOf, type FullHoop } from "./model";
import type { Data } from "../preset-files/types";

let trying: FullHoop | null = null;
export const triedHoop = (): FullHoop | null => trying;
/** null: the step is left. */
export function tryHoop(d: Data | null): void {
  trying = d ? hoopOfData(d) : null;
  // both layers: the design's own corners hide while a hoop is tried
  redrawCanvas();
  redrawCanvas(true);
}

const accent = () => (globalThis.document ? getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() : "") || "red";

function outline(ctx: CanvasRenderingContext2D, h: FullHoop): void {
  ctx.beginPath();
  if (h.shape === "oval") ctx.ellipse(h.width / 2, h.height / 2, h.width / 2, h.height / 2, 0, 0, Math.PI * 2);
  else ctx.roundRect(0, 0, h.width, h.height, radiusOf(h));
}

export function drawTried(ctx: CanvasRenderingContext2D, info: LayerInfo): void {
  if (!trying) return;
  ctx.save();
  ctx.strokeStyle = accent();
  ctx.lineWidth = 2 / info.scale;
  outline(ctx, trying);
  ctx.stroke();
  if (trying.outer) {
    const { width, height } = trying.outer;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1 / info.scale;
    ctx.setLineDash([6 / info.scale, 4 / info.scale]);
    ctx.strokeRect((trying.width - width) / 2, (trying.height - height) / 2, width, height);
  }
  ctx.restore();
}

export function drawCorners(ctx: CanvasRenderingContext2D, info: LayerInfo, hoop: FullHoop): void {
  if (trying || !radiusOf(hoop)) return;
  ctx.save();
  ctx.strokeStyle = info.dark ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.5)";
  ctx.lineWidth = 1.25 / info.scale;
  outline(ctx, hoop);
  ctx.stroke();
  ctx.restore();
}
