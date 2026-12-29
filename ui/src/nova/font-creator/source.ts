// Module k (Font Creator): the user's fonts in the lettering (k.25). The FONT
// folder is a font source of module 0 (registerFontSource): every font saved
// there is listed in the lettering's font window with the bundled ones, keyed
// "user:<folder>", and loaded as an installed Ink/Stitch font (packInkFolder).
// Saving a font again says the list changed (fontListChanged: the open window
// reloads it) and takes the old version out of the cache (forgetFont), so the
// next lettering uses the new one, with no restart.

import { fontGroups, forgetFont, HIGH_KEY, lowercaseNote, packInkFolder } from "../../lib/fonts";
import { fontListChanged, registerFontSource, type PackedInkFont, type SourceFont } from "../core/fontSources";
import { appEngine } from "./engine";
import { FONT_DIR, fontFolders, sewnFiles, type FontStore } from "./folder";
import { notOptimized } from "./noOptimize";
import { readWork } from "./workFile";

/** The prefix of the user's fonts' keys. */
export const USER_SOURCE = "user";
export const userFontKey = (folder: string) => `${USER_SOURCE}:${folder}`;

const dec = new TextDecoder();

/** preview.png as a data URL (the font window shows it). */
function dataUrl(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/png;base64,${btoa(s)}`;
}

/** The fonts of the FONT folder, as the font window lists them. */
export async function userFonts(store: FontStore): Promise<SourceFont[]> {
  const out: SourceFont[] = [];
  for (const dir of await fontFolders(store)) {
    const json = await store.read(`${FONT_DIR}/${dir}/font.json`);
    if (!json) continue;
    try {
      const m = JSON.parse(dec.decode(json)) as Record<string, unknown>;
      const png = await store.read(`${FONT_DIR}/${dir}/preview.png`);
      out.push({
        key: dir,
        name: String(m.name || dir),
        ...(typeof m.description === "string" && m.description ? { description: m.description } : {}),
        ...(lowercaseNote(m[HIGH_KEY]) ? { lowercase: lowercaseNote(m[HIGH_KEY]) } : {}),
        ...(fontGroups(m[HIGH_KEY]) ? { groups: fontGroups(m[HIGH_KEY]) } : {}),
        ...(png ? { preview: dataUrl(png) } : {}),
        size: Number(m.size) || undefined,
        minScale: Number(m.min_scale) || 1,
        maxScale: Number(m.max_scale) || 1,
        glyphs: Array.isArray(m.glyphs) ? m.glyphs.length : undefined,
        direction: typeof m.text_direction === "string" ? m.text_direction : "ltr",
      });
    } catch {
      // a folder with a broken font.json is not offered
    }
  }
  return out;
}

/** A user's font packed as an installed Ink/Stitch font. */
export async function loadUserFont(store: FontStore, folder: string): Promise<PackedInkFont> {
  const files: { path: string; text: () => Promise<string> }[] = [];
  // NOVAstitch (module q, data, Architect): the letters as drawn when the font has its work file (B59), whatever the
  // folder's glyph files hold; made into the same files, so the lettering sews what it sewed
  const { font } = await readWork(store, `${FONT_DIR}/${folder}`);
  if (font) {
    for (const f of await sewnFiles(font, await appEngine())) files.push({ path: `${folder}/${f.name}`, text: async () => dec.decode(f.bytes) });
    const { root: _r, ...pack } = await packInkFolder(files);
    // «Don't optimize» (module q, B132): Ink/Stitch's fields have no name for it
    if (notOptimized(font)) Object.assign(pack.font as object, { noOptimize: true });
    return pack as PackedInkFont;
  }
  for (const name of ["font.json", "ltr.svg", "rtl.svg"]) {
    const bytes = await store.read(`${FONT_DIR}/${folder}/${name}`);
    if (bytes) files.push({ path: `${folder}/${name}`, text: async () => dec.decode(bytes) });
  }
  const { root: _root, ...pack } = await packInkFolder(files);
  return pack as PackedInkFont;
}

/** The FONT folder as a font source (no disk, outside the app: nothing offered). */
export function registerUserFonts(storeOf: () => FontStore | null): () => void {
  return registerFontSource({
    id: USER_SOURCE,
    module: "k",
    list: async () => {
      const store = storeOf();
      return store ? userFonts(store) : [];
    },
    load: async (key) => {
      const store = storeOf();
      if (!store) throw new Error(`FONT/${key}`);
      return loadUserFont(store, key);
    },
  });
}

/** A font just saved (in FONT/<folder>): the lettering sees it at once, in its new version. */
export function fontSaved(folder: string): void {
  forgetFont(userFontKey(folder));
  fontListChanged();
}
