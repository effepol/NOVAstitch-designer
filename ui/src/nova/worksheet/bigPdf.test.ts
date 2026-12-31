// NOVAstitch (module p, bacheca P40 and P41): the work sheet of a very large design. The stitches went to
// pdf-lib in one call with one argument each, and past some 41 000 the stack was full («Maximum call stack
// size exceeded»). The decisore's case: a large design and its own DST imported on top, so twice the points.

import { check, done } from "../core/testkit";
import { PDFDocument } from "pdf-lib";
import { setLanguage } from "../core/i18n";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, StitchDocument } from "../../types";
import { sheetPdf } from "./pdf";
import { sheetData } from "./sheetData";
import { design, loadShippedPresets, planOf, thread } from "./testkit";
import { importEmbroidery, StitchEngine } from "../../wasm/pkg/filum_wasm";

/** A made-up design: rows of manual stitches 1 mm apart, `n` points in all, zig-zag over 100 × 100 mm. */
function zigzag(id: string, th: string, n: number, dx = 0): DesignObject {
  const nodes = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / 100);
    const k = i % 100;
    return { p: [10 + dx + (row % 2 ? 99 - k : k), 10 + (row % 100) + (i % 2) * 0.5] as [number, number] };
  });
  return { id, name: id, thread: th, visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed: false, nodes }], stitch: defaultStitch("manual") } as DesignObject;
}

(async () => {
  loadShippedPresets();
  setLanguage("it");
  const run = async (doc: StitchDocument, what: string) => {
    const plan = planOf(doc);
    const drawn = plan.flags.reduce((n, f) => n + (f & 31 ? 0 : 1), 0);
    let bytes: Uint8Array | null = null;
    let err = "";
    try {
      bytes = await sheetPdf(sheetData(doc, plan, "ricamo.dst"), plan);
    } catch (e) {
      err = String((e as Error).message ?? e);
    }
    check(!!bytes, `p.P40 ${what}: ${drawn} punti, la scheda PDF si fa${err ? ` (errore: ${err})` : ""}`);
    if (!bytes) return;
    const pdf = await PDFDocument.load(bytes);
    check(pdf.getPageCount() >= 1, `p.P40 ${what}: il PDF si apre (${pdf.getPageCount()} pagine, ${(bytes.length / 1e6).toFixed(1)} MB)`);
    // every point drawn: one «m» (move to) or «l» (line to) each, in the preview
    const { inflateSync } = await import("node:zlib");
    const latin = (b: Uint8Array) => new TextDecoder("latin1").decode(b);
    const raw = latin(bytes);
    let lines = 0;
    const colours = new Set<string>();
    for (let at = raw.indexOf("stream\n"); at >= 0; at = raw.indexOf("stream\n", at + 1)) {
      const end = raw.indexOf("\nendstream", at);
      try {
        const txt = latin(inflateSync(bytes.subarray(at + 7, end)));
        // the preview is the block that sets round line caps («1 J»), up to its «Q»
        for (const block of txt.split("\nq\n1 J\n").slice(1).map((x: string) => x.slice(0, x.indexOf("\nQ")))) {
          lines += (block.match(/ [ml]\n/g) ?? []).length;
          for (const c of block.match(/[\d. ]+ RG\n/g) ?? []) colours.add(c.trim().split(/ +/).slice(0, 3).map((v: string) => Math.round(Number(v) * 255)).join(","));
        }
      } catch {
        // not a deflated stream (a picture, the font)
      }
    }
    check(lines === drawn, `p.P40 ${what}: nell'anteprima tutti i punti (${lines} tratti per ${drawn} punti)`);
    const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",");
    const found = doc.threads.filter((t) => colours.has(rgbOf(t.color))).length;
    check(found === doc.threads.length, `p.P40 ${what}: tutti i fili nell'anteprima (${found} colori su ${doc.threads.length})`);
  };
  await run(design([zigzag("a", "A", 300_000)], [thread("A", "#cc0000")]), "un disegno da 300.000 punti");
  // P41, the decisore's case: a large design (16 fills, three threads), its DST written by the engine and imported
  // on top (as File ▸ Import: manual stitches), the work sheet of both together
  const square = (id: string, th: string, x: number, y: number) =>
    ({ id, name: id, thread: th, visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed: true, nodes: [{ p: [x, y] }, { p: [x + 55, y] }, { p: [x + 55, y + 55] }, { p: [x, y + 55] }] }], stitch: defaultStitch("fill") }) as DesignObject;
  const big = design(Array.from({ length: 16 }, (_, k) => square(`q${k}`, ["A", "B", "C"][(k + (k >> 2)) % 3], 10 + (k >> 2) * 60, 10 + (k % 4) * 60)), [thread("A", "#cc0000"), thread("B", "#0000cc"), thread("C", "#00aa00")]);
  const dst = new StitchEngine().export(JSON.stringify(big), "dst", "{}");
  const imported = JSON.parse(importEmbroidery(dst, "ricamo.dst")) as StitchDocument;
  check(imported.objects.length > 0 && imported.objects.every((o) => o.stitch.type === "manual"), `p.P41 il DST del disegno si importa (${imported.objects.length} oggetti a punti fissi)`);
  await run({ ...big, objects: [...big.objects, ...imported.objects.map((o) => ({ ...o, id: `dst-${o.id}` }))], threads: [...big.threads, ...imported.threads.filter((t) => !big.threads.some((u) => u.id === t.id))] }, "P41 disegno grande più il suo DST sopra");
  done("p.P40 scheda PDF grande");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
