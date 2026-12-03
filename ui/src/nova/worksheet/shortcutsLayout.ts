// The keyboard shortcuts on paper (Architect, 02/12 evening): A4, English
// first, then Italian, one file; each language from a new page, on one or two
// pages (a PDF of 2 to 4 pages); on its second page the logo and the title
// again, with «(continued)» / «(segue)». Style of the NOVAstitch manuals: the
// dotted logo, titles in red #CC1219, black monospace text (Courier). The
// groups of the window, in two columns; a group never split between two pages.
// The text never under 9 pt; the descriptions are shortened only when a
// language is past two pages: the longest first, a line at a time (the last
// one cut with «…»). Pure: pdf.ts draws the pages.

import type { Language } from "../core/i18n";
import { t as tf } from "../i18n/filum";
import { t } from "../core/i18n";
import { A4, RED, charMm, wrap, type Item } from "./layout";
import { inLanguage, shortcutGroupsShown } from "./shortcuts";

/** A group as printed: its title, its rows [keys as shown, text]. */
type ShortcutGroup = ReturnType<typeof shortcutGroupsShown>[number];

/** English first, then Italian (Architect, 02/12). */
export const SHORTCUT_LANGUAGES: Language[] = ["en", "it"];
export const MIN_PT = 9;
const SIZES = [10, 9.5, MIN_PT];
/** A list, not a sheet: narrower margins than the work sheet's 15 mm. */
const MARGIN = 12;
const WIDTH = A4.w - 2 * MARGIN;
const GAP = 5;
const COL = (WIDTH - GAP) / 2;
/** Characters of the key column (a longer key goes on more lines in it): the first that fits. */
const KEY_CHARS = [17, 21];
/** Line height, in font sizes. */
const LEADING = 1.08;

/**
 * Characters Courier (WinAnsi) has not, written with those it has: the arrows,
 * the minus sign, the Mac's key signs. The page says what the PDF prints.
 */
export function pdfText(s: string): string {
  return s
    .replace(/←/g, "<-")
    .replace(/→/g, "->")
    .replace(/↑/g, "^")
    .replace(/↓/g, "v")
    .replace(/↔/g, "<->")
    .replace(/−/g, "-")
    .replace(/⇧/g, "Shift+")
    .replace(/⌘/g, "Cmd+")
    .replace(/⌥/g, "Alt+");
}

/** At most `lines` lines of `chars`; the last one cut at a word, with «…», when the text is longer. */
export function shorten(s: string, chars: number, lines: number): string[] {
  const all = wrap(s, chars);
  if (all.length <= lines) return all;
  const kept = all.slice(0, lines);
  let last = `${kept[lines - 1]} ${all[lines]}`;
  last = last.slice(0, chars - 1);
  const cut = last.lastIndexOf(" ");
  if (cut > chars / 3) last = last.slice(0, cut);
  kept[lines - 1] = `${last.replace(/[\s·:;,(\-–—/]+$/, "")}…`;
  return kept;
}

export interface ShortcutsLayout {
  pages: Item[][];
  /** The language of each page: English first, then Italian, each on 1 or 2 pages. */
  langs: Language[];
  /** The font size of each language's rows (≥ 9), in SHORTCUT_LANGUAGES order. */
  sizes: number[];
  /** Descriptions shortened, per language (0: every one whole). */
  shortened: number[];
}

/** Pages a language may take (Architect, 02/12 evening). */
export const MAX_PAGES = 2;

interface Block {
  /** The group's title, or a row. */
  title?: string;
  key: string[];
  desc: string[];
  ref: string;
  /** Height (mm). */
  h: number;
}

/** A row's description: its key, its lines whole and the lines it may take. */
interface Row {
  ref: string;
  key: string[];
  desc: string;
  full: number;
  cap: number;
}

const rowsOf = (groups: ShortcutGroup[], size: number, KEY: number): Row[] => {
  const descChars = Math.floor(COL / charMm(size)) - KEY - 2;
  return groups.flatMap((g, gi) =>
    g.rows.map(([k, v], ri) => {
      const full = wrap(pdfText(v), descChars).length;
      return { ref: `${gi}.${ri}`, key: wrap(pdfText(k), KEY), desc: pdfText(v), full, cap: full };
    }),
  );
};

/** The top of a page: logo, the program's name, the title (with «(continued)» on a language's second page). */
function header(items: Item[], title: string): number {
  const y = MARGIN;
  items.push({ k: "logo", x: MARGIN, y, size: 12 });
  items.push({ k: "text", x: MARGIN + 16, y: y + 5.5, size: 15, text: "NOVAstitch Designer", bold: true, color: RED });
  items.push({ k: "text", x: MARGIN + 16, y: y + 10.5, size: 10, text: title, bold: true });
  items.push({ k: "rect", x: MARGIN, y: y + 14, w: WIDTH, h: 0.5, fill: RED });
  return y + 16;
}

/**
 * One language's pages at `size`, each description cut to its row's cap; null
 * when they are more than `maxPages`. Two columns; a group may go on in the
 * second column but never onto the next page: a group that does not fit in
 * what is left of a page starts the next one.
 */
function pagesOf(groups: ShortcutGroup[], rows: Row[], title: string, continued: string, size: number, KEY: number, maxPages: number): Item[][] | null {
  const bottom = A4.h - MARGIN;
  const line = (size * LEADING * 25.4) / 72;
  const descChars = Math.floor(COL / charMm(size)) - KEY - 2;
  const byRef = new Map(rows.map((r) => [r.ref, r]));
  const groupBlocks: Block[][] = groups.map((g, gi) => [
    { title: pdfText(g.group), key: [], desc: [], ref: `${gi}`, h: line + 1.5 },
    ...g.rows.map((_, ri): Block => {
      const r = byRef.get(`${gi}.${ri}`)!;
      const desc = shorten(r.desc, descChars, r.cap);
      return { key: r.key, desc, ref: r.ref, h: Math.max(r.key.length, desc.length) * line + 0.4 };
    }),
  ]);

  const pages: Item[][] = [];
  let items: Item[] = [];
  let top = 0;
  let col = 0;
  let y = 0;
  const newPage = () => {
    items = [];
    pages.push(items);
    top = header(items, pages.length === 1 ? title : `${title} ${continued}`);
    col = 0;
    y = top;
  };
  /** Where the blocks would go from (col, y) on the page; null when they run past its second column. */
  const fit = (blocks: Block[]): [number, number][] | null => {
    const at: [number, number][] = [];
    let [c, yy] = [col, y];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      // a title never alone at the bottom of a column
      const need = b.title ? b.h + (blocks[i + 1]?.h ?? 0) : b.h;
      if (yy + need > bottom) {
        if (++c > 1) return null;
        yy = top;
      }
      at.push([c, yy]);
      yy += b.h;
    }
    [col, y] = [c, yy];
    return at;
  };
  newPage();
  for (const blocks of groupBlocks) {
    let at = fit(blocks);
    if (!at && y === top && col === 0) return null; // a group taller than a page
    if (!at) {
      if (pages.length >= maxPages) return null;
      newPage();
      at = fit(blocks);
      if (!at) return null;
    }
    blocks.forEach((b, i) => {
      const x = MARGIN + at[i][0] * (COL + GAP);
      const by = at[i][1];
      if (b.title) {
        items.push({ k: "text", x, y: by + 1.2 + line, size: size + 0.5, text: b.title, bold: true, color: RED, ref: b.ref });
        return;
      }
      b.key.forEach((k, j) => items.push({ k: "text", x, y: by + (j + 1) * line, size, text: k, bold: true, ref: `${b.ref}:key` }));
      b.desc.forEach((d, j) => items.push({ k: "text", x: x + (KEY + 2) * charMm(size), y: by + (j + 1) * line, size, text: d, ref: `${b.ref}:desc` }));
    });
  }
  return pages;
}

/**
 * One language: whole descriptions on one page (10, 9.5, 9 pt), else on two
 * (10, 9.5, 9 pt); only past two pages, at 9 pt, the longest description
 * loses a line, then the next longest, until two pages are enough (a
 * description keeps at least one line, and the lines of its keys).
 */
function languagePages(groups: ShortcutGroup[], title: string, continued: string): { pages: Item[][]; size: number; shortened: number } {
  for (let max = 1; max <= MAX_PAGES; max++)
    for (const size of SIZES)
      for (const key of KEY_CHARS) {
        const pages = pagesOf(groups, rowsOf(groups, size, key), title, continued, size, key, max);
        if (pages) return { pages, size, shortened: 0 };
      }
  let best: { pages: Item[][]; size: number; shortened: number; cut: number } | null = null;
  for (const key of KEY_CHARS) {
    const rows = rowsOf(groups, MIN_PT, key);
    let cut = 0;
    for (;;) {
      const pages = pagesOf(groups, rows, title, continued, MIN_PT, key, MAX_PAGES);
      if (pages) {
        if (!best || cut < best.cut) best = { pages, size: MIN_PT, shortened: rows.filter((r) => r.cap < r.full).length, cut };
        break;
      }
      const floor = (r: Row) => Math.max(1, r.key.length);
      const longest = rows.filter((r) => r.cap > floor(r)).sort((a, b) => b.cap - a.cap || b.desc.length - a.desc.length)[0];
      if (!longest) break;
      longest.cap--;
      cut++;
    }
  }
  // never below 9 pt, never a row left out: a list that does not fit even so is an error to see
  if (!best) throw new Error(t("l.keys.tooMany"));
  return best;
}

/** The pages: English (1 or 2), then Italian (1 or 2), each language from a new page. */
export function layoutShortcuts(): ShortcutsLayout {
  const out: ShortcutsLayout = { pages: [], langs: [], sizes: [], shortened: [] };
  for (const lang of SHORTCUT_LANGUAGES) {
    const [title, continued] = inLanguage(lang, () => [tf("filum.finestre.keyboard_shortcuts"), t("l.keys.continued")]);
    const p = languagePages(shortcutGroupsShown(lang), title, continued);
    out.pages.push(...p.pages);
    out.langs.push(...p.pages.map(() => lang));
    out.sizes.push(p.size);
    out.shortened.push(p.shortened);
  }
  return out;
}
