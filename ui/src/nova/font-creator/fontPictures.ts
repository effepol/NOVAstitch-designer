// Module q (rev 2632, 2782): the picture of a font that comes with none: «Anna» sewn with it, in its own colours. Made
// when it is first seen, then kept on this computer under what it shows: a font that changes gets a new one.

import { engine } from "../../engine/client";
import { loadFont, type EmbroideryFont } from "../../lib/fonts";
import { renderPicture } from "../../lib/planImage";
import { DEFAULT_TEXT, startSize, type TextSpec } from "../../lib/text";
import { layoutText } from "../../lib/textLayout";
import type { StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { canonical } from "../preset-files/identity";

/** To raise when the engine or the drawing change what a picture shows: all are made again. */
const VERSION = 1;
/** Pixels, twice a tile's. */
const [WIDTH, HEIGHT] = [440, 180];
const COLOR = "#8f1d22";
export const FABRIC = "#ffffff";

/** What is written: «Anna», «ANNA» where there are only capitals, the first letter where one is a picture of its own.
 *  NOVAstitch (module w, B69): first what the font says its picture writes, when it has those letters («mr» in Polsino). */
export function sampleText(f: Pick<EmbroideryFont, "names" | "colors" | "sample">): string {
  const has = (w: string) => [...w].every((c) => f.names.has(c));
  if (f.sample && has(f.sample)) return f.sample;
  if (f.colors.length > 1 && f.names.has("A")) return "A";
  return ["Anna", "ANNA", "anna", "A"].find(has) ?? [...f.names].find((n) => [...n].length === 1) ?? "";
}

/** The sample as a design; null: the font has nothing to show. */
export async function sampleOf(f: EmbroideryFont): Promise<StitchDocument | null> {
  const content = sampleText(f);
  if (!content) return null;
  const threads = (f.colors.length > 1 ? f.colors : [COLOR]).map((c, i) => ({ id: `t${i}`, name: "", color: /^#[0-9a-f]{6}$/i.test(c) ? c : COLOR, brand: "", code: "" }));
  const spec: TextSpec = { ...DEFAULT_TEXT, group: "sample", content, font: f.key, size: startSize(f), anchor: [0, 0], thread: "t0", borderThread: "t0", ...(threads.length > 1 ? { palette: threads.map((x) => x.id) } : {}) };
  const objects = await layoutText(spec, f);
  return objects.length ? { ...emptyDoc(), threads, objects } : null;
}

/** What it is kept under: the letters as they are sewn, not the font's name nor the ids made for them. */
export const sampleKey = (d: StitchDocument): string => {
  const text = canonical([d.threads.map((x) => x.color), d.objects.map(({ id: _i, name: _n, text: _t, ...o }) => (void _i, void _n, void _t, o))]);
  let [a, b] = [0x811c9dc5, 0x1000193];
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ text.charCodeAt(i), 0x5bd1e995) + i;
  }
  return `${VERSION}:${text.length}:${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
};

async function draw(d: StitchDocument): Promise<Blob> {
  const plan = await engine.exportPlan(d);
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < plan.coords.length; i += 2) [x0, y0, x1, y1] = [Math.min(x0, plan.coords[i]), Math.min(y0, plan.coords[i + 1]), Math.max(x1, plan.coords[i]), Math.max(y1, plan.coords[i + 1])];
  const px = Math.min(WIDTH / (x1 - x0 + 1), HEIGHT / (y1 - y0 + 1));
  const c = renderPicture(plan, { kind: "realistic", dpi: px * 25.4, margin: 0.5, background: "fabric", fabricColor: FABRIC });
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("picture"))), "image/webp", 0.85));
}

// ---- kept on the disk (IndexedDB); without it, until the program closes

let opened: Promise<IDBDatabase> | null = null;
const db = () =>
  (opened ??= new Promise((ok, no) => {
    const r = indexedDB.open("nova-font-pictures", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("pictures");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
async function ask<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const r = fn((await db()).transaction("pictures", mode).objectStore("pictures"));
    return await new Promise((ok, no) => {
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
  } catch {
    return undefined;
  }
}

const urls = new Map<string, string>();
let line: Promise<unknown> = Promise.resolve();

/** The picture's address; null: nothing to show, or nobody wants it any more by its turn. One at a time: the window stays quick. */
export function fontPicture(font: string, wanted: () => boolean): Promise<string | null> {
  const mine = line.then(async () => {
    if (!wanted()) return null;
    const f = await loadFont(font);
    const d = f.kind === "embroidery" ? await sampleOf(f) : null;
    if (!d) return null;
    const key = sampleKey(d);
    let url = urls.get(key);
    if (!url) {
      const kept = await ask<Blob>("readonly", (s) => s.get(key));
      const b = kept ?? (await draw(d));
      if (!kept) void ask("readwrite", (s) => s.put(b, key));
      urls.set(key, (url = URL.createObjectURL(b)));
    }
    await new Promise((ok) => setTimeout(ok, 0));
    return url;
  });
  line = mine.catch(() => {});
  return mine;
}
