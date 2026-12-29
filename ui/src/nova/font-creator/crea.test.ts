// Module k: «novastitch font crea» for module t, the Font Creator without its window (plan approved
// by the Architect, 06/12; contract «Modulo t: font, varietà e carving come contenuti»).
// k.49 full specifications: the font folder as «Salva» writes it (font.json with its nova block,
//      ltr.svg, preview.png, LICENSE), each letter done; the Font Creator reads it back
// k.50 the letters made by «Dividi e dirigi» as the user makes them by hand: the same cuts, lines and
//      S/E (in the source's units) give the same columns
// k.51 specifications missing: today's Font Creator values, each listed in the report; never silent
// k.52 a letter with red pieces: «da fare» (only its outline kept), the font written all the same,
//      the cut offered in the report; --rigoroso: exit code 2
// k.53 other stitches: fill (riempimento) and two-rail satin
// k.54 SVG outlines as the source; rtl: the right-to-left version (rtl.svg)
// k.55 what can't go on is an error with a clear message (no licence, specifications not an object);
//      fields not understood are warnings
// k.56 the Node entry: the folder and rapporto.txt on disk, the exit codes; the masters first
// k.63 the OFL (module t, 06/12): LICENSE carries the source's copyright lines (its OFL.txt beside it,
//      else the font's own notice) and the OFL 1.1's whole text, as OFL.txt; another licence: as before
// k.62 the cut the report offers, written back into the specifications as it is (2 decimals, the source's
//      units), counts and takes away the red piece (module t, 06/12: written to 2 decimals its ends lay a
//      hair off the outline, and the same cut came back with the same red piece); a cut offered again
//      along one already given says so

import { check, done } from "../core/testkit";
import "./headless/noRun";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import opentype from "opentype.js";
import { setLanguage, t } from "../core/i18n";
import { jumpsForFont, planSplit } from "../satin-tools/split";
import { emptyDoc } from "./recipe/emptyDoc";
import type { StitchDocument } from "../../types";
import { memStore, wasmEngine } from "./fontkit";
import { readFont } from "./folder";
import { OFL_1_1, OFL_NOTICE } from "./ofl";
import { designOf } from "./glyphs";
import { newFont } from "./model";
import { codiceUscita, crea, CreaError, ordine, rapportoTesto, type Sorgente } from "./headless/crea";
import { main } from "./headless/main";
// the folder is removed when the test ends, passed or failed (temp-dir.mjs; before, one left at every run)
import { tempDir } from "../../../scripts/temp-dir.mjs";

type P = [number, number];
const glyph = (name: string, ch: string, adv: number, polys: P[][]) => {
  const p = new opentype.Path();
  for (const poly of polys) {
    p.moveTo(poly[0][0], poly[0][1]);
    for (const q of poly.slice(1)) p.lineTo(q[0], q[1]);
    p.close();
  }
  return new opentype.Glyph({ name, unicode: ch.codePointAt(0)!, advanceWidth: adv, path: p });
};
const rect = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// a small font in font units (y up, cap height 700): I, L, H, O (with its counter), i (stem and dot)
const testFont = (license = "SIL Open Font License 1.1") =>
  new opentype.Font({
    familyName: "Prova",
    styleName: "Regular",
    unitsPerEm: 1000,
    ascender: 800,
    descender: -200,
    license,
    licenseURL: "https://openfontlicense.org",
    copyright: "Copyright 2026 The Prova Project Authors",
    glyphs: [
      new opentype.Glyph({ name: ".notdef", unicode: 0, advanceWidth: 500, path: new opentype.Path() }),
      glyph("I", "I", 260, [rect(60, 0, 200, 700)]),
      glyph("L", "L", 520, [[[60, 0], [480, 0], [480, 130], [200, 130], [200, 700], [60, 700]]]),
      glyph("H", "H", 640, [[[60, 0], [200, 0], [200, 290], [440, 290], [440, 0], [580, 0], [580, 700], [440, 700], [440, 420], [200, 420], [200, 700], [60, 700]]]),
      glyph("O", "O", 700, [rect(60, 0, 640, 700), [[200, 130], [200, 570], [500, 570], [500, 130]]]),
      glyph("i", "i", 260, [rect(60, 0, 200, 500), rect(60, 580, 200, 700)]),
      // the A of Liberation Sans (OFL 1.1; Arimo's shapes), scaled, under «V»: slanted sides, where an
      // end written to 2 decimals leaves the outline (k.62)
      glyph("V", "V", 679, [[[677, 0], [580, 0], [500, 205], [181, 205], [100, 0], [2, 0], [288, 700], [395, 700]], [[354, 587], [340, 628], [336, 615], [299, 509], [210, 279], [471, 279], [382, 510]]]),
    ],
  });
const ttf = (license?: string): Sorgente => ({ kind: "font", name: "Prova.ttf", bytes: new Uint8Array(testFont(license).toArrayBuffer()) });
const file = (files: { name: string; bytes: Uint8Array }[], name: string) => files.find((f) => f.name === name);
const text = (b: Uint8Array | undefined) => (b ? new TextDecoder().decode(b) : "");

const FULL = {
  specifiche: 1,
  nome: "Prova Satin",
  altezzaMaiuscole: 20,
  caratteri: ["I", "L", "H", "O", "i"],
  unita: "font",
  punto: { tipo: "satin", satin: { density: 0.4 } },
  rtl: false,
  licenza: { nome: "SIL Open Font License 1.1", fontOriginale: "Prova", url: "https://openfontlicense.org", autore: false },
  lettere: {
    I: { direzioni: [[[50, 350], [210, 350]]], inizio: [130, 0], fine: [130, 700] },
    L: { tagli: [[[200, 0], [200, 130]]], direzioni: [[[50, 400], [210, 400]], [[300, -10], [300, 140]]], inizio: [130, 700], fine: [480, 65] },
    H: { tagli: [[[215, 290], [215, 420]], [[425, 290], [425, 420]]], direzioni: [[[50, 350], [210, 350]], [[430, 350], [590, 350]], [[320, 280], [320, 430]]], inizio: [130, 0], fine: [510, 0] },
    O: { tagli: [[[205, 570], [205, 700]], [[495, 570], [495, 700]], [[205, 0], [205, 130]], [[495, 0], [495, 130]]], inizio: [130, 350], fine: [570, 350] },
    i: { direzioni: [[[50, 250], [210, 250]]], inizio: [130, 0], fine: [130, 640] },
  },
};

(async () => {
  setLanguage("it");

  // --- k.49
  const full = await crea(ttf(), FULL, wasmEngine);
  const names = full.files.map((f) => f.name);
  check(["font.json", "ltr.svg", "preview.png", "LICENSE"].every((n) => names.includes(n)) && !names.includes("rtl.svg"), `k.49 the folder as «Salva» writes it (${names.join(", ")})`);
  const fj = JSON.parse(text(file(full.files, "font.json")?.bytes));
  check(fj.name === "Prova Satin" && fj.size === 20 && fj.nova?.capHeight === 20 && fj.nova?.notAuthor === true, "k.49 font.json: name, size, the nova block (cap height 20 mm, not the author)");
  const byCh = Object.fromEntries(full.rapporto.lettere.map((l) => [l.ch, l]));
  check(["I", "L", "H", "O", "i"].every((c) => byCh[c]?.stato === "fatto") && JSON.stringify(fj.glyphs) === JSON.stringify(["H", "I", "L", "O", "i"]), `k.49 every letter done, in ltr.svg (${full.rapporto.lettere.map((l) => `${l.ch}:${l.stato}`).join(" ")})`);
  const licence = text(file(full.files, "LICENSE")?.bytes);
  check(/Original font: Prova/.test(licence) && licence.includes("SIL OPEN FONT LICENSE Version 1.1"), "k.49 LICENSE: the licence and the original font");
  // --- k.63
  check(licence.startsWith("Copyright 2026 The Prova Project Authors\n"), `k.63 an OFL source: LICENSE opens with its copyright notice (the font's name table) (${licence.slice(0, 60)}…)`);
  check(licence.includes(OFL_NOTICE) && licence.endsWith(OFL_1_1) && licence.includes("PERMISSION & CONDITIONS") && licence.includes("OTHER DEALINGS IN THE FONT SOFTWARE.") && licence.length > 4000, `k.63 …then the OFL's notice and its whole text, as OFL.txt (${licence.length} bytes)`);
  const withOfl = await crea({ ...ttf(), ofl: "Copyright 2010 The Prova Authors (https://example.org/prova)\nCopyright 2026 Another Contributor\n\n" + OFL_NOTICE + "\n" + OFL_1_1 }, FULL, wasmEngine);
  const l2 = text(file(withOfl.files, "LICENSE")?.bytes);
  check(l2.startsWith("Copyright 2010 The Prova Authors (https://example.org/prova)\nCopyright 2026 Another Contributor\n\n") && !l2.includes("Copyright 2026 The Prova Project Authors"), "k.63 an OFL.txt next to the source: its copyright lines (all of them) instead");
  const apache = await crea(ttf("Apache License, Version 2.0"), { ...FULL, licenza: { ...FULL.licenza, nome: "Apache License, Version 2.0" } }, wasmEngine);
  const l3 = text(file(apache.files, "LICENSE")?.bytes);
  check(!l3.includes("SIL OPEN FONT LICENSE") && l3.includes("Apache License, Version 2.0") && l3.startsWith("Copyright 2026 The Prova Project Authors"), "k.63 not the OFL: no OFL text, the licence's name and the copyright notice");
  check(file(full.files, "preview.png")!.bytes.slice(1, 4).every((b, i) => b === [0x50, 0x4e, 0x47][i]), "k.49 preview.png is a PNG");
  const store = memStore();
  for (const f of full.files) await store.write(`FONT/Prova Satin/${f.name}`, f.bytes);
  const back = await readFont(store, "FONT/Prova Satin", wasmEngine);
  check(["I", "L", "H", "O", "i"].every((c) => back.glyphs[c]?.objects.length === full.font.glyphs[c].objects.length && back.glyphs[c].status === "done"), "k.49 the Font Creator reads it back: the same objects, each letter done");
  // module m, B127 (rev 2905; 0's finding on #702): the font is drawn at one size (here the «i»'s dot 4 mm away, over
  // «Cucitura dritta fino a»), sewn at any: the letter keeps its jumps and no trim, so at 8 mm (1.6 mm) it is sewn (rule 2)
  const iObjs = full.font.glyphs.i.objects;
  check(iObjs.filter((x) => x.link === "jump").length === 2 && !iObjs.some((x) => x.trimAfter), `k.49 the «i» of a font made at 20 mm: two jumps and no trim, for any size it is sewn at (${iObjs.filter((x) => x.link === "jump").length} jumps, ${iObjs.filter((x) => x.trimAfter).length} trims)`);
  // a trim put by hand on a joined piece of the group («Rasafilo dopo»): the font keeps it (0's finding on #702)
  {
    const gid = "gHand";
    const piece = (id: string, link?: "join" | "jump", trim = false) => ({ ...iObjs[0], id, group: gid, link, trimAfter: trim }) as (typeof iObjs)[number];
    const doc = { ...emptyDoc(), nova: { splitGroups: [{ id: gid }] }, objects: [piece("a", "join", true), piece("b", undefined, true), piece("c")] } as unknown as StitchDocument;
    const out = jumpsForFont(doc).map((o) => [o.link ?? null, !!o.trimAfter]);
    check(JSON.stringify(out) === JSON.stringify([["join", true], ["jump", false], [null, false]]), `k.49 a trim by hand on a joined piece stays in the font, the rule's one a jump (${JSON.stringify(out)})`);
  }
  const satins = (c: string) => full.font.glyphs[c].objects.filter((o) => o.stitch.type === "satin").length;
  check(satins("I") === 1 && satins("L") === 2 && satins("H") === 3 && satins("O") >= 4 && satins("i") >= 2 && full.font.glyphs.i.objects.filter((x) => x.link === "jump").length === 2, `k.49 columns: I 1, L 2, H 3, O 4 (one more where E parts a column, as in Dividi e dirigi), i (the dot apart: two jumps, there and back, as module m sews it) (${["I", "L", "H", "O", "i"].map((c) => `${c} ${satins(c)}`).join(", ")})`);

  // --- k.50
  const s = 20 / 700;
  const mm = (p: P): P => [p[0] * s, -p[1] * s];
  const ref = full.font.glyphs.L.reference;
  const outline = (await wasmEngine.importSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="2000mm" height="2000mm" viewBox="-1000 -1000 2000 2000"><path d="${ref.join(" ")}" style="fill:#000"/></svg>`)).document.objects[0];
  const o = { ...outline, id: "L-contorno", thread: "k1", paths: outline.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ p: [n.p[0] - 1000, n.p[1] - 1000] as P })) })) };
  const L = FULL.lettere.L;
  const byHand = planSplit(designOf(newFont(), [o]), { id: o.id, cuts: L.tagli.map((c) => [mm(c[0] as P), mm(c[1] as P)]), directions: L.direzioni.map((c) => [mm(c[0] as P), mm(c[1] as P)]), laps: [], start: mm(L.inizio as P), end: mm(L.fine as P), stitch: full.font.glyphs.L.objects[0].stitch as never })!;
  const shape = (objs: { stitch: { type: string }; paths: { nodes: { p: P }[] }[] }[]) => JSON.stringify(objs.map((x) => [x.stitch.type, x.paths.map((sp) => sp.nodes.map((n) => n.p.map((v) => Math.round(v * 1000) / 1000)))]));
  check(shape(byHand.doc.objects.filter((x) => x.id !== o.id) as never) === shape(full.font.glyphs.L.objects as never), "k.50 the L: the same columns and links as «Dividi e dirigi» by hand with the same cuts, lines, S and E");
  const first = full.font.glyphs.I.objects[0];
  const p0 = first.start ?? first.paths[0].nodes[0].p;
  check(Math.abs(p0[0] - 130 * s) < 0.3 && Math.abs(p0[1]) < 0.3, `k.50 S given in font units (y up) lands at the baseline in mm (y down) (${p0})`);

  // --- k.51
  const bare = await crea(ttf(), undefined, wasmEngine);
  const report = rapportoTesto(bare.rapporto);
  check(bare.font.guides.capHeight === 15 && bare.font.info.name === "Prova", "k.51 no specifications: cap height 15 mm, the name from the font");
  check(["altezzaMaiuscole: 15 mm", "caratteri:", "nome: «Prova»", "licenza.nome: «SIL Open Font License 1.1»", "punto.tipo: satin", "rtl:"].every((x) => report.includes(x)), "k.51 the report lists each value used for what was missing");
  check(/Nessun file di specifiche/.test(report) && /nessuna specifica per la lettera/.test(report), "k.51 …and says there were no specifications, letter by letter");
  check(bare.rapporto.lettere.filter((l) => l.stato === "saltata").length > 0 && bare.rapporto.lettere.find((l) => l.ch === "A")?.avvisi[0] === "non c'è nella sorgente", "k.51 the base set: the letters the source lacks skipped, each saying why");
  check(["-", "%", "#", "£"].every((c) => bare.rapporto.lettere.find((l) => l.ch === c)?.stato === "saltata" && bare.rapporto.lettere.find((l) => l.ch === c)?.avvisi[0] === "non c'è nella sorgente"), "k.51 the base set is the grid's (- % # £ too): signs the source lacks skipped, with the warning");
  check(full.rapporto.mancanti.length === 0, `k.51 everything given: nothing listed as missing (${full.rapporto.mancanti.join(" | ")})`);

  // --- k.52
  const red = await crea(ttf(), { ...FULL, lettere: { ...FULL.lettere, H: { inizio: [130, 0], fine: [510, 0] } } }, wasmEngine);
  const h = red.rapporto.lettere.find((l) => l.ch === "H")!;
  check(h.stato === "daFare" && /pezzi rossi/.test(h.avvisi.join(" ")), `k.52 the H without cuts: red pieces, «da fare» (${h.avvisi.join(" | ")})`);
  check(/taglio proposto da \(/.test(h.avvisi.join(" ")) || /nessun taglio proposto/.test(h.avvisi.join(" ")), "k.52 …the cut offered, in the source's units");
  const rj = JSON.parse(text(file(red.files, "font.json")?.bytes));
  check(!rj.glyphs.includes("H") && rj.nova.glyphs.H?.status === "todo" && rj.nova.glyphs.H.reference?.length > 0 && rj.glyphs.includes("L"), "k.52 the font written all the same: the H not in ltr.svg, «todo» with its outline in the nova block");
  check(codiceUscita(red.rapporto, true) === 2 && codiceUscita(red.rapporto, false) === 0 && codiceUscita(full.rapporto, true) === (full.rapporto.lettere.some((l) => l.avvisi.length) ? 2 : 0), "k.52 exit code: 2 with --rigoroso, 0 without");

  // --- k.53
  const other = await crea(
    ttf(),
    {
      ...FULL,
      caratteri: ["I", "L"],
      lettere: {
        I: { tipo: "riempimento", angolo: 30, inizio: [130, 0], fine: [130, 700] },
        L: { tipo: "dueBinari", binari: [[[[100, 700], [100, 0]], [[160, 700], [160, 0]]], [[[100, 30], [480, 30]], [[100, 100], [480, 100]]]], inizio: [130, 700], fine: [480, 65] },
      },
    },
    wasmEngine,
  );
  const fi = other.font.glyphs.I.objects;
  check(fi.length === 1 && fi[0].stitch.type === "fill" && (fi[0].stitch as { angle: number }).angle === 30, "k.53 «riempimento»: the outline filled at the angle given");
  const fl = other.font.glyphs.L.objects;
  check(fl.length === 2 && fl.every((x) => x.stitch.type === "satin" && x.paths.length === 2) && Math.abs(fl[0].paths[0].nodes[0].p[0] - 100 * s) < 1e-6, "k.53 «dueBinari»: one satin per pair of rails, in mm");
  check(other.rapporto.lettere.every((l) => l.stato === "fatto"), "k.53 …both done");
  const noRails = await crea(ttf(), { ...FULL, caratteri: ["L"], lettere: { L: { tipo: "dueBinari" } } }, wasmEngine);
  check(noRails.rapporto.lettere[0].stato === "daFare" && /senza «binari»/.test(noRails.rapporto.lettere[0].avvisi[0]), "k.53 two rails asked without rails: «da fare», with the reason");

  // --- k.54
  const svg = (ch: string, d: string) => ({ name: `${ch}.svg`, text: `<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="100mm" viewBox="0 0 100 100"><path d="${d}" style="fill:#000"/></svg>` });
  const svgSrc: Sorgente = { kind: "svg", name: "prova-svg", files: [svg("I", "M10 10H15V30H10Z"), svg("L", "M10 10H15V25H25V30H10Z")] };
  const fromSvg = await crea(svgSrc, { nome: "Prova SVG", caratteri: ["I", "L"], rtl: true, licenza: { nome: "CC0", autore: true }, lettere: { L: { tagli: [[[10, 25], [15, 25]]], inizio: [12.5, 10], fine: [25, 27.5] } } }, wasmEngine);
  check(fromSvg.rapporto.lettere.every((l) => l.stato === "fatto") && fromSvg.font.glyphs.L.objects.filter((x) => x.stitch.type === "satin").length === 2, `k.54 SVG outlines: the letters done, the L cut in two (${fromSvg.rapporto.lettere.map((l) => `${l.ch}:${l.stato}:${l.avvisi.join("/")}`).join(" ")})`);
  check(fromSvg.files.some((f) => f.name === "rtl.svg") && fromSvg.font.rtl && fromSvg.font.glyphs.L.rtlObjects.length > 0, "k.54 rtl: true: rtl.svg written (the right-to-left version)");
  check(!fromSvg.font.notAuthor && String(fromSvg.font.info.font_license) === "CC0", "k.54 licenza.autore: true: the user's own outlines, the licence given");

  // --- k.55
  let err = "";
  try {
    await crea(ttf(" "), { nome: "X" }, wasmEngine);
  } catch (e) {
    err = e instanceof CreaError ? e.message : "other";
  }
  check(/Manca la licenza/.test(err), "k.55 no licence anywhere: an error, nothing written (decision 3)");
  err = "";
  try {
    await crea(ttf(), [1, 2], wasmEngine);
  } catch (e) {
    err = e instanceof CreaError ? e.message : "other";
  }
  check(/non è un oggetto JSON/.test(err), "k.55 specifications not an object: an error");
  const odd = await crea(ttf(), { ...FULL, colore: "rosso", altezzaMaiuscole: -3, lettere: { ...FULL.lettere, I: { ...FULL.lettere.I, spessore: 2 } } }, wasmEngine);
  const ow = odd.rapporto.avvisi.join(" | ");
  check(/«colore» non è conosciuto/.test(ow) && /«altezzaMaiuscole» non è valido/.test(ow) && /«lettere\.I\.spessore» non è conosciuto/.test(ow) && odd.font.guides.capHeight === 15, `k.55 fields unknown or not valid: warnings, the default used (${ow})`);

  // --- k.56
  check(ordine(["a", "B", "H", "A", "z", "o"]).join("") === "AHoaBz", "k.56 the masters first (A H M G o a p), then the others");
  const dir = tempDir("font-crea-");
  const ttfPath = path.join(dir, "Prova.ttf");
  writeFileSync(ttfPath, ttf().kind === "font" ? (ttf() as { bytes: Uint8Array }).bytes : new Uint8Array());
  const specPath = path.join(dir, "spec.json");
  writeFileSync(specPath, JSON.stringify(FULL));
  const wasm = path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm");
  const out = path.join(dir, "out");
  const log = console.log;
  const write = (globalThis as unknown as { process: { stdout: { write: (s: string) => boolean } } }).process.stdout;
  const w0 = write.write;
  let printed = "";
  write.write = (x: string) => ((printed += x), true);
  const code = await main(["--sorgente", ttfPath, "--specifiche", specPath, "--uscita", out, "--wasm", wasm]);
  const codeR = await main(["--sorgente", ttfPath, "--specifiche", specPath, "--uscita", path.join(dir, "out2"), "--wasm", wasm, "--json", "--rigoroso"]);
  write.write = w0;
  console.log = log;
  check(code === 0 && ["font.json", "ltr.svg", "preview.png", "LICENSE", "rapporto.txt"].every((n) => existsSync(path.join(out, n))), `k.56 node font-crea: the folder and rapporto.txt on disk, exit code 0 (${code})`);
  check(readFileSync(path.join(out, "rapporto.txt"), "utf8").startsWith("Rapporto del font «Prova Satin»") && printed.includes("Riepilogo:"), "k.56 the report printed too");
  writeFileSync(path.join(dir, "OFL.txt"), "Copyright 2012 Accanto Authors\n\n" + OFL_NOTICE + "\n" + OFL_1_1);
  const out4 = path.join(dir, "out4");
  write.write = (x: string) => ((printed += x), true);
  await main(["--sorgente", ttfPath, "--specifiche", specPath, "--uscita", out4, "--wasm", wasm]);
  write.write = w0;
  check(readFileSync(path.join(out4, "LICENSE"), "utf8").startsWith("Copyright 2012 Accanto Authors\n"), "k.63 node font-crea: the OFL.txt beside the source file read, its copyright lines in LICENSE");
  check(existsSync(path.join(dir, "out2", "rapporto.json")) && JSON.parse(readFileSync(path.join(dir, "out2", "rapporto.json"), "utf8")).lettere.length === 5 && (codeR === 0 || codeR === 2), "k.56 --json: rapporto.json for module t");
  const errs: string[] = [];
  const e0 = console.error;
  console.error = (m: string) => void errs.push(String(m));
  const bad = await main(["--sorgente", path.join(dir, "manca.ttf"), "--uscita", path.join(dir, "out3"), "--wasm", wasm]);
  const usage = await main(["--uscita", path.join(dir, "out4")]);
  console.error = e0;
  check(bad === 1 && !existsSync(path.join(dir, "out3")) && /manca\.ttf/.test(errs[0] ?? ""), "k.56 a source that isn't there: exit code 1, the message names it, nothing written");
  check(usage === 1 && /novastitch font crea --sorgente/.test(errs[1] ?? ""), "k.56 without --sorgente: the usage, exit code 1");

  // --- k.62
  const num = (x: string) => Number(x.replace(/\./g, "").replace(",", "."));
  const offered = (avvisi: string[]) => [...avvisi.join(" ").matchAll(/(?<!il )taglio proposto da \(([-\d,.]+); ([-\d,.]+)\) a \(([-\d,.]+); ([-\d,.]+)\)/g)].map((m) => [[num(m[1]), num(m[2])], [num(m[3]), num(m[4])]] as [P, P]);
  for (const ch of ["H", "V"]) {
    const base = { ...FULL, caratteri: [ch], lettere: {} as Record<string, { tagli: [P, P][] }> };
    let spec = base;
    let row = (await crea(ttf(), spec, wasmEngine)).rapporto.lettere[0];
    const first = offered(row.avvisi);
    check(row.stato === "daFare" && first.length > 0, `k.62 ${ch} with no cuts: red, a cut offered (${row.avvisi.join(" | ")})`);
    const seen: string[] = [];
    for (let round = 0; round < 6 && row.stato === "daFare"; round++) {
      const cuts = offered(row.avvisi);
      if (!cuts.length) break;
      seen.push(JSON.stringify(cuts));
      spec = { ...spec, lettere: { [ch]: { tagli: [...(spec.lettere[ch]?.tagli ?? []), ...cuts] } } };
      row = (await crea(ttf(), spec, wasmEngine)).rapporto.lettere[0];
      check(!seen.includes(JSON.stringify(offered(row.avvisi))), `k.62 ${ch}, round ${round + 1}: the cut written back counts, it is not offered again (${row.avvisi.join(" | ")})`);
    }
    if (ch === "H") check(row.stato === "fatto", `k.62 ${ch}: with the cut the report offered, done (${spec.lettere[ch]?.tagli.length} cuts)`);
    // the A's shape: module m comes to offer a cut along one already given (to module m, 06/12): said so
    else check(row.stato === "fatto" || /già nelle specifiche/.test(row.avvisi.join(" ")), `k.62 ${ch}: done, or the cut offered again said to be already there, never offered as new (${row.avvisi.join(" | ")})`);
  }
  setLanguage("en");
  check(t("k.crea.cutAlready", { from: "(1; 2)", to: "(3; 4)" }).includes("already in the specifications"), "k.62 …in English too");
  setLanguage("it");

  done("novastitch font crea (k.49–k.56, k.62, k.63)");
})().catch((e) => {
  console.error(e);
  throw e;
});
