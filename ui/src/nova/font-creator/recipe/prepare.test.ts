// Module q (B139, B153): the letters of a font prepared for the letterings, from the Font Creator.
//   q.253 the worker's own file, in a thread with no window: the same routes as worked out here, by one or by many
//   q.254 the button: how far in words, Stop keeps what is ready, the next time only the letters missing or changed
//   q.255 in the .nsd: the letterings find them; a changed letter's old ones are not carried; «Don't optimize»: none

import { check, done } from "../../core/testkit";
import { createRequire } from "node:module";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { setLanguage } from "../../core/i18n";
import { setProgressOpener, type ProgressStep } from "../../core/progress";
import { memStore, satin, wireAppEngine } from "../fontkit";
import { emptyGlyph, newFont, type FontProject } from "../model";
import { fontFile, letteringFont, readFontFile } from "../nsdFont";
import { changeFont, prepareLetters, session, setFontStore, setShapeRunner, startFont } from "../session";
import { fontJoins, packJoins, type FontJoins, type JoinTable } from "./joins";
import { prepareShape } from "./prepare";
import { shapeRunner, type ShapeRunner } from "./prepareRun";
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
      H: letter(satin("a", 1, 0, 1, -7, 1.5), satin("b", 1, -3.5, 5, -3.5, 1.2), satin("c", 5, 0, 5, -7, 1.5)),
      L: letter(satin("stem", 1, -7, 1, 0, 1.5), satin("foot", 1, -0.8, 5, -0.8, 1.5)),
      i: letter(satin("body", 1, -9, 1, 0, 2), satin("dot", 0.4, -13, 1.6, -13, 1.6)),
    },
  };
};
const lettersOf = async (f: FontProject) => fontShapes(letteringFont(readFontFile((await fontFile(f, ID, 1, {})).bytes), ID));

(async () => {
  await wireAppEngine();
  setLanguage("it");
  const letters = await lettersOf(font());
  same("a letter with a dot: whole, and its body", [...letters].map(([ch, s]) => [ch, s.length]), [["H", 1], ["L", 1], ["i", 2]]);
  const { missing } = tablesFor(letters, {});
  const here = Object.fromEntries(missing.map((s) => [s.key, prepareShape(s)]));
  check(missing.length === 4 && Object.values(here).every((t) => t.r.length > 0), `each has routes (${Object.values(here).map((t) => t.r.length).join(" ")})`);

  // --- q.253
  const ui = process.cwd();
  const { build } = createRequire(path.join(ui, "package.json"))("esbuild") as { build: (o: object) => Promise<{ outputFiles: { text: string }[]; metafile: { inputs: object } }> };
  const { outputFiles, metafile } = await build({ entryPoints: [path.join(ui, "src/nova/font-creator/recipe/prepare.worker.ts")], bundle: true, write: false, metafile: true, platform: "browser", format: "cjs", logLevel: "silent", define: { "import.meta.url": JSON.stringify("http://app/x.js") } });
  const count = Object.keys(metafile.inputs).length;
  check(count < 20, `q.253 the worker carries no window with it (${count} modules)`);
  const around = `
    const { parentPort } = require("node:worker_threads");
    for (const k of ["window", "document", "localStorage", "sessionStorage", "navigator", "process"]) Object.defineProperty(globalThis, k, { value: undefined, configurable: true });
    globalThis.self = globalThis;
    globalThis.postMessage = (m) => parentPort.postMessage(m);
    parentPort.on("message", (data) => globalThis.onmessage({ data }));
    (function (require, module, exports) {`;
  let opened = 0;
  const open = () => {
    opened++;
    const w = new Worker(`${around}${outputFiles[0].text}\n})(undefined, { exports: {} }, {});`, { eval: true, workerData: null });
    const port = { onmessage: null as ((e: MessageEvent<ShapeAnswer>) => void) | null, onerror: null as ((e: ErrorEvent) => void) | null, postMessage: (m: unknown) => w.postMessage(m), terminate: () => void w.terminate() };
    w.on("message", (data) => port.onmessage?.({ data } as MessageEvent<ShapeAnswer>));
    w.on("error", (e) => port.onerror?.({ message: String(e) } as ErrorEvent));
    return port;
  };
  for (const cores of [1, 4]) {
    const got: Record<string, JoinTable> = {};
    opened = 0;
    await shapeRunner(open, () => cores)(missing, new AbortController().signal, (key, table) => void (got[key] = table));
    check(opened === Math.max(1, cores - 1) && missing.every((s) => JSON.stringify(got[s.key]) === JSON.stringify(here[s.key])), `q.253 …and gives the same routes, with ${opened}`);
    if (opened === 1) same("q.253 the shortest first", Object.keys(got), missing.map((x) => x.key));
  }
  same("q.253 a failure is an error, not a letter without routes", await shapeRunner(open, () => 2)([{ ...missing[0], columns: null as never }], new AbortController().signal, () => {}).then(() => "ok", () => "failed"), "failed");

  // --- q.254
  const notes: string[] = [];
  let stop = () => {};
  setProgressOpener(() => ({ close: () => {}, stopped: new Promise<void>((r) => (stop = r)), report: (s: ProgressStep) => void notes.push(s.note ?? "") }));
  const asked: string[][] = [];
  const ran = (until = Infinity): ShapeRunner => async (shapes, signal, onShape) => {
    asked.push(shapes.map((s) => s.key));
    for (const [i, s] of shapes.entries()) {
      if (i === until) {
        stop();
        await new Promise((r) => setTimeout(r));
        if (signal.aborted) throw new DOMException("stopped", "AbortError");
      }
      onShape(s.key, here[s.key] ?? here[missing[0].key]);
    }
  };
  const store = memStore();
  setFontStore(() => store);
  const FILE = "FONT/Prova/font-joins.json";
  const kept = async (): Promise<FontJoins> => (await fontJoins(JSON.parse(new TextDecoder().decode(store.files.get(FILE)!))))!;
  startFont(font(), "FONT/Prova");
  setShapeRunner(ran(2));
  await prepareLetters();
  same("q.254 stopped: what is ready is kept, and said", [Object.keys(await kept()).length, session().busy, session().message?.text], [2, false, "Interrotto. Lettere pronte: 1 su 3. La prossima volta si riparte da lì."]);
  notes.length = 0;
  setShapeRunner(ran());
  await prepareLetters();
  same("q.254 the next time only the others", [asked.map((a) => a.length), notes, Object.keys(await kept()).length], [[4, 2], ["Lettere pronte: 1 su 3", "Lettere pronte: 2 su 3", "Lettere pronte: 3 su 3"], 4]);
  changeFont((f) => ({ ...f, glyphs: { ...f.glyphs, L: { ...f.glyphs.L, objects: [satin("stem", 1, -7, 1, 0, 1.5), satin("foot", 1, -0.8, 6, -0.8, 1.5)] } } }));
  await prepareLetters();
  same("q.254 a letter changed: it alone", asked.at(-1)!.length, 1);
  const before = store.files.get(FILE);
  setShapeRunner(async () => { throw new Error("no"); });
  changeFont((f) => ({ ...f, glyphs: { ...f.glyphs, L: { ...f.glyphs.L, objects: [satin("stem", 1, -7, 1, 0, 1.5), satin("foot", 1, -0.8, 4, -0.8, 1.5)] } } }));
  await prepareLetters();
  check(session().message?.kind === "error" && !session().busy && store.files.get(FILE) === before, "q.254 a failure is said, and nothing kept is lost");
  changeFont((f) => ({ ...f, noOptimize: true }));
  asked.length = 0;
  setShapeRunner(ran());
  await prepareLetters();
  check(!asked.length && !!session().message?.text.includes("Non ottimizzare"), "q.255 «Don't optimize»: nothing is prepared");

  // --- q.255
  const { joins, ready } = tablesFor(letters, { ...here, old: here[missing[0].key] });
  same("q.255 only the tables of the letters as they are", [Object.keys(joins).sort(), ready], [Object.keys(here).sort(), 3]);
  const file = await fontFile(font(), ID, 1, {}, "LICENCE", await packJoins(joins));
  const read = letteringFont(readFontFile(file.bytes), ID);
  const again = await fontShapes(read);
  const found = await Promise.all([...again].map(async ([ch, shapes]) => { const g = await read.glyph(ch); return shapes.every((s) => Object.hasOwn(g!.joins!, s.key)); }));
  check(found.length === 3 && found.every(Boolean), "q.255 each letter read from the file finds its own");
  const plain = JSON.parse(new TextDecoder().decode((await fontFile(font(), ID, 1, {}, "LICENCE")).bytes));
  const doc = JSON.parse(new TextDecoder().decode(file.bytes));
  same("q.255 the font itself is the same", doc.font, plain.font);
  setProgressOpener(null);
  done("the letters prepared");
})();
