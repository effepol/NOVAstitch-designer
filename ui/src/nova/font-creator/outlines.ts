// Module k (Font Creator): «Carica contorni». The ways in (decision 2):
// - SVG: one file per letter (A.svg) or one file with the letters in groups
//   named after their character (label or id: "A", "GlyphLayer-A", "u0041");
//   a group with no character goes to a list the user assigns by hand (k.39);
// - TTF/OTF: the characters the user ticks;
// - one embroidery file per letter, the letter ending its name (A.pes).
// Outlines are references only: no stitches are made from them, no shape is
// split (decision 1, k.3). Clones, path effects and gradients get a clear
// warning; clones and effects become plain paths (the effect's result), a
// gradient is only a colour and is dropped (k.31). The outlines are scaled to
// the font height the user chose (k.23).

import opentype from "opentype.js";
import "./texts";
import { t } from "../core/i18n";
import { letterOfFile } from "../../lib/letteringTools";
import type { DesignObject, SubPath, Thread } from "../../types";
import { CHARS } from "./charset";
import type { FontEngine } from "./engine";
import { guideValue } from "./guides";
import { inkBounds, moved, pathD, pathsBounds, r3 } from "./glyphs";
import { emptyGlyph, glyphOf, type FontProject, type Unassigned } from "./model";

export interface ImportResult {
  font: FontProject;
  /** The cells that received something, in grid order. */
  filled: string[];
  /** Groups added to the list to assign. */
  unassigned: number;
  warnings: string[];
  /**
   * Per cell, how the source's own coordinates become the glyph's mm (x' = a·x + b, y' = c·y + d):
   * TTF/OTF in font units (y up), SVG in the millimetres the engine reads (y down). The headless
   * «font crea» (module t) gives its cuts, lines and S/E in those units.
   */
  toMm?: Record<string, ToMm>;
}

/** An axis-aligned map from a source's coordinates to a glyph's mm. */
export interface ToMm {
  a: number;
  b: number;
  c: number;
  d: number;
}

const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

/** The character a group's label or id names (null: none). */
export function charOfLabel(label: string): string | null {
  const x = decode(label).normalize("NFC").replace(/^GlyphLayer-/, "").trim();
  if (Array.from(x).length === 1) return x;
  const m = /^(?:u|uni|U\+)([0-9a-f]{4,6})$/i.exec(x);
  return m ? String.fromCodePoint(parseInt(m[1], 16)) : null;
}

/** What of an SVG can't be a plain outline (k.31). */
export function svgExtras(text: string): { clones: boolean; effects: boolean; gradients: boolean } {
  const uses = [...text.matchAll(/<use\b[^>]*>/g)].filter((m) => !/href\s*=\s*["']#inkstitch_/.test(m[0]));
  return {
    clones: uses.length > 0,
    effects: /inkscape:path-effect\b|inkscape:original-d\s*=/.test(text),
    gradients: /<(?:linear|radial)Gradient\b/.test(text),
  };
}

const TAG = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[\s\S]*?>|<(\/?)([\w:.-]+)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
const attr = (body: string, name: string) => new RegExp(`(?:^|\\s)${name.replace(/[.:]/g, "\\$&")}\\s*=\\s*("([^"]*)"|'([^']*)')`).exec(body)?.slice(2, 4).find((v) => v !== undefined) ?? null;

interface Piece {
  label: string;
  markup: string;
}

/**
 * An SVG's pieces: the root's start tag, its definitions, and the groups
 * directly under it (inside a single layer that holds them all, as Inkscape
 * draws). Shapes outside every group are one piece with no label.
 */
export function svgPieces(text: string): { open: string; defs: string; pieces: Piece[] } {
  const elems: { tag: string; body: string; start: number; end: number; depth: number; parent: number }[] = [];
  const stack: number[] = [];
  let open = "";
  for (const m of text.matchAll(TAG)) {
    const [whole, close, tag, body = "", self] = m;
    if (!tag) continue;
    if (close) {
      const i = stack.pop();
      if (i !== undefined) elems[i].end = m.index! + whole.length;
      continue;
    }
    if (tag === "svg" && !open) open = whole.replace(/\/>$/, ">");
    const idx = elems.push({ tag, body, start: m.index!, end: m.index! + whole.length, depth: stack.length, parent: stack[stack.length - 1] ?? -1 }) - 1;
    if (!self) stack.push(idx);
  }
  if (!open) throw new Error(t("k.import.notSvg"));
  const defs = elems.filter((e) => e.tag === "defs" && e.depth === 1).map((e) => text.slice(e.start, e.end)).join("");
  const shape = /^(path|rect|circle|ellipse|polygon|polyline|line|use|g)$/;
  const children = (parent: number) => elems.map((e, i) => ({ e, i })).filter(({ e }) => e.parent === parent && shape.test(e.tag));
  let level = children(0);
  let wrap: string[] = [];
  // one layer holding every letter: its groups are the letters (its transform kept around each)
  while (level.length === 1 && level[0].e.tag === "g" && !charOfLabel(attr(level[0].e.body, "inkscape:label") ?? attr(level[0].e.body, "id") ?? "")) {
    const inner = children(level[0].i);
    if (!inner.some(({ e }) => e.tag === "g")) break;
    const tr = attr(level[0].e.body, "transform");
    if (tr) wrap = [...wrap, tr];
    level = inner;
  }
  const wrapped = (s: string) => wrap.reduceRight((acc, tr) => `<g transform="${tr}">${acc}</g>`, s);
  const pieces: Piece[] = [];
  const loose: string[] = [];
  for (const { e } of level) {
    const markup = text.slice(e.start, e.end);
    if (e.tag === "g") pieces.push({ label: decode(attr(e.body, "inkscape:label") ?? attr(e.body, "id") ?? ""), markup: wrapped(markup) });
    else loose.push(markup);
  }
  if (loose.length) pieces.push({ label: "", markup: wrapped(loose.join("")) });
  return { open, defs, pieces };
}

/** Outline sub-paths of imported objects (every shape, filled or stroked). */
const outlineOf = (objs: DesignObject[]): SubPath[] => objs.flatMap((o) => o.paths);

/** A reference outline from sub-paths, moved and scaled into the glyph (baseline at y = 0, left at x). */
function placeOutline(paths: SubPath[], baseY: number, s: number, left: number): string[] {
  const m = placing(paths, baseY, s, left);
  if (!m) return [];
  const f = ([x, y]: [number, number]): [number, number] => [r3(m.a * x + m.b), r3(m.c * y + m.d)];
  const mapped = paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ p: f(n.p), ...(n.i ? { i: f(n.i) } : {}), ...(n.o ? { o: f(n.o) } : {}) })) }));
  // one shape imported twice (a gradient's colours) is one outline
  return [...new Set(mapped.map((sp) => pathD([sp])).filter(Boolean))];
}

/** How placeOutline moves and scales a letter's outline (null: no outline). */
function placing(paths: SubPath[], baseY: number, s: number, left: number): ToMm | null {
  const b = pathsBounds(paths);
  return b ? { a: s, b: left - b.x * s, c: s, d: -baseY * s } : null;
}

/** The letter whose height is the cap height: H, a flat capital, else the tallest capital, else the tallest. */
function reference<T extends { char: string | null; h: number; bottom: number }>(items: T[]): T | null {
  for (const c of ["H", "I", "E", "N", "T", "L", "M", "F", "K", "X", "Z"]) {
    const it = items.find((x) => x.char === c);
    if (it) return it;
  }
  const caps = items.filter((x) => x.char && /\p{Lu}/u.test(x.char));
  const pool = caps.length ? caps : items;
  return pool.length ? pool.reduce((a, b) => (b.h > a.h ? b : a)) : null;
}

const withReference = (f: FontProject, ch: string, reference: string[]): FontProject => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), ...glyphOf(f, ch), reference } } });

/**
 * SVG files: one per letter (its name ends with the letter) or one with the
 * letters in groups. Every outline is scaled by the same factor (the reference
 * capital at the font height) and keeps the file's baseline.
 */
export async function importSvgFiles(f0: FontProject, files: { name: string; text: string }[], engine: FontEngine): Promise<ImportResult> {
  const warnings: string[] = [];
  const items: { char: string | null; label: string; paths: SubPath[]; h: number; bottom: number }[] = [];
  const extras = { clones: false, effects: false, gradients: false };
  for (const file of files) {
    const x = svgExtras(file.text);
    extras.clones ||= x.clones;
    extras.effects ||= x.effects;
    extras.gradients ||= x.gradients;
    let split: ReturnType<typeof svgPieces>;
    try {
      split = svgPieces(file.text);
    } catch {
      warnings.push(t("k.import.unreadable", { name: file.name }));
      continue;
    }
    const named = split.pieces.filter((p) => charOfLabel(p.label));
    // a file of one letter: its name says which (A.svg), whatever its groups are called
    const one = named.length === 0 && /\.svg$/i.test(file.name) ? letterOfFile(file.name) : null;
    const pieces = one ? [{ label: one, markup: split.pieces.map((p) => p.markup).join("") }] : split.pieces;
    for (const p of pieces) {
      const doc = (await engine.importSvg(`${split.open}${split.defs}${p.markup}</svg>`)).document;
      const paths = outlineOf(doc.objects);
      const b = inkBounds(doc.objects);
      if (!b || !paths.length) continue;
      items.push({ char: charOfLabel(p.label), label: p.label, paths, h: b.h, bottom: b.y + b.h });
    }
  }
  if (extras.clones) warnings.push(t("k.import.clones"));
  if (extras.effects) warnings.push(t("k.import.effects"));
  if (extras.gradients) warnings.push(t("k.import.gradients"));
  const ref = reference(items);
  if (!ref) return { font: f0, filled: [], unassigned: 0, warnings: [...warnings, t("k.import.nothing")] };
  const s = guideValue(f0.guides, "capHeight") / ref.h;
  const left = guideValue(f0.guides, "sideBearing");
  let f = f0;
  const filled: string[] = [];
  const unassigned: Unassigned[] = [];
  const toMm: Record<string, ToMm> = {};
  for (const it of items) {
    const outline = placeOutline(it.paths, ref.bottom, s, left);
    const ch = it.char;
    if (ch && CHARS.includes(ch) && !filled.includes(ch)) {
      f = withReference(f, ch, outline);
      filled.push(ch);
      toMm[ch] = placing(it.paths, ref.bottom, s, left)!;
    } else unassigned.push({ id: `u${f.unassigned.length + unassigned.length + 1}`, label: it.label, reference: outline });
  }
  if (unassigned.length) {
    f = { ...f, unassigned: [...f.unassigned, ...unassigned] };
    warnings.push(t("k.import.unassigned", { n: unassigned.length }));
  }
  return { font: f, filled: CHARS.filter((c) => filled.includes(c)), unassigned: unassigned.length, warnings, toMm };
}

/** A group of the list put in a cell (its outline becomes the cell's reference). */
export function assignUnassigned(f: FontProject, id: string, ch: string): FontProject {
  const u = f.unassigned.find((x) => x.id === id);
  if (!u || !CHARS.includes(ch)) return f;
  return { ...withReference(f, ch, u.reference), unassigned: f.unassigned.filter((x) => x.id !== id) };
}

// --- TTF / OTF -----------------------------------------------------------------

/** What a TTF/OTF offers: the grid's characters it has, and what it says of itself. */
export interface OutlineFont {
  font: opentype.Font;
  chars: string[];
  family: string;
  license: string;
  licenseUrl: string;
  /** Its copyright notice (the name table), for LICENSE. */
  copyright: string;
}

const nameOf = (f: opentype.Font, key: string): string => {
  const rec = (f.names as unknown as Record<string, Record<string, string> | undefined>)[key];
  return rec ? (rec.en ?? Object.values(rec)[0] ?? "") : "";
};

export function readOutlineFont(bytes: Uint8Array): OutlineFont {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const font = opentype.parse(buf);
  const chars = CHARS.filter((c) => {
    const g = font.charToGlyph(c);
    return g && g.index !== 0 && (g.path?.commands?.length ?? 0) > 0;
  });
  return { font, chars, family: nameOf(font, "fontFamily"), license: nameOf(font, "license"), licenseUrl: nameOf(font, "licenseURL"), copyright: nameOf(font, "copyright") };
}

/**
 * The ticked characters of a TTF/OTF into their cells, scaled so that its cap
 * height is the font height the user chose (k.23). The font's side bearings
 * become the glyphs' margins.
 */
export function importOutlineFont(f0: FontProject, src: OutlineFont, chars: string[]): ImportResult {
  const font = src.font;
  const os2 = (font.tables as { os2?: { sCapHeight?: number } }).os2;
  const H = font.charToGlyph("H");
  // the H as drawn (as an SVG is measured), else the font's declared cap height
  const capUnits = (H && H.index ? H.getBoundingBox().y2 : 0) || os2?.sCapHeight || font.unitsPerEm * 0.7;
  const s = guideValue(f0.guides, "capHeight") / capUnits;
  let f = f0;
  const filled: string[] = [];
  const toMm: Record<string, ToMm> = {};
  for (const ch of CHARS.filter((c) => chars.includes(c) && src.chars.includes(c))) {
    const g = font.charToGlyph(ch);
    const d = g.getPath(0, 0, font.unitsPerEm * s).toPathData(3);
    if (!d) continue;
    const bb = g.getBoundingBox();
    f = withReference(f, ch, [d]);
    f = { ...f, glyphs: { ...f.glyphs, [ch]: { ...glyphOf(f, ch), margins: { left: r3(bb.x1 * s), right: r3(((g.advanceWidth ?? bb.x2) - bb.x2) * s) } } } };
    filled.push(ch);
    // opentype draws at the origin, y down (getPath): font units × s, y turned over
    toMm[ch] = { a: s, b: 0, c: -s, d: 0 };
  }
  return { font: f, filled, unassigned: 0, warnings: [], toMm };
}

// --- one embroidery file per letter --------------------------------------------

/**
 * Embroidery files, one per letter (the letter ends the name: A.pes): their
 * stitches fill the cells as the glyphs' objects, the lowest stitch on the
 * baseline (as Ink/Stitch's «Letters to font»), at their own size.
 */
export async function importEmbroideryFiles(f0: FontProject, files: { name: string; bytes: Uint8Array }[], engine: FontEngine): Promise<ImportResult> {
  let f = f0;
  const warnings: string[] = [];
  const filled: string[] = [];
  const threads: Thread[] = f.threads.map((x) => ({ ...x }));
  for (const file of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    const ch = letterOfFile(file.name);
    if (!ch || !CHARS.includes(ch)) {
      warnings.push(t("k.import.noLetter", { name: file.name }));
      continue;
    }
    let doc;
    try {
      doc = await engine.importEmbroidery(file.bytes, file.name);
    } catch {
      warnings.push(t("k.import.unreadable", { name: file.name }));
      continue;
    }
    const b = inkBounds(doc.objects);
    if (!b) continue;
    const colorOf = new Map(doc.threads.map((x) => [x.id, x]));
    const objs = doc.objects.map((o, i) => {
      const th = colorOf.get(o.thread);
      let mine = th ? threads.find((x) => x.color.toLowerCase() === th.color.toLowerCase()) : threads[0];
      if (!mine && th) threads.push((mine = { ...th, id: `k${threads.length + 1}` }));
      return { ...o, id: `${ch}-${i + 1}`, thread: mine?.id ?? o.thread };
    });
    f = { ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), ...glyphOf(f, ch), objects: moved(objs, -b.x, -(b.y + b.h)), status: "doing" } } };
    filled.push(ch);
  }
  return { font: { ...f, threads }, filled: CHARS.filter((c) => filled.includes(c)), unassigned: 0, warnings };
}

// --- not the author ------------------------------------------------------------

/**
 * «Non sono l'autore»: the font says so, the licence field is the source's
 * licence (when the source says it) and required, with a warning (k.6).
 */
export function notTheAuthor(f: FontProject, source: { name?: string; license?: string; url?: string; copyright?: string[] } = {}): { font: FontProject; warning: string } {
  const info = { ...f.info };
  // the source's copyright notice goes into LICENSE (the OFL asks for it, 06/12)
  const copyright = f.copyright?.length ? f.copyright : (source.copyright ?? []).map((l) => l.trim()).filter(Boolean);
  if (source.license && !String(info.font_license ?? "").trim()) info.font_license = source.license;
  if (source.name && !String(info.original_font ?? "").trim()) info.original_font = source.name;
  if (source.url && !String(info.original_font_url ?? "").trim()) info.original_font_url = source.url;
  return { font: { ...f, info, notAuthor: true, ...(copyright.length ? { copyright } : {}) }, warning: t("k.import.notAuthor") };
}
