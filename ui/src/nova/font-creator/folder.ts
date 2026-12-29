// Module k (Font Creator): the font's folder. Decision 7: folder FONT in the
// app's config folder (AppConfig, beside the settings and the lessons), one
// folder per font in Ink/Stitch's format: font.json (with the nova block),
// ltr.svg, rtl.svg if the font has the right-to-left version, preview.png
// (its name sewn), LICENSE (from the licence field). The same files go into
// the zip to share (tests k.2, k.4, k.5, k.7, k.8, k.16, k.25–k.27, k.30, k.35).

import { copyrightLines, isOfl, OFL_1_1, OFL_NOTICE } from "./ofl";
import "./texts";
import { scaleLimits } from "./checks";
import { t } from "../core/i18n";
import { FONT_INFO_DEFAULTS, fontJsonText } from "../../lib/letteringTools";
import { makeZip, type ZipEntry } from "../../lib/zip";
import { CHARS } from "./charset";
import type { FontEngine } from "./engine";
import { doneChars, inkBounds, marginsOf, mmToPx, moved, placedGlyph, PX, r3 } from "./glyphs";
import { glyphOf, newFont, novaBlock, readNovaBlock, type FontProject, type GlyphEntry } from "./model";
import { letterEnd, notOptimized } from "./noOptimize";
import { previewPng } from "./preview";
import { protectGlyph } from "./protect";
import { readVariantSvg, variantSvg, type VariantGlyph } from "./svgFont";
import { isWorkLeftover, readWork, writeWork } from "./workFile";
import { sharedGlyphs } from "./recipe/share";
import type { RouteStep } from "./recipe/types";

/** The folder of the fonts in the app's config folder. */
export const FONT_DIR = "FONT";

/** The files of a font folder, in the order they are written. */
export const FONT_FILES = ["font.json", "ltr.svg", "rtl.svg", "preview.png", "LICENSE"] as const;
/** A file while it is written, and what a save cut off leaves behind. Never a name with a dot in front: on Linux and Mac
 *  the app's file system refuses those. */
export const tmpOf = (name: string) => `${name}.tmp`;
const isLeftover = (name: string) => FONT_FILES.some((f) => name === tmpOf(f)) || isWorkLeftover(name);

/** What the Font Creator needs of the disk (Tauri in the app; the tests give their own). Paths inside AppConfig, "/" separated. */
export interface FontStore {
  mkdir(dir: string): Promise<void>;
  write(file: string, data: Uint8Array): Promise<void>;
  /** null: no such file. */
  read(file: string): Promise<Uint8Array | null>;
  /** null: no such folder. */
  list(dir: string): Promise<{ name: string; isDirectory: boolean }[] | null>;
  remove(file: string): Promise<void>;
  /** A file takes another's place. */
  rename(from: string, to: string): Promise<void>;
  /** Show it in the system's file manager. */
  reveal(path: string): Promise<void>;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

/** A font's folder name: its name without the characters a file system refuses. */
export function folderName(name: string): string {
  const s = name
    .normalize("NFC")
    .replace(/[\u0000-\u001f\\/:*?"<>|]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 80)
    .trim();
  return s || "font";
}

/** Why the font can't be saved (null: it can). Decision 3: the licence is required (test k.5). */
export function saveProblem(f: FontProject): string | null {
  if (!String(f.info.font_license ?? "").trim()) return t("k.save.noLicense");
  if (!String(f.info.name ?? "").trim()) return t("k.save.noName");
  // NOVAstitch (module m, B18): «not the author»: the original font's name, marked required, is needed too
  if (f.notAuthor && !String(f.info.original_font ?? "").trim()) return t("k.save.noOriginal");
  return null;
}

/** The glyphs of the left-to-right file: every digitized glyph as saved (protections, forced lock: test k.30). */
export function ltrGlyphs(f: FontProject): VariantGlyph[] {
  return doneChars(f, CHARS).map((char) => {
    const g = placedGlyph(f, char)!;
    return { char, objects: protectGlyph(g.objects), advance: g.advance };
  });
}

/** The right-to-left glyphs (rtl.svg): placed like the left-to-right ones, with the glyph's margins. */
export function rtlGlyphs(f: FontProject): VariantGlyph[] {
  return doneChars(f, CHARS)
    .filter((char) => glyphOf(f, char).rtlObjects.length)
    .map((char) => {
      const objs = glyphOf(f, char).rtlObjects;
      const b = inkBounds(objs)!;
      const m = marginsOf(f, char);
      return { char, objects: protectGlyph(moved(objs, m.left - b.x, 0)), advance: m.left + b.w + m.right };
    });
}

/** font.json: Ink/Stitch's fields (lengths in px), what saving works out, and the nova block. */
export function fontJson(f: FontProject, glyphs: VariantGlyph[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(FONT_INFO_DEFAULTS)) out[k] = f.info[k] ?? FONT_INFO_DEFAULTS[k as keyof typeof FONT_INFO_DEFAULTS];
  for (const [k, v] of Object.entries(f.info)) if (!(k in out) && k !== "nova") out[k] = v;
  const adv: Record<string, number> = {};
  for (const g of glyphs) adv[g.char] = r3(mmToPx(g.advance));
  Object.assign(out, {
    // the font's height: its cap height in mm (what the lettering's size is measured against)
    size: r3(f.guides.capHeight),
    text_direction: "ltr",
    default_variant: "ltr",
    sortable: false,
    // the lettering's scale limits: every satin column between 1.0 and 7.0 mm (k.29)
    ...scaleLimits(f),
    // no TTF behind the font: every glyph has its own advance (brief, step 7)
    horiz_adv_x_default: 0,
    horiz_adv_x: adv,
    glyphs: glyphs.map((g) => g.char),
    nova: novaBlock(f),
  });
  return out;
}

/** LICENSE: the licence field, and the original font when the outlines are someone else's. */
export function licenseText(f: FontProject): string {
  const orig = [f.info.original_font, f.info.original_font_url].map((v) => String(v ?? "").trim()).filter(Boolean);
  const copyright = f.copyright ?? [];
  if (isOfl(f.info.font_license)) {
    // the OFL (module t, 06/12): the source's copyright notice and the licence's whole text, as OFL.txt
    const head = [...copyright, ...(copyright.length ? [""] : []), ...(orig.length ? [`Original font: ${orig.join(" — ")}`, ""] : [])];
    return [...head, OFL_NOTICE, OFL_1_1].join("\n");
  }
  const lines = [...copyright, ...(copyright.length ? [""] : []), String(f.info.font_license).trim()];
  if (orig.length) lines.push("", `Original font: ${orig.join(" — ")}`);
  return lines.join("\n") + "\n";
}

/** NOVAstitch (module q, data, Architect, B209): the LICENSE already in the first of `dirs` that has one, to keep as it is,
 *  byte for byte: it may say more than the font's data do (the copyright lines, that the OFL wants kept). null: there is
 *  none, or it is the one the program wrote there from the font's data, that follows them when they change. */
export async function keptLicence(store: FontStore, dirs: readonly (string | null)[]): Promise<Uint8Array | null> {
  for (const dir of new Set(dirs)) {
    const bytes = dir ? await store.read(`${dir}/LICENSE`) : null;
    if (!bytes?.length) continue;
    const { font, earlier } = await readWork(store, dir!), was = font ?? earlier?.();
    const own = was && enc.encode(licenseText(was));
    return own && own.length === bytes.length && own.every((b, i) => b === bytes[i]) ? null : bytes;
  }
  return null;
}

/** The font without the outlines it was drawn over: what is shared. */
export const withoutOutlines = (f: FontProject): FontProject => ({ ...f, unassigned: [], glyphs: Object.fromEntries(Object.entries(f.glyphs).map(([ch, g]) => [ch, { ...g, reference: [] }])) });

/** The files a lettering is made of: the font's data and its glyphs. */
export async function sewnFiles(f: FontProject, engine: FontEngine, rtl0: VariantGlyph[] | null = null, ltr?: VariantGlyph[]): Promise<ZipEntry[]> {
  // NOVAstitch (module q, data, Architect, B132)
  const cut = notOptimized(f);
  const ended = (gs: VariantGlyph[]) => gs.map((g) => ({ ...g, objects: letterEnd(g.objects, cut) }));
  const rtl0Or = rtl0 ?? (f.rtl ? rtlGlyphs(f) : null);
  const rtl = rtl0Or && ended(rtl0Or);
  const glyphs = ended(ltr ?? ltrGlyphs(f));
  const files: ZipEntry[] = [
    { name: "font.json", bytes: enc.encode(fontJsonText(fontJson(f, glyphs))) },
    { name: "ltr.svg", bytes: enc.encode(await variantSvg(f, glyphs, engine)) },
  ];
  if (rtl && rtl.length) files.push({ name: "rtl.svg", bytes: enc.encode(await variantSvg(f, rtl, engine)) });
  return files;
}

/**
 * The files of the font, as saved and as zipped. `rtl`: the glyphs of the
 * right-to-left version (rtl.svg), when the font has one. `licence`: the
 * LICENSE to keep (keptLicence).
 */
export async function fontFiles(f: FontProject, engine: FontEngine, rtl0: VariantGlyph[] | null = null, ltr?: VariantGlyph[], licence: Uint8Array | null = null): Promise<ZipEntry[]> {
  const files = await sewnFiles(f, engine, rtl0, ltr);
  files.push({ name: "preview.png", bytes: await previewPng(f, engine) });
  files.push({ name: "LICENSE", bytes: licence ?? enc.encode(licenseText(f)) });
  return files;
}

export type SaveResult = { ok: true; dir: string; files: string[] } | { ok: false; message: string };

/** Save the font in FONT/<its name>. Refused, with nothing written, without a licence (k.5). `from`: the folder
 *  it was opened from, whose LICENSE goes with it under a new name too, also in the place of another font. */
export async function saveFont(f: FontProject, store: FontStore, engine: FontEngine, rtl: VariantGlyph[] | null = null, from: string | null = null): Promise<SaveResult> {
  const problem = saveProblem(f);
  if (problem) return { ok: false, message: problem };
  const dir = `${FONT_DIR}/${folderName(String(f.info.name))}`;
  const files = await fontFiles(f, engine, rtl, undefined, await keptLicence(store, [from, dir]));
  await store.mkdir(dir);
  // NOVAstitch (module q, data, Architect): the letters as drawn, first (workFile.ts): never in the zip
  await writeWork(f, store, dir, files);
  // each in two steps, so that none is ever left half written: after a save cut off, every file is the old or the new
  for (const file of files) {
    const tmp = `${dir}/${tmpOf(file.name)}`;
    await store.write(tmp, file.bytes);
    await store.rename(tmp, `${dir}/${file.name}`);
  }
  // a file of an older save the font no longer has (rtl.svg)
  const have = new Set(files.map((x) => x.name));
  for (const name of FONT_FILES) if (!have.has(name) && (await store.read(`${dir}/${name}`)) !== null) await store.remove(`${dir}/${name}`);
  // what an earlier save, cut off, left behind
  for (const e of (await store.list(dir)) ?? []) if (!e.isDirectory && isLeftover(e.name)) await store.remove(`${dir}/${e.name}`);
  return { ok: true, dir, files: files.map((x) => x.name) };
}

/** The zip to share the font: the same files, in a folder named after it (k.27). */
// NOVAstitch (module q, data, Architect): `steps`: each letter sewn by its recipe (recipe/share.ts), and without the
// outlines, that are the digitizer's working data
export async function fontZip(f: FontProject, engine: FontEngine, rtl: VariantGlyph[] | null = null, when?: Date, steps?: Readonly<Record<string, RouteStep[]>>, licence: Uint8Array | null = null): Promise<{ ok: true; name: string; bytes: Uint8Array } | { ok: false; message: string }> {
  const problem = saveProblem(f);
  if (problem) return { ok: false, message: problem };
  const dir = folderName(String(f.info.name));
  const files = await fontFiles(steps ? withoutOutlines(f) : f, engine, rtl, steps && sharedGlyphs(f, steps), licence);
  return { ok: true, name: `${dir}.zip`, bytes: makeZip(files.map((x) => ({ name: `${dir}/${x.name}`, bytes: x.bytes })), when) };
}

/** The fonts in FONT: their folder names, sorted. */
export async function fontFolders(store: FontStore): Promise<string[]> {
  const all = (await store.list(FONT_DIR)) ?? [];
  return all
    .filter((e) => e.isDirectory)
    .map((e) => e.name)
    .sort();
}

/** «Apri la cartella FONT»: made if missing, then shown (k.26). */
export async function openFontFolder(store: FontStore): Promise<void> {
  await store.mkdir(FONT_DIR);
  await store.reveal(FONT_DIR);
}

/** NOVAstitch (module q, data, Architect): a font folder read back: its work file, when it is good, else the Ink/Stitch
 *  files. `notice`: why a work file that is there was not used. */
export async function openFont(store: FontStore, dir: string, engine: FontEngine): Promise<{ font: FontProject; notice: string | null }> {
  const work = await readWork(store, dir);
  if (work.font) return { font: work.font, notice: null };
  try {
    const font = await readInkFolder(store, dir, engine);
    return { font, notice: work.state === "none" ? null : t(`k.work.${work.state}`) };
  } catch (e) {
    if (!work.earlier) throw e;
    return { font: work.earlier(), notice: t("k.work.unreadable") };
  }
}

export const readFont = async (store: FontStore, dir: string, engine: FontEngine): Promise<FontProject> => (await openFont(store, dir, engine)).font;

/**
 * A font folder read back into the Font Creator: font.json (Ink/Stitch's
 * fields kept as they are, the nova block), the glyphs of ltr.svg. A font
 * not made here (no nova block) opens too: its glyphs in progress.
 */
async function readInkFolder(store: FontStore, dir: string, engine: FontEngine): Promise<FontProject> {
  const json = await store.read(`${dir}/font.json`);
  if (!json) throw new Error(t("k.read.noFontJson"));
  const meta = JSON.parse(dec.decode(json)) as Record<string, unknown>;
  const { nova, ...info } = meta;
  const base = newFont();
  const read = readNovaBlock(nova, { ...base, info: { ...base.info, ...info } as FontProject["info"] });
  // the source's copyright lines, kept in LICENSE (written again at each save)
  const lic = await store.read(`${dir}/LICENSE`);
  const copyright = lic ? copyrightLines(dec.decode(lic)) : [];
  const f = copyright.length ? { ...read, copyright } : read;
  const ltr = await store.read(`${dir}/ltr.svg`);
  if (!ltr) return f;
  const variant = await readVariantSvg(dec.decode(ltr), f.threads, engine);
  const adv = (info.horiz_adv_x ?? {}) as Record<string, number>;
  const glyphs: Record<string, GlyphEntry> = { ...f.glyphs };
  for (const [ch, objects] of Object.entries(variant.glyphs)) {
    if (!objects.length) continue;
    const g: GlyphEntry = { ...glyphOf(f, ch), objects };
    // NOVAstitch (module q, data, Architect, B104, rev 2615): the letter's width in the file wins over the margins written
    // beside it: where they don't agree, the margins are the file's own, from its drawing and its width
    if (typeof adv[ch] === "number") {
      const b = inkBounds(objects)!;
      const m = { left: b.x, right: adv[ch] * PX - b.x - b.w };
      const now = marginsOf({ ...f, glyphs: { ...f.glyphs, [ch]: g } }, ch);
      const far = (x: number, y: number) => Math.abs(x - y) > 0.01;
      // no margins written (a font made elsewhere): only when they aren't the font's side margin
      if (g.margins ? far(now.left + b.w + now.right, adv[ch] * PX) : far(m.left, now.left) || far(m.right, now.right)) g.margins = { left: r3(m.left), right: r3(m.right) };
    }
    if (!nova || !f.glyphs[ch]) g.status = f.glyphs[ch]?.status ?? "doing";
    glyphs[ch] = g;
  }
  // the right-to-left version, when the font has one
  const rtlText = await store.read(`${dir}/rtl.svg`);
  if (rtlText) {
    const r = await readVariantSvg(dec.decode(rtlText), variant.threads, engine);
    for (const [ch, objects] of Object.entries(r.glyphs)) if (objects.length) glyphs[ch] = { ...(glyphs[ch] ?? glyphOf(f, ch)), rtlObjects: objects };
  }
  return { ...f, glyphs, threads: variant.threads, rtl: f.rtl || !!rtlText };
}

// --- «Apri font da un'altra cartella…» (the human decision-maker, 06/12 08:48) ----------------------------

/** A folder the user picked anywhere: its name and its files (paths relative to it, "/" separated). */
export interface PickedFolder {
  name: string;
  files: { path: string; bytes: () => Promise<Uint8Array> }[];
}

export type CopyResult =
  | { ok: true; dir: string; name: string }
  /** No font.json in the folder: not a font; nothing copied. */
  | { ok: false; reason: "noFontJson" }
  /** FONT already has a folder by that name: nothing overwritten; a free name to offer. */
  | { ok: false; reason: "exists"; name: string; suggested: string };

/** The first of «name», «name-2», «name-3»… not in FONT. */
export async function freeFolderName(store: FontStore, name: string): Promise<string> {
  const taken = new Set((await store.list(FONT_DIR))?.map((e) => e.name.toLowerCase()) ?? []);
  const base = folderName(name);
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`.toLowerCase())) return `${base}-${n}`;
}

/**
 * A font folder from anywhere copied into FONT under `name` (the folder's own name if not given), all
 * its files as they are; the original is only read. Not a font (no font.json at its top): nothing
 * copied. A folder by that name in FONT is never overwritten: a free name is offered instead.
 * NOVAstitch (module q, data, Architect): the work file comes along as it is, with its id: it is the same font, brought
 * here from elsewhere. Two copies changed apart keep the same id: who opens a font file (.nsd) has to compare more than it.
 */
export async function copyFontFolder(store: FontStore, picked: PickedFolder, name = picked.name): Promise<CopyResult> {
  if (!picked.files.some((f) => f.path === "font.json")) return { ok: false, reason: "noFontJson" };
  const target = folderName(name);
  const taken = (await store.list(FONT_DIR))?.some((e) => e.name.toLowerCase() === target.toLowerCase());
  if (taken) return { ok: false, reason: "exists", name: target, suggested: await freeFolderName(store, target) };
  const dir = `${FONT_DIR}/${target}`;
  await store.mkdir(dir);
  for (const f of picked.files) {
    const parts = f.path.split("/");
    // the system's hidden files, that the app may not write, and what a save cut off left
    if (parts.some((x) => x === "" || x.startsWith(".")) || isLeftover(f.path)) continue;
    if (parts.length > 1) await store.mkdir(`${dir}/${parts.slice(0, -1).join("/")}`);
    await store.write(`${dir}/${f.path}`, await f.bytes());
  }
  return { ok: true, dir, name: target };
}

/** The system's folder picker (desktop app): the folder chosen, its files read lazily; null: cancelled. */
export async function pickFontFolder(): Promise<PickedFolder | null> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const { readDir, readFile } = await import("@tauri-apps/plugin-fs");
  const dir = await open({ directory: true, multiple: false });
  if (!dir || Array.isArray(dir)) return null;
  const files: PickedFolder["files"] = [];
  const walk = async (d: string, rel: string, depth: number) => {
    for (const e of await readDir(d)) {
      const p = `${d}/${e.name}`;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory) {
        if (depth < 3) await walk(p, r, depth + 1);
      } else files.push({ path: r, bytes: () => readFile(p) });
    }
  };
  await walk(dir, "", 0);
  return { name: dir.split(/[\\/]/).filter(Boolean).pop() ?? "font", files };
}

/** The app's config folder through Tauri (desktop); null outside the app. */
export function tauriFontStore(): FontStore | null {
  if (!(globalThis as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__) return null;
  const fs = () => import("@tauri-apps/plugin-fs");
  return {
    async mkdir(dir) {
      const { exists, mkdir, BaseDirectory } = await fs();
      if (!(await exists(dir, { baseDir: BaseDirectory.AppConfig }))) await mkdir(dir, { baseDir: BaseDirectory.AppConfig, recursive: true });
    },
    async write(file, data) {
      const { writeFile, BaseDirectory } = await fs();
      await writeFile(file, data, { baseDir: BaseDirectory.AppConfig });
    },
    async read(file) {
      const { exists, readFile, BaseDirectory } = await fs();
      if (!(await exists(file, { baseDir: BaseDirectory.AppConfig }))) return null;
      return readFile(file, { baseDir: BaseDirectory.AppConfig });
    },
    async list(dir) {
      const { exists, readDir, BaseDirectory } = await fs();
      if (!(await exists(dir, { baseDir: BaseDirectory.AppConfig }))) return null;
      return (await readDir(dir, { baseDir: BaseDirectory.AppConfig })).map((e) => ({ name: e.name, isDirectory: e.isDirectory }));
    },
    async remove(file) {
      const { remove, BaseDirectory } = await fs();
      await remove(file, { baseDir: BaseDirectory.AppConfig });
    },
    async rename(from, to) {
      const { rename, BaseDirectory } = await fs();
      await rename(from, to, { oldPathBaseDir: BaseDirectory.AppConfig, newPathBaseDir: BaseDirectory.AppConfig });
    },
    async reveal(path) {
      const { appConfigDir, join } = await import("@tauri-apps/api/path");
      const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
      await revealItemInDir(await join(await appConfigDir(), ...path.split("/")));
    },
  };
}
