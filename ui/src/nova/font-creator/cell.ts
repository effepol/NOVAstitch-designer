// Module k (Font Creator): a cell open in the canvas. The cell is the hoop of
// the design the user digitizes in: as wide as two cap heights, as tall as the
// ascenders and descenders with room around. A glyph's objects (baseline at
// y = 0) sit in it with the baseline PAD + ascender from the top and their
// origin PAD from the left. Pure.

import type { DesignObject, Hoop } from "../../types";
import { guideValue, type GuideId } from "./guides";
import { moved } from "./glyphs";
import type { FontProject } from "./model";

export const PAD = 4;

export interface CellFrame {
  /** Hoop size in mm. */
  w: number;
  h: number;
  /** Where the glyph's origin (x = 0, baseline) is in the cell. */
  ox: number;
  oy: number;
}

export function cellFrame(f: FontProject): CellFrame {
  const cap = guideValue(f.guides, "capHeight");
  const up = Math.max(guideValue(f.guides, "ascender"), cap) + PAD;
  const down = Math.max(-guideValue(f.guides, "descender"), 0) + PAD;
  return { w: Math.ceil(cap * 2 + 2 * PAD), h: Math.ceil(up + down), ox: PAD, oy: Math.ceil(up) };
}

export const cellHoop = (f: FontProject, ch: string): Hoop => {
  const c = cellFrame(f);
  return { name: `${String(f.info.name || "Font")} · ${ch}`, width: c.w, height: c.h, shape: "rect" } as Hoop;
};

/** A glyph's objects placed in its cell. */
export const toCell = (f: FontProject, objs: DesignObject[]): DesignObject[] => {
  const c = cellFrame(f);
  return moved(objs, c.ox, c.oy);
};

/** The cell's objects back as the glyph's (baseline at y = 0). */
export const fromCell = (f: FontProject, objs: DesignObject[]): DesignObject[] => {
  const c = cellFrame(f);
  return moved(objs, -c.ox, -c.oy);
};

/** The horizontal guides drawn in the cell: their height in the cell (mm from the top) and how they look. */
export interface CellLine {
  id: GuideId | "baseline";
  y: number;
  kind: "main" | "minor";
}

export function cellLines(f: FontProject): CellLine[] {
  const c = cellFrame(f);
  const y = (id: GuideId) => c.oy - guideValue(f.guides, id);
  const main: GuideId[] = ["capHeight", "xHeight", "ascender", "descender"];
  const minor: GuideId[] = ["capOvershootTop", "lowerOvershootTop", "capOvershootBottom"];
  const ref = (id: GuideId) => (id === "capOvershootTop" ? "capHeight" : id === "lowerOvershootTop" ? "xHeight" : null);
  return [
    { id: "baseline", y: c.oy, kind: "main" },
    ...main.map((id) => ({ id, y: y(id), kind: "main" as const })),
    // the overshoots: above the cap height and the x-height, below the baseline
    ...minor.map((id) => {
      const base = ref(id);
      return { id, y: c.oy - (base ? guideValue(f.guides, base) : 0) - guideValue(f.guides, id), kind: "minor" as const };
    }),
  ];
}
