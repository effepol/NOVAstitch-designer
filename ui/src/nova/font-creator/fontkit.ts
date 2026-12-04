// Module k's test helpers: the real engine (WebAssembly, called as the app's
// worker calls it), a font folder in memory, glyph objects.

import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, exportSvg, importEmbroidery, importSvg, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, PlanData, StitchDocument } from "../../types";
import type { FontEngine } from "./engine";
import type { FontStore } from "./folder";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const planner = new StitchEngine();

export const wasmEngine: FontEngine = {
  exportSvg: async (doc) => exportSvg(JSON.stringify(doc)),
  importSvg: async (text) => JSON.parse(importSvg(text)),
  importEmbroidery: async (bytes, name) => JSON.parse(importEmbroidery(bytes, name)),
  plan: async (doc) => planOf(doc),
  export: async (doc, format) => planner.export(JSON.stringify(doc), format, "{}"),
};

export function planOf(doc: StitchDocument): PlanData {
  const r = planner.plan(JSON.stringify(doc)) as { coords: Float32Array; flags: Uint8Array; objects: Uint32Array; meta: string };
  const meta = JSON.parse(r.meta);
  return { coords: r.coords, flags: r.flags, objects: r.objects, threads: meta.threads, stats: meta.stats, basting: meta.basting ?? null, links: meta.links ?? [] };
}

/** A font store in memory: what was written, and what was asked. */
export function memStore(): FontStore & { files: Map<string, Uint8Array>; dirs: Set<string>; revealed: string[]; writes: number } {
  const files = new Map<string, Uint8Array>();
  const dirs = new Set<string>();
  const s = {
    files,
    dirs,
    revealed: [] as string[],
    writes: 0,
    async mkdir(dir: string) {
      const parts = dir.split("/");
      for (let i = 1; i <= parts.length; i++) dirs.add(parts.slice(0, i).join("/"));
    },
    async write(file: string, data: Uint8Array) {
      s.writes++;
      files.set(file, data.slice());
    },
    async read(file: string) {
      return files.get(file)?.slice() ?? null;
    },
    async list(dir: string) {
      if (!dirs.has(dir)) return null;
      const names = new Map<string, boolean>();
      for (const d of dirs) if (d.startsWith(dir + "/") && !d.slice(dir.length + 1).includes("/")) names.set(d.slice(dir.length + 1), true);
      for (const f of files.keys()) if (f.startsWith(dir + "/") && !f.slice(dir.length + 1).includes("/")) names.set(f.slice(dir.length + 1), false);
      return [...names].map(([name, isDirectory]) => ({ name, isDirectory }));
    },
    async remove(file: string) {
      files.delete(file);
    },
    async reveal(p: string) {
      s.revealed.push(p);
    },
  };
  return s;
}

const base = (id: string, paths: DesignObject["paths"], stitch: DesignObject["stitch"]): DesignObject =>
  ({ id, name: id, thread: "k1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths, stitch }) as DesignObject;

/** A rectangle (mm, y down, baseline at 0) filled at `angle`°. */
export const fillRect = (id: string, x: number, y: number, w: number, h: number, angle: number): DesignObject =>
  base(id, [{ closed: true, nodes: [{ p: [x, y] }, { p: [x + w, y] }, { p: [x + w, y + h] }, { p: [x, y + h] }] }], { ...defaultStitch("fill"), angle } as DesignObject["stitch"]);

/** A satin column between two straight rails, from (x0, y0) to (x1, y1), `width` mm wide (rails across x). */
export function satin(id: string, x0: number, y0: number, x1: number, y1: number, width: number): DesignObject {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / len) * (width / 2);
  const ny = ((x1 - x0) / len) * (width / 2);
  return base(
    id,
    [
      { closed: false, nodes: [{ p: [x0 + nx, y0 + ny] }, { p: [x1 + nx, y1 + ny] }] },
      { closed: false, nodes: [{ p: [x0 - nx, y0 - ny] }, { p: [x1 - nx, y1 - ny] }] },
    ],
    defaultStitch("satin") as DesignObject["stitch"],
  );
}

/** A running line. */
export const run = (id: string, pts: [number, number][]): DesignObject =>
  base(id, [{ closed: false, nodes: pts.map((p) => ({ p })) }], defaultStitch("running") as DesignObject["stitch"]);

/** A design as an embroidery file (dst, pes…), as the engine writes it. */
export const embroideryFile = (doc: StitchDocument, format: string): Uint8Array => planner.export(JSON.stringify(doc), format, "{}");

/**
 * The app's engine client (engine/client.ts, a Web Worker in the app; the
 * testkit's worker answers nothing in Node) answered by the same WebAssembly
 * engine: what the lettering asks of it (lib/fonts.ts imports glyphs through it).
 */
export async function wireAppEngine(): Promise<void> {
  const { engine } = await import("../../engine/client");
  const w = (engine as unknown as { worker: { postMessage: (m: unknown) => void; onmessage: ((e: { data: unknown }) => void) | null } }).worker;
  w.postMessage = (m: unknown) => {
    const { id, op, args } = m as { id: number; op: string; args: unknown[] };
    setTimeout(() => {
      try {
        let result: unknown;
        if (op === "importSvg") result = JSON.parse(importSvg(args[0] as string));
        else if (op === "exportSvg") result = exportSvg(args[0] as string);
        else if (op === "importEmbroidery") result = JSON.parse(importEmbroidery(args[0] as Uint8Array, args[1] as string));
        else if (op === "plan") result = planOf(JSON.parse(args[0] as string));
        else if (op === "export") result = planner.export(args[0] as string, args[1] as string, (args[2] as string) ?? "{}");
        else throw new Error(`unknown op ${op}`);
        w.onmessage?.({ data: { id, ok: true, result } });
      } catch (e) {
        w.onmessage?.({ data: { id, ok: false, error: String((e as Error)?.message ?? e) } });
      }
    }, 0);
  };
}
