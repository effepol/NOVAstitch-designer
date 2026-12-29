// Module k (Font Creator): LICENSE with the OFL when saving from the Font Creator too (k.63; module t,
// 06/12: the OFL asks a font made from an OFL font for the copyright notice and the licence's whole text).
// - a TTF loaded with «Non sono l'autore»: its copyright notice kept for LICENSE
// - saved with an OFL licence: the copyright lines, the OFL's notice and its whole text, as OFL.txt
// - opened again and saved again: the same LICENSE (the copyright lines read back from it; font.json unchanged)
// - another licence, or no copyright: no OFL text where it doesn't belong, nothing invented
// - q.262 (module q, B209): a LICENSE already in the folder is kept whole, in every way the font goes out

import { check, done } from "../core/testkit";
import opentype from "opentype.js";
import type { DesignObject } from "../../types";
import { memStore, satin, wasmEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { fontZip, keptLicence, readFont, saveFont, licenseText, FONT_DIR } from "./folder";
import { savedLicence } from "./session";
import { notTheAuthor, readOutlineFont } from "./outlines";
import { copyrightLines, isOfl, OFL_1_1, OFL_NOTICE } from "./ofl";

const dec = new TextDecoder();
const withGlyph = (f: FontProject, ch: string, objects: DesignObject[]): FontProject => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status: "done", objects } } });

(async () => {
  const p = new opentype.Path();
  p.moveTo(60, 0), p.lineTo(200, 0), p.lineTo(200, 700), p.lineTo(60, 700), p.close();
  const ttf = new opentype.Font({
    familyName: "Sorgente",
    styleName: "Regular",
    unitsPerEm: 1000,
    ascender: 800,
    descender: -200,
    copyright: "Copyright 2019 The Sorgente Project Authors (https://example.org/sorgente)",
    license: "This Font Software is licensed under the SIL Open Font License, Version 1.1.",
    glyphs: [new opentype.Glyph({ name: ".notdef", unicode: 0, advanceWidth: 500, path: new opentype.Path() }), new opentype.Glyph({ name: "I", unicode: 73, advanceWidth: 260, path: p })],
  });
  const of = readOutlineFont(new Uint8Array(ttf.toArrayBuffer()));
  check(of.copyright === "Copyright 2019 The Sorgente Project Authors (https://example.org/sorgente)", "k.63 a TTF's copyright notice read (its name table)");
  let f = notTheAuthor({ ...newFont(), info: { ...newFont().info, name: "Derivato" } }, { name: of.family, license: of.license, copyright: [of.copyright] }).font;
  check(JSON.stringify(f.copyright) === JSON.stringify([of.copyright]) && isOfl(f.info.font_license), "k.63 «Non sono l'autore»: the copyright kept for LICENSE, the licence the source's (OFL)");
  f = withGlyph(f, "I", [satin("stem", 1, 0, 1, -15, 2)]);
  const store = memStore();
  const r = await saveFont(f, store, wasmEngine);
  const dir = r.ok ? r.dir : "";
  const lic = dec.decode(store.files.get(`${dir}/LICENSE`)!);
  check(lic.startsWith(`${of.copyright}\n\nOriginal font: Sorgente\n\n${OFL_NOTICE}`) && lic.endsWith(OFL_1_1) && lic.includes("SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007"), `k.63 saved from the Font Creator: the copyright, the original font, the OFL's notice and whole text (${lic.length} bytes)`);
  const json = dec.decode(store.files.get(`${dir}/font.json`)!);
  check(!json.includes("copyright") && !json.includes("Sorgente Project"), "k.63 the copyright lines live in LICENSE, not in font.json (its format unchanged)");
  const back = await readFont(store, dir, wasmEngine);
  check(JSON.stringify(back.copyright) === JSON.stringify(f.copyright), "k.63 opened again: the copyright lines read back from LICENSE");
  const s2 = memStore();
  await saveFont(back, s2, wasmEngine);
  check(dec.decode(s2.files.get(`${FONT_DIR}/Derivato/LICENSE`)!) === lic, "k.63 …and saved again: the same LICENSE");

  const own = { ...newFont(), info: { ...newFont().info, name: "Mio", font_license: "OFL" } };
  check(licenseText(own) === `${OFL_NOTICE}\n${OFL_1_1}`, "k.63 an OFL font of one's own, no copyright given: the notice and the licence, nothing invented");
  const apache = { ...f, info: { ...f.info, font_license: "Apache License, Version 2.0" } };
  check(licenseText(apache) === `${of.copyright}\n\nApache License, Version 2.0\n\nOriginal font: Sorgente\n`, "k.63 another licence: its name as before, with the copyright notice; no OFL text");
  check(copyrightLines(`Copyright 2010 A\nCopyright (c) 2012 B\n\n${OFL_NOTICE}\nCopyright inside the licence`).join("|") === "Copyright 2010 A|Copyright (c) 2012 B", "k.63 an OFL.txt's copyright lines: those before the notice");

  // --- q.262
  const three = "Copyright 2010 A (a@example.org),\n  with Reserved Font Name \"Sorgente\".\r\nOne-line version by B Laboratories\n\nCopyright (c) 2015 C\n\n" + `${OFL_NOTICE}\n${OFL_1_1}`;
  check(copyrightLines(three).length === 4 && !copyrightLines(lic).some((l) => l.startsWith("Original font")), "q.262 the lines a copyright notice goes on with are read too");
  const at = `${dir}/LICENSE`, now = (s = store, d = dir) => dec.decode(s.files.get(`${d}/LICENSE`)!);
  await store.write(at, new TextEncoder().encode(three));
  const again = await readFont(store, dir, wasmEngine);
  await saveFont(again, store, wasmEngine, null, dir);
  check(now() === three, "q.262 saved again: the folder's LICENSE stays as it is, byte for byte");
  await saveFont({ ...again, info: { ...again.info, name: "Altro nome" } }, store, wasmEngine, null, dir);
  check(now(store, `${FONT_DIR}/Altro nome`) === three, "q.262 …under another name too");
  check((await savedLicence(store, dir, again)) === three, "q.262 …and in the font's one file");
  const zip = await fontZip(again, wasmEngine, null, undefined, undefined, await keptLicence(store, [dir]));
  check(zip.ok && dec.decode(zip.bytes).includes("One-line version by B Laboratories"), "q.262 …and in the zip");
  await store.write(at, Uint8Array.from([...three.replace("(c)", "©")].map((c) => c.charCodeAt(0))));
  check((await savedLicence(store, dir, again)) === three.replace("(c)", "©"), "q.262 one of an older text file: its «©» read");
  const s4 = memStore();
  await saveFont(again, s4, wasmEngine);
  await saveFont({ ...again, info: { ...again.info, name: "B" } }, s4, wasmEngine);
  await s4.write(at, new TextEncoder().encode(three));
  await s4.write(`${FONT_DIR}/B/LICENSE`, new TextEncoder().encode("Copyright 2001 B\n"));
  await saveFont({ ...again, info: { ...again.info, name: "B" } }, s4, wasmEngine, null, dir);
  check(now(s4, `${FONT_DIR}/B`) === three, "q.262 saved in the place of another font: its own LICENSE, not that one's");
  // the program's own, untouched, follows the licence chosen
  const s3 = memStore();
  await saveFont(f, s3, wasmEngine);
  await saveFont(apache, s3, wasmEngine, null, dir);
  check(now(s3) === licenseText(apache), "q.262 the LICENSE the program wrote follows the font's licence when it is changed");

  done("LICENSE with the OFL (k.63)");
})();
