// Rev 2294, 2371 (the human decision-maker, B5), 2372 (B6), B12: the fills «Ottimizza disegno» (strada A) sews in its route.
// One definition (rev 2275): only tatami and its varieties enter the route, because only their rows are planned toward
// the E the route gives (the engine's top_start / finish_at, module 0); every other fill stays as drawn, like a locked
// object: its place, its S and E, its stitches.
import type { DesignObject } from "../../types";

/** Why a fill stays out of the route (null: it enters). */
export function fillKept(o: DesignObject): string | null {
  const s = o.stitch as { type: string; method?: string; gradient?: unknown; tartan?: unknown; ramp?: unknown; endRowSpacing?: number; gradientDensity?: boolean };
  if (s.type !== "fill") return "not a fill";
  // tatami and its varieties: carving (carve), «Casuale» (lengthRange / offsetRange with seed), length and offset
  // patterns (lengthPattern / offsetPattern), random length (randomLength), staggers
  if ((s.method ?? "tatami") !== "tatami") return `method ${s.method}`;
  // a colour layer of a gradient (blend and the others), a tartan layer: one layer of a piece made of several, kept
  if (s.gradient) return "gradient layer";
  if (s.tartan) return "tartan layer";
  // a density gradient (ramp, end row spacing): not a variety named by the decision, kept
  if (s.ramp) return "density ramp";
  if ((s.endRowSpacing ?? 0) > 0) return "end row spacing";
  return null;
}

/**
 * Why Ottimizza leaves an object of this stitch type as it is (null: it may work it), by the stitch type alone, never by
 * the shape (B103, the human decision-maker, rev 2779: the Sequence shows «Non ottimizzare» by itself for these). Every fill but
 * tatami and its varieties (fillKept); a satin over foam, bisatin or multi-column; an appliqué; a running line with
 * ripple or zigzag. The one list: the route's filters (stradaA.ts) leave out these and the interface reads it here.
 */
export function stitchKept(o: DesignObject): string | null {
  const s = o.stitch as { type: string; foam?: unknown; bisatin?: boolean; multi?: boolean; ripple?: unknown; zigzag?: unknown };
  if (s.type === "fill") return fillKept(o);
  if (s.type === "satin") return s.foam ? "satin over foam" : s.bisatin ? "bisatin" : s.multi ? "multi-column" : null;
  if (s.type === "applique") return "appliqué";
  if (s.type === "running") return s.ripple ? "ripple" : s.zigzag ? "zigzag" : null;
  return null;
}

/** A fill the route may sew (rev 2371): tatami and its varieties. */
export const routeFill = (o: DesignObject) => fillKept(o) === null;
