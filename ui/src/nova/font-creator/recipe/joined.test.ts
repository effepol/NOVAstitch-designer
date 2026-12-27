// Module q (B124): in a lettering each letter meets the next one at any point of its columns, worked out at every change.
//   q.233 the worker's own file, run in a thread without a window: the same routes as here; the columns sent once; one that
//          stops is opened again
//   q.234 a word is changed only where it is better, never worse, and always the same
//   q.235 what stays: a start or an end moved by hand, the rule «near», a link chosen, a sheet with every letter
//   q.236 «Ottimizza» starts from the same clean letters
//   q.237 the engine has the last word: never at the cost of the way to the next word
//   q.239 a stretch turned to end at the other side: the column can still be told
//   q.238 a part of a column never sewn is seen, on the engine's plan

import { createRequire } from "node:module";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { check, done } from "../../core/testkit";
import type { EmbroideryFont } from "../../../lib/fonts";
import type { TextSpec } from "../../../lib/text";
import { layoutText, type LetterPlace } from "../../../lib/textLayout";
import { emptyDoc } from "../../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../../types";
import { lettersNotJoined } from "../../core/textPasses";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import { planWith } from "../../optimizer/stradaAEngine";
import { registerFontSource } from "../../core/fontSources";
import { authorsLetters, authorsPass } from "../authorLetters";
import { satin, wireAppEngine } from "../fontkit";
import { emptyGlyph, newFont } from "../model";
import { fontFile, letteringFont, readFontFile } from "../nsdFont";
import { applyRecipe } from "./apply";
import { columnsOf } from "./divideRecipe";
import { fontRecipes } from "./fontRecipes";
import { wholeColumn } from "./divided";
import { recipeInput } from "./input";
import { joiner, joinRunner, type JoinAnswer, type JoinAsk } from "./joinRun";
import { betterWords, measure, type Planner } from "./measured";
import { wordsBare } from "./joined";
import type { RouteStep } from "./types";
import { withoutRecipe } from "./without";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 400)} instead of ${b?.slice(0, 400)}`);
};
const ID = "0d0f7a52-6c1e-4b0e-9a53-3f1f5a0c7e11";
const H = () => [satin("a", 1, 0, 1, -15, 2), satin("b", 1, -7, 8, -7, 1.5), satin("c", 8, 0, 8, -15, 2)];
const L = () => [satin("stem", 1, -15, 1, 0, 2), satin("foot", 1, -1, 7, -1, 2)];

(async () => {
  await wireAppEngine();
  const eng = optimizerEngine();
  const plan: Planner = async (d) => planWith(eng, d);

  // --- q.233
  const ui = process.cwd();
  const { build } = createRequire(path.join(ui, "package.json"))("esbuild") as { build: (o: object) => Promise<{ outputFiles: { text: string }[]; metafile: { inputs: object } }> };
  const { outputFiles, metafile } = await build({ entryPoints: [path.join(ui, "src/nova/font-creator/recipe/join.worker.ts")], bundle: true, write: false, metafile: true, platform: "browser", format: "cjs", logLevel: "silent", define: { "import.meta.url": JSON.stringify("http://app/x.js") } });
  const count = Object.keys(metafile.inputs).length;
  check(count < 40, `q.233 the worker carries neither window nor engine (${count} modules)`);
  const around = `
    const { parentPort } = require("node:worker_threads");
    for (const k of ["window", "document", "localStorage", "sessionStorage", "navigator", "process"]) Object.defineProperty(globalThis, k, { value: undefined, configurable: true });
    globalThis.self = globalThis;
    globalThis.postMessage = (m) => parentPort.postMessage(m);
    parentPort.on("message", (data) => globalThis.onmessage({ data }));
    (function (require, module, exports) {`;
  let opened = 0;
  let stop: () => void = () => {};
  const sent: number[] = [];
  const open = () => {
    opened++;
    const w = new Worker(`${around}${outputFiles[0].text}\n})(undefined, { exports: {} }, {});`, { eval: true, workerData: null });
    const port = { onmessage: null as ((e: MessageEvent<JoinAnswer>) => void) | null, onerror: null as ((e: ErrorEvent) => void) | null, postMessage: (m: { columns: unknown[] }) => (sent.push(m.columns.length), w.postMessage(m)), terminate: () => void w.terminate() };
    w.on("message", (data) => port.onmessage?.({ data } as MessageEvent<JoinAnswer>));
    stop = () => port.onerror?.({ message: "stopped" } as ErrorEvent);
    return port;
  };
  const columns = new Map([["H", columnsOf(H())!], ["L", columnsOf(L())!]]);
  const ask = (key: string, x: number): JoinAsk => ({ key, divide: true, place: [1, 0, 0, 1, x, 0], word: 0, now: { start: [1, 0], end: [8, -15] } });
  const row = [ask("H", 0), ask("H", 10.5), ask("L", 21)];
  const run = joinRunner(open);
  const want = joiner()({ id: 0, row, sewn: 3, columns: [...columns] });
  check(want.some(Boolean), "q.233 there is a better way in");
  same("q.233 in the worker: the same routes", await run(row, columns, 3), want);
  same("q.233 …asked again, or two at once: the same, and the columns sent once", [await Promise.all([run(row, columns, 3), run(row, columns, 3)]), sent, opened], [[want, want], [2, 0, 0], 1]);
  const lost = run(row, columns, 3).catch((e: Error) => e.message);
  stop();
  same("q.233 one that stops says it", await lost, "stopped");
  same("q.233 …and the next one is opened, with the columns", [await run(row, columns, 3), sent.at(-1), opened], [want, 2, 2]);
  stop();

  // --- the font: H and L, that whole pieces sew from one end only
  const f = newFont();
  f.info = { ...f.info, name: "Prova", font_license: "OFL" };
  for (const [ch, objects] of Object.entries({ H: H(), L: L(), i: [satin("stem", 1, 0, 1, -8, 2), satin("dot", 1, -15, 1, -13, 2)] })) f.glyphs[ch] = { ...emptyGlyph(), status: "done", objects };
  const got = await fontRecipes(recipeInput(f), eng);
  const file = (await fontFile(f, ID, 1, { ...got.others, ...got.steps, ...got.divided })).bytes;
  check(!/"routes"/.test(new TextDecoder().decode(file)), "the font has one route for each letter, no others");
  const font: EmbroideryFont = letteringFont(readFontFile(file), ID);
  registerFontSource({ id: "prova", module: "q", bare: true, list: () => [{ key: ID, name: ID }], load: () => Promise.reject(new Error("asked")), open: async () => font });
  const design = { ...emptyDoc(), threads: [{ id: H()[0].thread, name: "", color: "#000000", brand: "", code: "" }] } as StitchDocument;
  const lay = async (content: string, joined: boolean, p: object = {}): Promise<DesignObject[]> => {
    const spec = { group: "g", content, font: font.key, size: font.size, letterSpacing: -2, lineSpacing: 1, align: "left", arc: 0, rotation: 0, anchor: [0, 0], style: "fill", borderWidth: 1, fillAngle: 45, thread: design.threads[0].id, borderThread: design.threads[0].id, ...p } as TextSpec;
    if (!joined) lettersNotJoined.add(spec);
    const places = new Map<number, LetterPlace>();
    const laid = await layoutText(spec, font, places);
    const ids = new Map(laid.map((o, i) => [o.id, `x${i}`]));
    const letters = new Map([...places].map(([n, x]) => [n, { ...x, ids: new Map([...x.ids].map(([id, g]) => [ids.get(id)!, g])) }]));
    return authorsPass(spec, laid.map((o) => ({ ...o, id: ids.get(o.id)! })), { letters, doc: design }, plan);
  };

  // --- q.234, q.236
  let changed = 0;
  for (const [word, p] of [["HH", {}], ["HL", {}], ["LH", {}], ["HLH", {}], ["HH LH", {}], ["HLH", { size: font.size * 0.8 }], ["HLH", { arc: 60 }], ["HLH", { rotation: 30 }]] as [string, object][]) {
    const name = `«${word}»${Object.keys(p).length ? ` (${Object.entries(p)[0].map(String).join(" ")})` : ""}`;
    const [now, was] = [await lay(word, true, p), await lay(word, false, p)];
    const [m, n] = [await measure(design, [now], plan), await measure(design, [was], plan)];
    if (JSON.stringify(now) !== JSON.stringify(was)) changed++;
    check(m.trims <= n.trims && m.jumps <= n.jumps && m.piecesLen <= n.piecesLen + 0.01 && m.sight <= n.sight + (m.trims < n.trims ? 3 : 0) + 0.01, `q.234 ${name}: never worse (${n.trims}/${n.sight.toFixed(2)} → ${m.trims}/${m.sight.toFixed(2)})`);
    same(`q.234 ${name}: always the same`, await lay(word, true, p), now);
    const bare = (o: DesignObject[]) => withoutRecipe({ ...design, objects: o }).objects;
    same(`q.236 ${name}: the same clean letters`, bare(now), bare(was));
    const author = async (o: DesignObject[]) => [...((await authorsLetters({ ...design, objects: o }, o[0].text!.group)) ?? [])].map(([n, objs]) => [n, objs.map((x) => x.id)]);
    const theirs = await author(now);
    same(`q.236 ${name}: the letters of the font's author, all of them`, [theirs.length, theirs], [word.replace(" ", "").length, await author(was)]);
  }
  check(changed > 0, `q.234 some are better (${changed} of 8)`);

  // the parts of a letter that do not touch meet like letters: in from the letter before, out to the next one
  const [dots, dotsWas] = [await lay("HiiH", true), await lay("HiiH", false)];
  const [mi, ni] = [await measure(design, [dots], plan), await measure(design, [dotsWas], plan)];
  check(mi.trims < ni.trims && mi.jumps <= ni.jumps, `q.234 «HiiH»: a letter in two parts meets the ones beside it (${ni.trims} → ${mi.trims} trims)`);
  same("q.234 «HiiH»: every piece is there", [...new Set(dots.map((o) => o.nova?.letterPiece && `${o.text?.letter} ${o.nova.letterPiece.piece}`).filter(Boolean))].length, 10);
  same("q.236 «HiiH»: the same clean letters", withoutRecipe({ ...design, objects: dots }).objects, withoutRecipe({ ...design, objects: dotsWas }).objects);

  // --- q.235
  const stays = async (what: string, content: string, p: object) => same(`q.235 ${what}`, await lay(content, true, p), await lay(content, false, p));
  await stays("the rule «near»", "HLH", { nova: { ends: "near" } });
  await stays("a trim chosen between the letters", "HLH", { nova: { link: "trim" } });
  await stays("a sheet with every letter", "HL".repeat(21), {});
  const byHand = { nova: { manual: { "2": { char: "L", start: { piece: 0, t: 0 } } } } };
  const second = (o: DesignObject[]) => o.filter((x) => x.text?.letter === 2);
  same("q.235 a letter with its start by hand", second(await lay("HLH", true, byHand)), second(await lay("HLH", false, byHand)));

  // a font of joined letters meets the same; one that asks for a trim after each letter keeps them
  font.link = "join";
  const [joinedNow, joinedWas] = [await measure(design, [await lay("HH LH", true)], plan), await measure(design, [await lay("HH LH", false)], plan)];
  check(joinedNow.trims < joinedWas.trims, `q.235 joined letters: they meet better all the same (${joinedWas.trims} → ${joinedNow.trims})`);
  delete font.link;
  const glyph = font.glyph.bind(font);
  font.glyph = async (...a) => {
    const g = await glyph(...a);
    return g && { ...g, objects: g.objects.map((o, i) => (i === g.objects.length - 1 ? { ...o, trimAfter: true } : o)) };
  };
  await stays("a trim the font asks for after each letter", "HH LH", {});
  font.glyph = glyph;

  // --- q.237
  const post = () => [satin("i", 1, 0, 1, -10, 2)];
  const [up, down]: RouteStep[][] = [[{ object: "i", start: [1, 0], end: [1, -10] }], [{ object: "i", start: [1, -10], end: [1, 0] }]];
  const objs = (route: RouteStep[], dx: number, n: number): DesignObject[] => post().map((o) => ({ ...o, id: `p${n}`, paths: o.paths.map((p) => ({ ...p, nodes: p.nodes.map((q) => ({ p: [q.p[0] + dx, q.p[1]] as Vec2 })) })), start: [route[0].start[0] + dx, route[0].start[1]], end: [route[0].end[0] + dx, route[0].end[1]], text: { group: "g", letter: n, glyph: "i" } }) as unknown as DesignObject);
  // two posts so near that the machine sews on from top to top; from the top of one to the foot of the next it cuts
  const allUp = [0, 1].map((n) => objs(up, n * 2.2, n));
  const turned = [allUp[0], objs(down, 2.2, 1)];
  const which = async (now: DesignObject[][], other: DesignObject[][], word: number[]) => (await betterWords(design, now, other, word, plan)).map((o) => other.indexOf(o) >= 0 && now.indexOf(o) < 0);
  same("q.237 the better word is taken", await which(allUp, turned, [0, 0]), [false, true]);
  same("q.237 the worse one is not", await which(turned, allUp, [0, 0]), [false, false]);
  same("q.237 nor one that makes the way to the next word worse", await which(turned, allUp, [0, 1]), [false, false]);

  // --- q.238: a divided bar, its left half twice and the right one never
  const bar = [satin("bar", 0, -14, 12, -14, 2)];
  const cut = (...parts: [number, number][]) => applyRecipe(bar, parts.map(([x, y]): RouteStep => ({ object: "bar", start: [x, -14], end: [y, -14], span: { from: [x, -14], to: [y, -14] } })), undefined, (p) => p)!;
  const barely = async (...parts: [number, number][]) => [...(await wordsBare(design, [{ letter: 0, objs: bar }] as never, [{ letter: 0, objs: cut(...parts) }] as never, [true], [7], plan))];
  same("q.238 a word with a part never sewn is left as it was", await barely([0, 6], [6, 0]), [7]);
  same("q.238 …the two halves are the bar", await barely([0, 6], [6, 12]), []);

  // --- q.239: the last stretch sewn with its sides turned, to end at the side of the next letter
  const turnedAt = (at: number, ...parts: [number, number][]) => cut(...parts).filter((o) => o.span).map((o, i) => (i === at ? { ...o, stitch: { ...o.stitch, swapRails: true } } : o) as DesignObject);
  same("q.239 the column is whole again, as it was", wholeColumn(turnedAt(1, [0, 6], [6, 12]), 2), wholeColumn(turnedAt(-1, [0, 6], [6, 12]), 2));
  const three: [number, number][] = [[0, 4], [4, 8], [8, 12]];
  same("q.239 one in the middle turned: not that column", [!!wholeColumn(turnedAt(2, ...three), 3), wholeColumn(turnedAt(1, ...three), 3)], [true, null]);

  done("joined");
})();
