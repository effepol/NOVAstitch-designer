// Module k (Font Creator): a font being made. Its Ink/Stitch part (font.json's
// fields, the glyphs' objects) and the work in progress, which font.json keeps
// in its `nova` block (schema/font-nova.schema.json): font height and guides
// moved by hand, the state of each glyph, its reference outline, its margins,
// what was retouched on it by hand, the groups still to assign. Pure.

import { FONT_INFO_DEFAULTS } from "../../lib/letteringTools";
import type { DesignObject, Thread } from "../../types";
import { CHARS, groupOf, type GroupId } from "./charset";
import { defaultGuides, GUIDE_IDS, FIXED_GUIDES, type GuideId, type GuideState } from "./guides";

export type GlyphStatus = "todo" | "doing" | "done";
export const GLYPH_STATUSES: readonly GlyphStatus[] = ["todo", "doing", "done"];

export type LetterSide = "start" | "end";
export const LETTER_SIDES: readonly LetterSide[] = ["start", "end"];

export interface GlyphEntry {
  status: GlyphStatus;
  /** The glyph's digitizing: what ltr.svg holds (mm, baseline at y = 0, y down). */
  objects: DesignObject[];
  /** The loaded outline: SVG path data in mm. A reference only: not sewn, not exported. */
  reference: string[];
  /** Side margins in mm (left of the glyph, right of it); null: the default side bearing. */
  margins: { left: number; right: number } | null;
  /** Parameters retouched by hand on this glyph: «Applica a tutte» leaves them. */
  edited: string[];
  /**
   * The letter's start or end the program may choose, though a point is set on its piece. Without it a point set is
   * the digitizer's and stays: in a font already saved, one put by hand and one computed look the same.
   */
  free?: LetterSide[];
  /** The right-to-left version (rtl.svg), when the font has one; empty: none. */
  rtlObjects: DesignObject[];
}

/** A group of a loaded SVG with no character of its own: the user assigns it (test k.39). */
export interface Unassigned {
  id: string;
  /** What the file called it (id or label), "" when nothing. */
  label: string;
  reference: string[];
}

export type FontInfo = typeof FONT_INFO_DEFAULTS & Record<string, unknown>;

export interface FontProject {
  /** font.json's Ink/Stitch fields (lengths in px, as Ink/Stitch writes them). */
  info: FontInfo;
  guides: GuideState;
  glyphs: Record<string, GlyphEntry>;
  /** The threads the glyphs' objects use (one colour: multicolour fonts come later). */
  threads: Thread[];
  unassigned: Unassigned[];
  /** The outlines loaded are not the user's own (decision 3: the licence of the source). */
  notAuthor: boolean;
  /** The font has a right-to-left version (rtl.svg). */
  rtl: boolean;
  /** Fields of the nova block this version doesn't know: kept as they are. */
  novaExtra: Record<string, unknown>;
  /** The source's copyright lines (its TTF, its OFL.txt), for LICENSE: kept there, not in font.json. */
  copyright?: string[];
  // NOVAstitch (module q, data, Architect, B94)
  /** Who made the embroidery, as the person wrote it; never filled in by the program. */
  author?: string;
  // NOVAstitch (module q, data, Architect, B132)
  /** «Don't optimize», as the person set it; absent: on by itself when the font is a filled one (noOptimize.ts). */
  noOptimize?: boolean;
}

/** The thread of a new font. */
export const defaultThread = (): Thread => ({ id: "k1", name: "Nero", color: "#000000", brand: "", code: "" });

export const emptyGlyph = (): GlyphEntry => ({ status: "todo", objects: [], reference: [], margins: null, edited: [], rtlObjects: [] });

/** A new font: no name, no licence yet (the user must choose one: test k.5), the default guides. */
export function newFont(): FontProject {
  return {
    info: { ...FONT_INFO_DEFAULTS, keywords: [], horiz_adv_x: {}, kerning_pairs: {}, font_license: "", auto_satin: false },
    guides: defaultGuides(),
    glyphs: {},
    threads: [defaultThread()],
    unassigned: [],
    notAuthor: false,
    rtl: false,
    novaExtra: {},
  };
}

export const glyphOf = (f: FontProject, ch: string): GlyphEntry => f.glyphs[ch] ?? emptyGlyph();

/** One cell of the grid. Its label is the cell's, not the glyph's: never exported (tests k.1, k.2). */
export interface Cell {
  char: string;
  group: GroupId;
  optional: boolean;
  label: { text: string; corner: "top-right" };
  status: GlyphStatus;
}

/** The grid: one cell for every character of the list, in order (test k.1). */
export function cells(f: FontProject): Cell[] {
  return CHARS.map((char) => {
    const g = groupOf(char)!;
    return { char, group: g.id, optional: g.optional, label: { text: char, corner: "top-right" }, status: glyphOf(f, char).status };
  });
}

// ---------------------------------------------------------------------------
// The nova block of font.json

export const FONT_NOVA_SCHEMA = 1;

/** The author in the nova block: this program's own field, so under its key (SPEC §9). */
const AUTHOR_KEY = "app.novastitch.designer.author";
/** «Don't optimize», under its key for the same reason (module q, B132). */
const NO_OPTIMIZE_KEY = "app.novastitch.designer.noOptimize";
const KNOWN = new Set(["schemaVersion", "capHeight", "guides", "glyphs", "unassigned", "notAuthor", "rtl", AUTHOR_KEY, NO_OPTIMIZE_KEY]);

/** Characters in a stable order: the grid's, then any other by code point (test k.35). */
const ordered = (keys: string[]) => {
  const at = (k: string) => {
    const i = CHARS.indexOf(k);
    return i < 0 ? CHARS.length : i;
  };
  return [...keys].sort((a, b) => at(a) - at(b) || (a < b ? -1 : a > b ? 1 : 0));
};

/** The nova block of the font's font.json. A glyph with nothing to keep isn't written. */
export function novaBlock(f: FontProject): Record<string, unknown> {
  const glyphs: Record<string, unknown> = {};
  for (const ch of ordered(Object.keys(f.glyphs))) {
    const g = f.glyphs[ch];
    if (g.status === "todo" && !g.reference.length && !g.margins && !g.edited.length && !g.free?.length) continue;
    glyphs[ch] = {
      status: g.status,
      ...(g.reference.length ? { reference: [...g.reference] } : {}),
      ...(g.margins ? { margins: { left: g.margins.left, right: g.margins.right } } : {}),
      ...(g.edited.length ? { edited: [...g.edited].sort() } : {}),
      ...(g.free?.length ? { free: LETTER_SIDES.filter((x) => g.free!.includes(x)) } : {}),
    };
  }
  const manual: Record<string, number> = {};
  for (const id of GUIDE_IDS) if (f.guides.manual[id] !== undefined) manual[id] = f.guides.manual[id]!;
  return {
    ...f.novaExtra,
    schemaVersion: FONT_NOVA_SCHEMA,
    capHeight: f.guides.capHeight,
    guides: manual,
    glyphs,
    unassigned: f.unassigned.map((u) => ({ id: u.id, label: u.label, reference: [...u.reference] })),
    notAuthor: f.notAuthor,
    rtl: f.rtl,
    ...(f.author?.trim() ? { [AUTHOR_KEY]: f.author.trim() } : {}),
    ...(f.noOptimize !== undefined ? { [NO_OPTIMIZE_KEY]: f.noOptimize } : {}),
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/**
 * The work in progress from a nova block (font.json's `nova`), on top of a
 * font's other parts. What is missing or not understood keeps its default;
 * unknown fields are kept for the next save.
 */
export function readNovaBlock(raw: unknown, base: FontProject = newFont()): FontProject {
  if (!isObj(raw)) return base;
  const guides: GuideState = { capHeight: num(raw.capHeight) && num(raw.capHeight)! > 0 ? num(raw.capHeight)! : base.guides.capHeight, manual: {} };
  if (isObj(raw.guides))
    for (const [k, v] of Object.entries(raw.guides)) {
      const n = num(v);
      if (n !== null && (GUIDE_IDS as string[]).includes(k) && k !== "capHeight" && !FIXED_GUIDES.has(k as GuideId)) guides.manual[k as GuideId] = n;
    }
  const glyphs: Record<string, GlyphEntry> = { ...base.glyphs };
  if (isObj(raw.glyphs))
    for (const [ch, v] of Object.entries(raw.glyphs)) {
      if (!isObj(v)) continue;
      const g = { ...(glyphs[ch] ?? emptyGlyph()) };
      if (GLYPH_STATUSES.includes(v.status as GlyphStatus)) g.status = v.status as GlyphStatus;
      g.reference = strings(v.reference);
      g.edited = strings(v.edited);
      const free = LETTER_SIDES.filter((x) => strings(v.free).includes(x));
      if (free.length) g.free = free;
      const m = isObj(v.margins) ? v.margins : null;
      g.margins = m && num(m.left) !== null && num(m.right) !== null ? { left: num(m.left)!, right: num(m.right)! } : null;
      glyphs[ch] = g;
    }
  const unassigned = Array.isArray(raw.unassigned)
    ? raw.unassigned.filter(isObj).map((u, i) => ({ id: typeof u.id === "string" ? u.id : `u${i}`, label: typeof u.label === "string" ? u.label : "", reference: strings(u.reference) }))
    : base.unassigned;
  const novaExtra = Object.fromEntries(Object.entries(raw).filter(([k]) => !KNOWN.has(k)));
  return {
    ...base,
    guides,
    glyphs,
    unassigned,
    notAuthor: raw.notAuthor === true,
    rtl: raw.rtl === true,
    ...(typeof raw[AUTHOR_KEY] === "string" && raw[AUTHOR_KEY].trim() ? { author: raw[AUTHOR_KEY] } : {}),
    ...(typeof raw[NO_OPTIMIZE_KEY] === "boolean" ? { noOptimize: raw[NO_OPTIMIZE_KEY] } : {}),
    novaExtra,
  };
}
