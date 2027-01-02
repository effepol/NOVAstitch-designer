// Module q (B124): in a lettering each letter meets the next one at any point of its columns, worked out at every change.
//   q.233 the worker's own file, run in a thread without a window: the same routes as here; the columns sent once; one that
//          stops is opened again
//   q.234 a word is changed only where it is better, never worse, and always the same
//   q.235 what stays: a start or an end moved by hand, the rule «near», a link chosen, a sheet with every letter
//   q.237 the engine has the last word: never at the cost of the way to the next word
//   q.236 the dot is sewn from its body and back; too far, a trim before and after
//   q.238 a part of a column never sewn is seen, on the engine's plan
//   q.250 of a letter in two parts the smaller is the sign · q.251 the row more of a cut, on the piece sewn after
//   q.252 no passage in sight longer than the machine sews through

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
import { authorsPass } from "../authorLetters";
import { satin, wireAppEngine } from "../fontkit";
import { emptyGlyph, newFont } from "../model";
import { fontFile, JOINS_KEY, letteringFont, readFontFile } from "../nsdFont";
import { applyRecipe } from "./apply";
import { fontRecipes } from "./fontRecipes";
import { recipeInput } from "./input";
import { joiner, joinRunner, type JoinAnswer, type JoinAsk, type JoinRequest } from "./joinRun";
import { joinsKey, packJoins, readJoins } from "./joins";
import { shapeOf } from "./joinsKit";
import { stepsOfRoute } from "./columns";
import { allowed, betterWords, measure, type Planner } from "./measured";
import { bodyOf, lettersBare } from "./joined";
import type { RouteStep } from "./types";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 400)} instead of ${b?.slice(0, 400)}`);
};
const ID = "0d0f7a52-6c1e-4b0e-9a53-3f1f5a0c7e11";
const H = () => [satin("a", 1, 0, 1, -15, 2), satin("b", 1, -7, 8, -7, 1.5), satin("c", 8, 0, 8, -15, 2)];
/** An i, its dot from `y` up. */
const I = (y: number) => [satin("stem", 1, 0, 1, -8, 2), satin("dot", 1, y - 2, 1, y, 2)];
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
    const port = { onmessage: null as ((e: MessageEvent<JoinAnswer>) => void) | null, onerror: null as ((e: ErrorEvent) => void) | null, postMessage: (m: { shapes: unknown[] }) => (sent.push(m.shapes.length), w.postMessage(m)), terminate: () => void w.terminate() };
    w.on("message", (data) => port.onmessage?.({ data } as MessageEvent<JoinAnswer>));
    stop = () => port.onerror?.({ message: "stopped" } as ErrorEvent);
    return port;
  };
  const shapes = new Map(Object.entries({ H: H(), L: L() }).map(([k, o]) => [k, shapeOf(o)]));
  const ask = (key: string, x: number): JoinAsk => ({ key, divide: true, place: [1, 0, 0, 1, x, 0], word: 0, now: { start: [1, 0], end: [8, -15] } });
  const row = [ask("H", 0), ask("H", 10.5), ask("L", 21)];
  const run = joinRunner(open);
  const want = joiner()({ id: 0, row, sewn: 3, shapes: [...shapes] });
  check(want.routes.some(Boolean), "q.233 there is a better way in");
  same("q.233 in the worker: the same routes", await run(row, shapes, 3), want);
  same("q.233 …asked again, or two at once: the same, and the columns sent once", [await Promise.all([run(row, shapes, 3), run(row, shapes, 3)]), sent, opened], [[want, want], [2, 0, 0], 1]);
  const lost = run(row, shapes, 3).catch((e: Error) => e.message);
  stop();
  same("q.233 one that stops says it", await lost, "stopped");
  same("q.233 …and the next one is opened, with the columns", [await run(row, shapes, 3), sent.at(-1), opened], [want, 2, 2]);
  stop();

  // a worker that never answers: it is closed, who waits goes on, and the next one is opened
  let closed = 0;
  const mute = joinRunner(() => ({ onmessage: null, onerror: null, postMessage: () => {}, terminate: () => void closed++ }), 50);
  const both = [mute(row, shapes, 3), mute(row, shapes, 3)].map((p) => p.catch((e: Error) => e.message));
  same("q.233 a worker that never answers is closed, and nobody waits any more", [await Promise.all(both), closed], [Array(2).fill("the worker of the joints gave no answer for 0.05 s"), 1]);
  // more letters than are kept: the worker starts again with the ones it needs
  const [here, asked] = [joiner(), [] as [number, boolean][]];
  const few = joinRunner(() => {
    const port = { onmessage: null as ((e: MessageEvent<JoinAnswer>) => void) | null, onerror: null, terminate: () => {}, postMessage: (m: JoinRequest) => (asked.push([m.shapes.length, !!m.fresh]), void port.onmessage?.({ data: { id: m.id, ...here(m) } } as MessageEvent<JoinAnswer>)) };
    return port;
  }, 50, 1);
  same("q.233 the letters kept are let go in the worker and out of it together", [await few(row, shapes, 3), await few(row, shapes, 3), asked], [want, want, [[2, false], [2, true]]]);

  // --- q.250: of a letter in two parts, one column each, the smaller is the sign, whichever is drawn first and even if it has
  // routes of its own (an accent that is also a letter of the font)
  for (const objects of [I(-9.5), I(-9.5).reverse()]) {
    const columns = objects.map((o) => shapeOf([o]));
    const joins = Object.fromEntries(columns.map((x) => [joinsKey(x.columns), x.table]));
    same("q.250 the body is the stem, not the dot", bodyOf(objects, columns.flatMap((x) => x.columns), joins)?.ids, ["stem"]);
  }
  // --- q.251: where a column is cut in two, the row more can go to the piece sewn after, that covers the thread coming in
  {
    const { columns, table } = shapeOf(H());
    const cut = [...readJoins(columns, table)!.values()].flatMap((r) => (r && r.joints.some((j) => j.pairs === 1) ? [r] : []));
    const more = (r: (typeof cut)[number], later: boolean) => stepsOfRoute(r, H(), later)!.flatMap((x, i) => (["from", "to"] as const).flatMap((e) => (x.span?.[`${e}Pairs`] === 1 ? [{ i, at: x.span[e] }] : [])));
    check(cut.length > 0, `q.251 routes with a column cut in two (${cut.length})`);
    const all = cut.every((r) => {
      const [first, after] = [more(r, false), more(r, true)];
      return first.length === after.length && first.every(({ i, at }) => after.some((x) => x.i > i && Math.hypot(x.at[0] - at[0], x.at[1] - at[1]) < 0.05));
    });
    check(all, "q.251 as many rows more, at the same cuts, on the pieces sewn after");
  }
  // --- q.252 (human decision-maker, rev 2896, 2898): first the stretches over the machine's limit; to have fewer, a trim more is right
  const with3 = (far: number, trims: number) => ({ far, trims, jumps: 0, sight: 5, pieces: 0, piecesLen: 0, fillPieces: 0, fillPiecesLen: 0 });
  same("q.252 the limit first, then the trims", [allowed(with3(1, 1), with3(0, 3)), allowed(with3(0, 3), with3(1, 1)), allowed(with3(0, 3), with3(0, 1))], [false, true, false]);

  // --- the font: H and L, that whole pieces sew from one end only
  const f = newFont();
  f.info = { ...f.info, name: "Prova", font_license: "OFL" };
  for (const [ch, objects] of Object.entries({ H: H(), L: L(), i: I(-9.5), j: I(-13) })) f.glyphs[ch] = { ...emptyGlyph(), status: "done", objects };
  const got = await fontRecipes(recipeInput(f), eng);
  const file = (await fontFile(f, ID, 1, { ...got.others, ...got.steps })).bytes;
  check(!/"routes"/.test(new TextDecoder().decode(file)), "the font has one route for each letter, no others");
  // its routes, as the Font Creator will keep them (nova.ext)
  const letters = Object.fromEntries(Object.values(f.glyphs).map(({ objects }) => shapeOf(objects)).map(({ columns, table }) => [joinsKey(columns), table]));
  const withRoutes = JSON.parse(new TextDecoder().decode(file));
  withRoutes.nova.ext = { ...withRoutes.nova.ext, [JOINS_KEY]: await packJoins(letters) };
  const font: EmbroideryFont = letteringFont(readFontFile(new TextEncoder().encode(JSON.stringify(withRoutes))), ID);
  const without = await letteringFont(readFontFile(file), ID).glyph("H");
  check(!without!.joins && !!(await font.glyph("H"))!.joins, "the routes are read with the font's letters; a font without has none");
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

  // --- q.234
  let changed = 0;
  for (const [word, p] of [["HH", {}], ["HL", {}], ["LH", {}], ["HLH", {}], ["HH LH", {}], ["HLH", { size: font.size * 0.8 }], ["HLH", { arc: 60 }], ["HLH", { rotation: 30 }]] as [string, object][]) {
    const name = `«${word}»${Object.keys(p).length ? ` (${Object.entries(p)[0].map(String).join(" ")})` : ""}`;
    const [now, was] = [await lay(word, true, p), await lay(word, false, p)];
    const [m, n] = [await measure(design, [now], plan), await measure(design, [was], plan)];
    if (JSON.stringify(now) !== JSON.stringify(was)) changed++;
    check(m.trims <= n.trims && m.jumps <= n.jumps && m.piecesLen <= n.piecesLen + 0.01 && m.sight <= n.sight + (m.trims < n.trims ? 3 : 0) + 0.01, `q.234 ${name}: never worse (${n.trims}/${n.sight.toFixed(2)} → ${m.trims}/${m.sight.toFixed(2)})`);
    same(`q.234 ${name}: always the same`, await lay(word, true, p), now);
  }
  check(changed > 0, `q.234 some are better (${changed} of 8)`);

  // --- q.236
  for (const [word, trims, what] of [["HiH", 1, "the dot costs no trim"], ["HjH", 3, "a dot too far: a trim before and after it"]] as const) {
    const [now, was] = [await lay(word, true), await lay(word, false)];
    const [m, n] = [await measure(design, [now], plan), await measure(design, [was], plan)];
    check(m.trims === trims && m.trims <= n.trims, `q.236 «${word}»: ${what} (${n.trims} → ${m.trims} trims)`);
    const seen = now.filter((o) => o.text?.letter === 2).map((o) => (o.paths[0].nodes.every((x) => x.p[1] < -8.5) ? "dot" : "body"));
    check(seen[0] === "body" && seen.at(-1) === "body" && seen.includes("dot"), `q.236 «${word}»: in and out by the body (${seen.join(" ")})`);
    check(m.longest < 3, `q.236 «${word}»: no passage in sight longer than the machine's limit (${m.longest.toFixed(2)} mm)`);
  }
  const back = await lay("LH", true, { letterSpacing: -2 });
  same("q.236 the letters of a word are all there, whatever end it is sewn from", [...new Set(back.map((o) => o.text?.letter))].sort(), [1, 2]);

  // --- q.235
  // beside the same font without its letters' routes, not the first lettering shown while one writes: that one leaves the thread
  // over the sewing to the better one (B203)
  const noRoutes = async (content: string, p: object) => {
    const was = font.glyph;
    font.glyph = async (...a) => {
      const g = await was.apply(font, a);
      if (!g) return g;
      const { joins: _j, ...rest } = g;
      void _j;
      return rest;
    };
    try {
      return await lay(content, true, p);
    } finally {
      font.glyph = was;
    }
  };
  const stays = async (what: string, content: string, p: object) => same(`q.235 ${what}`, await lay(content, true, p), await noRoutes(content, p));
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
  const pole = () => [satin("i", 1, 0, 1, -10, 2)];
  const [up, down]: RouteStep[][] = [[{ object: "i", start: [1, 0], end: [1, -10] }], [{ object: "i", start: [1, -10], end: [1, 0] }]];
  const objs = (route: RouteStep[], dx: number, n: number): DesignObject[] => pole().map((o) => ({ ...o, id: `p${n}`, paths: o.paths.map((p) => ({ ...p, nodes: p.nodes.map((q) => ({ p: [q.p[0] + dx, q.p[1]] as Vec2 })) })), start: [route[0].start[0] + dx, route[0].start[1]], end: [route[0].end[0] + dx, route[0].end[1]], text: { group: "g", letter: n, glyph: "i" } }) as unknown as DesignObject);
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
  const barely = async (...parts: [number, number][]) => [...(await lettersBare(design, [{ letter: 0, objs: bar }] as never, [{ letter: 0, objs: cut(...parts) }] as never, [true], plan))];
  same("q.238 a letter with a part never sewn is told", await barely([0, 6], [6, 0]), [0]);
  same("q.238 …the two halves are the bar", await barely([0, 6], [6, 12]), []);
  const post = satin("post", 12, -20, 12, -8, 3);
  const under = async (...more: DesignObject[]) => [...(await lettersBare(design, [{ letter: 0, objs: [bar[0], ...more] }] as never, [{ letter: 0, objs: [...cut([0, 10.6]), ...more] }] as never, [true], plan))];
  same("q.238 its end left out: told, but not where another column covers it", [await under(), await under(post)], [[0], []]);

  done("joined");
})();
