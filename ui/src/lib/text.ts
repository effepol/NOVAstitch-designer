// Parametric lettering. A lettering is a group of design objects that share a
// TextSpec; whenever the spec changes the group is regenerated, so text stays
// editable (content, font, size, spacing, arc, style) after it is placed.
// The layout itself (Ink/Stitch's rules) is in textLayout.ts.

import { sameColours } from "../nova/font-creator/sameColours"; // NOVAstitch
import { loadFont, type LoadedFont } from "./fonts";
import { clampToFont, layoutText, type LetterPlace } from "./textLayout";
// NOVAstitch: the modules' lettering passes (module k: the lettering «a rami»)
import { lettersAsBefore, lettersNotJoined, runTextPasses } from "../nova/core/textPasses";
import { layoutSpec, withOwnTrim } from "../nova/core/trimOver"; // NOVAstitch
import { asSaved } from "../nova/optimizer/comeSalvato"; // NOVAstitch
import { letteringNoOptimize } from "../nova/core/noOptimize"; // NOVAstitch (module m, B100)
import { letteringTrims } from "../nova/core/letteringTrims"; // NOVAstitch (module q, 31/12, Architect, rev 3102)
export { clampToFont, fontSizeRange, sizeForFont } from "./textLayout";
import type { DesignObject, FillParams, Vec2 } from "../types";

export type TextStyle = "fill" | "border" | "fillBorder" | "outline";

export interface TextSpec {
  group: string;
  content: string;
  font: string;
  /** Cap height in mm. */
  size: number;
  /** Extra space between letters, mm. Embroidery fonts: at the font's own
   *  size, scaling with the letters (Ink/Stitch letter spacing). */
  letterSpacing: number;
  /** Extra space between words, mm (Ink/Stitch word spacing; scales like the letter spacing). */
  wordSpacing?: number;
  /** Multiplier of the font's line height. */
  lineSpacing: number;
  /** "block": every line spread to the widest one by widening the gaps
   *  between words (Ink/Stitch Block); "blockLetters": a line of one word
   *  is spread between its letters instead (Block, letter spacing). */
  align: "left" | "center" | "right" | "block" | "blockLetters";
  /** Bend in degrees: > 0 arches up (top of a badge), < 0 dips down. */
  arc: number;
  rotation: number;
  /** Alignment point of the first baseline (mm). */
  anchor: Vec2;
  /** Outline fonts only. */
  style: TextStyle;
  borderWidth: number;
  fillAngle: number;
  thread: string;
  borderThread: string;
  /** Embroidery fonts with several colours: thread per font colour. */
  palette?: string[];
  /** Which part of the lettering this object is. */
  role?: "fill" | "border" | "outline" | "glyph";
  /** Font colour index of a glyph object. */
  colorIndex?: number;
  /** Embroidery fonts: the fill of the letters' filled areas — "font" (as
   *  the font is digitized, the default) or a fill method instead. */
  fill?: "font" | FillParams["method"];
  /** Cross-stitch fonts: crosses grow with the letters (the designed pattern
   *  at every size) instead of keeping the font's cross size; unset: as the
   *  font says (Ink/Stitch scale_cross_stitch_pattern). */
  crossScale?: boolean;
  /** The fill the font is digitized with (set when generated, for the panel). */
  fontFill?: FillParams["method"];
  /** Embroidery fonts: trim after every letter, word or line (Ink/Stitch's
   *  lettering trims); the font's own trims are always kept. */
  trims?: "never" | "letter" | "word" | "line";
  /** Fonts that allow it (Ink/Stitch "sortable"): sew the font's colours in
   *  the order of their colour sort index within the whole text, each line or
   *  each word (Ink/Stitch colour sort) — fewer colour changes. */
  colorSort?: "off" | "all" | "line" | "word";
  /** Lettering along a path (Ink/Stitch "Lettering along path"): the path in
   *  design mm; it replaces the anchor, rotation and arc. */
  path?: Vec2[];
  /** Along the path: from its start, centred, to its end, or stretched over it. */
  pathAlign?: "start" | "center" | "end" | "stretch";
  /** Which side of the path the letters stand on (flip: below, upside down). */
  pathFlip?: boolean;
  /** Embroidery fonts: stitch every second line the other way round, with
   *  the font's reversed variant (Ink/Stitch "Stitch lines of text back and
   *  forth") — less travel between lines. Fonts can forbid it ("reversible"). */
  backAndForth?: boolean;
  /** Embroidery fonts with several variants: the direction the glyphs are
   *  stitched in — "ltr", "rtl", "ttb" (top to bottom) or "btt" (bottom to
   *  top); unset: the font's default variant. */
  variant?: string;
  /** NOVAstitch (lettering «a rami», module k): the number of the letter this object belongs
   *  to — from 1, as the layout counts them (spaces and characters the font lacks don't count),
   *  one number for the whole text. Embroidery fonts only; per letter (see textSettle). */
  letter?: number;
  /** NOVAstitch: the name of the glyph in the font this object comes from (embroidery fonts). */
  glyph?: string;
  /** NOVAstitch: how the lettering is built letter by letter, the same on every object (.nsd TextNova). */
  nova?: TextNova;
}

/** NOVAstitch: a point on a letter — a piece of it (its number) and how far along it, 0–1 (.nsd LetterPoint). */
export interface LetterPoint {
  piece: number;
  // NOVAstitch (module q, data, Architect): with a font file, the piece's id in the font; it wins over `piece` when the font has it
  object?: string;
  t: number;
}

/** NOVAstitch: a letter's start and/or end set by hand (only the one moved; at least one of the two). */
export type ManualEnds = { char: string } & ({ start: LetterPoint; end?: LetterPoint } | { start?: LetterPoint; end: LetterPoint });

/** NOVAstitch: the lettering «a rami» (.nsd TextNova); every field optional, with the standard's defaults. */
export interface TextNova {
  /** Where each letter starts and ends: as the font says (default), nearest to or farthest from its neighbours. */
  ends?: "font" | "near" | "far";
  /** From one letter to the next: a trim, a jump or a joining run; unset: as the font and the program decide. */
  link?: "trim" | "jump" | "join";
  /** Starts and ends set by hand, by letter number (text.letter). */
  manual?: Record<string, ManualEnds>;
  /** The letters were split into their own objects (once true, it stays true). */
  split?: boolean;
  /** The same distance between every two letters of a word, thread to thread, mm; unset: the font's (core/letterGap.ts). */
  letterGap?: number;
  /** Within the lettering a way over nothing longer than this (mm) is trimmed, a shorter one is not; unset: the design's
   *  machine.sewThrough. Read by the engine (core/trimOver.ts). */
  trimOver?: number;
  /** `trimOver` does not hold now: the lettering is as «Optimise design» made it, with the design's rules. */
  trimOverRests?: boolean;
}

export const DEFAULT_TEXT: Omit<TextSpec, "group" | "anchor" | "thread" | "borderThread" | "font"> = {
  content: "Text",
  // the default font's own size (Amitaclo, 23 mm): new lettering starts at the size it is digitized for
  size: 23,
  letterSpacing: 0,
  lineSpacing: 1,
  align: "center",
  arc: 0,
  rotation: 0,
  style: "fill",
  borderWidth: 1.2,
  fillAngle: 45,
};

/** The size a new lettering in `font` starts at: the font's own size (in its range). */
export function startSize(font: LoadedFont | null | undefined, fallback = DEFAULT_TEXT.size): number {
  return font?.kind === "embroidery" && font.size > 0 ? clampToFont(font.size, font) : fallback;
}

/** Generate the objects of a lettering for its spec. NOVAstitch: then the modules' lettering passes
 *  (nova/core/textPasses.ts); `before`: the lettering's objects before an edit, for them. */
export async function generateText(spec: TextSpec, before?: readonly DesignObject[]): Promise<DesignObject[]> {
  return layoutLettering(spec, await loadFont(spec.font), before);
}

/** NOVAstitch: a lettering laid out with a font already loaded, through the modules' passes. Its letters are the same
 *  whatever its own length for a trim, written on them afterwards (core/trimOver.ts). */
export async function layoutLettering(spec: TextSpec, font: LoadedFont, before?: readonly DesignObject[]): Promise<DesignObject[]> {
  const plain = layoutSpec(spec);
  if (lettersAsBefore.has(spec)) lettersAsBefore.add(plain);
  if (lettersNotJoined.has(spec)) lettersNotJoined.add(plain); // NOVAstitch (module q, data, Architect, B124)
  const letters = await layoutLetters(plain, font, before);
  // NOVAstitch (module q, data, Architect, rev 2782, 2795)
  const coloured = withOwnTrim(font.kind === "embroidery" && font.sameColours ? sameColours(letters) : letters, spec);
  // NOVAstitch (module m, B100): «Non ottimizzare» as the font says, or as the person chose (after q's)
  // NOVAstitch (module q, data, Architect, rev 2808): last, with the decimals its file keeps, that it is sewn the same when
  // it is opened again
  // NOVAstitch (module q, 31/12, Architect, rev 3102): its own trims marked
  return asSaved(letteringNoOptimize(letteringTrims(coloured, spec), font, before));
}

async function layoutLetters(spec: TextSpec, font: LoadedFont, before?: readonly DesignObject[]): Promise<DesignObject[]> {
  const letters = new Map<number, LetterPlace>();
  const objects = await layoutText(spec, font, letters);
  return runTextPasses(spec, objects, { ...(before ? { before } : {}), ...(letters.size ? { letters } : {}) });
}

export const groupOf = (o: DesignObject) => o.text?.group;

/** Members of a lettering, in document order. */
export function members(objects: DesignObject[], group: string) {
  return objects.filter((o) => o.text?.group === group);
}
