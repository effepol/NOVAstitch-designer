// Module w (B48, B49, human decision-maker): for the tests, the program's own fonts read as the program reads them —
// public/nsd-fonts (scripts/include-fonts.mjs), through the font files' source (nsdStore.ts). They took the place of the
// Ink/Stitch collection the tests used to read. Only tests import this file (it reads the disk).

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { packInkFolder } from "../../lib/fonts";
import { registerFontSource } from "../core/fontSources";
import { forgetIncluded } from "./included";
import { registerFontFiles } from "./nsdStore";

/** Ids of some of the program's fonts (an id never changes, REGOLE-FONT.md). */
export const OUR = {
  /** Satin columns, with serifs at the ends of the strokes: the starting font of a lettering. */
  base: "dc90c4fb-6eaf-4ec6-af77-1c95f31dfea8",
  /** Base, wide and bold: its «n», as the font has its ends, needs a way along a column (pezziInteri.test.ts). */
  baseLargoGrassetto: "61f5bd1a-771d-4b99-b12c-d61cd53cb0af",
  /** Base, slanted: its «aco», with the font's recipes, leaves less thread in sight than its clean letters (lettereRicetta.test.ts). */
  baseInclinato: "ffa5a6f3-74f8-540f-b4f2-475b440a3581",
  /** Satin columns, slab serifs (Apache 2.0). */
  lastra: "0d9e960f-44eb-4d99-acaf-3de30c8077d9",
  /** Satin columns, no serifs: its «X» hides its thread only from a corner (today.test.ts). */
  lineare: "9124ad43-e629-4125-a244-0d0427a85cb5",
  /** A joined script. */
  risacca: "27d7b227-ae38-4591-a49e-c2e7d9f9dc5b",
  /** A script in running stitch. */
  filoCorsivo: "87efa089-b7c4-4741-8ae9-647c2c571554",
  /** Small, made in the Ink/Stitch format too (its folder in the open fonts). */
  terminale: "6640d34e-e19d-4472-9739-7c119c489100",
} as const;

declare const process: { cwd(): string };
const pub = existsSync(path.join(process.cwd(), "public")) ? path.join(process.cwd(), "public") : path.join(process.cwd(), "ui", "public");

let off: (() => void) | null = null;
/** Serve public/nsd-fonts to fetch (what else is asked goes on to `next`), and list the program's fonts in the lettering.
 *  `list: false` for a test that installs the Font Creator: it registers the font files' source itself (install.ts). */
export function serveOurFonts(next: (u: string, init?: RequestInit) => Promise<Response> = globalThis.fetch, { list = true } = {}): void {
  globalThis.fetch = (async (u: unknown, init?: RequestInit) => {
    const url = decodeURIComponent(String(u)).split("?")[0];
    if (url.startsWith("/nsd-fonts/")) {
      const f = path.join(pub, url);
      if (!existsSync(f)) return new Response("", { status: 404 });
      return new Response(readFileSync(f), { headers: { "content-type": url.endsWith(".json") ? "application/json" : "application/gzip" } });
    }
    return next(String(u), init);
  }) as typeof fetch;
  forgetIncluded();
  if (list) off ??= registerFontFiles(() => null);
}

/** The folder of Terminale in the Ink/Stitch format (fixtures/terminale: font.json, ltr.svg, LICENSE), as «Importa un font
 *  Ink/Stitch…» is given it. Its letters have no start or end set, as the Ink/Stitch fonts that came with the program. */
export function terminaleFolder(): { path: string; text: () => Promise<string> }[] {
  const dir = path.join(here(), "fixtures", "terminale");
  const read = (n: string) => { const b = readFileSync(path.join(dir, n)) as Uint8Array; return new TextDecoder().decode(n.endsWith(".gz") ? gunzipSync(b) : b); };
  return [
    { path: "terminale/font.json", text: async () => read("font.json") },
    { path: "terminale/ltr.svg", text: async () => read("ltr.svg.gz") },
    { path: "terminale/LICENSE", text: async () => read("LICENSE") },
  ];
}
const here = () => [path.join(process.cwd(), "src/nova/font-creator"), path.join(process.cwd(), "ui/src/nova/font-creator")].find((d) => existsSync(path.join(d, "fixtures")))!;

let inkOff: (() => void) | null = null;
/** Terminale in the Ink/Stitch format as a font of the lettering: its key. */
export function serveInkTerminale(): string {
  inkOff ??= registerFontSource({ id: "w-ink", module: "w", list: () => [], load: async () => packInkFolder(terminaleFolder()) });
  return INK_TERMINALE;
}
export const INK_TERMINALE = "w-ink:terminale";
