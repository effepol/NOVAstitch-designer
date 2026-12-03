// Font sources (module 0; Signor Poletti, 03/12, for module k's Font Creator): a module registers a
// source of embroidery fonts (the user's FONT folder in the app's config folder, in Ink/Stitch's
// folder format). Its fonts are listed in the lettering's font window with the bundled and downloaded
// ones, keyed "<source id>:<font key>" (the key the documents keep), and loaded like Filum's installed
// Ink/Stitch fonts (lib/fonts.ts). A source tells when its list changed (the open window reloads it),
// and a font saved again leaves the cache (forgetFont in lib/fonts.ts). No source: nothing changes.

/** One font a source offers (shown as an installed embroidery font). */
export interface SourceFont {
  /** The font's key in the source (the document keeps "<source id>:<key>"). */
  key: string;
  name: string;
  description?: string;
  /** Image URL of a preview. */
  preview?: string;
  /** Size in mm at 100 % and the recommended scale range, as Ink/Stitch's font.json. */
  size?: number;
  minScale?: number;
  maxScale?: number;
  glyphs?: number;
  direction?: string;
}

/** A packed Ink/Stitch font, as lib/fonts.ts keeps installed ones (InkPack; packInkFolder makes it from a folder). */
export type PackedInkFont = { font: unknown; data: Record<string, Record<string, string>>; info?: Record<string, unknown> };

export interface FontSource {
  /** Lower-case letters, digits and «-»: the prefix of its fonts' keys. Not one of Filum's (emb, inkfont, file, ttf, local). */
  id: string;
  module: string;
  list(): SourceFont[] | Promise<SourceFont[]>;
  /** The font `key` (without the prefix), packed as packInkFolder (lib/fonts.ts) makes it. */
  load(key: string): Promise<PackedInkFont>;
}

const FILUM_PREFIXES = ["emb", "inkfont", "file", "ttf", "local"];
const sources = new Map<string, FontSource>();
const listeners = new Set<() => void>();

/** Register a font source; returns the function that removes it. */
export function registerFontSource(s: FontSource): () => void {
  if (!/^[a-z][a-z0-9-]*$/.test(s.id) || FILUM_PREFIXES.includes(s.id)) throw new Error(`Font source "${s.id}" from module "${s.module}": its id must be letters, digits and «-», and not one of Filum's prefixes`);
  if (sources.has(s.id)) throw new Error(`Font source "${s.id}" from module "${s.module}": the id is already registered by module "${sources.get(s.id)!.module}"`);
  sources.set(s.id, s);
  fontListChanged();
  return () => {
    if (sources.get(s.id) === s) {
      sources.delete(s.id);
      fontListChanged();
    }
  };
}

export const fontSources = (): FontSource[] => [...sources.values()];

/** The source a font key belongs to, and the key inside it; null for Filum's own fonts. */
export function sourceOf(key: string): { source: FontSource; key: string } | null {
  const i = key.indexOf(":");
  const s = i > 0 ? sources.get(key.slice(0, i)) : undefined;
  return s ? { source: s, key: key.slice(i + 1) } : null;
}

/** Is this an embroidery font (Filum's bundled, downloaded or installed ones, or a source's)? */
export const isEmbroideryKey = (key: string): boolean => key.startsWith("emb:") || key.startsWith("inkfont:") || sourceOf(key) !== null;

/** A source says its list changed (a font saved, added or removed): the open font window reloads it. */
export function fontListChanged(): void {
  for (const fn of [...listeners]) fn();
}

/** Called when the font list changes; returns the function that stops it. */
export function onFontListChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
