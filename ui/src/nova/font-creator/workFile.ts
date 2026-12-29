// Module q (B55, B59, PR 4): the work file of who draws the font: FONT/<name>/font-work.nsd, beside the Ink/Stitch files.
// A font file of the NSD standard (SPEC §16) with the letters as drawn, before the protections of ltr.svg, and what only
// the Font Creator needs (outlines, the letters' states, the runs between pieces) under this program's keys. It is not
// for sharing: it never goes into the zip. The Font Creator and the lettering read it before ltr.svg.
//
// It says which font.json, ltr.svg and rtl.svg it was saved with. When one of them was changed since (Inkscape, another
// copy of the font) the work file is no longer the font: the folder's files are read, as for a font without one. It is
// written first and names the files it replaces too, so a save cut off half way leaves it good.

import type { DesignObject, Thread } from "../../types";
import { writeAtomic, type FileOps } from "../format/atomic";
import { APP, NOVA_SCHEMA } from "../format/nova";
import { tidyNumber, tidyStringify } from "../format/numbers";
import { newId } from "../preset-files/identity";
import { CHARS } from "./charset";
import type { FontStore } from "./folder";
import { doneChars, inkBounds, marginsOf, moved } from "./glyphs";
import { guideValue } from "./guides";
import { withoutTravel } from "./lettering";
import { glyphOf, newFont, novaBlock, readNovaBlock, type FontProject } from "./model";
import { handEnds } from "./recipe/hand";

export const WORK_FILE = "font-work.nsd";
/** The version of the standard this program writes. */
const NSD_VERSION = 1;
/** The files of the folder the lettering is made of: the work file is good as long as they are the ones it was saved with. */
export const SEWN_FILES = ["font.json", "ltr.svg", "rtl.svg"] as const;
/** This program's data in the font and in its letters (SPEC §9: a namespaced key). */
export const FONT_KEY = "app.novastitch.designer.fontCreator";
const LETTER_KEY = "app.novastitch.designer.letter";

type Data = Record<string, unknown>;
const isObj = (v: unknown): v is Data => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown) => String(v ?? "").trim();

async function sha256(bytes: Uint8Array): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
  return `sha256:${[...hash].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** A letter as the standard has it: its pieces from x = 0; under our key where it was drawn, and the runs between them. */
function letterOf(f: FontProject, name: string, objects: DesignObject[], ends: boolean): Data {
  const ink = inkBounds(objects);
  const m = marginsOf(f, name);
  const dx = ink ? tidyNumber(ink.x - m.left) : 0;
  const placed = moved(objects, -dx, 0);
  const clean = new Set(withoutTravel(placed));
  const runs = placed.flatMap((object, at) => (clean.has(object) ? [] : [{ at, object }]));
  const hand = ends ? handEnds(glyphOf(f, name)) : null;
  const own = { ...(dx ? { dx } : {}), ...(runs.length ? { runs } : {}) };
  return {
    name,
    advance: m.left + (ink?.w ?? 0) + m.right,
    objects: placed.filter((o) => clean.has(o)),
    ...(hand?.start ? { start: hand.start } : {}),
    ...(hand?.end ? { end: hand.end } : {}),
    ...(Object.keys(own).length ? { [LETTER_KEY]: own } : {}),
  };
}

/** A letter's objects back where they were drawn, its runs in their place. */
function objectsOf(letter: Data): DesignObject[] {
  const out = [...(letter.objects as DesignObject[])];
  const own = isObj(letter[LETTER_KEY]) ? letter[LETTER_KEY] : {};
  if (Array.isArray(own.runs)) for (const r of own.runs) if (isObj(r) && isObj(r.object)) out.splice(Number(r.at), 0, r.object as unknown as DesignObject);
  return moved(out, Number(own.dx) || 0, 0);
}

/** The font as a document of the standard. */
function workDoc(f: FontProject, id: string, rev: number, saved: Data): Data {
  const name = text(f.info.name);
  const g = f.guides;
  const original = { ...(text(f.info.original_font) ? { name: text(f.info.original_font) } : {}), ...(text(f.info.original_font_url) ? { url: text(f.info.original_font_url) } : {}) };
  const copyright = (f.copyright ?? []).filter((l) => l.trim());
  const drawn = doneChars(f, CHARS);
  const rtl = Object.keys(f.glyphs).filter((ch) => glyphOf(f, ch).rtlObjects.length);
  return {
    version: NSD_VERSION,
    content: "font",
    name: `Font: ${name}`,
    threads: [],
    objects: [],
    ...(text(f.info.font_license) ? { license: { text: text(f.info.font_license) } } : {}),
    font: {
      id,
      rev,
      name,
      ...(text(f.info.description) ? { description: text(f.info.description) } : {}),
      ...(Object.keys(original).length ? { original } : {}),
      ...(copyright.length ? { copyright } : {}),
      capHeight: g.capHeight,
      guides: { xHeight: guideValue(g, "xHeight"), ascender: guideValue(g, "ascender"), descender: guideValue(g, "descender") },
      threads: f.threads,
      glyphs: drawn.map((ch) => letterOf(f, ch, glyphOf(f, ch).objects, true)),
      ...(rtl.length ? { reverseGlyphs: rtl.map((ch) => letterOf(f, ch, glyphOf(f, ch).rtlObjects, false)) } : {}),
      ext: { "org.inkstitch": f.info },
      [FONT_KEY]: { work: novaBlock(f), saved },
    },
    nova: { schemaVersion: NOVA_SCHEMA, app: { ...APP } },
  };
}

const bytesOf = (doc: Data) => new TextEncoder().encode(`${tidyStringify(doc, 1)}\n`);

const jsonOf = (bytes: Uint8Array): unknown => JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));

/** Written by a newer version of the program, or of the standard: it may hold what this one would lose. */
function isNewer(bytes: Uint8Array): boolean {
  try {
    const doc = jsonOf(bytes);
    const above = (v: unknown, mine: number) => typeof v === "number" && v > mine;
    return isObj(doc) && (above(doc.version, NSD_VERSION) || (isObj(doc.nova) && above(doc.nova.schemaVersion, NOVA_SCHEMA)));
  } catch {
    return false;
  }
}

/** The work file as text, parsed and with the parts reading needs; null: damaged, or not a font. */
function parse(bytes: Uint8Array): { doc: Data; font: Data; own: Data } | null {
  try {
    const doc = jsonOf(bytes);
    if (!isObj(doc) || doc.content !== "font" || !isObj(doc.font)) return null;
    const own = doc.font[FONT_KEY];
    if (!isObj(own) || !isObj(own.work) || !Array.isArray(doc.font.glyphs) || !doc.font.glyphs.every((g) => isObj(g) && typeof g.name === "string" && Array.isArray(g.objects))) return null;
    return { doc, font: doc.font, own };
  } catch {
    return null;
  }
}

/** What the folder holds: no work file, a good one, one older than the folder's files, one of a newer version of the
 *  program (never written over), one that can't be read. */
export type WorkState = "none" | "good" | "changed" | "newer" | "damaged";

async function look(store: FontStore, dir: string): Promise<{ state: WorkState; bytes?: Uint8Array; file?: NonNullable<ReturnType<typeof parse>> }> {
  const bytes = await store.read(`${dir}/${WORK_FILE}`);
  if (!bytes) return { state: "none" };
  const file = parse(bytes);
  if (isNewer(bytes)) return { state: "newer", bytes, ...(file ? { file } : {}) };
  if (!file) return { state: "damaged", bytes };
  const saved = isObj(file.own.saved) ? file.own.saved : {};
  for (const name of SEWN_FILES) {
    const now = await store.read(`${dir}/${name}`);
    // a file no longer there says nothing against the work
    if (now && !(Array.isArray(saved[name]) ? saved[name] : []).includes(await sha256(now))) return { state: "changed", bytes, file };
  }
  return { state: "good", bytes, file };
}

function projectOf({ font, own }: NonNullable<ReturnType<typeof parse>>): FontProject {
  const base = newFont();
  const ext = isObj(font.ext) ? font.ext["org.inkstitch"] : undefined;
  const f = readNovaBlock(own.work, { ...base, info: { ...base.info, ...(isObj(ext) ? ext : {}) } as FontProject["info"], glyphs: {} });
  const glyphs = { ...f.glyphs };
  for (const g of font.glyphs as Data[]) glyphs[g.name as string] = { ...(glyphs[g.name as string] ?? glyphOf(f, g.name as string)), objects: objectsOf(g) };
  for (const g of Array.isArray(font.reverseGlyphs) ? (font.reverseGlyphs as Data[]) : []) glyphs[g.name as string] = { ...(glyphs[g.name as string] ?? glyphOf(f, g.name as string)), rtlObjects: objectsOf(g) };
  const copyright = Array.isArray(font.copyright) ? (font.copyright as string[]) : [];
  return { ...f, glyphs, threads: Array.isArray(font.threads) && font.threads.length ? (font.threads as Thread[]) : base.threads, ...(copyright.length ? { copyright } : {}) };
}

/** The id and the revision of the font saved in `dir`; null: it has no good work file. */
export async function fontIdentity(store: FontStore, dir: string): Promise<{ id: string; rev: number } | null> {
  const { state, file } = await look(store, dir);
  const font = file?.font;
  return state === "good" && typeof font?.id === "string" && Number.isInteger(font.rev) ? { id: font.id, rev: font.rev as number } : null;
}

/** The font as it was drawn, from its work file; `font` null: read the folder's files (`state` says why), and only if
 *  they can't be read, `earlier`: the work as it was before they changed. */
export async function readWork(store: FontStore, dir: string): Promise<{ state: WorkState; font: FontProject | null; earlier?: () => FontProject }> {
  const { state, file } = await look(store, dir);
  return { state, font: state === "good" ? projectOf(file!) : null, ...(file && state !== "good" ? { earlier: () => projectOf(file!) } : {}) };
}

// writeAtomic's temporary files start with a dot, that the app's file system refuses on Linux and Mac: here they have none
const TMP = ".nsd-tmp";
/** A temporary file of the work file, left by a save cut off. */
export const isWorkLeftover = (name: string) => name.startsWith(`${WORK_FILE}.`) && name.endsWith(TMP);
const plain = (p: string) => (p.endsWith(TMP) ? p.replace(/(^|\/)\.([^/]+)$/, "$1$2") : p);

export const fileOps = (store: FontStore): FileOps => ({
  write: (p, b) => store.write(plain(p), b),
  read: async (p) => (await store.read(plain(p))) ?? new Uint8Array(),
  rename: (a, b) => store.rename(plain(a), plain(b)),
  remove: (p) => store.remove(plain(p)),
  list: async (d) => ((await store.list(d.replace(/\/$/, ""))) ?? []).map((e) => (e.name.endsWith(TMP) ? `.${e.name}` : e.name)),
});

/**
 * The work file of a font about to be saved in `dir`, with the bytes of the files that go with it. The font keeps its
 * id; its revision grows when something changed. A work file that is not the folder's any more, is of a newer
 * version, or can't be read, is kept under another name: it may hold the only clean letters. No letter drawn yet: no work file (a font of the
 * standard has at least one).
 */
export async function writeWork(f: FontProject, store: FontStore, dir: string, files: readonly { name: string; bytes: Uint8Array }[]): Promise<void> {
  const old = await look(store, dir);
  if (old.bytes && old.state !== "good") {
    let n = 1;
    const kept = () => `${dir}/font-work.old${n > 1 ? `-${n}` : ""}.nsd`;
    while ((await store.read(kept())) !== null) n++;
    await store.write(kept(), old.bytes);
  }
  if (!doneChars(f, CHARS).length) return;
  const saved: Data = {};
  for (const name of SEWN_FILES) {
    const now = files.find((x) => x.name === name)?.bytes;
    const before = await store.read(`${dir}/${name}`);
    const both = [...new Set(await Promise.all([now, before].filter((b): b is Uint8Array => !!b).map(sha256)))];
    if (both.length) saved[name] = both;
  }
  const was = old.file?.font;
  const id = typeof was?.id === "string" && was.id ? was.id : newId();
  const rev = Number.isInteger(was?.rev) ? (was!.rev as number) : 0;
  const same = was && new TextDecoder().decode(bytesOf(content(workDoc(f, id, rev, {})))) === new TextDecoder().decode(bytesOf(content({ ...old.file!.doc })));
  await writeAtomic(fileOps(store), `${dir}/${WORK_FILE}`, bytesOf(workDoc(f, id, same ? rev : rev + 1, saved)));
}

/** The document without what changes at every save though the font does not. */
function content(doc: Data): Data {
  const font = doc.font as Data;
  return { ...doc, font: { ...font, [FONT_KEY]: { ...(font[FONT_KEY] as Data), saved: {} } }, nova: null };
}
