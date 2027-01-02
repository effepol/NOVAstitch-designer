// Module q (B55, B76, PR 6): a font in one file to share (NSD standard, SPEC §16), written and read back for the lettering.
//
// A letter is written clean: its pieces, without the font's runs between them, and the recipe that sews them. A letter no
// recipe was found for keeps its runs as pieces. Beside a letter with a recipe, under this program's key, the way the font
// sews it today: a word that the recipes would cut more often than today is sewn so (recipe/measured.ts). No outlines.

import type { DesignObject, Thread, Vec2 } from "../../types";
import { sewnForOf } from "../core/yarns";
import { finalLetters, fontGroups, HIGH_KEY, highLetters, lowercaseNote, sampleOfFont, type EmbroideryFont, type EmbroideryGlyph } from "../../lib/fonts";
import { APP, NOVA_SCHEMA } from "../format/nova";
import { tidyStringify } from "../format/numbers";
import { isTakenKey } from "../core/fontSources";
import { canonical } from "../preset-files/identity";
import { CHARS } from "./charset";
import { scaleLimits } from "./checks";
import { folderName } from "./folder";
import { doneChars, inkBounds, marginsOf, moved, placedGlyph, PX } from "./glyphs";
import { guideValue } from "./guides";
import { glyphOf, type FontProject } from "./model";
import { letterEnd, notOptimized } from "./noOptimize";
import { protectGlyph } from "./protect";
import { spansFit } from "./recipe/divided";
import { letterFingerprint } from "./recipe/fingerprint";
import { handEnds, piecesOf } from "./recipe/hand";
import { fontJoins } from "./recipe/joins";
import type { FontPoint, RouteStep } from "./recipe/types";
import { FONT_KEY } from "./workFile";

const NSD_VERSION = 1;
/** This program's data beside a letter (SPEC §9). */
const LETTER_KEY = "app.novastitch.designer.letter";
/** The routes of the letters worked out beforehand (recipe/joins.ts), in `nova.ext`: no part of what the font is. */
export const JOINS_KEY = "app.novastitch.designer.joins";
/** The licence file whole (LICENSE), in `nova.ext`: the OFL wants it with every copy of the font (B94). */
const LICENSE_KEY = "app.novastitch.designer.licenseFile";
type Data = Record<string, unknown>;
const isObj = (v: unknown): v is Data => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown) => String(v ?? "").trim();

/** As today's letter is sewn: a run between two pieces, or a piece with what the font sets on it. */
type Today = { run: DesignObject } | { object: string; start?: Vec2; end?: Vec2; link?: DesignObject["link"]; trimAfter?: boolean };

// ---------------------------------------------------------------------------
// Writing

/** What the font sets on the letter's objects when saved, but for the lock and the jump a lettering takes from the design. */
const saved = (objects: DesignObject[]): DesignObject[] =>
  protectGlyph(objects).map((o) => {
    const { minJump: _j, forceLock: _l, ...rest } = o;
    void _j, void _l;
    return rest as DesignObject;
  });

/** The letter with a recipe: its pieces, without what the recipe or the font says of their way. */
function cleanLetter(drawn: DesignObject[]): { objects: DesignObject[]; today: Today[] | null } {
  const sewn = drawn.filter((o) => o.visible !== false);
  const pieces = new Set(piecesOf(sewn));
  const last = sewn[sewn.length - 1];
  const list = sewn.filter((o) => pieces.has(o));
  const objects = list.map((o, i) => {
    const { start: _s, end: _e, link: _l, ...rest } = o;
    void _s, void _e, void _l;
    // what follows the letter is as its last object says, a run too
    const after = i === list.length - 1 ? { trimAfter: last.trimAfter, ...(last.link ? { link: last.link } : {}) } : { trimAfter: false };
    return { ...rest, ...after } as DesignObject;
  });
  const today: Today[] = sewn.map((o) =>
    pieces.has(o)
      ? { object: o.id, ...(o.start ? { start: o.start } : {}), ...(o.end ? { end: o.end } : {}), ...(o.link ? { link: o.link } : {}), ...(o.trimAfter ? { trimAfter: true } : {}) }
      : { run: o },
  );
  // the font adds nothing to the pieces: today is the clean letter
  const more = today.some((x, i) => "run" in x || x.start || x.end || (i < today.length - 1 && (x.link || x.trimAfter)));
  return { objects, today: more ? today : null };
}

/** The numbers as they will be in the file. */
const asWritten = <T>(v: T): T => JSON.parse(tidyStringify(v)) as T;

async function letterOf(f: FontProject, name: string, steps: RouteStep[] | undefined): Promise<Data> {
  const g = placedGlyph(f, name)!;
  const drawn = saved(g.objects);
  const { lost: _lost, ...hand } = handEnds({ ...glyphOf(f, name), objects: g.objects });
  void _lost;
  if (!steps) return { name, advance: g.advance, objects: drawn.filter((o) => o.visible !== false) };
  const { objects, today } = cleanLetter(drawn);
  const letter = asWritten({ name, advance: g.advance, objects, ...hand });
  return {
    ...letter,
    route: { for: await letterFingerprint(letter), by: { app: APP.name }, steps },
    ...(today ? { ext: { [LETTER_KEY]: { today } } } : {}),
  };
}

function reverseOf(f: FontProject, name: string): Data {
  const objs = glyphOf(f, name).rtlObjects;
  const b = inkBounds(objs)!;
  const m = marginsOf(f, name);
  return { name, advance: m.left + b.w + m.right, objects: saved(moved(objs, m.left - b.x, 0)).filter((o) => o.visible !== false) };
}

/** Ink/Stitch's fields that have a name in the standard, or say nothing of a font file. */
const NAMED = new Set("name description font_license keywords original_font original_font_url text_direction default_variant default_glyph letter_case reversible sortable auto_satin size min_scale max_scale leading horiz_adv_x_default horiz_adv_x_space horiz_adv_x kerning_pairs glyphs nova".split(" "));
const keysOf = (pair: string): [string, string] => (pair.includes(" ") ? (pair.split(" ") as [string, string]) : [[...pair][0] ?? "", [...pair].slice(1).join("")]);

/** The groups of the font window the font says it is in. */
export const groupsOf = (font: FontFile["font"]) => fontGroups(isObj(font.ext) ? font.ext[HIGH_KEY] : undefined);

/** The font as one file: its name and its bytes. `steps`: the letters' recipes; `licence`: the text of its LICENSE. The font must be one that can be saved (saveProblem). */
export async function fontFile(font: FontProject, id: string, rev: number, steps: Readonly<Record<string, RouteStep[]>>, licence = ""): Promise<{ name: string; bytes: Uint8Array }> {
  const cut = notOptimized(font);
  const f: FontProject = { ...font, glyphs: Object.fromEntries(Object.entries(font.glyphs).map(([ch, g]) => [ch, { ...g, objects: letterEnd(g.objects, cut), rtlObjects: letterEnd(g.rtlObjects, cut) }])) };
  const { info } = f;
  const name = text(info.name);
  const drawn = doneChars(f, CHARS);
  const has = new Set(drawn);
  const rtl = drawn.filter((ch) => glyphOf(f, ch).rtlObjects.length);
  const { min_scale, max_scale } = scaleLimits(f);
  const glyphs: Data[] = [];
  for (const ch of drawn) glyphs.push(await letterOf(f, ch, Object.hasOwn(steps, ch) ? steps[ch] : undefined));
  const kerning = Object.entries((info.kerning_pairs ?? {}) as Record<string, number>)
    .map(([k, v]) => ({ left: keysOf(k)[0], right: keysOf(k)[1], value: Number(v) * PX }))
    .filter((k) => k.value && has.has(k.left) && has.has(k.right));
  const keywords = (info.keywords ?? []).map(text).filter(Boolean);
  const copyright = (f.copyright ?? []).filter((l) => l.trim());
  const original = { ...(text(info.original_font) ? { name: text(info.original_font) } : {}), ...(text(info.original_font_url) ? { url: text(info.original_font_url) } : {}) };
  const other = Object.fromEntries(Object.entries(info).filter(([k]) => !NAMED.has(k) && k !== HIGH_KEY));
  // the letters for after a high end, as the font's folder says them (B99)
  const ext = { ...(isObj(info[HIGH_KEY]) ? { [HIGH_KEY]: info[HIGH_KEY] } : {}), ...(Object.keys(other).length ? { "org.inkstitch": other } : {}) };
  const g = f.guides;
  const doc = {
    version: NSD_VERSION,
    content: "font",
    name: `Font: ${name}`,
    threads: [],
    objects: [],
    ...(f.author?.trim() ? { author: f.author.trim() } : {}),
    license: { text: text(info.font_license) },
    font: {
      id,
      rev,
      name,
      ...(text(info.description) ? { description: text(info.description) } : {}),
      ...(keywords.length ? { keywords } : {}),
      ...(Object.keys(original).length ? { original } : {}),
      ...(copyright.length ? { copyright } : {}),
      capHeight: g.capHeight,
      minScale: min_scale,
      maxScale: max_scale,
      ...(info.leading > 0 ? { lineHeight: info.leading * PX } : {}),
      ...(info.horiz_adv_x_space >= 0 ? { space: info.horiz_adv_x_space * PX } : {}),
      direction: "ltr",
      ...(info.letter_case === "upper" || info.letter_case === "lower" ? { letterCase: info.letter_case } : {}),
      ...(has.has(info.default_glyph) ? { defaultGlyph: info.default_glyph } : {}),
      reversible: info.reversible !== false,
      ...(notOptimized(f) ? { noOptimize: true } : {}),
      guides: { xHeight: guideValue(g, "xHeight"), ascender: guideValue(g, "ascender"), descender: guideValue(g, "descender") },
      threads: f.threads,
      ...(kerning.length ? { kerning } : {}),
      glyphs,
      ...(rtl.length ? { reverseGlyphs: rtl.map((ch) => reverseOf(f, ch)) } : {}),
      ...(Object.keys(ext).length ? { ext } : {}),
    },
    nova: { schemaVersion: NOVA_SCHEMA, app: { ...APP }, ...(licence ? { ext: { [LICENSE_KEY]: licence } } : {}) },
  };
  return { name: `${folderName(name)}.nsd`, bytes: bytesOf(doc) };
}

/** On one line: a font has so many points that the indents would be two thirds of the file. */
export const bytesOf = (doc: unknown) => new TextEncoder().encode(`${tidyStringify(doc)}\n`);

// ---------------------------------------------------------------------------
// Reading

export interface FontFile {
  /** The document as read: what this program does not know stays. */
  doc: Data;
  font: Data & { id: string; rev: number; name: string; capHeight: number; glyphs: Data[] };
}

/** Why a file can't be used: a newer version's, not right (`what`: where), or a font's work, not the font to share. */
export class FontFileError extends Error {
  constructor(
    readonly why: "newer" | "damaged" | "work",
    readonly what = "",
  ) {
    super(`${why}${what ? `: ${what}` : ""}`);
    this.name = "FontFileError";
  }
}

const HOLDS_FONT = /"content"\s*:\s*"font"/;
/** A file that says it holds a font, whole or damaged. Designs are not parsed for it. */
export function isFontFile({ name, bytes }: { name: string; bytes: Uint8Array }): boolean {
  if (!/\.nsd$/i.test(name)) return false;
  const all = new TextDecoder().decode(bytes);
  if (!HOLDS_FONT.test(all)) return false;
  try {
    const doc: unknown = JSON.parse(all);
    return isObj(doc) && doc.content === "font";
  } catch {
    // damaged: `content` stands before the font
    return HOLDS_FONT.test(all.slice(0, 1000));
  }
}

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const point = (v: unknown): v is Vec2 => Array.isArray(v) && v.length === 2 && v.every(num);
/** What a file does not say of a stitch, as the standard says it (schema/core.schema.json): not the values new shapes start
 *  with, which are others and follow the design's fabric (B98). The fields the letters' code reads; the engine knows the rest. */
export const FILE_STITCH = {
  running: { length: 2.5, tolerance: 0.2, repeats: 1, beanRepeats: 0 },
  satin: { method: "satin", width: 3, swapRails: false, reverse: false, spacing: 0.4, pullComp: 0, pullCompPct: 0, maxStitchLength: 0, shortStitchInset: 0.15, centerWalk: true, contourUnderlay: false, contourInset: 0.4, zigzagUnderlay: false, zigzagUnderlaySpacing: 3, zigzagUnderlayInset: 0.6, underlayAuto: false, underlayStitchLength: 2.5 },
  fill: { method: "tatami", angle: 0, center: [0.5, 0.5], rowSpacing: 0.25, endRowSpacing: 0, maxStitchLength: 3, staggers: 4, pullComp: 0, underlay: true, underlayAngle: 90, underlaySpacing: 0.75, underlayInset: 0.3, underlayStitchLength: 3, underlayAuto: false, travelLength: 2.5 },
} as const;

/** An object as the program needs it, what is missing at its default; null: it is not one. */
function objectOf(v: unknown): DesignObject | null {
  if (!isObj(v) || !text(v.id) || !isObj(v.stitch) || !Array.isArray(v.paths) || !v.paths.length) return null;
  const type = String(v.stitch.type);
  if (!Object.hasOwn(FILE_STITCH, type)) return null;
  const right = v.paths.every((p) => isObj(p) && Array.isArray(p.nodes) && p.nodes.every((n) => isObj(n) && point(n.p) && (n.i === undefined || point(n.i)) && (n.o === undefined || point(n.o))));
  if (!right || (v.start !== undefined && !point(v.start)) || (v.end !== undefined && !point(v.end))) return null;
  return { name: "", visible: true, locked: false, trimAfter: false, stopAfter: false, ...v, stitch: { ...structuredClone(FILE_STITCH[type as keyof typeof FILE_STITCH]), ...v.stitch } } as unknown as DesignObject;
}

/** The file's font, checked: every letter with its objects. Throws a FontFileError. */
export function readFontFile(bytes: Uint8Array): FontFile {
  let doc: unknown;
  try {
    doc = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new FontFileError("damaged");
  }
  if (!isObj(doc) || doc.content !== "font") throw new FontFileError("damaged", "content");
  const above = (v: unknown, mine: number) => num(v) && v > mine;
  if (above(doc.version, NSD_VERSION) || (isObj(doc.nova) && above(doc.nova.schemaVersion, NOVA_SCHEMA))) throw new FontFileError("newer");
  const { font } = doc;
  if (!isObj(font)) throw new FontFileError("damaged", "font");
  const own = font[FONT_KEY];
  if (isObj(own) && own.work !== undefined) throw new FontFileError("work");
  if (!text(font.id) || isTakenKey(String(font.id))) throw new FontFileError("damaged", "id");
  if (!Number.isInteger(font.rev)) throw new FontFileError("damaged", "rev");
  if (!text(font.name)) throw new FontFileError("damaged", "name");
  if (!num(font.capHeight) || font.capHeight <= 0) throw new FontFileError("damaged", "capHeight");
  if (!Array.isArray(font.glyphs) || !font.glyphs.length) throw new FontFileError("damaged", "glyphs");
  for (const list of ["glyphs", "reverseGlyphs"]) {
    const seen = new Set<string>();
    for (const g of Array.isArray(font[list]) ? (font[list] as unknown[]) : []) {
      if (!isObj(g) || typeof g.name !== "string" || !g.name || seen.has(g.name) || !num(g.advance) || !Array.isArray(g.objects)) throw new FontFileError("damaged", `${list} ${isObj(g) ? text(g.name) : ""}`.trim());
      seen.add(g.name);
      const objects = g.objects.map(objectOf);
      if (objects.some((o) => !o) || new Set(objects.map((o) => o!.id)).size !== objects.length) throw new FontFileError("damaged", `${list} ${g.name}`);
    }
  }
  return { doc, font: font as FontFile["font"] };
}

/** The text of the font's LICENSE, as it was when the file was written; "": the file has none. */
export function licenceOf({ doc }: FontFile): string {
  const ext = isObj(doc.nova) && isObj(doc.nova.ext) ? doc.nova.ext : {};
  const own = ext[LICENSE_KEY];
  return typeof own === "string" ? own : "";
}

/** What the font sews, as text: equal for two files that hold the same font (SPEC §16, «Identity»). */
export function sameFontKey({ font }: FontFile): string {
  const { id: _i, rev: _r, name: _n, names: _ns, description: _d, keywords: _k, copyright: _c, original: _o, ...rest } = font;
  void _i, void _r, void _n, void _ns, void _d, void _k, void _c, void _o;
  return canonical(rest);
}

const pointAt = (v: unknown): FontPoint | undefined => (isObj(v) && typeof v.object === "string" && num(v.t) ? { object: v.object, t: Math.max(0, Math.min(1, v.t)) } : undefined);

/** The letter's recipe, when it is the one of the letter as written; what of it can't be sewn is seen when it is used. */
async function routeOf(g: Data): Promise<RouteStep[] | undefined> {
  const r = g.route;
  if (!isObj(r) || !Array.isArray(r.steps) || !r.steps.length) return undefined;
  const right = r.steps.every((s) => isObj(s) && typeof s.object === "string" && point(s.start) && point(s.end) && (s.via === undefined || (Array.isArray(s.via) && s.via.every(point))));
  if (!right || r.for !== (await letterFingerprint(g as unknown as Parameters<typeof letterFingerprint>[0]))) return undefined;
  const steps = r.steps as unknown as RouteStep[];
  return spansFit((g.objects as unknown[]).flatMap((o) => objectOf(o) ?? []), steps) ? steps : undefined;
}

/** The letter as the font sews it today; undefined: it is not said, or does not go with its pieces. */
function todayOf(g: Data, objects: DesignObject[]): DesignObject[] | undefined {
  const own = isObj(g.ext) ? g.ext[LETTER_KEY] : undefined;
  if (!isObj(own) || !Array.isArray(own.today)) return undefined;
  const pieces = new Map(objects.map((o) => [o.id, o]));
  const out: DesignObject[] = [];
  for (const x of own.today) {
    if (!isObj(x)) return undefined;
    if (x.run !== undefined) {
      const o = objectOf(x.run);
      if (!o || o.stitch.type !== "running" || pieces.has(o.id)) return undefined;
      out.push(o);
      continue;
    }
    const o = pieces.get(String(x.object));
    if (!o || (x.start !== undefined && !point(x.start)) || (x.end !== undefined && !point(x.end))) return undefined;
    pieces.delete(o.id);
    const { link: _l, ...rest } = o;
    void _l;
    out.push({ ...rest, trimAfter: x.trimAfter === true, ...(x.start ? { start: x.start } : {}), ...(x.end ? { end: x.end } : {}), ...(x.link === "jump" || x.link === "join" ? { link: x.link } : {}) } as DesignObject);
  }
  return pieces.size ? undefined : out;
}

/** A letter's piece with the thread its font wrote it for (`nova.sewnFor`), when the font's thread has a weight. */
function withSewnFor(o: DesignObject, th: Thread | undefined): DesignObject {
  const sf = sewnForOf(th);
  return sf ? { ...o, nova: { ...o.nova, sewnFor: sf } } : o;
}

/** The font as the lettering uses it. */
export function letteringFont({ doc, font }: FontFile, key: string): EmbroideryFont {
  /** Read with the first letter asked for: a font only listed or looked at does not need them. */
  let joining: ReturnType<typeof fontJoins> | undefined;
  const joinsOf = () => (joining ??= fontJoins(isObj(doc.nova) && isObj(doc.nova.ext) ? doc.nova.ext[JOINS_KEY] : undefined));
  const threads = (Array.isArray(font.threads) ? font.threads : []) as Thread[];
  const colors = threads.map((t) => String(t.color ?? "#000000").toLowerCase());
  if (!colors.length) colors.push("#000000");
  const colorOf = new Map(threads.map((t, i) => [t.id, i]));
  const direction = font.direction === "rtl" ? "rtl" : "ltr";
  const other = direction === "ltr" ? "rtl" : "ltr";
  const lists = new Map<string, Map<string, Data>>([[direction, new Map(font.glyphs.map((g) => [g.name as string, g]))]]);
  if (Array.isArray(font.reverseGlyphs) && font.reverseGlyphs.length) lists.set(other, new Map((font.reverseGlyphs as Data[]).map((g) => [g.name as string, g])));
  const listOf = (v?: string) => (v && lists.has(v) ? v : direction);
  const names = new Map([...lists].map(([v, m]) => [v, new Set(m.keys())]));
  const cache = new Map<string, Promise<EmbroideryGlyph | null>>();
  const load = async (name: string, variant: string): Promise<EmbroideryGlyph | null> => {
    const g = lists.get(variant)!.get(name);
    if (!g) return null;
    // NOVAstitch (module m, B176–B178): each piece says the thread its values were written for, its colour's in the font
    const objects = (g.objects as unknown[]).map((o) => withSewnFor(objectOf(o)!, threads[colorOf.get(objectOf(o)!.thread) ?? -1]));
    const b = inkBounds(objects);
    if (!b) return { name, objects: [], colors: [], width: 0, minX: 0 };
    // the lettering wants the letter's left edge at 0
    const back = (objs: DesignObject[]) => moved(objs, -b.x, 0);
    const p = ([x, y]: Vec2): Vec2 => [x - b.x, y];
    const route = await routeOf(g);
    const today = route && todayOf(g, objects);
    const joins = await joinsOf();
    return {
      name,
      objects: back(objects),
      colors: objects.map((o) => colorOf.get(o.thread) ?? 0),
      width: b.w,
      minX: b.x,
      fromFile: true,
      ...(joins ? { joins } : {}),
      ...(route ? { route: route.map((s) => ({ ...s, start: p(s.start), end: p(s.end), ...(s.via ? { via: s.via.map(p) } : {}), ...(s.span ? { span: { ...s.span, from: p(s.span.from), to: p(s.span.to) } } : {}) })) } : {}),
      ...(today ? { today: back(today) } : {}),
      ...(pointAt(g.start) ? { start: pointAt(g.start) } : {}),
      ...(pointAt(g.end) ? { end: pointAt(g.end) } : {}),
    };
  };
  const cap = font.capHeight;
  const positive = (v: unknown, or: number) => (num(v) && v > 0 ? v : or);
  return {
    kind: "embroidery",
    key,
    name: font.name,
    size: cap,
    minScale: positive(font.minScale, 1),
    maxScale: positive(font.maxScale, 1),
    leading: positive(font.lineHeight, cap * 1.6),
    space: num(font.space) && font.space >= 0 ? font.space : cap * 0.3,
    advDefault: null,
    adv: Object.fromEntries(font.glyphs.map((g) => [g.name as string, g.advance as number])),
    kerning: Object.fromEntries((Array.isArray(font.kerning) ? font.kerning : []).filter((k): k is Data => isObj(k) && num(k.value)).map((k) => [`${k.left} ${k.right}`, k.value as number])),
    letterCase: font.letterCase === "upper" || font.letterCase === "lower" ? font.letterCase : "",
    defaultGlyph: text(font.defaultGlyph),
    direction,
    colors,
    names: names.get(direction)!,
    variant: direction,
    variants: [...lists.keys()],
    reversible: font.reversible !== false,
    sortable: false,
    sameColours: true,
    // the letters say their own order
    autoSatin: false,
    ...(font.link === "trim" || font.link === "jump" || font.link === "join" ? { link: font.link } : {}),
    ...(font.noOptimize === true ? { noOptimize: true as const } : {}),
    high: highLetters(isObj(font.ext) ? font.ext[HIGH_KEY] : undefined),
    final: finalLetters(isObj(font.ext) ? font.ext[HIGH_KEY] : undefined),
    lowercase: lowercaseNote(isObj(font.ext) ? font.ext[HIGH_KEY] : undefined),
    sample: sampleOfFont(isObj(font.ext) ? font.ext[HIGH_KEY] : undefined), // NOVAstitch (module w, B69)
    namesOf: (v) => names.get(listOf(v))!,
    glyph: (name, variant) => {
      const v = listOf(variant);
      const k = `${v}\u0000${name}`;
      let g = cache.get(k);
      if (!g) cache.set(k, (g = load(name, v)));
      return g;
    },
  };
}
