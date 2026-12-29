// Module q (B205, human decision-maker, rev 2936): the program's own fonts, as font files (.nsd, SPEC §16) that come with it:
// with the letters' routes, the guides and the rest, as those the person installs, but read only and among the «Included».
// public/nsd-fonts holds them packed, and index.json, written by scripts/include-fonts.mjs, what the font window shows:
// a font is opened when it is used, never to list it. A font the person installed with the same id comes first (nsdStore.ts).

import type { SourceFont } from "../core/fontSources";
import { readFontFile, type FontFile } from "./nsdFont";

const BASE = "/nsd-fonts";

/** What index.json says of a font. */
export interface IncludedFont extends SourceFont {
  /** Its file in public/nsd-fonts, packed. */
  file: string;
  /** The name of its licence. */
  license: string;
  original?: string;
}

let index: Promise<IncludedFont[]> | null = null;
/** The included fonts; none where the program comes without. */
export function includedFonts(): Promise<IncludedFont[]> {
  if (!index) {
    index = fetch(`${BASE}/index.json`)
      // no such file: the program's page in its place, or an error
      .then(async (r) => (r.ok && /json/.test(r.headers.get("content-type") ?? "json") ? ((await r.json()) as { fonts: IncludedFont[] }).fonts : []))
      .catch((e) => {
        console.warn("nova: the included fonts could not be listed", e);
        index = null;
        return [];
      });
  }
  return index;
}
/** Forget the list (the tests change it). */
export const forgetIncluded = (): void => void (index = null);

async function unpacked(r: Response): Promise<Uint8Array> {
  const bytes = new Uint8Array(await r.arrayBuffer());
  // a server may have unpacked it already
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

/** The included font of this id; null: there is none. */
export async function includedFont(id: string): Promise<FontFile | null> {
  const f = (await includedFonts()).find((x) => x.key === id);
  if (!f) return null;
  const r = await fetch(`${BASE}/${f.file}`);
  if (!r.ok) throw new Error(`${f.file}: ${r.status}`);
  return readFontFile(await unpacked(r));
}
