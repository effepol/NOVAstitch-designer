// The keyboard shortcuts on paper (Architect, 02/12): A4, page 1 in English,
// page 2 in Italian, one file. Style of the NOVAstitch manuals: the dotted
// logo, titles in red #CC1219, black monospace text (Courier). The groups of
// the window, in two columns. When a language does not fit on its page, the
// font goes down to 9 pt, never less; then the longest descriptions are
// shortened, a line at a time (the last one cut with «…»). Pure: pdf.ts draws
// the pages.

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
  /** The font size of each page's rows (≥ 9). */
  sizes: number[];
  /** Descriptions shortened, per page (0: every one whole). */
  shortened: number[];
}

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

/** One language's page at `size`, each description cut to its row's cap; null when it does not fit. */
function page(groups: ShortcutGroup[], rows: Row[], title: string, size: number, KEY: number): Item[] | null {
  const items: Item[] = [];
  const text = (x: number, y: number, s: number, str: string, o: Partial<Extract<Item, { k: "text" }>> = {}) => items.push({ k: "text", x, y, size: s, text: str, ...o });
  // ---- header: the logo, the program's name, the title
  let y = MARGIN;
  items.push({ k: "logo", x: MARGIN, y, size: 12 });
  text(MARGIN + 16, y + 5.5, 15, "NOVAstitch Designer", { bold: true, color: RED });
  text(MARGIN + 16, y + 10.5, 10, title, { bold: true });
  y += 14;
  items.push({ k: "rect", x: MARGIN, y, w: WIDTH, h: 0.5, fill: RED });
  const top = y + 2;
  const bottom = A4.h - MARGIN;

  const line = (size * LEADING * 25.4) / 72;
  const descChars = Math.floor(COL / charMm(size)) - KEY - 2;
  const byRef = new Map(rows.map((r) => [r.ref, r]));
  const blocks: Block[] = [];
  groups.forEach((g, gi) => {
    blocks.push({ title: pdfText(g.group), key: [], desc: [], ref: `${gi}`, h: line + 1.5 });
    g.rows.forEach((_, ri) => {
      const r = byRef.get(`${gi}.${ri}`)!;
      const desc = shorten(r.desc, descChars, r.cap);
      blocks.push({ key: r.key, desc, ref: r.ref, h: Math.max(r.key.length, desc.length) * line + 0.4 });
    });
  });

  // ---- two columns, top to bottom; a title never alone at the bottom of a column
  let col = 0;
  y = top;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const need = b.title ? b.h + (blocks[i + 1]?.h ?? 0) : b.h;
    if (y + need > bottom) {
      if (++col > 1) return null;
      y = top;
    }
    const x = MARGIN + col * (COL + GAP);
    if (b.title) {
      text(x, y + 1.2 + line, size + 0.5, b.title, { bold: true, color: RED, ref: b.ref });
      y += b.h;
      continue;
    }
    b.key.forEach((k, j) => text(x, y + (j + 1) * line, size, k, { bold: true, ref: `${b.ref}:key` }));
    b.desc.forEach((d, j) => text(x + (KEY + 2) * charMm(size), y + (j + 1) * line, size, d, { ref: `${b.ref}:desc` }));
    y += b.h;
  }
  return items;
}

/**
 * One language: whole descriptions at 10, 9.5 or 9 pt; else at 9 pt the
 * longest description loses a line, then the next longest, until the page is
 * enough (a description keeps at least one line, and the lines of its keys).
 */
function languagePage(groups: ShortcutGroup[], title: string): { items: Item[]; size: number; shortened: number } {
  for (const size of SIZES)
    for (const key of KEY_CHARS) {
      const items = page(groups, rowsOf(groups, size, key), title, size, key);
      if (items) return { items, size, shortened: 0 };
    }
  let best: { items: Item[]; size: number; shortened: number; cut: number } | null = null;
  for (const key of KEY_CHARS) {
    const rows = rowsOf(groups, MIN_PT, key);
    let cut = 0;
    for (;;) {
      const items = page(groups, rows, title, MIN_PT, key);
      if (items) {
        if (!best || cut < best.cut) best = { items, size: MIN_PT, shortened: rows.filter((r) => r.cap < r.full).length, cut };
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

/** The two pages: English, then Italian. */
export function layoutShortcuts(): ShortcutsLayout {
  const out: ShortcutsLayout = { pages: [], sizes: [], shortened: [] };
  for (const lang of SHORTCUT_LANGUAGES) {
    const p = languagePage(shortcutGroupsShown(lang), inLanguage(lang, () => tf("filum.finestre.keyboard_shortcuts")));
    out.pages.push(p.items);
    out.sizes.push(p.size);
    out.shortened.push(p.shortened);
  }
  return out;
}
