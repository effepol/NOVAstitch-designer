// Module q (B71, PR 6): the font files (.nsd) installed for the lettering: FONT/<name>.nsd, beside the folders of the
// fonts made here, which are never touched. A design names such a font by its id (SPEC §16). Putting a font in is a
// choice made in the window (NsdInstall.tsx); here what the font is beside those there are, and the writing.

import type { SourceFont } from "../core/fontSources";
import { fontListChanged, registerFontSource } from "../core/fontSources";
import { t } from "../core/i18n";
import "./texts";
import { forgetFont } from "../../lib/fonts";
import { writeAtomic } from "../format/atomic";
import { newId } from "../preset-files/identity";
import { FONT_DIR, folderName, tmpOf, type FontStore } from "./folder";
import { bytesOf, groupsOf, letteringFont, licenceOf, readFontFile, sameFontKey, type FontFile } from "./nsdFont";
import { includedFont, includedFonts } from "./included";
import { userFonts } from "./source";
import { fileOps } from "./workFile";

export interface Installed {
  /** Its file in FONT. */
  file: string;
  font: FontFile;
}

// what was read, by file: a font may be megabytes, and the list is asked often
const read = new Map<string, FontFile | null>();
/** Forget what was read (the tests change the disk). */
export const forgetFontFiles = () => read.clear();

/** The font files of FONT, by file name; a damaged one is left out, a second one with the same id too. */
export async function installedFonts(store: FontStore): Promise<Installed[]> {
  const out: Installed[] = [];
  const names = ((await store.list(FONT_DIR)) ?? []).filter((e) => !e.isDirectory && /\.nsd$/i.test(e.name)).map((e) => e.name);
  for (const file of names.sort()) {
    if (!read.has(file)) {
      const bytes = await store.read(`${FONT_DIR}/${file}`);
      try {
        read.set(file, bytes && readFontFile(bytes));
      } catch (e) {
        console.warn(`nova: ${FONT_DIR}/${file} is not a font that can be used`, e);
        read.set(file, null);
      }
    }
    const font = read.get(file);
    if (font && !out.some((x) => x.font.font.id === font.font.id)) out.push({ file, font });
  }
  return out;
}

/** The font files in the lettering's font window, and for the letterings made with them: the person's, then those that come with
 *  the program (included.ts); of two with the same id, the person's. */
export function registerFontFiles(storeOf: () => FontStore | null): () => void {
  const all = async () => {
    const store = storeOf();
    return store ? installedFonts(store) : [];
  };
  return registerFontSource({
    id: "nsd",
    module: "q",
    bare: true,
    list: async () => {
      const own = (await all()).map(({ font: { font } }): SourceFont => {
        const f = letteringFont({ doc: {}, font }, font.id);
        return { key: font.id, name: font.name, ...(typeof font.description === "string" ? { description: font.description } : {}), ...(f.lowercase ? { lowercase: f.lowercase } : {}), ...(groupsOf(font) ? { groups: groupsOf(font) } : {}), size: f.size, minScale: f.minScale, maxScale: f.maxScale, glyphs: f.names.size, direction: f.direction };
      });
      const more = (await includedFonts()).filter((x) => !own.some((y) => y.key === x.key));
      return [...own, ...more.map(({ file: _f, license: _l, original: _o, ...x }): SourceFont => (void _f, void _l, void _o, { ...x, included: true }))];
    },
    load: async (key) => {
      throw new Error(t("k.nsd.missing", { id: key }));
    },
    open: async (key) => {
      const x = (await all()).find((y) => y.font.font.id === key)?.font ?? (await includedFont(key));
      if (!x) throw new Error(t("k.nsd.missing", { id: key }));
      return letteringFont(x, key);
    },
  });
}

const plain = (s: string) => s.normalize("NFC").trim().toLocaleLowerCase("en");

/** What the font is beside those there are. `other`: the name it takes when both are kept. */
export type Beside = { other: string } & (
  | { kind: "new" }
  /** The very same is there. */
  | { kind: "same" | "version" | "name"; found: Installed }
  /** The person has a font of that name of their own making, in a folder of FONT. */
  | { kind: "own" }
);

export async function beside(store: FontStore, font: FontFile): Promise<Beside> {
  const there = await installedFonts(store);
  const own = (await userFonts(store)).flatMap((x) => [x.name, x.key]);
  const taken = new Set([...there.map((x) => x.font.font.name), ...own].map(plain));
  const { id, name } = font.font;
  let n = 2;
  while (taken.has(plain(`${name} (${n})`))) n++;
  const other = `${name} (${n})`;
  const sameId = there.find((x) => x.font.font.id === id);
  if (sameId) return { other, found: sameId, kind: sameFontKey(sameId.font) === sameFontKey(font) ? "same" : "version" };
  const sameName = there.find((x) => plain(x.font.font.name) === plain(name));
  if (sameName) return { other, found: sameName, kind: "name" };
  return own.some((x) => plain(x) === plain(name)) ? { other, kind: "own" } : { other, kind: "new" };
}

/** What the person chose: as it is, in the place of the one there, or beside it under another name. */
export type How = "add" | "replace" | "both";

/** The font's LICENSE beside its file, named after it: the fonts installed share one folder. A font put in the place of
 *  another takes that one's away with it, as long as it is still the one written here. */
async function putLicence(store: FontStore, file: string, licence: string, before: string | null): Promise<void> {
  const at = `${FONT_DIR}/${file.replace(/\.nsd$/i, "")}.LICENSE.txt`;
  if (licence) {
    // in two steps, as the font's folder is saved: never left half written
    await store.write(tmpOf(at), new TextEncoder().encode(licence));
    return store.rename(tmpOf(at), at);
  }
  const there = before && (await store.read(at));
  if (there && new TextDecoder("utf-8", { ignoreBOM: true }).decode(there) === before) await store.remove(at);
}

/** Puts the font in FONT; returns its name there. */
export async function installFont(store: FontStore, font: FontFile, b: Beside, how: How, bytes: Uint8Array): Promise<string> {
  const found = "found" in b ? b.found : null;
  const old = how === "replace" ? found : null;
  let put = font;
  if (how === "both") {
    // a name of its own, in every language, and another id if the one there has the same
    const { names: _n, ...rest } = font.font;
    void _n;
    put = { ...font, font: { ...rest, name: b.other, id: found?.font.font.id === font.font.id ? newId() : font.font.id } as FontFile["font"] };
  } else if (old && old.font.font.id === font.font.id) {
    // kept before under another name, because this one was taken: still so, not two fonts with one name
    const { name } = old.font.font;
    const others = [...(await installedFonts(store)).filter((x) => x !== old).map((x) => x.font.font.name), ...(await userFonts(store)).flatMap((x) => [x.name, x.key])];
    if (others.some((x) => plain(x) === plain(font.font.name))) {
      const { names: _n, ...rest } = font.font;
      void _n;
      put = { ...font, font: { ...rest, name } as FontFile["font"] };
    }
  } else if (old) {
    // the letterings made with the one it replaces find it by that one's id
    put = { ...font, font: { ...font.font, id: old.font.font.id } };
  }
  const files = new Set(((await store.list(FONT_DIR)) ?? []).map((e) => e.name.toLowerCase()));
  const base = folderName(put.font.name);
  let file = old?.file ?? `${base}.nsd`;
  if (!old) for (let n = 2; files.has(file.toLowerCase()); n++) file = `${base}-${n}.nsd`;
  await store.mkdir(FONT_DIR);
  await putLicence(store, file, licenceOf(put), old && licenceOf(old.font));
  await writeAtomic(fileOps(store), `${FONT_DIR}/${file}`, put === font ? bytes : bytesOf({ ...put.doc, name: `Font: ${put.font.name}`, font: put.font }));
  read.delete(file);
  forgetFont(put.font.id);
  fontListChanged();
  return put.font.name;
}
