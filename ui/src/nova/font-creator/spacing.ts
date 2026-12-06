// Module k (Font Creator): spacing and «Prova» (brief, steps 7 and 8).
// A glyph's side margins (dragged in its cell) make its advance (horiz_adv_x);
// a pair's distance, moved closer or farther in «Spaziatura», is its kerning
// (font.json kerning_pairs, "A V": px at 96 dpi, positive = closer, as
// lib/textLayout.ts applies it: x += min_x − kerning). The texts are set as the
// lettering sets them (glyphs.ts setText) and drawn as their shapes.

import { satinRails } from "../../lib/multicolorSatin";
import type { DesignObject } from "../../types";
import { guideValue } from "./guides";
import { moved, pathD, PX, r3, setText } from "./glyphs";
import type { FontProject } from "./model";

/** The sample texts (letters, not words to translate). */
export const SPACING_SAMPLE = "AVATAR HOHO noon Tavola";
export const TRY_SAMPLE = "NOVAstitch\nAVATAR 2026";

export const pairKey = (a: string, b: string) => `${a} ${b}`;

const pairs = (f: FontProject) => (f.info.kerning_pairs ?? {}) as Record<string, number>;

/** How much a pair's distance was changed, in mm (negative: closer). */
export function pairDistance(f: FontProject, a: string, b: string): number {
  const k = pairs(f)[pairKey(a, b)] ?? pairs(f)[a + b] ?? 0;
  return k ? r3(-k * PX) : 0;
}

/** The pair moved closer (negative mm) or farther; 0 takes the pair away. */
export function setPairDistance(f: FontProject, a: string, b: string, mm: number): FontProject {
  const next = { ...pairs(f) };
  delete next[a + b];
  const px = r3(-mm / PX);
  if (px) next[pairKey(a, b)] = px;
  else delete next[pairKey(a, b)];
  return { ...f, info: { ...f.info, kerning_pairs: next } };
}

/** The pairs of a text (neighbours with a glyph each), once each, in order. */
export function pairsOf(text: string): [string, string][] {
  const out: [string, string][] = [];
  for (const line of text.split("\n")) {
    const cs = Array.from(line);
    for (let i = 0; i + 1 < cs.length; i++) {
      const [a, b] = [cs[i], cs[i + 1]];
      if (a.trim() && b.trim() && !out.some(([x, y]) => x === a && y === b)) out.push([a, b]);
    }
  }
  return out;
}

/** A text of several lines set with the font, a line under the other (its leading). */
export function setLines(f: FontProject, text: string): DesignObject[] {
  const lead = Number(f.info.leading) * PX || guideValue(f.guides, "capHeight") * 1.6;
  return text.split("\n").flatMap((line, i) => moved(setText(f, line), 0, i * lead).map((o) => ({ ...o, id: `${o.id}-l${i}` })));
}

/** What objects look like, to draw them: satins as their columns, fills filled, lines as lines. */
export function shapesOf(objs: DesignObject[]): { d: string; fill: boolean }[] {
  return objs
    .filter((o) => o.visible !== false && o.stitch.type !== "none")
    .map((o) => {
      const rails = o.stitch.type === "satin" ? satinRails(o) : null;
      if (rails) {
        const [a, b] = rails;
        const pts = [...a, ...[...b].reverse()];
        return { d: "M" + pts.map((p) => `${r3(p[0])} ${r3(p[1])}`).join("L") + "Z", fill: true };
      }
      return { d: pathD(o.paths), fill: o.stitch.type === "fill" || o.paths.every((p) => p.closed) };
    });
}
