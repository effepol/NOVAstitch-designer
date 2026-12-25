// Module k (Font Creator), part k-2: saving and reading back the font's folder,
// with the real engine.
// k.2  glyph A saved: no trace of the cell's label «A» in the glyph's file
// k.4  serif cut off the stem and sewn at 0°, stem at 90°; saved and opened again: two objects, 0° and 90°
// k.5  saving without a licence: refused, message in Italian and English; no file written
// k.7  font saved with A and B: font.json, ltr.svg, preview.png, LICENSE; read back (inkFontPack buildFont)
//      «AB» has as many stitches as in the Font Creator (the same in the real Lettering: k-9)
// k.8  font.json read back: the nova block is there and valid; Ink/Stitch's fields untouched
// k.16 every letter and digit but no € and @: saved, nothing blocking
// k.25 (writing) FONT/<name> with font.json, ltr.svg, preview.png, LICENSE
// k.26 «Apri la cartella FONT» opens the folder
// k.27 «Esporta zip per Inkscape»: the same files
// k.30 a forced lock on the last object of every glyph; minimum jump and stitch, satin maximum stitch on every object
// k.35 the same font read twice: the same result

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { setLanguage } from "../core/i18n";
import { buildFont, extractGlyphs } from "../../lib/inkFontPack.mjs";
import { readZip } from "../../lib/zip";
import type { DesignObject } from "../../types";
import { fillRect, memStore, planOf, run, satin, wasmEngine } from "./fontkit";
import { designOf, inkBounds, moved, PX, setText } from "./glyphs";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { FONT_DIR, fontZip, folderName, openFontFolder, readFont, saveFont, saveProblem } from "./folder";
import { PREVIEW_H, PREVIEW_W } from "./preview";
import { PROTECTIONS } from "./protect";

const dec = new TextDecoder();
const text = (b: Uint8Array | null | undefined) => (b ? dec.decode(b) : "");

const withGlyph = (f: FontProject, ch: string, objects: DesignObject[]): FontProject => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status: "done", objects } } });

// A: two thick diagonals and a thin bar; B: a stem and two bowls (as satins), its serif apart
const glyphA = [satin("left", 0.5, 0, 5.5, -15, 2.2), satin("right", 5.5, -15, 10.5, 0, 1.2), satin("bar", 3, -5, 8, -5, 1.0)];
const glyphB = [satin("stem", 1.1, 0, 1.1, -15, 2.2), satin("top", 1.1, -14, 7, -11, 1.5), satin("bottom", 1.1, -1, 8, -4, 1.5)];

(async () => {
  let font = newFont();
  font.info = { ...font.info, name: "Prova Uno", description: "Font di prova", keywords: ["prova", "serif"], original_font: "Times New Roman", original_font_url: "https://example.org/times", custom_field: "di Ink/Stitch" };
  font = withGlyph(withGlyph(font, "A", glyphA), "B", glyphB);

  // --- k.5
  for (const lang of ["it", "en"] as const) {
    setLanguage(lang);
    const store = memStore();
    const r = await saveFont(font, store, wasmEngine);
    check(!r.ok && /licen[cz]/i.test(r.message), `k.5 no licence: refused, ${lang} message (${!r.ok ? r.message : "saved!"})`);
    check(store.writes === 0 && store.dirs.size === 0, `k.5 …and no file written (${lang})`);
    check(!(await fontZip(font, wasmEngine)).ok, `k.5 …nor a zip (${lang})`);
  }
  setLanguage("it");
  const itMsg = saveProblem(font);
  setLanguage("en");
  check(itMsg !== saveProblem(font) && !!saveProblem(font), "k.5 the message exists in Italian and in English, different");
  setLanguage("it");
  font.info.font_license = "SIL Open Font License v1.1";
  check(saveProblem(font) === null, "with a licence it can be saved");
  check(saveProblem({ ...font, info: { ...font.info, name: " " } }) !== null, "…and without a name it can't (the folder is named after the font)");

  // --- k.25, k.7: the folder
  const store = memStore();
  const r = await saveFont(font, store, wasmEngine);
  const dir = `${FONT_DIR}/Prova Uno`;
  check(r.ok && r.dir === dir, `k.25 saved in FONT/<name> (${r.ok ? r.dir : r.message})`);
  const names = [...store.files.keys()].filter((p) => p.startsWith(dir + "/")).map((p) => p.slice(dir.length + 1)).sort();
  check(names.join() === "LICENSE,font-work.nsd,font.json,ltr.svg,preview.png", `k.7 k.25 the folder holds font.json, ltr.svg, preview.png, LICENSE, and the work file (${names.join(", ")})`);
  check(folderName('A/B: "x"?') === "A_B_ _x__" && folderName("  ..  ") === "font", "the folder's name: without the characters a file system refuses");

  const jsonText = text(store.files.get(`${dir}/font.json`));
  const meta = JSON.parse(jsonText);
  const ltr = text(store.files.get(`${dir}/ltr.svg`));

  // --- k.8
  const schema = JSON.parse(readFileSync(path.resolve(process.cwd(), "..", "schema", "font-nova.schema.json"), "utf8"));
  const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema);
  check(!!meta.nova && (validate(meta.nova) as boolean), "k.8 font.json read back: the nova block is there and valid against schema/font-nova.schema.json");
  check(
    meta.name === "Prova Uno" && meta.description === "Font di prova" && meta.font_license === "SIL Open Font License v1.1" && meta.keywords.join() === "prova,serif" && meta.original_font === "Times New Roman" && meta.original_font_url === "https://example.org/times",
    "k.8 Ink/Stitch's fields as the user gave them",
  );
  check(meta.custom_field === "di Ink/Stitch", "k.8 a field the Font Creator doesn't know is kept");
  check(meta.size === 15 && meta.text_direction === "ltr" && meta.sortable === false && meta.auto_satin === false && meta.horiz_adv_x_default === 0, "font.json: size = cap height (15 mm), left to right, not sortable, no auto-routing, horiz_adv_x_default 0");
  check(meta.glyphs.join() === "A,B" && Object.keys(meta.horiz_adv_x).join() === "A,B", "font.json: the list of glyphs and an advance for each");
  // an OFL licence: the OFL's notice and whole text (k.63, licenza.test.ts), with the original font
  check(text(store.files.get(`${dir}/LICENSE`)).startsWith("Original font: Times New Roman") && text(store.files.get(`${dir}/LICENSE`)).includes("SIL OPEN FONT LICENSE Version 1.1"), "LICENSE: the licence (the OFL, whole) and the original font");
  check(jsonText.startsWith("{\n    \"name\"") && jsonText.endsWith("}\n"), "font.json written as Ink/Stitch writes it (indented)");

  // --- k.2
  const { glyphs: frags, baseline } = extractGlyphs(ltr);
  check(Object.keys(frags).join() === "A,B", "ltr.svg: one glyph layer for A and for B");
  check(!/<text\b/.test(ltr) && !/>\s*A\s*</.test(frags.A) && !/>\s*A\s*</.test(ltr), "k.2 glyph A saved: no trace of the cell's label «A» (no text, no label element)");
  check(baseline !== null && /inkscape:label="baseline"/.test(ltr), "ltr.svg: the baseline guide is written");
  check(!/GlyphLayer-A"[^>]*display:inline/.test(ltr), "the glyph layers are hidden, as in Ink/Stitch's files");
  check((ltr.match(/inkscape:groupmode="layer"/g) ?? []).length === 2, "one layer per glyph, no layer inside a glyph's layer");

  // --- k.30
  const attrs = (frag: string) => [...frag.matchAll(/<path\b[^>]*inkstitch:satin_column[^>]*>/g)].map((m) => m[0]);
  for (const ch of ["A", "B"]) {
    const els = attrs(frags[ch]);
    check(els.length === 3, `k.30 ${ch}: its three satins in the file`);
    check(els.every((e) => /min_jump_stitch_length_mm="3"/.test(e) && /min_stitch_length_mm="0.5"/.test(e) && /max_stitch_length_mm="7"/.test(e)), `k.30 ${ch}: minimum jump 3, minimum stitch 0.5, satin maximum stitch 7 mm on every object`);
    check(els.map((e) => /force_lock_stitches="True"/.test(e)).join() === "false,false,true", `k.30 ${ch}: a forced lock on the last object only`);
  }
  check(PROTECTIONS.satinMaxStitch === 7, "the satin's maximum stitch is the widest satin of the guides");

  // --- k.7: read back as the lettering reads it (inkFontPack buildFont), «AB»
  const pack = buildFont(meta, [ltr], "ltr");
  check(pack.font.chunks.length === 1 && pack.font.chunks[0].glyphs.join() === "A,B", "k.7 inkFontPack reads the font back: A and B");
  const data = pack.data[pack.font.chunks[0].file];
  const head = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkstitch="http://inkstitch.org/namespace" xmlns:filum="https://github.com/benkl/filum#namespace" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:xlink="http://www.w3.org/1999/xlink">';
  const lettering: DesignObject[] = [];
  let x = 0;
  for (const ch of ["A", "B"]) {
    // lib/fonts.ts loadEmbroidery: the glyph's left edge and the baseline; textLayout: x += min_x, then advance − min_x
    const objs = (await wasmEngine.importSvg(`${head}${data[ch]}</svg>`)).document.objects;
    const b = inkBounds(objs)!;
    const g = moved(objs, -b.x, -(pack.font.chunks[0].baseline ?? 0) * PX);
    x += b.x;
    lettering.push(...moved(g, x, 0).map((o) => ({ ...o, id: `${ch}-${o.id}` })));
    x += pack.font.horiz_adv_x[ch] * PX - b.x;
  }
  const inCreator = planOf(designOf(font, setText(font, "AB"))).stats.stitches;
  const inLettering = planOf(designOf(font, lettering)).stats.stitches;
  check(inCreator > 100 && inCreator === inLettering, `k.7 «AB»: as many stitches read back as in the Font Creator (${inLettering} / ${inCreator})`);
  const bA = inkBounds(setText(font, "AB"))!;
  const bL = inkBounds(lettering)!;
  check(Math.abs(bA.x - bL.x) < 0.01 && Math.abs(bA.w - bL.w) < 0.01 && Math.abs(bA.y - bL.y) < 0.01, "k.7 …at the same places");

  // preview.png: the font's name sewn, 15:1
  const png = store.files.get(`${dir}/preview.png`)!;
  const dv = new DataView(png.buffer, png.byteOffset);
  check(png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47 && dv.getUint32(16) === PREVIEW_W && dv.getUint32(20) === PREVIEW_H && PREVIEW_W / PREVIEW_H === 15, "preview.png: a PNG of 1500 × 100 (15:1)");

  // --- k.4: serif and stem, read back
  let serif = newFont();
  serif.info = { ...serif.info, name: "Grazie", font_license: "OFL" };
  serif = withGlyph(serif, "I", [fillRect("grazia", -1, -1.2, 4.2, 1.2, 0), fillRect("fusto", 0, -15, 2.2, 13.8, 90)]);
  const s2 = memStore();
  await saveFont(serif, s2, wasmEngine);
  const back = await readFont(s2, `${FONT_DIR}/Grazie`, wasmEngine);
  const I = back.glyphs.I.objects;
  const angles = I.map((o) => (o.stitch.type === "fill" ? o.stitch.angle : null));
  check(I.length === 2 && angles.join() === "0,90", `k.4 saved and opened again: two objects, 0° and 90° (${angles.join(", ")})`);

  // --- reading the font back into the Font Creator
  const again = await readFont(store, dir, wasmEngine);
  check(again.glyphs.A.objects.length === 3 && again.glyphs.B.objects.length === 3 && again.glyphs.A.status === "done", "read back: the glyphs, their objects, their state");
  check(again.info.name === "Prova Uno" && again.info.custom_field === "di Ink/Stitch" && !("nova" in again.info), "read back: Ink/Stitch's fields (the nova block apart)");
  // the protections are ltr.svg's (k.30): the work file (module q, PR 4) gives the letters as they were drawn
  check(again.glyphs.A.objects.every((o) => o.minJump === undefined), "read back: the letters as drawn, without the protections of ltr.svg");
  const sa = planOf(designOf(again, setText(again, "AB"))).stats.stitches;
  check(sa === inCreator, `read back into the Font Creator: «AB» sews the same (${sa})`);

  // --- k.35
  const twice = await readFont(store, dir, wasmEngine);
  check(JSON.stringify(twice) === JSON.stringify(again), "k.35 the same font read twice: the same result");
  const s3 = memStore();
  await saveFont(again, s3, wasmEngine);
  const s4 = memStore();
  await saveFont(twice, s4, wasmEngine);
  const same = ["font.json", "ltr.svg", "preview.png", "LICENSE"].every((n) => {
    const a = s3.files.get(`${dir}/${n}`)!;
    const b = s4.files.get(`${dir}/${n}`)!;
    return a.length === b.length && a.every((v, i) => v === b[i]);
  });
  check(same, "k.35 …saved again: the same files, byte for byte");

  // --- k.27
  const zr = await fontZip(font, wasmEngine, null, new Date(2026, 11, 3));
  check(zr.ok && zr.name === "Prova Uno.zip", "k.27 the zip is named after the font");
  if (zr.ok) {
    const entries = readZip(zr.bytes);
    check(entries.map((e) => e.name).join() === "Prova Uno/font.json,Prova Uno/ltr.svg,Prova Uno/preview.png,Prova Uno/LICENSE", `k.27 the zip holds the same files, in the font's folder (${entries.map((e) => e.name).join(", ")})`);
    check(
      entries.every((e) => {
        const f = store.files.get(`${dir}/${e.name.split("/")[1]}`)!;
        return f.length === e.bytes.length && f.every((v, i) => v === e.bytes[i]);
      }),
      "k.27 …the same bytes as the saved ones",
    );
  }

  // --- k.26
  const s5 = memStore();
  await openFontFolder(s5);
  check(s5.dirs.has(FONT_DIR) && s5.revealed.join() === FONT_DIR, "k.26 «Apri la cartella FONT»: the folder is made if missing and opened");

  // --- k.16: every letter and digit, no € and @
  let full = newFont();
  full.info = { ...full.info, name: "Completo", font_license: "OFL" };
  for (const ch of [..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"]) full = withGlyph(full, ch, [run(`${ch}1`, [[0, 0], [0, -10], [4, -10]])]);
  const s6 = memStore();
  const rf = await saveFont(full, s6, wasmEngine);
  const fm = JSON.parse(text(s6.files.get(`${FONT_DIR}/Completo/font.json`)));
  check(rf.ok && fm.glyphs.length === 62 && !["€", "@", "-", "%", "#", "£"].some((c) => fm.glyphs.includes(c)), "k.16 every letter and digit, none of the signs (€ @ - % # £ …): saved, nothing blocking");

  // an older save's rtl.svg goes when the font no longer has it
  await s6.write(`${FONT_DIR}/Completo/rtl.svg`, new Uint8Array([1]));
  await saveFont(full, s6, wasmEngine);
  check(!s6.files.has(`${FONT_DIR}/Completo/rtl.svg`), "a file of an older save the font no longer has is removed");

  done("font folder (k-2)");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
