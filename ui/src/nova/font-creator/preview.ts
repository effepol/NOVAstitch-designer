// Module k (Font Creator): preview.png, the font's name sewn with the font
// (decision 7: about 15:1). Drawn from the engine's stitches into a picture of
// its own (no canvas: the same bytes in the app and in the tests, test k.35).

import { crc32 } from "../../lib/zip";
import { FLAG, type PlanData } from "../../types";
import type { FontEngine } from "./engine";
import { designOf, doneChars, setText } from "./glyphs";
import { CHARS } from "./charset";
import type { FontProject } from "./model";

export const PREVIEW_W = 1500;
export const PREVIEW_H = 100;

/** The text of the preview: the font's name, or its first glyphs if the name has none of them. */
export function previewText(f: FontProject): string {
  const name = String(f.info.name ?? "").trim();
  const have = new Set(doneChars(f, CHARS));
  if (name && Array.from(name).some((c) => have.has(c))) return name;
  return [...have].slice(0, 12).join("");
}

/** The stitches as a picture (RGBA, transparent around), fitted in w × h with a margin. */
export function stitchPicture(plan: PlanData, w = PREVIEW_W, h = PREVIEW_H): Uint8Array {
  const px = new Uint8Array(w * h * 4);
  const n = plan.flags.length;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    if (plan.flags[i] & (FLAG.JUMP | FLAG.COLOR_CHANGE)) continue;
    const x = plan.coords[2 * i];
    const y = plan.coords[2 * i + 1];
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  if (!isFinite(x0)) return px;
  const pad = 8;
  const s = Math.min((w - 2 * pad) / Math.max(x1 - x0, 1e-6), (h - 2 * pad) / Math.max(y1 - y0, 1e-6));
  const ox = (w - (x1 - x0) * s) / 2 - x0 * s;
  const oy = (h - (y1 - y0) * s) / 2 - y0 * s;
  const rgb = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) || 0);
  let block = 0;
  let col = rgb(plan.threads[0]?.color ?? "#000000");
  // a dot of radius 1.2 px: a thread line about 2.5 px wide
  const dot = (cx: number, cy: number) => {
    for (let yy = Math.floor(cy - 1.2); yy <= Math.ceil(cy + 1.2); yy++)
      for (let xx = Math.floor(cx - 1.2); xx <= Math.ceil(cx + 1.2); xx++) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= h || (xx - cx) ** 2 + (yy - cy) ** 2 > 1.44) continue;
        const k = (yy * w + xx) * 4;
        px[k] = col[0];
        px[k + 1] = col[1];
        px[k + 2] = col[2];
        px[k + 3] = 255;
      }
  };
  let prev: [number, number] | null = null;
  for (let i = 0; i < n; i++) {
    const f = plan.flags[i];
    if (f & FLAG.COLOR_CHANGE) {
      block++;
      col = rgb(plan.threads[block]?.color ?? "#000000");
      prev = null;
      continue;
    }
    const p: [number, number] = [plan.coords[2 * i] * s + ox, plan.coords[2 * i + 1] * s + oy];
    if (prev && !(f & (FLAG.JUMP | FLAG.TRIM))) {
      const len = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      const steps = Math.max(1, Math.ceil(len / 0.5));
      for (let k = 0; k <= steps; k++) dot(prev[0] + ((p[0] - prev[0]) * k) / steps, prev[1] + ((p[1] - prev[1]) * k) / steps);
    }
    prev = f & FLAG.TRIM ? null : p;
  }
  return px;
}

/** zlib data (RFC 1950): deflated where the runtime can, else stored blocks. */
async function zlib(raw: Uint8Array): Promise<Uint8Array> {
  const CS = (globalThis as { CompressionStream?: new (f: string) => { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array> } }).CompressionStream;
  if (CS) {
    const cs = new CS("deflate");
    const out = new Response(cs.readable).arrayBuffer();
    const w = cs.writable.getWriter();
    await w.write(raw);
    await w.close();
    return new Uint8Array(await out);
  }
  const blocks = Math.max(1, Math.ceil(raw.length / 65535));
  const z = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  z[0] = 0x78;
  z[1] = 0x01;
  let o = 2;
  for (let b = 0; b < blocks; b++) {
    const part = raw.subarray(b * 65535, Math.min(raw.length, (b + 1) * 65535));
    z[o++] = b === blocks - 1 ? 1 : 0;
    z[o++] = part.length & 0xff;
    z[o++] = part.length >> 8;
    z[o++] = ~part.length & 0xff;
    z[o++] = (~part.length >> 8) & 0xff;
    z.set(part, o);
    o += part.length;
  }
  let a = 1;
  let b2 = 0;
  for (const v of raw) {
    a = (a + v) % 65521;
    b2 = (b2 + a) % 65521;
  }
  new DataView(z.buffer).setUint32(o, ((b2 << 16) | a) >>> 0);
  return z;
}

/** A PNG file of an RGBA picture. */
export async function encodePng(rgba: Uint8Array, w: number, h: number): Promise<Uint8Array> {
  const raw = new Uint8Array(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  const chunk = (type: string, data: Uint8Array) => {
    const c = new Uint8Array(12 + data.length);
    const v = new DataView(c.buffer);
    v.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) c[4 + i] = type.charCodeAt(i);
    c.set(data, 8);
    v.setUint32(8 + data.length, crc32(c.subarray(4, 8 + data.length)));
    return c;
  };
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, w);
  v.setUint32(4, h);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8 bits, RGBA
  const all = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", await zlib(raw)), chunk("IEND", new Uint8Array())];
  const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
  let o = 0;
  for (const a of all) {
    out.set(a, o);
    o += a.length;
  }
  return out;
}

/** preview.png of the font: its name sewn with its own glyphs. */
export async function previewPng(f: FontProject, engine: FontEngine): Promise<Uint8Array> {
  const objs = setText(f, previewText(f));
  const plan = objs.length ? await engine.plan(designOf(f, objs)) : null;
  const pic = plan ? stitchPicture(plan) : new Uint8Array(PREVIEW_W * PREVIEW_H * 4);
  return encodePng(pic, PREVIEW_W, PREVIEW_H);
}
