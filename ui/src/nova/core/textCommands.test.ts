// Letterings as named commands (module 0 for module p, the human decision-maker 06/12): 0.text.add and 0.text.set,
// one undo step each, run with runCommandAsync (the letters are made first); refusals leave the design and
// the undo steps as they were; the values a lettering has leave no step; a lettering changed while its
// letters were made is refused. Then availableFonts: bundled, downloads (usable once installed), the user's.
// The letters come from a test generator (one square per letter): the engine's worker is not in Node; the
// program uses generateText, the panel's.

import { check, done } from "./testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { BUNDLED_OUTLINE, DEFAULT_FONT, type FontEntry, type LoadedFont } from "../../lib/fonts";
import type { TextNova, TextSpec } from "../../lib/text";
import type { DesignObject, StitchDocument } from "../../types";
import { CommandError, getCommand, runCommand, runCommandAsync } from "./commands";
import { blankObject, shapeToolObject } from "./filumObjects";
import { setLanguage } from "./i18n";
import { availableFonts, installTextCommands, type TextDeps } from "./textCommands";
import { registerTextPass, runTextPasses } from "./textPasses";
import { letteringPass, lettersOf, setManual } from "../font-creator/lettering";
import { laidLettering } from "../font-creator/letteringFixture";

setLanguage("it");
const S = () => useStore.getState();
const json = (d: StitchDocument) => JSON.stringify(d);

// the test's fonts: one colour, two colours, an outline font; anything else does not open
const FONTS: Record<string, unknown> = {
  [DEFAULT_FONT]: { kind: "embroidery", name: "Amitaclo", colors: ["#000000"] },
  "emb:due": { kind: "embroidery", name: "Due", colors: ["#ff0000", "#00ff00"] },
  "ttf:/fonts/Nunito-Variable.ttf": { kind: "outline", key: "ttf:/fonts/Nunito-Variable.ttf" },
};
const made: TextSpec[] = [];
let n = 0;
const deps: TextDeps = {
  async font(key) {
    await new Promise((r) => setTimeout(r, 1));
    if (!FONTS[key]) throw new Error(`no font ${key}`);
    return FONTS[key] as LoadedFont;
  },
  async generate(spec) {
    made.push(spec);
    await new Promise((r) => setTimeout(r, 1));
    // "§": a letter no font has
    if (spec.content.includes("§")) return [];
    const d = emptyDoc();
    return [...spec.content.replace(/\s/g, "")].map((c, i) => {
      const x = spec.anchor[0] + i * spec.size + (spec.letterSpacing ?? 0) * i;
      const path = shapeToolObject("rect", { x, y: spec.anchor[1] - spec.size, w: spec.size * 0.8, h: spec.size }, { kind: "rect", radius: 0, sides: 4, inner: 0.5 }).path;
      const o = blankObject(d, [path], defaultStitch("fill"), c, spec.palette?.[i % spec.palette.length] ?? spec.thread, `L${n++}`);
      return { ...o, text: { ...spec } } as DesignObject;
    });
  },
};

const off = installTextCommands(deps);
check(!!getCommand("0.text.add") && !!getCommand("0.text.set"), "0.text.add and 0.text.set are registered");

function start(): StitchDocument {
  const d = emptyDoc();
  return { ...d, threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }, { id: "t2", name: "Verde", color: "#00ff00", brand: "", code: "" }] };
}
function reset(doc: StitchDocument = start()) {
  S().setDoc(doc, { history: false });
  S().set({ past: [], future: [], selection: [] });
  return S().doc;
}
async function refused(label: string, id: string, params: unknown, code: string, field?: string, reason?: string) {
  const d0 = S().doc;
  const steps = S().past.length;
  let e: unknown = null;
  try {
    await runCommandAsync(id, params);
  } catch (x) {
    e = x;
  }
  const ok = e instanceof CommandError && e.code === code && (field === undefined || e.field === field) && (reason === undefined || e.message === reason);
  check(ok, `${label}: refused (${e instanceof CommandError ? `${e.code} ${e.field} «${e.message}»` : String(e)})`);
  check(S().doc === d0 && S().past.length === steps, `${label}: the design and the undo steps as they were`);
}
const letters = (group: string) => S().doc.objects.filter((o) => o.text?.group === group);

void (async () => {
  // runCommand does not take a command that prepares
  reset();
  let err = "";
  try {
    runCommand("0.text.add", { text: "AB", height: 10, position: [0, 0] });
  } catch (e) {
    err = (e as Error).message;
  }
  check(/runCommandAsync/.test(err) && S().past.length === 0, "runCommand refuses a command that prepares first, and says to use runCommandAsync");

  // 1 0.text.add
  await runCommandAsync("0.text.add", { text: "AB C", font: DEFAULT_FONT, height: 12, position: [50, 40] });
  const g = S().doc.objects[0]?.text?.group ?? "";
  const spec = S().doc.objects[0]?.text;
  check(S().past.length === 1 && letters(g).length === 3 && S().doc.objects.length === 3, "1 0.text.add: a lettering of three letters, one undo step");
  check(!!spec && spec.content === "AB C" && spec.size === 12 && spec.font === DEFAULT_FONT && spec.anchor[0] === 50 && spec.anchor[1] === 40 && spec.thread === "t1" && spec.align === "center", "the text, height, position, font; the design's first thread; centred");
  check(/^txt/.test(g) && letters(g).every((o) => o.text?.group === g), "one group for its letters, «txt…» as the panel's");
  S().undo();
  check(json(S().doc) === json(start()), "one undo gives the design back");

  await runCommandAsync("0.text.add", { text: "A", height: 10, position: [0, 0], thread: "t2" });
  check(S().doc.objects[0]?.text?.font === DEFAULT_FONT && S().doc.objects[0]?.thread === "t2", "no font: the program's default; the thread asked for");

  // an empty design: a navy thread, in the same step
  reset(emptyDoc());
  await runCommandAsync("0.text.add", { text: "A", height: 10, position: [0, 0] });
  check(S().past.length === 1 && S().doc.threads.length === 1 && S().doc.threads[0].color === "#1f2a56" && S().doc.objects[0].thread === S().doc.threads[0].id, "an empty design: a navy thread for the lettering, in the same step");

  // two colours: a thread per colour, the existing colour reused
  reset();
  await runCommandAsync("0.text.add", { text: "AB", font: "emb:due", height: 10, position: [0, 0] });
  const pal = S().doc.objects[0]?.text?.palette ?? [];
  const red = S().doc.threads.find((t) => t.color === "#ff0000");
  check(pal.length === 2 && pal[1] === "t2" && !!red && pal[0] === red.id && S().doc.threads.length === 3 && S().past.length === 1, "a font of two colours: green is the design's t2, red a new thread, in the same step");

  // refusals
  reset();
  await refused("no text", "0.text.add", { text: "  ", height: 10, position: [0, 0] }, "bad_params", "text");
  await refused("too small", "0.text.add", { text: "A", height: 1, position: [0, 0] }, "out_of_range", "height", "height: 1 mm è sotto il minimo, 2 mm");
  await refused("too big", "0.text.add", { text: "A", height: 250, position: [0, 0] }, "out_of_range", "height", "height: 250 mm è sopra il massimo, 200 mm");
  await refused("no position", "0.text.add", { text: "A", height: 10 }, "bad_params", "position");
  await refused("a font that is not there", "0.text.add", { text: "A", font: "emb:nessuno", height: 10, position: [0, 0] }, "font_not_found", "font", "Il font «emb:nessuno» non c'è o non si apre");
  await refused("a thread that is not there", "0.text.add", { text: "A", height: 10, position: [0, 0], thread: "t9" }, "thread_not_found", "thread");
  await refused("no letters in the font", "0.text.add", { text: "§", height: 10, position: [0, 0] }, "no_letters", "text");

  // 2 0.text.set
  reset();
  const other = blankObject(S().doc, [shapeToolObject("rect", { x: 0, y: 100, w: 10, h: 10 }, { kind: "rect", radius: 0, sides: 4, inner: 0.5 }).path], defaultStitch("fill"), "Quadrato", "t1", "sq");
  S().setDoc({ ...S().doc, objects: [other] }, { history: false });
  await runCommandAsync("0.text.add", { text: "AB", height: 10, position: [0, 0] });
  const grp = letters(S().doc.objects.find((o) => o.text)!.text!.group)[0].text!.group;
  const ids0 = letters(grp).map((o) => o.id);
  const before = S().doc;
  S().set({ past: [] });
  await runCommandAsync("0.text.set", { group: grp, text: "ABC", height: 15, letterSpacing: 1, wordSpacing: 2, lineSpacing: 1.5 });
  const sp = letters(grp)[0]?.text;
  check(S().past.length === 1 && letters(grp).length === 3, "2 0.text.set: three letters, one undo step");
  check(!!sp && sp.content === "ABC" && sp.size === 15 && sp.letterSpacing === 1 && sp.wordSpacing === 2 && sp.lineSpacing === 1.5, "the text, height and spacings changed");
  check(ids0.every((id, i) => letters(grp)[i].id === id), "the letters keep their ids (selections and clones keep working, as in the panel)");
  check(S().doc.objects.find((o) => o.id === "sq") === before.objects.find((o) => o.id === "sq") && S().doc.objects[0].id === "sq", "the other objects as they were, in their place");
  S().undo();
  check(S().doc === before, "one undo gives the lettering back");

  await runCommandAsync("0.text.set", { group: grp, font: "emb:due" });
  check(letters(grp)[0].text!.font === "emb:due" && (letters(grp)[0].text!.palette ?? []).length === 2 && S().past.length === 1, "another font: its colours, one step");
  S().undo();

  await runCommandAsync("0.text.set", { group: grp, text: "AB", height: 10 });
  check(S().past.length === 0 && S().doc === before, "the values the lettering has: no undo step");

  await refused("no lettering", "0.text.set", { group: "txtnessuna", text: "A" }, "not_found", "group");
  await refused("nothing to change", "0.text.set", { group: grp }, "bad_params");
  await refused("a spacing out of range", "0.text.set", { group: grp, lineSpacing: 3 }, "out_of_range", "lineSpacing");
  await refused("a font that is not there", "0.text.set", { group: grp, font: "emb:nessuno" }, "font_not_found", "font");
  const lockedDoc = { ...S().doc, objects: S().doc.objects.map((o) => (o.text?.group === grp ? { ...o, locked: true } : o)) };
  reset(lockedDoc);
  await refused("a locked lettering", "0.text.set", { group: grp, text: "X" }, "locked", "group");

  // changed while the letters were made: refused, the change made meanwhile stays
  reset(before);
  const running = runCommandAsync("0.text.set", { group: grp, text: "XYZ" });
  S().commit((d) => ({ ...d, objects: d.objects.map((o) => (o.text?.group === grp ? { ...o, name: `${o.name}!` } : o)) }));
  const moved = S().doc;
  let e: unknown = null;
  try {
    await running;
  } catch (x) {
    e = x;
  }
  check(e instanceof CommandError && e.code === "changed" && S().doc === moved && S().past.length === 1, "a lettering changed while its letters were made: refused, the change made meanwhile stays");

  // 3 the fonts
  const emb: FontEntry[] = [
    { key: DEFAULT_FONT, name: "Amitaclo", kind: "embroidery", source: "bundled" },
    { key: "emb:scaricato", name: "Scaricato", kind: "embroidery", source: "download", download: "pack", installed: true },
    { key: "emb:da_scaricare", name: "Da scaricare", kind: "embroidery", source: "download", download: "pack", installed: false },
  ];
  const mine: FontEntry[] = [{ key: "user:mio", name: "Il mio font", kind: "embroidery", source: "imported" }, { key: "file:Mia.ttf", name: "Mia", kind: "outline", source: "imported" }];
  const list = await availableFonts({ embroidery: async () => emb, imported: async () => mine });
  const by = (k: string) => list.find((f) => f.key === k);
  check(by(DEFAULT_FONT)?.from === "bundled" && by(DEFAULT_FONT)?.usable === true, "3 a bundled embroidery font: usable");
  check(BUNDLED_OUTLINE.every((f) => by(f.key)?.from === "bundled" && by(f.key)?.kind === "outline"), "the bundled outline fonts");
  check(by("emb:scaricato")?.usable === true && by("emb:da_scaricare")?.usable === false && by("emb:da_scaricare")?.from === "download", "downloads: usable once installed");
  check(by("user:mio")?.from === "user" && by("file:Mia.ttf")?.from === "user", "the user's fonts: the FONT folder and the imported ones");
  const warn = console.warn;
  console.warn = () => {};
  const half = await availableFonts({ embroidery: async () => { throw new Error("offline"); }, imported: async () => mine });
  console.warn = warn;
  check(half.some((f) => f.key === "user:mio") && half.some((f) => f.key === BUNDLED_OUTLINE[0].key), "a list that cannot be read is left out, the others stay");

  off();
  check(!getCommand("0.text.add"), "the commands go with their install");
  check(made.length > 0, "the letters came from the generator");

  // 4 0.text.set gives generateText the lettering as it was (before), as the panel does (Architect, 06/12,
  //   from module p's report): module k's pass makes the starts and ends by hand follow the letters
  {
    const offPass = registerTextPass({ id: "test.rami", module: "test", pass: (spec, objs, { before }) => letteringPass(spec, objs, before as DesignObject[] | undefined).objs });
    const befores: (readonly DesignObject[] | undefined)[] = [];
    const off4 = installTextCommands({
      font: async () => FONTS[DEFAULT_FONT] as LoadedFont,
      generate: async (spec, before) => {
        befores.push(before);
        return runTextPasses(spec, laidLettering(spec.content, spec.group, spec.nova).objs, before ? { before } : {});
      },
    });
    const a = laidLettering("ciao", "g4");
    const withS = setManual({}, lettersOf(a.objs)!, 0, "start", [6, 2]) as TextNova;
    const sewn = await runTextPasses({ ...a.spec, nova: withS }, laidLettering("ciao", "g4", withS).objs, {});
    const d4 = reset({ ...start(), objects: sewn });
    await runCommandAsync("0.text.set", { group: "g4", text: "Bciao" });
    const objs4 = letters("g4");
    const m = (objs4[0]?.text?.nova as TextNova | undefined)?.manual;
    check(S().past.length === 1 && objs4[0]?.text?.content === "Bciao", "4 0.text.set «ciao» → «Bciao»: one undo step");
    check(!!m && Object.keys(m).join() === "2" && m["2"].char === "c" && objs4.every((o) => o.text?.nova === objs4[0].text?.nova), `the S by hand stays on the c (now letter 2), in every object's spec, as from the panel (${JSON.stringify(m)})`);
    check(befores.some((b) => !!b && b.length === sewn.length && b.every((o, i) => o === sewn[i])), "generateText got the lettering's objects as they were (before)");
    S().undo();
    check(S().doc === d4, "one undo gives the lettering back, its S on the c of «ciao»");
    await runCommandAsync("0.text.set", { group: "g4", text: "ciao" });
    check(S().past.length === 0 && S().doc === d4, "the text it has: no undo step");
    off4();
    offPass();
  }
  done("textCommands");
})();
