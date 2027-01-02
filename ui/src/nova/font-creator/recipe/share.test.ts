// Module q (B55, B71, PR 5): the font for Ink/Stitch, each letter sewn by its recipe.
//   q.120 the letters exported are the ones the recipe gives: read back from the zip, the engine sews no more trims and no
//         more thread in sight or over the sewing than from the letters as drawn; a letter changes only its order and runs
//   q.121 no outlines in the zip; the work file and the folder's files are not touched by the export
//   q.122 the second time only what changed is computed, and the answer is the one of computing everything again: nothing
//         changed, a letter changed, its neighbours with it, a kerning changed, something kept that is damaged
//   q.123 Stop: nothing written, and it is said; a font without a licence: said before computing
//   q.125 computed by one worker or by more, ending in any order: the same recipes, and the bar never goes back; Stop, or a
//         worker that fails, ends them all
//   q.127 stopped half way: the letters computed are kept, and the answer is the same as at one go
//   q.128 the letters beside change: what was kept gives the same as from nothing
//   q.129 the outcome can't be told: no error, the file is written already
//   q.124 the lettering does not change with the export

import { check, done } from "../../core/testkit";
import { setLanguage } from "../../core/i18n";
import { setProgressOpener, type ProgressStep } from "../../core/progress";
import { readZip } from "../../../lib/zip";
import { emptyDoc } from "../../../store";
import type { DesignObject, StitchDocument } from "../../../types";
import { groupMeasure } from "../../optimizer/gruppo";
import { optimizerEngine } from "../../optimizer/optimizerEngine";
import type { StradaAEngine } from "../../optimizer/stradaAEngine";
import { fontZip, readFont, saveFont } from "../folder";
import { memStore, run, satin, wasmEngine, wireAppEngine } from "../fontkit";
import { emptyGlyph, newFont, type FontProject } from "../model";
import { exportZip, outcome, session, setFontStore, setRecipeRunner, startFont } from "../session";
import { loadUserFont } from "../source";
import { recipeRunner } from "./client";
import { fontRecipes, keptFrom, lettersToPrepare, prepareLetter, type Kept } from "./fontRecipes";
import { recipeInput } from "./input";
import type { Answer, Ask } from "./recipe.worker";

const same = (what: string, got: unknown, want: unknown) => {
  const [a, b] = [JSON.stringify(got), JSON.stringify(want)];
  check(a === b, a === b ? what : `${what}: ${a?.slice(0, 300)} instead of ${b?.slice(0, 300)}`);
};
const dec = new TextDecoder();

// letters of columns that touch, drawn in an order that leaves thread in sight
const L = [satin("foot", 1, -1, 9, -1, 2), satin("stem", 1, -15, 1, 0, 2)];
const T = [satin("bar", 0, -14, 10, -14, 2), satin("post", 5, 0, 5, -15, 2)];
const I = [satin("one", 1, 0, 1, -15, 2)];
const E = [satin("up", 1, 0, 1, -15, 2), satin("low", 1, -1, 8, -1, 2), run("under", [[8, -1], [1, -1]]), satin("top", 1, -14, 8, -14, 2)];
const font = (more: Record<string, DesignObject[]> = {}): FontProject => {
  const f = newFont();
  f.info = { ...f.info, name: "Esporta", font_license: "OFL" };
  for (const [ch, objects] of Object.entries({ L, T, I, E, ...more })) f.glyphs[ch] = { ...emptyGlyph(), status: "done", objects, reference: ["M 0 0 H 9 V -9 Z"] };
  return f;
};

(async () => {
  setLanguage("it");
  await wireAppEngine();
  const real = optimizerEngine();
  let calls = 0;
  const eng = new Proxy(real, { get: (o, k) => { const v = (o as unknown as Record<string | symbol, unknown>)[k]; return typeof v === "function" ? (...a: unknown[]) => { if (k === "plan") calls++; return (v as (...x: unknown[]) => unknown).apply(o, a); } : v; } }) as StradaAEngine;
  const net = (objects: DesignObject[]) => {
    const o = objects.map((x) => ({ ...x, text: { group: "g", letter: 0, glyph: "x" } }) as unknown as DesignObject);
    return groupMeasure({ ...emptyDoc(), threads: [{ id: o[0].thread, name: "", color: "#000000", brand: "", code: "" }], objects: o } as StitchDocument, o, real);
  };

  // --- q.120
  const f = font();
  const first = await fontRecipes(recipeInput(f), eng);
  same("q.120 recipes found", Object.keys(first.steps).sort().join(""), "EILT");
  const zip = await fontZip(f, wasmEngine, null, undefined, first.steps);
  if (!zip.ok) return check(false, zip.message);
  const files = new Map((await readZip(zip.bytes)).map((x: { name: string; bytes: Uint8Array }) => [x.name.split("/")[1], x.bytes]));
  const there = memStore();
  for (const [n, b] of files) await there.write(`FONT/Esporta/${n}`, b);
  const back = await readFont(there, "FONT/Esporta", wasmEngine);
  const plain = memStore();
  await saveFont(f, plain, wasmEngine);
  plain.files.delete("FONT/Esporta/font-work.nsd");
  const asDrawn = await readFont(plain, "FONT/Esporta", wasmEngine);
  let better = 0;
  for (const ch of "LTIE") {
    const [now, was] = [net(back.glyphs[ch].objects), net(asDrawn.glyphs[ch].objects)];
    same(`q.120 ${ch}: not worse than drawn`, [now.trims <= was.trims, now.jumps <= was.jumps, now.sight <= was.sight + 0.06, now.piecesLen <= was.piecesLen + 0.06], [true, true, true, true]);
    if (now.sight + now.piecesLen < was.sight + was.piecesLen - 0.5) better++;
    const columns = (o: DesignObject[]) => o.filter((x) => x.stitch.type === "satin").length;
    same(`q.120 ${ch}: every column, once`, columns(back.glyphs[ch].objects), columns(f.glyphs[ch].objects));
  }
  check(better >= 1, `q.120 less thread in sight than drawn in ${better} letters`);

  // --- q.121
  const meta = JSON.parse(dec.decode(files.get("font.json")!));
  check(!JSON.stringify(meta).includes("M 0 0 H 9") && Object.keys(meta.nova.glyphs).length === 4 && ![...files.keys()].some((n) => n.endsWith(".nsd") || n.includes("recipes")), `q.121 no outlines, no working file in the zip (${[...files.keys()]})`);

  // --- q.122
  const again = async (what: string, g: FontProject, kept: Kept, fewer: boolean) => {
    calls = 0;
    const fresh = await fontRecipes(recipeInput(g), eng);
    const all = calls;
    calls = 0;
    const quick = await fontRecipes(recipeInput(g), eng, kept);
    same(`q.122 ${what}: as computing everything again`, [quick.steps, quick.cuts], [fresh.steps, fresh.cuts]);
    check(fewer ? calls < all : calls === all, `q.122 ${what}: ${calls} plans instead of ${all}`);
  };
  const kept = JSON.parse(JSON.stringify(first.kept)) as Kept;
  await again("nothing changed", f, kept, true);
  await again("a letter changed", font({ L: [satin("foot", 1, -1, 7, -1, 2), satin("stem", 1, -15, 1, 0, 2)] }), kept, true);
  await again("a letter more", font({ H: [satin("a", 1, 0, 1, -15, 2), satin("b", 8, 0, 8, -15, 2), satin("c", 1, -7, 8, -7, 1.5)] }), kept, true);
  const kerned = font();
  kerned.info = { ...kerned.info, kerning_pairs: { "L T": 12, "T L": 9 } };
  await again("a kerning changed", kerned, kept, true);
  await again("kept with another key", f, Object.fromEntries(Object.entries(kept).map(([k, v]) => [k, { ...v, key: "x" }])), false);

  const input0 = recipeInput(f);
  const plans = async (input: typeof input0) => { calls = 0; await fontRecipes(input, eng, kept); return calls; };
  const [sameBuild, otherBuild] = [await plans(input0), await plans({ ...input0, build: `${input0.build}x` })];
  check(sameBuild < otherBuild && (await lettersToPrepare({ ...input0, build: "x" }, kept)).length === 4 && (await lettersToPrepare(input0, kept)).length === 0, `q.122 another build: everything again (${sameBuild} plans, ${otherBuild})`);
  // a sum leaves digits in the font being worked on (13.070000000000002) that the file does not write (13.07)
  const more = (by: number) => ({ ...input0, letters: input0.letters.map((l) => (l.name === "L" ? { ...l, objects: JSON.parse(JSON.stringify(l.objects), (_, v) => (typeof v === "number" ? v + by : v)) } : l)) });
  const [summed, moved] = [more(2e-14), more(0.001)];
  check(JSON.stringify(summed) !== JSON.stringify(input0), "q.122 the last digits do differ");
  same("q.122 a font opened again: only a letter that changed is computed", [await lettersToPrepare(summed, kept), await lettersToPrepare(moved, kept)], [[], ["L"]]);
  same("q.122 what was kept is not it: as nothing", [null, 3, [], { L: null }, { L: { key: "x" } }, { L: { key: "x", routes: [["a"]] } }].map(keptFrom), [{}, {}, {}, {}, {}, {}]);
  same("q.122 …and what is, is", keptFrom(kept), kept);

  // --- q.125
  let open = 0;
  let calls2: string[] = [];
  const worker = (late: (name: string) => number, bad = "") => () => {
    open++;
    let ended = false;
    const w = {
      onmessage: null as ((e: MessageEvent<Answer>) => void) | null,
      onerror: null as ((e: ErrorEvent) => void) | null,
      terminate: () => { if (!ended) open--; ended = true; },
      postMessage: (raw: unknown) => {
        const a = structuredClone(raw) as Ask;
        const say = (data: Answer) => !ended && w.onmessage?.({ data: structuredClone(data) } as MessageEvent<Answer>);
        if ("prepare" in a) {
          if (a.part === "rest") calls2.push(a.prepare);
          setTimeout(async () => say(a.prepare === bad ? { error: "broken" } : { prepared: await prepareLetter(a.input, a.prepare, real, a.part, a.known) }), late(a.prepare));
        } else {
          calls = 0;
          void fontRecipes(a.input, eng, a.kept, (progress) => say({ progress })).then((result) => say({ result }));
        }
      },
    };
    return w;
  };
  const input = recipeInput(f);
  const order = "LTIE";
  for (const [cores, late] of [[1, () => 0], [3, (n: string) => order.indexOf(n) * 15], [16, (n: string) => 45 - order.indexOf(n) * 15]] as [number, (n: string) => number][]) {
    calls2 = [];
    const bar: number[] = [];
    const got = await recipeRunner(worker(late), () => cores)(input, {}, new AbortController().signal, (x) => void bar.push(x));
    same(`q.125 ${cores} cores: the same recipes`, [got.steps, got.cuts], [first.steps, first.cuts]);
    same(`q.125 ${cores} cores: each letter once, the bar never back, all closed`, [[...calls2].sort().join(""), bar.every((x, i) => !i || x >= bar[i - 1]), bar[bar.length - 1] > 0.99, open], ["EILT", true, true, 0]);
    check(calls < 42, `q.125 ${cores} cores: part of the work is done ahead (${calls} plans left of 42)`);
  }
  // a letter with a part standing apart has no recipe: its routes are shared out, and come to the same
  const dotted = recipeInput(font({ i: [satin("body", 1, 0, 1, -8, 2), satin("arm", 1, -1, 6, -1, 2), satin("dot", 1, -14, 1, -16, 2)] }));
  const alone = await fontRecipes(dotted, real);
  check(!alone.kept.i.routes.some(([, r]) => r) && alone.kept.i.routes.length > 6, "q.125 a letter with no route without defects");
  for (const cores of [2, 4, 9]) {
    const parts: string[] = [];
    const make = worker((n) => (n === "i" ? 0 : 20));
    const seen = () => { const w = make(); return { ...w, set onmessage(f: typeof w.onmessage) { w.onmessage = f; }, get onmessage() { return w.onmessage; }, postMessage: (a: unknown) => { const ask = a as Ask; if ("prepare" in ask && ask.prepare === "i") parts.push(typeof ask.part === "string" ? ask.part : "some"); w.postMessage(a); } }; };
    const got = await recipeRunner(seen, () => cores)(dotted, {}, new AbortController().signal, () => {});
    same(`q.125 ${cores} cores: shared out, the same answer`, [got.steps, got.cuts, got.kept.i.today, new Map(got.kept.i.routes).size], [alone.steps, alone.cuts, alone.kept.i.today, alone.kept.i.routes.length]);
    same(`q.125 ${cores} cores: its parts, the rest last`, [parts[0], parts.filter((x) => x === "some").length, parts[parts.length - 1]], ["first", cores > 2 ? 12 : 0, "rest"]);
  }
  calls2 = [];
  same("q.125 nothing changed: no letter ahead", [(await recipeRunner(worker(() => 0), () => 4)(input, kept, new AbortController().signal, () => {})).steps, calls2], [first.steps, []]);
  const why = async (p: Promise<unknown>) => p.then(() => "done", (e: Error) => `${e.name}: ${e.message}`);
  const halt = new AbortController();
  setTimeout(() => halt.abort(), 10);
  same("q.125 Stop ends them all", [await why(recipeRunner(worker(() => 200), () => 4)(input, {}, halt.signal, () => {})), open], ["AbortError: stopped", 0]);
  // pressed while the kept letters are looked at (another key for each: that takes time), before any worker is open
  const older = Object.fromEntries(Object.entries(kept).map(([k, v]) => [k, { ...v, key: "x" }]));
  for (const when of ["before", "just after"]) {
    const early = new AbortController();
    if (when === "before") early.abort();
    const going = why(recipeRunner(worker(() => 0), () => 4)(input, older, early.signal, () => {}));
    early.abort();
    const got = await going;
    await new Promise((r) => setTimeout(r, 100));
    same(`q.125 Stop ${when} the start: none is left open`, [got, open], ["AbortError: stopped", 0]);
  }
  same("q.125 a worker that fails", [await why(recipeRunner(worker(() => 0, "I"), () => 4)(input, {}, new AbortController().signal, () => {})), open], ["Error: broken", 0]);

  // --- q.128: only the letters beside a letter change: what was kept gives what computing from nothing gives
  // (wide columns: with its ends on the join the way over the sewing is beyond the limit and there is no recipe, rev 3030)
  const Z = [{ ...satin("top", 1, -14, 11, -14, 4), start: [1, -14] } as DesignObject, satin("slope", 10.5, -14, 1.4, -1, 4), { ...satin("low", 1, -1, 11, -1, 4), end: [11, -1] } as DesignObject];
  const beside = (gap: number): typeof input0 => {
    const letter = (name: string, objects: DesignObject[], advance: number) => ({ name, advance: advance + gap, objects, drawn: objects });
    return { ...input0, kerning: {}, letters: [letter("Z", Z, 12), ...[..."aeiornt"].map((n) => letter(n, [run("r", [[-1, -1], [9, -14]])], 8))] };
  };
  const [apart, joined] = [await fontRecipes(beside(30), real), await fontRecipes(beside(0), real)];
  check(JSON.stringify(apart.others.Z) !== JSON.stringify(joined.others.Z) && apart.kept.Z.key === joined.kept.Z.key, "q.128 the letters beside change the way of a letter that is the same");
  for (const [what, was, now] of [["put together", apart, joined], ["taken apart", joined, apart]] as const) {
    const again = await fontRecipes(beside(now === joined ? 0 : 30), real, keptFrom(JSON.parse(JSON.stringify(was.kept))));
    same(`q.128 ${what}: as from nothing`, [again.steps, again.others, again.cuts], [now.steps, now.others, now.cuts]);
  }

  // --- q.127: stopped half way, the letters computed are kept, and the next time gives what computing at one go gives
  const part: Kept = {};
  const half = new AbortController();
  const slow = worker((n) => (n === "I" || n === "L" ? 0 : 400));
  await why(recipeRunner(slow, () => 4)(input, {}, half.signal, () => {}, (name, entry) => { part[name] = entry; if (Object.keys(part).length === 2) half.abort(); }));
  same("q.127 the letters computed before Stop", [Object.keys(part).sort().join(""), open], ["IL", 0]);
  calls2 = [];
  const on = await recipeRunner(worker(() => 0), () => 4)(input, keptFrom(JSON.parse(JSON.stringify(part))), new AbortController().signal, () => {});
  same("q.127 only the others are computed, with the same recipes", [[...calls2].sort().join(""), on.steps, on.others, on.cuts], ["ET", first.steps, first.others, first.cuts]);

  // --- q.123, q.124
  const store = memStore();
  setFontStore(() => store);
  await saveFont(f, store, wasmEngine);
  startFont(await readFont(store, "FONT/Esporta", wasmEngine), "FONT/Esporta");
  const before = new Map(store.files);
  const sews = JSON.stringify(await loadUserFont(store, "Esporta"));
  let stop = () => {};
  const seen: ProgressStep[] = [];
  let text = "";
  setProgressOpener((_title, body) => {
    text = body ?? "";
    return { close: () => {}, stopped: new Promise<void>((r) => (stop = r)), report: (s) => void seen.push(s) };
  });
  setRecipeRunner((_i, _k, signal) => new Promise((_, no) => { signal.addEventListener("abort", () => no(new DOMException("stopped", "AbortError"))); setTimeout(stop, 5); }));
  await exportZip();
  check(session().message?.text.includes("interrotta") === true && !session().busy, `q.123 Stop: said (${session().message?.text})`);
  same("q.123 …and nothing written", [...store.files.keys()].sort(), [...before.keys()].sort());
  check(text.includes("percorso di ogni lettera"), "q.123 the window says what it does");
  // stopped after a letter: only that is written, and the next export has it
  setRecipeRunner((_i, _k, signal, _p, onLetter) => new Promise((_, no) => { signal.addEventListener("abort", () => no(new DOMException("stopped", "AbortError"))); onLetter?.("L", part.L); setTimeout(stop, 5); }));
  await exportZip();
  let had: Kept = {};
  same("q.127 Stop after a letter: kept beside the font, no export written", [Object.keys(JSON.parse(dec.decode(store.files.get("FONT/Esporta/font-recipes.json")))), store.files.size], [["L"], before.size + 1]);
  setRecipeRunner(async (_i, k) => { had = k; throw new Error("no"); });
  await exportZip();
  same("q.127 …and given back the next time", had, { L: part.L });
  setRecipeRunner(async (input, k, _signal, progress) => fontRecipes(input, real, k, progress));
  await exportZip();
  const totals = seen.map((s) => s.total);
  check(totals.length > 4 && totals.every((t, i) => t >= 0 && t <= 1 && (!i || t >= totals[i - 1])) && totals[totals.length - 1] > 0.99, `q.123 the bar goes on to the end, never back (${totals.map((t) => t.toFixed(2))})`);
  same("q.124 the export only keeps what it computed", [...store.files.keys()].filter((k) => !before.has(k)), ["FONT/Esporta/font-recipes.json"]);
  same("q.124 …the font's files as they were", [...before].every(([k, v]) => dec.decode(store.files.get(k)) === dec.decode(v)), true);
  same("q.124 the lettering is the same", JSON.stringify(await loadUserFont(store, "Esporta")) === sews, true);
  // never saved: no folder to keep them in, and Stop says they are kept
  startFont(f);
  setRecipeRunner((_i, _k, signal, _p, onLetter) => new Promise((_, no) => { signal.addEventListener("abort", () => no(new DOMException("stopped", "AbortError"))); onLetter?.("T", part.I); setTimeout(stop, 5); }));
  await exportZip();
  had = {};
  setRecipeRunner(async (_i, k) => { had = k; throw new Error("no"); });
  await exportZip();
  same("q.127 a font never saved: kept too", had.T, part.I);
  // what the panel says comes after the file is written: if it can't be told, no error may say the file is not there
  same("q.129 the outcome can't be told: nothing, not an error", [await outcome(f, { steps: {}, others: {}, cuts: null as never }), (await outcome(f, first))?.letters], [null, 4]);
  let ran = false;
  setRecipeRunner(async () => { ran = true; throw new Error("no"); });
  startFont({ ...f, info: { ...f.info, font_license: "" } });
  await exportZip();
  check(!ran && session().message?.kind === "error", "q.123 no licence: said before computing");

  done("the font for Ink/Stitch (PR 5)");
})();
