// Module q: the pictures of the varieties: each sewn by the engine on a sample
// and drawn as the realistic view draws it. Made when it is first seen, then
// kept on this computer; what it is kept under is what it shows, so a variety
// that changes gets a new one.

import { engine } from "../../engine/client";
import { renderPicture } from "../../lib/planImage";
import { canonical } from "../preset-files/identity";
import { sampleDoc } from "../varieties/thumbs";
import { CARVE_SIZE_KEY, type Patch, type VarietyKind } from "../varieties/varieties";

/** To raise when the engine or the drawing change what a picture shows: all are made again. */
export const PICTURE_VERSION = 1;
/** The sample (mm), and the picture's width (px): twice a tile's. */
export const SAMPLE_SIZE: Record<VarietyKind, [number, number]> = { tatami: [24, 20], satin: [24, 7] };
export const PICTURE_WIDTH = 300;
const SPACING = 0.4;
const COLOR = "#c0392b";
const FABRIC = "#f3efe6";

/** A larger carving is drawn at this size (mm), so its motif shows on the sample. */
const CARVE_AT_MOST = 8;
/** What the picture shows of a variety. */
const seen = (data: Patch): Patch => {
  const size = data[CARVE_SIZE_KEY];
  return typeof size === "number" && size > CARVE_AT_MOST ? { ...data, [CARVE_SIZE_KEY]: CARVE_AT_MOST } : data;
};

export const pictureKey = (kind: VarietyKind, data: Patch): string => `${PICTURE_VERSION}:${kind}:${canonical(seen(data))}`;

async function draw(kind: VarietyKind, data: Patch): Promise<Blob> {
  const size = SAMPLE_SIZE[kind];
  const plan = await engine.exportPlan(sampleDoc(kind, seen(data), { size, spacing: SPACING, color: COLOR }));
  const c = renderPicture(plan, { kind: "realistic", dpi: (PICTURE_WIDTH / size[0]) * 25.4, margin: 0, background: "fabric", fabricColor: FABRIC });
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("picture"))), "image/webp", 0.85));
}

// ---- kept on the disk (IndexedDB); without it, until the program closes

const DB = "nova-variety-pictures";
let opened: Promise<IDBDatabase> | null = null;
const db = () =>
  (opened ??= new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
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
export const pictureNow = (key: string): string | undefined => urls.get(key);
let line: Promise<unknown> = Promise.resolve();
const pause = () => new Promise((ok) => setTimeout(ok, 0));

/** The picture's address; null when nobody wants it any more by its turn. They are made one at a time, the window stays quick. */
export async function picture(kind: VarietyKind, data: Patch, wanted: () => boolean = () => true): Promise<string | null> {
  const key = pictureKey(kind, data);
  const put = (b: Blob) => {
    const had = urls.get(key);
    if (had) return had;
    const url = URL.createObjectURL(b);
    urls.set(key, url);
    return url;
  };
  if (urls.has(key)) return urls.get(key)!;
  const saved = await ask<Blob>("readonly", (s) => s.get(key));
  if (saved) return put(saved);
  const mine = line.then(async () => {
    if (urls.has(key)) return urls.get(key)!;
    if (!wanted()) return null;
    const b = await draw(kind, data);
    void ask("readwrite", (s) => s.put(b, key));
    await pause();
    return put(b);
  });
  line = mine.catch(() => {});
  return mine;
}
