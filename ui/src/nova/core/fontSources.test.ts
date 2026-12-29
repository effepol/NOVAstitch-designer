// Font sources for module k's Font Creator (module 0; the human decision-maker, 03/12): a registered source's
// fonts show in the lettering's font window with the bundled and downloaded ones; the source can say
// its list changed and the open window reloads it; a font saved again leaves the cache (forgetFont),
// so the next lettering uses the new version; no source: everything as today.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fontKind, fontLabel, forgetFont, importedFonts, loadFont, packInkFolder, type EmbroideryFont, type InkPack } from "../../lib/fonts";
import { fontListChanged, fontSources, onFontListChange, registerFontSource, sourceOf, type SourceFont } from "./fontSources";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
// a packed Ink/Stitch font, as packInkFolder makes it from a folder: two invented letters, two squares, written here
// (module w, B52: no real font among the tests)
const SQUARE = (id: string, x: number) =>
  `<path id="${id}" style="fill:none;stroke:#000000;stroke-width:0.3" d="M ${x} 5 L ${x + 6} 5 L ${x + 6} 11 L ${x} 11 Z" inkstitch:running_stitch_length_mm="2.5" />`;
const GLYPH = (u: string, c: string) =>
  `<g inkscape:groupmode="layer" id="GlyphLayer-${u}" inkscape:label="GlyphLayer-${c}" style="display:none"><g id="${u}-e1">${SQUARE(`${u}-1`, 0)}</g></g>`;
const FAKE_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkstitch="http://inkstitch.org/namespace" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="10mm" height="12mm" viewBox="0 0 10 12">
${GLYPH("u41", "A")}
${GLYPH("u42", "B")}
</svg>`;
const FAKE_JSON = JSON.stringify({ name: "Prova", font_license: "SIL Open Font License 1.1", text_direction: "ltr", default_variant: "ltr", size: 6, min_scale: 1, max_scale: 1, horiz_adv_x_default: 8, horiz_adv_x_space: 4, horiz_adv_x: { A: 8, B: 8 } });
const fakeFolder = () => [
  { path: "prova/font.json", text: async () => FAKE_JSON },
  { path: "prova/ltr.svg", text: async () => FAKE_SVG },
];
const packed = async (name: string): Promise<InkPack> => {
  const { font, data } = await packInkFolder(fakeFolder());
  return { font: { ...font, name }, data };
};

(async () => {
  // no source: as today
  const before = (await importedFonts()).map((f) => f.key);
  check(fontSources().length === 0 && !before.some((k) => k.startsWith("user:")), "no source: the installed fonts as today");
  check(fontKind("user:mio") === "outline" && sourceOf("user:mio") === null, "no source: an unknown key is not a source's");

  // a test source with one font
  let offered: SourceFont[] = [{ key: "mio", name: "Il mio font" }];
  let version = "Il mio font v1";
  const loads: string[] = [];
  let heard = 0;
  const offHeard = onFontListChange(() => heard++);
  const off = registerFontSource({ id: "user", module: "k", list: () => offered, load: async (k) => (loads.push(k), packed(version)) });
  check(heard === 1, "registering a source says the list changed");
  let mine = (await importedFonts()).filter((f) => f.key.startsWith("user:"));
  check(mine.length === 1 && mine[0].key === "user:mio" && mine[0].name === "Il mio font" && mine[0].kind === "embroidery", "the source's font is in the list the font window shows (key «user:mio», an embroidery font)");
  check(fontKind("user:mio") === "embroidery" && fontLabel("user:mio") === "Il mio font", "it is an embroidery font, with its name");

  // the source adds a font and says so: the open window reloads (its listener reads the list again)
  offered = [...offered, { key: "altro", name: "Un altro font" }];
  let reloaded: string[] = [];
  const offWin = onFontListChange(() => void importedFonts().then((l) => (reloaded = l.filter((f) => f.key.startsWith("user:")).map((f) => f.name))));
  fontListChanged();
  await new Promise((r) => setTimeout(r, 20));
  check(reloaded.join() === "Il mio font,Un altro font", `the source says its list changed: the open window shows the new font (${reloaded.join(", ")})`);
  offWin();
  const lettering = src("components", "Lettering.tsx");
  check(/const offSources = onFontListChange\(\(\) => void importedFonts\(\)\.then\(setImported\)\);/.test(lettering) && /offSources\(\);\s*\n\s*offDownloads\(\);/.test(lettering), "the font window (Lettering.tsx) listens while it is open, as it does for the downloads");

  // loading, the cache and a font saved again
  const f1 = (await loadFont("user:mio")) as EmbroideryFont;
  check(f1.kind === "embroidery" && f1.name === "Il mio font v1" && loads.join() === "mio", "the font is loaded through the source, like an installed Ink/Stitch font");
  version = "Il mio font v2";
  await loadFont("user:mio");
  check(loads.length === 1, "loaded once, then from the cache");
  forgetFont("user:mio");
  const f2 = (await loadFont("user:mio")) as EmbroideryFont;
  check(f2.name === "Il mio font v2" && loads.length === 2, "after forgetFont the next lettering uses the new version from load");

  // ids
  let err = "";
  try {
    registerFontSource({ id: "emb", module: "x", list: () => [], load: async () => packed("x") });
  } catch (e) {
    err = (e as Error).message;
  }
  check(/not one of Filum's prefixes/.test(err), "a source cannot take Filum's prefixes (emb, inkfont, file, ttf, local)");
  err = "";
  try {
    registerFontSource({ id: "user", module: "x", list: () => [], load: async () => packed("x") });
  } catch (e) {
    err = (e as Error).message;
  }
  check(/already registered by module "k"/.test(err), "two sources with the same id: refused");
  const broken = registerFontSource({ id: "rotta", module: "x", list: () => { throw new Error("rotta"); }, load: async () => packed("x") });
  check((await importedFonts()).some((f) => f.key === "user:mio"), "a source that fails offers nothing, the others stay");
  broken();

  off();
  offHeard();
  check((await importedFonts()).map((f) => f.key).join() === before.join() && fontKind("user:mio") === "outline", "source removed: everything as before");
  check(/const spaced = isEmbroideryKey\(t\.font\) \? 1 : scale;/.test(src("lib", "geometry.ts")), "letter spacing treats a source's fonts as embroidery fonts (geometry.ts)");

  done("fonti di font (Font Creator)");
})();
