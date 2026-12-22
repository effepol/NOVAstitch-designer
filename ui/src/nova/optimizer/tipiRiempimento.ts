// Rev 2294, 2371 (Signor Poletti, B5), 2372 (B6), B12: the fills «Ottimizza disegno» (strada A) sews in its route.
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

/** A fill the route may sew (rev 2371): tatami and its varieties. */
export const routeFill = (o: DesignObject) => fillKept(o) === null;
