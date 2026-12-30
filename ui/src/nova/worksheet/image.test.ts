// Module l, pictures in the pages (contract «Modulo w — risposte alle prime
// domande», point 2, 03/12): an item { k: "image" } in mm like the others,
// drawn by pagesPdf. PNG and JPEG only (what pdf-lib embeds); anything else is
// refused with a clear error. The work sheet and the shortcuts' PDF do not change.

import { check, done } from "../core/testkit";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFRawStream, decodePDFRawStream, type PDFPage } from "pdf-lib";
import { setLanguage } from "../core/i18n";
import { setFilumShortcuts, type ShortcutGroup } from "../core/shortcuts";
import { t as tf } from "../i18n/filum";
import type { PlanData, Thread } from "../../types";
import type { Item } from "./layout";
import { pagesPdf, sheetPdf } from "./pdf";
import { installShortcutSource } from "./shortcuts";
import { shortcutsPdf } from "./shortcutsPdf";
import type { SheetData } from "./sheetData";

const PT = 72 / 25.4;
// fingerprints of the two PDFs made by main before pictures (03/12); change them only when the sheet or the shortcuts change on purpose
const SHEET_BEFORE = "f48aaa767c8d17934b193518c9655bc2f145f778d37e86ce9ddb4ae65339c017";
// rev 3071: the Shape Builder's row (B) is gone; with that row back the fingerprint is the old one (11fa8065…)
const KEYS_BEFORE = "13b84984ba4bebcf0304e9e6431da55a2a0b571ccca410fe4fd249a3c352308c";

// ---- test pictures: a 3 × 2 PNG made here, a 4 × 3 JPEG and a WebP made with Pillow
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function png(w: number, h: number): Uint8Array {
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const v = new DataView(out.buffer);
    v.setUint32(0, data.length);
    out.set(new TextEncoder().encode(type), 4);
    out.set(data, 8);
    v.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, w);
  v.setUint32(4, h);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB
  const raw = new Uint8Array(h * (1 + 3 * w));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set([204, 18, 25 + 40 * x], y * (1 + 3 * w) + 1 + 3 * x);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) (out.set(p, o), (o += p.length));
  return out;
}
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const JPEG = b64(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAADAAQDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDzeiiivnz9pP/Z",
);
const WEBP = b64("UklGRjoAAABXRUJQVlA4IC4AAACwAQCdASoEAAMAAUAmJaACdLoABDAAAP7z32f7FnLYF4//v2l/4E7/4E7/oYAA");

/** The page's content, decoded. */
function content(page: PDFPage): string {
  const c = page.node.Contents();
  const streams = c instanceof PDFArray ? c.asArray().map((r) => page.doc.context.lookup(r)) : [c];
  return streams.map((s) => new TextDecoder("latin1").decode(decodePDFRawStream(s as PDFRawStream).decode())).join("\n");
}

/** Every picture drawn on the page: its name, where (pt, from the bottom-left) and how big, from its cm matrices. */
function drawn(page: PDFPage): { name: string; x: number; y: number; w: number; h: number }[] {
  const out: { name: string; x: number; y: number; w: number; h: number }[] = [];
  let m = [1, 0, 0, 1, 0, 0];
  const stack: number[][] = [];
  for (const line of content(page).split("\n")) {
    const parts = line.trim().split(/\s+/);
    const op = parts[parts.length - 1];
    if (op === "q") stack.push(m);
    else if (op === "Q") m = stack.pop() ?? [1, 0, 0, 1, 0, 0];
    else if (op === "cm") {
      const [a, b, c, d, e, f] = parts.slice(0, 6).map(Number);
      m = [a * m[0] + b * m[2], a * m[1] + b * m[3], c * m[0] + d * m[2], c * m[1] + d * m[3], e * m[0] + f * m[2] + m[4], e * m[1] + f * m[3] + m[5]];
    } else if (op === "Do") out.push({ name: parts[0].slice(1), x: m[4], y: m[5], w: m[0], h: m[3] });
  }
  return out;
}

/** The picture `name` of the page: its pixels and its compression. */
function xobject(page: PDFPage, name: string): { width: number; height: number; filter: string } {
  const xo = page.node.Resources()!.lookup(PDFName.of("XObject"), PDFDict);
  const s = xo.lookup(PDFName.of(name)) as PDFRawStream;
  const num = (k: string) => (s.dict.lookup(PDFName.of(k), PDFNumber) as PDFNumber).asNumber();
  return { width: num("Width"), height: num("Height"), filter: String(s.dict.lookup(PDFName.of("Filter"))) };
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
const placed = (d: { x: number; y: number; w: number; h: number }, x: number, y: number, w: number, h: number) =>
  near(d.x, x * PT) && near(d.y, (297 - y - h) * PT) && near(d.w, w * PT) && near(d.h, h * PT);

/** A PDF's fingerprint: read again with its creation and change dates set to one fixed day (the rest is the same every time). */
async function fingerprint(bytes: Uint8Array): Promise<string> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  doc.setCreationDate(new Date(0));
  doc.setModificationDate(new Date(0));
  return createHash("sha256").update(await doc.save({ useObjectStreams: false })).digest("hex");
}

(async () => {
  setLanguage("it");

  // ---- a PNG: at the place and the size given (mm from the top-left, like the other items)
  const pngBytes = png(3, 2);
  const page1: Item[] = [
    { k: "text", x: 20, y: 20, size: 10, text: "Schermata" },
    { k: "image", x: 20, y: 30, w: 120, h: 80, bytes: pngBytes, type: "png" },
  ];
  let pdf = await PDFDocument.load(await pagesPdf([page1], "prova"));
  let d = drawn(pdf.getPage(0));
  check(d.length === 1 && placed(d[0], 20, 30, 120, 80), `PNG: al posto e alla misura indicati (${d.map((x) => `${(x.x / PT).toFixed(2)}, ${(297 - (x.y + x.h) / PT).toFixed(2)} mm, ${(x.w / PT).toFixed(2)} × ${(x.h / PT).toFixed(2)} mm`).join()})`);
  let xo = d[0] ? xobject(pdf.getPage(0), d[0].name) : null;
  check(!!xo && xo.width === 3 && xo.height === 2 && xo.filter === "/FlateDecode", `PNG: l'immagine stessa, 3 × 2 pixel (${JSON.stringify(xo)})`);

  // ---- a JPEG: the same; the same picture twice on two pages: embedded once
  const page2: Item[] = [{ k: "image", x: 15, y: 200, w: 40, h: 30, bytes: JPEG, type: "jpg" }];
  pdf = await PDFDocument.load(await pagesPdf([page2, [...page2, { k: "image", x: 100, y: 100, w: 20, h: 15, bytes: JPEG, type: "jpg" }]], "prova"));
  d = drawn(pdf.getPage(0));
  const d2 = drawn(pdf.getPage(1));
  check(d.length === 1 && placed(d[0], 15, 200, 40, 30), "JPEG: al posto e alla misura indicati");
  xo = d[0] ? xobject(pdf.getPage(0), d[0].name) : null;
  check(!!xo && xo.width === 4 && xo.height === 3 && xo.filter === "/DCTDecode", `JPEG: inserito com'è, 4 × 3 pixel (${JSON.stringify(xo)})`);
  check(d2.length === 2 && placed(d2[1], 100, 100, 20, 15), "la stessa immagine due volte, con le sue misure");
  const images = [...pdf.context.enumerateIndirectObjects()].filter(([, o]) => o instanceof PDFRawStream && String(o.dict.lookup(PDFName.of("Subtype"))) === "/Image");
  check(images.length === 1, `la stessa immagine su due pagine è nel file una volta sola (${images.length})`);

  // ---- anything else: a clear error
  const refused = async (it: Item) => {
    try {
      await pagesPdf([[it]], "prova");
      return "";
    } catch (e) {
      return (e as Error).message;
    }
  };
  let err = await refused({ k: "image", x: 0, y: 0, w: 10, h: 10, bytes: WEBP, type: "webp" } as unknown as Item);
  check(/PNG|JPEG/.test(err) && /webp/i.test(err), `WebP: errore chiaro («${err}»)`);
  err = await refused({ k: "image", x: 0, y: 0, w: 10, h: 10, bytes: WEBP, type: "png" });
  check(/PNG/.test(err) && /WebP/.test(err), `un WebP dichiarato PNG: errore chiaro («${err}»)`);
  err = await refused({ k: "image", x: 0, y: 0, w: 10, h: 10, bytes: pngBytes, type: "jpg" });
  check(/JPEG/.test(err) && /PNG/.test(err), `un PNG dichiarato JPEG: errore chiaro («${err}»)`);
  err = await refused({ k: "image", x: 0, y: 0, w: 0, h: 10, bytes: pngBytes, type: "png" });
  check(/mm/.test(err), `misure non positive: errore chiaro («${err}»)`);

  // ---- the work sheet and the shortcuts' PDF: identical to before (fingerprints taken on main before pictures)
  const red: Thread = { id: "A", color: "#cc0000", name: "Rosso", brand: "Madeira", code: "1147" } as Thread;
  const blue: Thread = { id: "B", color: "#0000cc", name: "Blu" } as Thread;
  const coords = new Float32Array([10, 10, 40, 10, 40, 30, 10, 30, 60, 20, 90, 25, 90, 50]);
  const flags = new Uint8Array([0, 0, 0, 0, 4, 0, 0]);
  const stats = { stitches: 6, jumps: 0, trims: 0, colorChanges: 1, stops: 0, width: 80, height: 40, threadM: 1.5, bobbinM: 0.5, seconds: 0, threadPerColorM: [1, 0.5], stitchesPerColor: [4, 2] };
  const plan = { coords, flags, objects: new Uint32Array(7), threads: [red, blue], stats } as PlanData;
  const data: SheetData = {
    fileName: "prova.dst",
    width: 80,
    height: 40,
    stitches: 6,
    jumps: 0,
    trims: 0,
    colorChanges: 1,
    preset: null,
    fabric: "cotton",
    needlePoint: "normal",
    hoop: { name: "100 × 100", width: 100, height: 100, kind: "flat" },
    boxes: ["applique", "metallic"],
    rows: [
      { n: 1, thread: red, kind: "standard", weight: 40, needle: { size: "65/9–75/11" }, needleDiffers: false, stitches: 4, trims: 0, topM: 1, bobbinM: 0.3 },
      { n: 2, thread: blue, kind: "metallic", weight: 40, needle: { size: null }, needleDiffers: true, stitches: 2, trims: 0, topM: 0.5, bobbinM: 0.2 },
    ],
    totals: { stitches: 6, trims: 0, topM: 1.5, bobbinM: 0.5 },
    jobNeedle: { size: "65/9–75/11" },
  };
  const sheet = await fingerprint(await sheetPdf(data, plan));
  // the shortcuts: Filum's list from Dialogs.tsx (as in shortcuts.test.ts), with module l's source
  const dialogs = readFileSync(path.resolve(process.cwd(), "src/components/Dialogs.tsx"), "utf8");
  const from = dialogs.indexOf("const SHORTCUTS = ");
  const literal = dialogs.slice(dialogs.indexOf("=> [", from) + 3, dialogs.indexOf("\n];", from) + 2);
  setFilumShortcuts(() => [{ group: "Prova", rows: [["Ctrl+K", "Cerca comandi"]] }, ...(new Function("t", `return ${literal}`)(tf) as ShortcutGroup[]).slice(0, 2)]);
  const offSource = installShortcutSource();
  const keys = await fingerprint(await shortcutsPdf());
  offSource();
  check(sheet === SHEET_BEFORE, `la scheda di lavoro è identica a prima (${sheet})`);
  check(keys === KEYS_BEFORE, `il PDF delle scorciatoie è identico a prima (${keys})`);

  done("module l images");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
