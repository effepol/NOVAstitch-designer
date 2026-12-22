// Tracciati senza punto sulla tela (rev 2343, decisione del decisore): a «none» object is artwork, not embroidery, and
// looks it: a vector line (its outline, in its colour) and at most a light veil inside its closed parts, whatever
// stitch nova.suggested holds. An open path (an SVG stroke) is never filled.

import type { DesignObject } from "../../types";
import { pathsToPath2D } from "../../lib/geometry";

/** The veil inside a closed tracciato (alpha). */
export const VEIL = 0.08;
/** The line's width, in screen px. */
export const LINE_PX = 1.5;

export function drawTracciato(ctx: CanvasRenderingContext2D, o: DesignObject, color: string, scale: number): void {
  const closed = o.paths.filter((sp) => sp.closed);
  ctx.save();
  if (closed.length) {
    ctx.globalAlpha = VEIL;
    ctx.fillStyle = color;
    ctx.fill(pathsToPath2D(closed), "evenodd");
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = LINE_PX / scale;
  ctx.stroke(pathsToPath2D(o.paths));
  ctx.restore();
}
