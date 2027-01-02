// Module q, Varietà Creator: the rows are drawn where the engine puts the
// needle points; the edits; the warnings; putting a variety on objects as the
// standard says; the work in the panel (Undo, save, leave); the texts.

import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { copyOf } from "../preset-files/identity";
import { check, done } from "../core/testkit";
import { runCommand } from "../core/commands";
import { getLanguage, setLanguage, t } from "../core/i18n";
import { defaultStitch, rectPath } from "../../lib/geometry";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, StitchParams } from "../../types";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { checkPreset, usable } from "../preset-files/check";
import type { PresetStore } from "../preset-files/folder";
import { canonical } from "../preset-files/identity";
import { nameIn, type Data, type Preset } from "../preset-files/types";
import { followMine, myPresets } from "../preset-creator/mine";
import { basePresets, checkOptions, presetFolder, setPresetStore } from "../preset-creator/store";
import { setPresetSource } from "../preset-files/copies";
import { docBytes, presetDoc } from "../preset-files/write";
import { installVarieties } from "../varieties/install";
import { VarietyFields } from "../varieties/Panel";
import { FAMILIES } from "../variety-window/families";
import { itemsFor } from "../variety-window/items";
import { isMyVariety } from "./mine";
import cIt from "../preset-creator/it.json";
import cEn from "../preset-creator/en.json";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { APPLY_COMMAND, withVariety } from "./apply";
import { snapped } from "./Grid";
import { install } from "./install";
import {
  carveOf, dataOfStitch, editRows, grooveRows, lengthsOf, lengthWay, newData, periodOf, rowPoints, shiftsOf, shiftWay,
  warningsOf, withCarve, withLengthRange, withLengths, withLengthWay, withShiftRange, withShifts, withShiftWay, wrap,
} from "./model";
import { reloadVarieties, setSources } from "../varieties/load";
import "../varieties/texts";
import { BaseList, creditsOf, VarietyCreatorPanel } from "./Panel";
import { sampleOf } from "./sample";
import { startCopy, startFromObject, startFromSelection, startNew, varietySession as s } from "./session";
import it from "./it.json";
import en from "./en.json";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
type Plan = { coords: Float32Array; flags: Uint8Array };
const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);
const preset = (data: Data, name = "Prova"): Preset => ({ type: "variety", id: "11111111-1111-4111-8111-111111111111", rev: 1, name, data });
const object = (id: string, st: unknown, more: Partial<DesignObject> = {}): DesignObject =>
  ({ id, name: id, thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [rectPath(0, 0, 20, 20)], stitch: st as StitchParams, ...more }) as DesignObject;
const design = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "t1", name: "N", color: "#000000", brand: "", code: "" }], objects });

const WIDE = 24;
/** The needle points inside each line the engine sews (mm from the line's start), in order: tatami rows top to
 *  bottom, satin stitches along the column. Not the first and last lines: they also hold the lock stitches. */
function sewnLines(data: Data): number[][] {
  const satin = data.type === "satin";
  const p = engine.exportPlan(JSON.stringify(sampleOf(data, satin ? { width: 16, height: WIDE, spacing: 1, angle: 0 } : { width: WIDE, height: 16, spacing: 1, angle: 0 })), "{}") as Plan;
  // a line is what is sewn from one edge to the other: a tatami row, a satin stitch there or back
  const lines: number[][] = [];
  let xs: number[] = [];
  let from = 0;
  for (let i = 0; i * 2 < p.coords.length; i++) {
    const along = p.coords[i * 2 + (satin ? 1 : 0)];
    const edge = along < 0.05 ? -1 : along > WIDE - 0.05 ? 1 : 0;
    if (!edge) xs.push(along);
    else {
      if (from === -edge) lines.push(xs.sort((m, n) => m - n));
      from = edge;
      xs = [];
    }
  }
  return lines.slice(1, -1).map((l) => l.filter((x) => x >= 0.6 && x <= WIDE - 0.6));
}
const near = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 0.03);

// ---- the drawing is what is sewn
for (const kind of ["fill", "satin"] as const)
  for (const [name, lengths, shifts] of [
    ["one length", [4], [0, 0.5]],
    ["a sequence", [4, 2], [0, 0.35, 0.7]],
    ["five rows", [3, 1.5, 2], [0, 0.2, 0.55, 0.1, 0.9]],
  ] as [string, number[], number[]][]) {
    const sewn = sewnLines(withShifts(withLengths({ type: kind }, lengths), shifts));
    const drawn = shifts.map((x) => rowPoints(lengths, x, WIDE).filter((v) => v >= 0.6 && v <= WIDE - 0.6));
    // where the engine's count begins depends on the place in the design; the order of the rows does not
    const fits = shifts.some((_, first) => sewn.every((r, i) => near(r, drawn[(first + i) % shifts.length])));
    check(sewn.length > 8 && fits, `the grid draws the needle points the engine sews: ${kind}, ${name} (${sewn.length} lines)`);
    if (!fits) console.log(JSON.stringify({ sewn: sewn.slice(0, 6), drawn }));
  }

// ---- edits
{
  const d = newData("fill");
  check(same(d, { type: "fill", maxStitchLength: 4, offsetPattern: [0, 0.5] }), "a new tatami: one length is its stitch length, two rows");
  check(same(newData("satin"), { type: "satin", splitLengthPattern: [4], splitOffsetPattern: [0, 0.5] }), "a new satin has the satin's fields");
  check(same(withLengths(d, [4, 2]), { type: "fill", lengthPattern: [4, 2], offsetPattern: [0, 0.5] }), "two lengths: a sequence, no stitch length beside it");
  check(same(withLengths(withLengths(d, [4, 2]), [4]), d), "back to one length");
  const r = withShiftRange(withLengthRange(d, [2, 4]), [0, 1]);
  check(same(r, { type: "fill", lengthRange: [2, 4], offsetRange: [0, 1] }), "chance takes the place of the sequences");
  check(lengthWay(r) === "random" && shiftWay(r) === "random" && lengthWay(d) === "sequence" && lengthWay({ type: "fill", offsetPattern: [0] }) === "object", "where they come from");
  check(same(withShiftWay(withLengthWay(r, "object"), "object"), { type: "fill" }), "all the object's: nothing left");
  check(!usable(checkPreset(preset({ type: "fill" }), checkOptions())), "…and that is not a variety");
  check(withLengthWay(d, "sequence") === d, "the same choice again changes nothing");
  const c = withCarve(withLengths(d, [4, 2]), "waves");
  check(same(c, { type: "fill", carve: "waves" }) && carveOf(c) === "waves" && same(withCarve(d, "waves"), { type: "fill", maxStitchLength: 4, carve: "waves" }), "a carving takes the place of the rows");
  check(same(withCarve(c, null), { type: "fill", offsetPattern: [0, 0.5] }), "and gives it back");
  for (const x of [d, newData("satin"), r, c, withLengths(newData("satin"), [4, 2])]) check(usable(checkPreset(preset(x), checkOptions())), `what the buttons make can be saved: ${Object.keys(x).join(" ")}`);

  check(same([wrap(1.25), wrap(-0.25), wrap(1), wrap(0.99999)], [0.25, 0.75, 0, 0]), "a shift past the end starts again");
  check(snapped(0.33, false) === 0.35 && snapped(0.334, true) === 0.33 && snapped(-0.05, false) === 0.95, "dragging goes by steps, finer with Shift");
  check(same(editRows([0, 0.5], 0, "add"), { rows: [0, 0.5, 0.5], at: 1 }), "a row added goes after, half a sequence on");
  check(same(editRows([0, 0.3], 1, "duplicate"), { rows: [0, 0.3, 0.3], at: 2 }), "a row twice");
  check(same(editRows([0, 0.3, 0.6], 2, "delete"), { rows: [0, 0.3], at: 1 }) && editRows([0], 0, "delete").rows.length === 1, "a row less, never none");
  check(same(editRows([0, 0.3, 0.6], 1, "up"), { rows: [0.3, 0, 0.6], at: 0 }), "a row up");
  check(same(editRows([0, 0.2, 0.4, 0.6], 0, "mirror").rows, [0, 0.2, 0.4, 0.6, 0.4, 0.2]), "there and back, the ends once");
  const full = Array.from({ length: 64 }, () => 0);
  check(editRows(full, 0, "add").rows === full && editRows(full, 0, "mirror").rows === full, "no more than 64 rows");
}

// ---- warnings
{
  const w = (lengths: number[], shifts: number[]) => warningsOf(withShifts(withLengths({ type: "fill" }, lengths), shifts)).map((x) => x.code).join();
  check(w([4], [0, 0.25, 0.5, 0.75]) === "" && w([4, 0.8], [0, 0.5]) === "short" && w([8], [0, 0.5]) === "long", "short and long stitches are said");
  check(grooveRows([4], [0]) === Infinity && w([4], [0]) === "groove", "one row over and over: a groove");
  check(grooveRows([4], [0, 0, 0, 0.5]) === 3 && w([4], [0, 0, 0, 0.5]) === "groove", "three rows in a line are a groove, two are not");
  check(grooveRows([4], [0, 0, 0.5, 0.5]) === 2, "bricks two by two are no groove");
  check(grooveRows([4], [0, 0.5, 0, 0]) === 3, "the sequence goes round: its end meets its beginning");
  check(grooveRows([2, 2], [0, 0.5]) === Infinity, "two equal lengths moved by one of them are the same row");
  const base = basePresets("variety");
  check(base.length === 0, "no base presets before the module is installed");
}

async function all() {
const off = install();
const offN = installVarieties();
setSources(null);
await reloadVarieties();


// ---- the base varieties
{
  const base = basePresets("variety");
  check(base.length === 112 && new Set(base.map((p) => p.id)).size === 112, `the 107 varieties and the 5 carvings (${base.length})`);
  const list = renderToStaticMarkup(createElement(BaseList, { presets: base, onPick: () => {} }));
  check(base.every((p) => list.includes(`>${nameIn(p, getLanguage())}<`)) && list.includes("data-q-base-search") && FAMILIES.every((f) => list.includes(`value="${f}"`)), "to copy: all of them, with the search and the families");
  const copy = copyOf(base[20], "Mia");
  check(copy.license?.spdx === "GPL-3.0-or-later" && creditsOf(copy)!.includes("GPL-3.0-or-later") && creditsOf({ ...copy, origin: undefined }) === undefined, "a copy keeps the licence, not to be changed; the person's own is free");
  const few = renderToStaticMarkup(createElement(BaseList, { presets: base.filter((p) => p.family === "stone"), onPick: () => {} }));
  check(few.includes('value="stone"') && !few.includes('value="metal"'), "only the families with something in them");
  for (const p of base) {
    check(usable(checkPreset(p, checkOptions())), `base: ${p.name}`);
    const o = object("o", { ...defaultStitch(p.data.type as "fill"), ...{} });
    check(same(dataOfStitch(withVariety(o, p.data).stitch), { ...(p.data.type === "fill" && lengthsOf(p.data) === null ? { maxStitchLength: (o.stitch as { maxStitchLength: number }).maxStitchLength } : {}), ...p.data }), `put on an object and read back: ${p.name}`);
  }
}

// ---- on objects, as SPEC §15
{
  const st = { ...defaultStitch("fill"), lengthRange: [2, 4], offsetRange: [0, 1], carve: "waves", rowSpacing: 0.33, angle: 30, seed: 7 } as unknown as StitchParams;
  const o = object("a", st, { nova: { edited: ["stitch.angle"] } } as Partial<DesignObject>);
  const data = { type: "fill", lengthPattern: [4, 2], offsetPattern: [0, 0.5] };
  const n = withVariety(o, data, { id: "x", rev: 3 });
  const ns = n.stitch as unknown as Data;
  check(ns.lengthRange === undefined && ns.offsetRange === undefined && ns.carve === undefined, "the whole group is taken away: chance and carving too");
  check(same(ns.lengthPattern, [4, 2]) && same(ns.offsetPattern, [0, 0.5]) && ns.type === "fill", "the variety's fields are written");
  check(ns.rowSpacing === 0.33 && ns.angle === 30 && ns.seed === 7 && ns.maxStitchLength === (st as unknown as Data).maxStitchLength, "the other fields stay");
  check(same([...(n.nova!.edited ?? [])].sort(), ["stitch.angle", "stitch.carve", "stitch.lengthPattern", "stitch.lengthRange", "stitch.offsetPattern", "stitch.offsetRange"]), "the fields changed are recorded, the earlier ones kept");
  check(same((n.nova as unknown as Data).varietyPreset, { id: "x", rev: 3 }), "the object says its variety");
  check((withVariety(n, { ...data, offsetPattern: [0] }).nova as unknown as Data).varietyPreset === undefined, "work not saved: no variety said, the old one taken away");
  check(withVariety(n, data, { id: "x", rev: 3 }) === n, "the same again changes nothing");
  const locked = object("b", st, { locked: true });
  const satin = object("c", defaultStitch("satin"));
  check(withVariety(locked, data) === locked && withVariety(satin, data) === satin, "a locked object and another kind of stitch stay as they are");
  check((data.lengthPattern as number[]) !== ns.lengthPattern, "the object has its own copy of the values");

  useStore.setState({ doc: design([o, locked, satin]), past: [], future: [], selection: ["a", "b", "c"] });
  runCommand(APPLY_COMMAND, { ids: ["a", "b", "c"], data, ref: { id: "x", rev: 3 } });
  const after = useStore.getState();
  check(after.past.length === 1 && after.doc.objects[1] === locked, "one Undo step");
  const doc = readProject("prova.nsd", new TextEncoder().encode(nsdText(after.doc))).doc as StitchDocument;
  check(same((doc.objects[0].nova as unknown as Data)?.varietyPreset, { id: "x", rev: 3 }), "the variety said is kept in the .nsd");
  useStore.getState().undo();
  check(useStore.getState().doc.objects[0] === o, "Undo gives the object back");
}

// ---- the work in the panel
async function work() {
  const files = new Map<string, Uint8Array>();
  const disk: PresetStore = {
    list: async () => [...files.keys()].map((name) => ({ name, isDirectory: false })),
    read: async (n) => files.get(n)!,
    write: async (n, b) => void files.set(n, b),
    rename: async (a, b) => {
      files.set(b, files.get(a)!);
      files.delete(a);
    },
    remove: async (n) => void files.delete(n),
  };
  setPresetStore(() => disk);
  const html = () => renderToStaticMarkup(createElement(VarietyCreatorPanel));
  setLanguage("it");
  await s.refresh();
  check(html().includes(it["q.v.new.fill"]) && s.get().draft === null, "it opens on «Apri»");

  startNew("fill");
  check(s.get().step === "make" && !s.dirty() && html().includes("data-q-grid"), "a new one: on to «Disegna», nothing to save yet");
  s.changeData((d) => withShifts(d, [0, 0.35]));
  s.changeData((d) => withShifts(d, [0, 0.35]));
  check(s.dirty() && s.get().past.length === 1, "a change is one step, the same again none");
  s.undo();
  check(same(shiftsOf(s.get().draft!.data), [0, 0.5]) && !s.dirty(), "Undo");
  s.redo();
  check(same(shiftsOf(s.get().draft!.data), [0, 0.35]), "Redo");

  check(!(await s.save()) && s.get().message?.kind === "error" && files.size === 0, "without a name it is not saved, and says why");
  s.go("save");
  check(html().includes('data-q-finding="error"') && /<button[^>]*disabled=""[^>]*data-q-save/.test(html()), "«Salva» shows what is missing");
  s.go("open");
  check(s.get().asking !== null && s.get().draft !== null && html().includes("alertdialog"), "back to «Apri» with changes: it asks");
  await s.answer("cancel");
  check(s.get().step === "save" && s.get().draft !== null, "Cancel: the work stays");
  s.go("open");
  await s.answer("save");
  check(s.get().draft !== null && s.get().step === "save" && s.get().asking === null, "Save that cannot be done: the work stays, on «Salva»");

  s.change((p) => ({ ...p, name: "Onda larga" }));
  check((await s.save()) && !s.dirty() && files.size === 1 && s.get().mine.length === 1, `saved (${[...files.keys()].join()})`);
  const rev = s.get().saved!.rev;
  s.changeData((d) => withLengths(d, [4, 2]));
  await s.save();
  check(s.get().saved!.rev === rev + 1 && files.size === 1 && s.get().mine.length === 1, "saved again: the same preset, its revision one more");
  // the family: another program's stays as it is when the rest is saved
  const kept = s.get().draft!;
  s.change((p) => ({ ...p, family: "com.example.boh" }));
  s.go("save");
  check(/<option[^>]*value="com\.example\.boh"[^>]*>[^<]*com\.example\.boh/.test(html()) && html().includes(t("q.w.family.stone")), "a family not known is shown as it is, beside the eleven");
  s.change((p) => ({ ...p, description: "x" }));
  await s.save();
  const inFile = () => JSON.parse(new TextDecoder().decode([...files.values()][0])).presets[0];
  check(inFile().family === "com.example.boh" && inFile().data.family === undefined && inFile().rev === rev + 2, "and it stays in the file, beside the name");
  check(copyOf(s.get().draft!, "Altra").family === "com.example.boh" && copyOf(basePresets("variety").find((p) => p.id.endsWith(".mattoni")) ?? s.get().draft!, "M").family !== undefined, "a copy keeps it");
  s.change(() => ({ ...kept, rev: s.get().draft!.rev }));
  await s.save();
  check(!("family" in inFile()), "«None»: no field in the file");
  s.go("open");
  check(s.get().draft === null && html().includes("Onda larga"), "saved: «Apri» without a question, and it is in the list");

  const cinque = basePresets("variety")[0];
  startCopy(cinque);
  check(s.get().draft!.origin === cinque.id && s.get().draft!.id !== cinque.id && s.get().draft!.name !== cinque.name && !s.dirty(), "a base variety is only copied: another id, another name");
  s.change((p) => ({ ...p, name: cinque.name }));
  check(!(await s.save()) && s.get().message?.kind === "error", "a base name is not taken");
  s.go("open");
  await s.answer("discard");
  check(s.get().draft === null && s.get().mine.length === 1, "Don't save: given up");

  // files from anywhere
  const mine = s.get().mine[0];
  s.take(mine);
  check(s.get().saved?.id === mine.id && !s.dirty(), "a file with one I have: mine opens");
  s.go("open");
  s.take({ ...mine, data: newData("satin") });
  check(s.get().draft!.id !== mine.id && s.get().saved === null, "the same id with other values: a copy, mine is not replaced");
  s.go("open");
  s.take({ ...cinque, data: newData("fill") });
  check(s.get().draft!.id !== cinque.id, "one that says it is a base variety: a copy");
  s.go("open");

  useStore.setState({ doc: design([]), selection: [] });
  startFromSelection();
  check(s.get().message?.kind === "error" && s.get().draft === null, "nothing selected with a variety: it says so");
  const st = { ...defaultStitch("fill"), lengthPattern: [4, 2], lengthRange: [2, 3], offsetPattern: [0, 0.5] };
  useStore.setState({ doc: design([object("a", st)]), selection: ["a"] });
  startFromSelection();
  check(same(s.get().draft?.data, { type: "fill", lengthRange: [2, 3], offsetPattern: [0, 0.5] }), "from an object: what the engine sews (chance wins over the sequence)");
  s.go("open");

  await s.remove(mine.id);
  check(files.size === 0 && s.get().mine.length === 0, "deleted");
  check(useStore.getState().doc.objects.length === 1 && useStore.getState().past.length === 0, "the design is never changed by the work on a preset");

  // every step in both languages, with every key
  for (const lang of ["it", "en"] as const) {
    setLanguage(lang);
    for (const kind of ["fill", "satin"] as const) {
      startNew(kind);
      const steps = (["make", "try", "save"] as const).map((x) => (s.go(x), html()));
      s.changeData((d) => withShiftWay(withLengthWay(d, "random"), "random"));
      s.go("make");
      steps.push(html());
      if (kind === "fill") {
        s.changeData((d) => withCarve(d, "waves"));
        steps.push(html());
      }
      check(steps.every((h) => !/>[^<]*\b[qn]\.[a-z]+\.[^<]*</.test(h)), `every text is there: ${lang}, ${kind}`);
      s.go("open");
      if (s.get().asking) await s.answer("discard");
    }
  }
  for (const [a, b] of [[it, en], [cIt, cEn]]) check(same(Object.keys(a).sort(), Object.keys(b).sort()) && [a, b].every((c) => Object.values(c).every((x) => x.trim() !== "")), "the same keys in Italian and English");
  // ---- the person's varieties in the object's «Varietà» list
  setLanguage("it");
  const stop = await followMine();
  const own: Preset = { type: "variety", id: "22222222-2222-4222-8222-222222222222", rev: 3, name: "Da lista", data: { type: "fill", lengthPattern: [5, 1], offsetPattern: [0, 0.4] } };
  await (await presetFolder()).install(own);
  const app = () => useStore.getState();
  app().setDoc(design([object("l", { ...defaultStitch("fill"), lengthRange: [2, 4] }), object("m", defaultStitch("satin"))]), { history: false });
  const fields = (id: string) => renderToStaticMarkup(createElement(VarietyFields, { o: app().doc.objects.find((o) => o.id === id)!, targets: [id], up: () => {}, live: () => {}, begin: () => {} }));
  const offered = (id: string) => itemsFor(app().doc.objects.find((o) => o.id === id)!, "it").map((i) => i.name);
  check(offered("l").includes("Da lista") && !offered("m").includes("Da lista") && fields("m").includes(it["q.v.create"]), "in the list of its own kind of stitch, with «Create variety»");
  runCommand(APPLY_COMMAND, { ids: ["l"], data: own.data, ref: { id: own.id, rev: 3 } });
  const l = () => app().doc.objects[0];
  check(isMyVariety(l()) && fields("l").includes(">Da lista</b>") && !("lengthRange" in l().stitch) && !fields("l").includes("non in libreria"), "applied: recognised, chance off");
  const offSource = setPresetSource(() => myPresets(), () => false);
  check((JSON.parse(nsdText(app().doc)) as { presets: Preset[] }).presets.map((p) => p.name).join() === "Da lista", "the design carries it");
  offSource();
  runCommand("n.variety.set", { ids: ["l"], patch: { lengthPattern: undefined, offsetPattern: undefined } });
  check(!(l().nova as { varietyPreset?: unknown }).varietyPreset && !isMyVariety(l()), "«Normale» takes its record away");
  // a stitch this program does not know: said in the folder, never offered as a tatami
  const folder = await presetFolder();
  files.set("strano.nsd", docBytes(presetDoc([{ ...own, id: "33333333-3333-4333-8333-333333333333", name: "Strano", data: { type: "cross", lengthPattern: [3] } }])));
  await folder.reload();
  check(folder.entries().some((e) => e.preset.name === "Strano" && !e.usable && e.findings.length > 0) && !myPresets().some((p) => p.name === "Strano") && !offered("l").includes("Strano"), "a variety of an unknown stitch is said and not offered");
  files.delete("strano.nsd");
  await folder.reload();
  startFromObject(object("n", { ...defaultStitch("fill"), ...{ lengthPattern: [3, 2] } }));
  check(same(s.get().draft!.data.lengthPattern, [3, 2]), "«Create variety» begins with the object's");
  s.go("open");
  stop();
  check(periodOf([4, 2]) === 6, "the sequence is as long as its lengths together");
  offN();
  off();
  check(basePresets().length === 0, "taken out of the program, it leaves nothing");
}
await work();
}
all().then(() => done("q.variety"), (e) => {
  console.error(e);
  process.exit(1);
});
