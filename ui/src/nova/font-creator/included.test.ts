// Module q (B205, human decision-maker, rev 2936): the font files that come with the program.
//   q.260 listed as included, opened with their letters and routes, never written; the person's own of the same id first;
//         a program that comes without them lists and opens the others as before
//   q.263 the groups of the font window, as the font says them (rev 2817, 2947)
//   q.261 a font without its licence is not packed

import { check, done } from "../core/testkit";
import { HIGH_KEY, importedFonts, loadFont, forgetFont, type EmbroideryFont } from "../../lib/fonts";
import { memStore, satin } from "./fontkit";
import { FONT_DIR } from "./folder";
import { forgetIncluded } from "./included";
import { includedRow } from "./includedRow";
import { emptyGlyph, newFont } from "./model";
import { fontFile, readFontFile } from "./nsdFont";
import { forgetFontFiles, registerFontFiles } from "./nsdStore";

const ID = "0d0f7a52-6c1e-4b0e-9a53-3f1f5a0c7e12";
const g = globalThis as unknown as { fetch: (u: string) => Promise<Response> };

(async () => {
  const f = newFont();
  f.info.name = "Prova";
  f.info.font_license = "OFL-1.1";
  f.glyphs = { H: { ...emptyGlyph(), status: "done", objects: [satin("a", 1, 0, 1, -15, 2), satin("b", 8, 0, 8, -15, 2)] } } as typeof f.glyphs;
  const { bytes } = await fontFile(f, ID, 1, {}, "The licence, whole");
  const row = includedRow(readFontFile(bytes), "prova.nsd.gz");
  let asked = 0;
  const served = (has: boolean) => {
    forgetIncluded();
    forgetFontFiles();
    forgetFont(ID);
    g.fetch = async (u) => {
      if (u === "/nsd-fonts/index.json" && has) return new Response(JSON.stringify({ fonts: [row] }), { headers: { "content-type": "application/json" } });
      if (u === "/nsd-fonts/prova.nsd.gz" && has) return asked++, new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("gzip")));
      // as a page served in the place of what is not there
      return new Response("<html>", { headers: { "content-type": "text/html" } });
    };
  };
  const store = memStore();
  const off = registerFontFiles(() => store);
  const mine = async () => (await importedFonts()).filter((x) => x.key === ID);

  // --- q.260
  served(true);
  const [one, ...more] = await mine();
  check(one?.source === "bundled" && one.name === "Prova" && one.glyphs === 1 && !more.length && asked === 0, `q.260 listed as included, not opened to list it (${JSON.stringify(one)})`);
  const font = (await loadFont(ID)) as EmbroideryFont;
  check((await font.glyph("H"))?.objects.length === 2 && asked === 1, "q.260 opened with its letters");
  check(!((await store.list(FONT_DIR)) ?? []).length, "q.260 nothing written among the person's fonts");
  await store.mkdir(FONT_DIR);
  await store.write(`${FONT_DIR}/prova.nsd`, bytes);
  served(true);
  const own = await mine();
  check(own.length === 1 && own[0].source === "imported", "q.260 the person's own of the same id, once");
  await loadFont(ID);
  check(asked === 1, "q.260 …and that one is opened");
  served(false);
  check((await mine())[0]?.source === "imported", "q.260 a program without included fonts: the person's as before");

  // --- q.263
  const grouped = await fontFile({ ...f, info: { ...f.info, [HIGH_KEY]: { groups: ["small", "script", "other"] } } } as typeof f, ID, 1, {}, "The licence, whole");
  check(JSON.stringify(includedRow(readFontFile(grouped.bytes), "x").groups) === '["script","small"]' && !("groups" in row), "q.263 the groups a font says, in the window's order; a word not known is none, and so is a font that says nothing");
  await store.write(`${FONT_DIR}/prova.nsd`, grouped.bytes);
  served(false);
  check(JSON.stringify((await mine())[0]?.groups) === '["script","small"]', "q.263 the same for one the person installed");

  // --- q.261
  const bare = readFontFile((await fontFile({ ...f, info: { ...f.info, font_license: "" } }, ID, 1, {}, "")).bytes);
  let refused = false;
  try {
    includedRow(bare, "x");
  } catch {
    refused = true;
  }
  check(refused, "q.261 without its licence: refused");
  off();
  done("the included fonts");
})();
