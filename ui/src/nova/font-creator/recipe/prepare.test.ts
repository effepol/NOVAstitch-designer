// Module q (B139, B153): the letters of a font prepared for the letterings, from the Font Creator.
//   q.253 the worker's own file, in a thread with no window: the same routes as worked out here
//   q.255 in the .nsd: the letterings find them; a changed letter's old ones are not carried; the font itself the same

import { check, done } from "../../core/testkit";
import { createRequire } from "node:module";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { satin, wireAppEngine } from "../fontkit";
import { emptyGlyph, newFont, type FontProject } from "../model";
import { fontFile, letteringFont, readFontFile } from "../nsdFont";
import { packJoins, type JoinTable } from "./joins";
import { prepareShape } from "./prepare";
import { shapeRunner } from "./prepareRun";
import type { ShapeAnswer } from "./prepare.worker";
import { fontShapes, tablesFor } from "./shapes";

const same = (what: string, a: unknown, b: unknown) => check(JSON.stringify(a) === JSON.stringify(b), `${what}${JSON.stringify(a) === JSON.stringify(b) ? "" : `: ${JSON.stringify(a)} not ${JSON.stringify(b)}`}`);
const ID = "0d0f7a52-6c1e-4b0e-9a53-3f1f5a0c7e11";
const font = (): FontProject => {
  const f = newFont();
  const letter = (...objects: ReturnType<typeof satin>[]) => ({ ...emptyGlyph(), objects });
  return {
    ...f,
    info: { ...f.info, name: "Prova", font_license: "OFL" },
    glyphs: {
      L: letter(satin("stem", 1, -7, 1, 0, 1.5), satin("foot", 1, -0.8, 5, -0.8, 1.5)),
      i: letter(satin("body", 1, -9, 1, 0, 2), satin("dot", 0.4, -13, 1.6, -13, 1.6)),
    },
  };
};
const lettersOf = async (f: FontProject) => fontShapes(letteringFont(readFontFile((await fontFile(f, ID, 1, {})).bytes), ID));

(async () => {
  await wireAppEngine();
  const letters = await lettersOf(font());
  same("a letter with a dot: whole, and its body", [...letters].map(([ch, s]) => [ch, s.length]), [["L", 1], ["i", 2]]);
  const { missing } = tablesFor(letters, {});
  const here = Object.fromEntries(missing.map((s) => [s.key, prepareShape(s)]));
  check(missing.length === 3 && Object.values(here).every((t) => t.r.length > 0), `each has routes (${Object.values(here).map((t) => t.r.length).join(" ")})`);

  // --- q.253
  const ui = process.cwd();
  const { build } = createRequire(path.join(ui, "package.json"))("esbuild") as { build: (o: object) => Promise<{ outputFiles: { text: string }[] }> };
  const { outputFiles } = await build({ entryPoints: [path.join(ui, "src/nova/font-creator/recipe/prepare.worker.ts")], bundle: true, write: false, platform: "browser", format: "cjs", logLevel: "silent", define: { "import.meta.url": JSON.stringify("http://app/x.js") } });
  const around = `
    const { parentPort } = require("node:worker_threads");
    for (const k of ["window", "document", "localStorage", "sessionStorage", "navigator", "process"]) Object.defineProperty(globalThis, k, { value: undefined, configurable: true });
    globalThis.self = globalThis;
    globalThis.postMessage = (m) => parentPort.postMessage(m);
    parentPort.on("message", (data) => globalThis.onmessage({ data }));
    (function (require, module, exports) {`;
  const open = () => {
    const w = new Worker(`${around}${outputFiles[0].text}\n})(undefined, { exports: {} }, {});`, { eval: true, workerData: null });
    const port = { onmessage: null as ((e: MessageEvent<ShapeAnswer>) => void) | null, onerror: null as ((e: ErrorEvent) => void) | null, postMessage: (m: unknown) => w.postMessage(m), terminate: () => void w.terminate() };
    w.on("message", (data) => port.onmessage?.({ data } as MessageEvent<ShapeAnswer>));
    w.on("error", (e) => port.onerror?.({ message: String(e) } as ErrorEvent));
    return port;
  };
  const got: Record<string, JoinTable> = {};
  await shapeRunner(open, () => 4)(missing, new AbortController().signal, (key, table) => void (got[key] = table));
  check(missing.every((s) => JSON.stringify(got[s.key]) === JSON.stringify(here[s.key])), "q.253 the workers give the same routes");
  same("q.253 a failure is an error, not a letter without routes", await shapeRunner(open, () => 2)([{ ...missing[0], columns: null as never }], new AbortController().signal, () => {}).then(() => "ok", () => "failed"), "failed");

  // --- q.255
  const { joins, ready } = tablesFor(letters, { ...here, old: here[missing[0].key] });
  same("q.255 only the tables of the letters as they are", [Object.keys(joins).sort(), ready], [Object.keys(here).sort(), 2]);
  const file = await fontFile(font(), ID, 1, {}, "LICENCE", await packJoins(joins));
  const read = letteringFont(readFontFile(file.bytes), ID);
  const again = await fontShapes(read);
  const found = await Promise.all([...again].map(async ([ch, shapes]) => { const g = await read.glyph(ch); return shapes.every((s) => Object.hasOwn(g!.joins!, s.key)); }));
  check(found.length === 2 && found.every(Boolean), "q.255 each letter read from the file finds its own");
  const plain = JSON.parse(new TextDecoder().decode((await fontFile(font(), ID, 1, {}, "LICENCE")).bytes));
  const doc = JSON.parse(new TextDecoder().decode(file.bytes));
  same("q.255 the font itself is the same", doc.font, plain.font);
  done("the letters prepared");
})();
