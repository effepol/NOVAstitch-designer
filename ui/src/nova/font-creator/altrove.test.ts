// Module k (Font Creator): «Apri font da un'altra cartella…» in step 0 (k.61; the human decision-maker, 06/12 08:48,
// «Correzioni dopo la 0.6.0-2», «Font Creator, apri un font da un'altra cartella»).
// - the user picks a folder anywhere; no font.json in it: a clear message, nothing copied, nothing opened
// - the folder is copied into FONT (all its files, as they are) and the copy opened; the original is only read
// - FONT already has a folder by that name: nothing overwritten, a new name asked («nome-2» offered);
//   the copy goes under the name given; cancelled: nothing
// - an Ink/Stitch font with no nova block opens too (its glyphs in progress)
// - the button in step 0, marked k, with its lesson anchor; texts in Italian and English

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { check, done } from "../core/testkit";
import { setLanguage, t } from "../core/i18n";
import type { DesignObject } from "../../types";
import { memStore, satin, wasmEngine, wireAppEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { FONT_DIR, copyFontFolder, freeFolderName, saveFont, type PickedFolder } from "./folder";
import { copyAs, goTappa, openFromFolder, session, setFolderPicker, setFontStore, startFont } from "./session";
import { FontCreatorPanel } from "./FontCreatorPanel";
import anchors from "./anchors.json";
import it from "./it.json";
import en from "./en.json";

const enc = new TextEncoder();
const dec = new TextDecoder();
const withGlyph = (f: FontProject, ch: string, objects: DesignObject[]): FontProject => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status: "done", objects } } });

/** A folder somewhere else on the disk: files kept apart, read only through bytes() (counted). */
function elsewhere(name: string, files: Record<string, Uint8Array>): PickedFolder & { reads: number; original: Record<string, Uint8Array> } {
  const original = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, v.slice()]));
  const f = {
    name,
    reads: 0,
    original,
    files: Object.entries(files).map(([path, data]) => ({
      path,
      bytes: async () => {
        f.reads++;
        return data;
      },
    })),
  };
  return f;
}
/** The picked folder's files still as they were before the copy. */
const unchanged = async (p: ReturnType<typeof elsewhere>) => {
  for (const f of p.files) if (dec.decode(await f.bytes()) !== dec.decode(p.original[f.path])) return false;
  return p.files.length === Object.keys(p.original).length;
};

(async () => {
  setLanguage("it");
  await wireAppEngine();
  // a font made elsewhere: saved in another store, its folder's files taken from there
  let font = newFont();
  font.info = { ...font.info, name: "Altrove", font_license: "OFL" };
  font = withGlyph(font, "I", [satin("stem", 1, 0, 1, -15, 2)]);
  const other = memStore();
  await saveFont(font, other, wasmEngine);
  const filesOf = (s: ReturnType<typeof memStore>, dir: string) => Object.fromEntries([...s.files].filter(([k]) => k.startsWith(`${dir}/`)).map(([k, v]) => [k.slice(dir.length + 1), v]));
  const made: Record<string, Uint8Array> = { ...filesOf(other, `${FONT_DIR}/Altrove`), "note/leggimi.txt": enc.encode("una nota") };

  const store = memStore();
  setFontStore(() => store);

  // --- no font.json
  let pick: PickedFolder | null = elsewhere("Foto", { "a.png": new Uint8Array([1, 2]) });
  setFolderPicker(async () => pick);
  startFont(newFont());
  goTappa("open");
  await openFromFolder();
  check(session().message?.kind === "error" && session().message!.text.includes("Foto") && session().message!.text.includes("font.json"), `k.61 no font.json: a clear message (${session().message?.text})`);
  check(store.writes === 0 && !session().copying && session().dir === null, "k.61 …nothing copied, nothing opened");

  // --- copied and opened
  const src = elsewhere("Altrove", made);
  pick = src;
  await openFromFolder();
  const s = session();
  check(s.dir === `${FONT_DIR}/Altrove` && s.started && s.font.info.name === "Altrove" && s.font.glyphs.I.objects.length === 1, `k.61 the folder copied into FONT and the copy opened (${s.dir})`);
  check(Object.entries(made).every(([k, v]) => dec.decode(store.files.get(`${FONT_DIR}/Altrove/${k}`) ?? new Uint8Array()) === dec.decode(v)), "k.61 …all its files as they are, a subfolder too");
  check(await unchanged(src), "k.61 …the original only read, not changed");
  check(s.message?.kind === "ok" && s.message.text.includes("FONT/Altrove") && s.fonts.includes("Altrove"), `k.61 …said so; the font in FONT's list (${s.message?.text})`);

  // --- the name already in FONT
  const before = store.writes;
  const json0 = dec.decode(store.files.get(`${FONT_DIR}/Altrove/font.json`)!);
  pick = elsewhere("Altrove", { ...made, "font.json": enc.encode(JSON.stringify({ name: "Altrove nuovo", font_license: "OFL" })) });
  await openFromFolder();
  check(store.writes === before && dec.decode(store.files.get(`${FONT_DIR}/Altrove/font.json`)!) === json0, "k.61 a folder by that name in FONT: nothing overwritten");
  check(session().copying?.name === "Altrove" && session().copying?.suggested === "Altrove-2" && session().dir === `${FONT_DIR}/Altrove`, "k.61 …a new name asked, «Altrove-2» offered; the font open stays");
  goTappa("open");
  const html = renderToStaticMarkup(createElement(FontCreatorPanel));
  check(html.includes("In FONT c&#x27;è già una cartella «Altrove»") && html.includes('value="Altrove-2"') && html.includes("Copia e apri"), "k.61 …asked in step 0, the free name filled in");
  await copyAs("Altrove-2");
  check(session().dir === `${FONT_DIR}/Altrove-2` && session().font.info.name === "Altrove nuovo" && !session().copying, "k.61 …copied under the new name and opened");
  pick = elsewhere("Altrove", made);
  await openFromFolder();
  check(session().copying?.suggested === "Altrove-3", "k.61 …the next free name, «Altrove-3»");
  const w = store.writes;
  await copyAs(null);
  check(store.writes === w && !session().copying && session().dir === `${FONT_DIR}/Altrove-2`, "k.61 …cancelled: nothing copied");
  check((await freeFolderName(store, "Nuovo")) === "Nuovo" && (await freeFolderName(store, "altrove")) === "altrove-3", "k.61 the free name: as it is, else «-2», «-3»… (the case not counted)");

  // --- an Ink/Stitch font, no nova block
  const { nova: _n, ...inkInfo } = JSON.parse(dec.decode(made["font.json"])) as Record<string, unknown>;
  void _n;
  pick = elsewhere("Ink", { "font.json": enc.encode(JSON.stringify(inkInfo, null, 4)), "ltr.svg": made["ltr.svg"], LICENSE: made.LICENSE });
  await openFromFolder();
  check(session().dir === `${FONT_DIR}/Ink` && session().font.glyphs.I.objects.length === 1 && session().font.glyphs.I.status === "doing", "k.61 an Ink/Stitch font with no nova block opens too, its glyphs in progress");

  // --- copyFontFolder by itself
  const s2 = memStore();
  const r = await copyFontFolder(s2, elsewhere("../Fuori", { "font.json": enc.encode("{}"), "../via.txt": enc.encode("x") }));
  check(r.ok && [...s2.files.keys()].length === 1 && [...s2.files.keys()].every((k) => !k.includes("..") && k.startsWith(`${FONT_DIR}/`)), `k.61 the copy stays inside FONT: a folder name or file path with «..» goes nowhere else (${[...s2.files.keys()].join(", ")})`);

  // --- the button, texts, anchor
  startFont(newFont());
  goTappa("open");
  const h0 = renderToStaticMarkup(createElement(FontCreatorPanel));
  check(h0.includes("Apri font da un&#x27;altra cartella…") && h0.includes('data-nova-anchor="k.other"'), "k.61 the button in step 0, with its lesson anchor");
  check("k.other" in anchors && "k.other.name" in anchors, "k.61 the anchors listed for the lessons");
  const keys = Object.keys(it).filter((k) => k.startsWith("k.other."));
  check(keys.length === 7 && keys.every((k) => k in en && (en as Record<string, string>)[k] !== (it as Record<string, string>)[k]), "k.61 the texts in Italian and in English");
  setLanguage("en");
  check(t("k.other.open") === "Open font from another folder…", "k.61 …«Open font from another folder…»");
  done("open a font from another folder (k.61)");
})();
