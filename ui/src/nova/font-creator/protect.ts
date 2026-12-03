// Module k (Font Creator): what saving writes on every glyph object (step 13
// and 10 of Ink/Stitch's font creation; test k.30). The values are the ones
// most of Ink/Stitch's own fonts carry (the 135 bundled with the program):
// minimum jump 3 mm, minimum stitch 0.5 mm, satin stitches at most 7 mm
// (the widest satin of the font's guides; a shorter limit chosen on a satin stays). The last object of a glyph ends
// with a lock even when the next letter follows without a trim.

import type { DesignObject } from "../../types";

export const PROTECTIONS = { minJump: 3, minStitch: 0.5, satinMaxStitch: 7 } as const;

/** A glyph's objects as saved: the protections on each, a forced lock on the last. */
export function protectGlyph(objs: DesignObject[]): DesignObject[] {
  return objs.map((o, i) => {
    const p: DesignObject = { ...o, minJump: PROTECTIONS.minJump, minStitch: PROTECTIONS.minStitch };
    // a shorter limit the user chose stays; none (0) or a longer one becomes 7 mm
    if (p.stitch.type === "satin" && !(p.stitch.maxStitchLength > 0 && p.stitch.maxStitchLength <= PROTECTIONS.satinMaxStitch))
      p.stitch = { ...p.stitch, maxStitchLength: PROTECTIONS.satinMaxStitch };
    if (i === objs.length - 1) p.forceLock = true;
    return p;
  });
}
