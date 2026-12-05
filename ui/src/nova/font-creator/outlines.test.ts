// Module k (Font Creator), part k-4: «Carica contorni».
// k.3  A.svg with one closed outline: in cell A as a reference (no stitches, not exported) and the
//      guide's invitation to digitize it with satin columns; nothing generated, nothing split
// k.6  loaded with «not the author»: a warning; the licence field required, with the source's licence
// k.23 TTF/OTF: the ticked characters in their cells, scaled to the height chosen in the interface
// k.24 A.pes and B.dst: they fill cells A and B (the letter from the file's name)
// k.31 SVG with clones, path effects, gradients: a warning, plain paths where it can be
// k.39 one SVG with groups A, B and one with no name: A and B in their cells, the third in the list to assign

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { setLanguage, t } from "../core/i18n";
import { embroideryFile, memStore, run, satin, wasmEngine } from "./fontkit";
import { designOf } from "./glyphs";
import { setCapHeight } from "./guides";
import { newFont } from "./model";
import { saveFont, saveProblem } from "./folder";
import { assignUnassigned, charOfLabel, importEmbroideryFiles, importOutlineFont, importSvgFiles, notTheAuthor, readOutlineFont, svgExtras, svgPieces } from "./outlines";

/** The y range of an outline's points (straight letters: their height). */
const yRange = (ds: string[]) => {
  // every second number of the path data (M, L, C, Q, Z only: x y pairs)
  const ys = ds.flatMap((d) => [...d.matchAll(/-?(?:\d+\.?\d*|\.\d+)/g)].map((m) => +m[0]).filter((_, i) => i % 2 === 1));
  return [Math.min(...ys), Math.max(...ys)];
};
const head = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="100mm" height="50mm" viewBox="0 0 100 50">';

(async () => {
  setLanguage("it");

  // --- k.3
  const aSvg = `${head}<path d="M10 40 L20 10 L30 40 L26 40 L23 31 L17 31 L14 40 Z" fill="#000"/></svg>`;
  const r3 = await importSvgFiles(newFont(), [{ name: "A.svg", text: aSvg }], wasmEngine);
  const A = r3.font.glyphs.A;
  check(r3.filled.join() === "A" && A.reference.length === 1, "k.3 A.svg: its outline in cell A, as a reference");
  check(A.objects.length === 0 && Object.keys(r3.font.glyphs).join() === "A", "k.3 no stitches generated, no other cell touched, nothing split");
  const [y0, y1] = yRange(A.reference);
  check(Math.abs(y1 - 0) < 0.01 && Math.abs(y0 + 15) < 0.01, `k.3 …scaled to the font height, on the baseline (from ${y0} to ${y1} mm)`);
  check(/satin/i.test(t("k.cell.digitizeReference")) && /riferimento/.test(t("k.cell.digitizeReference")), "k.3 the cell invites to digitize the outline with satin columns");
  const named = { ...r3.font, info: { ...r3.font.info, name: "Solo contorni", font_license: "OFL" } };
  const st = memStore();
  await saveFont(named, st, wasmEngine);
  const ltr = new TextDecoder().decode(st.files.get("FONT/Solo contorni/ltr.svg")!);
  check(!/GlyphLayer-A/.test(ltr), "k.3 the outline is not exported (no glyph A in ltr.svg)");

  // --- k.39
  const multi = `${head}<g inkscape:groupmode="layer" inkscape:label="Livello 1"><g id="A"><path d="M0 40 L10 10 L20 40 Z"/></g><g inkscape:label="GlyphLayer-B"><path d="M30 40 V10 H40 V40 Z"/></g><g><path d="M50 40 L60 20 L70 40 Z"/></g></g></svg>`;
  check(svgPieces(multi).pieces.length === 3, "k.39 the file's three groups (inside its layer)");
  const r39 = await importSvgFiles(newFont(), [{ name: "lettere.svg", text: multi }], wasmEngine);
  check(r39.filled.join() === "A,B" && r39.font.glyphs.A.reference.length > 0 && r39.font.glyphs.B.reference.length > 0, "k.39 A and B in their cells");
  check(r39.unassigned === 1 && r39.font.unassigned.length === 1 && r39.font.unassigned[0].label === "", "k.39 the group with no name in the list to assign");
  check(r39.warnings.some((w) => /Assegnal/.test(w)), "k.39 …and the user is told to assign it");
  const assigned = assignUnassigned(r39.font, r39.font.unassigned[0].id, "C");
  check(assigned.unassigned.length === 0 && assigned.glyphs.C.reference.length > 0, "k.39 assigned by hand to C: in cell C, out of the list");
  check(Math.abs(yRange(r39.font.glyphs.B.reference)[0] + 15) < 0.01, "the letters scaled together: B (a flat capital) at the font height");
  check(charOfLabel("GlyphLayer-é") === "é" && charOfLabel("u0041") === "A" && charOfLabel("Livello 1") === null, "a group's character: its label, GlyphLayer-…, uXXXX");

  // --- k.31
  const fancy = `${head}<defs><linearGradient id="g"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient><path id="base" d="M0 40 V10 H8 V40 Z"/></defs>
    <g id="H"><use xlink:href="#base"/><use xlink:href="#base" x="12"/><path d="M8 24 H12 V26 H8 Z" inkscape:path-effect="#pe1" inkscape:original-d="M8 25 H12" fill="url(#g)"/></g></svg>`;
  const x = svgExtras(fancy);
  check(x.clones && x.effects && x.gradients, "k.31 clones, path effects and gradients are found");
  const r31 = await importSvgFiles(newFont(), [{ name: "H.svg", text: fancy }], wasmEngine);
  check(r31.warnings.length === 3 && r31.warnings.every((w) => w.length > 20), "k.31 a clear warning for each");
  check(r31.font.glyphs.H.reference.length === 3, `k.31 the clones and the effect became plain paths (${r31.font.glyphs.H.reference.length} outlines)`);
  check(!svgExtras(`${head}<use xlink:href="#inkstitch_trim"/></svg>`).clones, "an Ink/Stitch command symbol is not a clone");

  // --- k.23
  const ttf = new Uint8Array(readFileSync(path.join(process.cwd(), "public", "fonts", "Nunito-Variable.ttf")));
  const src = readOutlineFont(ttf);
  check(src.chars.includes("A") && src.chars.includes("à") && src.chars.includes("€"), `the TTF's characters of the grid (${src.chars.length})`);
  const r23 = importOutlineFont(newFont(), src, ["H", "a", "x"]);
  check(r23.filled.join() === "H,a,x" && Object.keys(r23.font.glyphs).sort().join() === "H,a,x", "k.23 the ticked characters in their cells, the others not");
  check(Math.abs(yRange(r23.font.glyphs.H.reference)[0] + 15) < 0.05, `k.23 scaled to the height chosen (H: ${yRange(r23.font.glyphs.H.reference)[0]} mm)`);
  const tall = { ...newFont(), guides: setCapHeight(newFont().guides, 20) };
  const r23b = importOutlineFont(tall, src, ["H"]);
  check(Math.abs(yRange(r23b.font.glyphs.H.reference)[0] + 20) < 0.05, "k.23 a font height of 20 mm: H 20 mm tall");
  check(r23.font.glyphs.H.margins !== null && r23.font.glyphs.H.margins.left > 0, "the TTF's side bearings become the margins");
  check(r23.font.glyphs.H.objects.length === 0, "no stitches generated from the TTF");

  // --- k.6
  const before = { ...r23.font, info: { ...r23.font.info, name: "Copia" } };
  const k6 = notTheAuthor(before, { name: src.family, license: src.license || "SIL Open Font License, Version 1.1" });
  check(k6.warning.length > 20 && /licenza/.test(k6.warning), "k.6 «not the author»: a warning");
  check(k6.font.notAuthor && /Open Font License/i.test(String(k6.font.info.font_license)) && k6.font.info.original_font === src.family, `k.6 the licence field has the source's licence (${k6.font.info.font_license})`);
  check(saveProblem({ ...k6.font, info: { ...k6.font.info, font_license: "" } }) !== null, "k.6 …and stays required");

  // --- k.24
  const letter = (objs: Parameters<typeof designOf>[1]) => designOf(newFont(), objs);
  const pes = embroideryFile(letter([satin("s", 5, 30, 5, 15, 2)]), "pes");
  const dst = embroideryFile(letter([run("r", [[0, 30], [0, 15], [6, 15], [6, 22], [0, 22]])]), "dst");
  const r24 = await importEmbroideryFiles(newFont(), [{ name: "Font_A.pes", bytes: pes }, { name: "Font_B.dst", bytes: dst }, { name: "prova_À.pes", bytes: pes }], wasmEngine);
  check(r24.filled.join() === "A,B" && r24.font.glyphs.A.objects.length > 0 && r24.font.glyphs.B.objects.length > 0, "k.24 A.pes and B.dst fill cells A and B");
  check(r24.warnings.length === 1, "k.24 a file whose name ends with no character of the grid is said");
  const bottom = Math.max(...r24.font.glyphs.B.objects.flatMap((o) => o.paths.flatMap((p) => p.nodes.map((n) => n.p[1]))));
  check(Math.abs(bottom) < 0.01 && r24.font.glyphs.B.status === "doing", "k.24 the letter on the baseline, in progress");

  done("load outlines (k-4)");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
