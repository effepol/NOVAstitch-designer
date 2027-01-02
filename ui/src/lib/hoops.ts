// Hoop presets: the stitchable field of popular frames, grouped by brand.
// Width × height as the frame sits on the machine (height = front to back):
// domestic flat-bed machines take most frames portrait, Brother PR
// multi-needle frames are landscape. Sizes are the embroidery area (not the
// outer frame) from the manufacturers' manuals / product pages, cross-checked
// with Embird's hoop list, the KDE Liberty hoop table and dealer charts.
// Oval and round hoops carry shape "oval": the field is the ellipse inside
// width × height.

import { listHoops } from "../nova/base-presets/base";
import type { Hoop } from "../types";

export interface HoopPreset extends Hoop {
  /** Name without the brand prefix. */
  label: string;
  brand: string;
}

// NOVAstitch (module q, data, Architect): the hoops are base presets, in nova/base-presets/telai.nsd (names, sizes,
// shapes, groups, in this list's order). Here: what a group's names begin with, left out of the label.
const PREFIX: Record<string, string> = {
  "Generic": "",
  "Brother / Baby Lock": "Brother",
  "Brother PR (multi-needle)": "Brother PR",
  "Janome / Elna": "Janome",
  "Bernina": "Bernina",
  "Pfaff / Husqvarna Viking": "Pfaff/Viking",
  "Singer": "Singer",
};

export const HOOPS: HoopPreset[] = listHoops.map(({ name, width, height, shape, brand }) => {
  const prefix = PREFIX[brand];
  return { brand, label: prefix ? name.slice(prefix.length + 1) : name, width, height, ...(shape === "oval" ? { shape } : {}), name };
});

export const HOOP_GROUPS: string[] = [...new Set(HOOPS.map((h) => h.brand))];

const sameShape = (a: Hoop, b: Hoop) => (a.shape ?? "rect") === (b.shape ?? "rect");
const sameSize = (a: Hoop, b: Hoop) => a.width === b.width && a.height === b.height && sameShape(a, b);

/** The preset a document hoop came from: same name first, else the first with the same size and shape (-1: custom). */
export function hoopIndex(hoop: Hoop): number {
  const byName = HOOPS.findIndex((h) => h.name === hoop.name && sameSize(h, hoop));
  return byName >= 0 ? byName : HOOPS.findIndex((h) => sameSize(h, hoop));
}

/** The document's copy of a preset (no menu fields). */
export const hoopOf = (h: HoopPreset): Hoop => ({ name: h.name, width: h.width, height: h.height, ...(h.shape ? { shape: h.shape } : {}) });
