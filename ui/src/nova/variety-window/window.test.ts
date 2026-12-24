// Module q: the varieties window: what an object is offered, that a choice does
// what the old list did, the families and the search, the favourites and last
// used, and the try on the object, which never touches the design.

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { listVarieties } from "../base-presets/base";
import { check, done } from "../core/testkit";
import { runCommand } from "../core/commands";
import { setLanguage, t } from "../core/i18n";
import { defaultStitch, rectPath } from "../../lib/geometry";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, PlanData, StitchDocument, StitchParams } from "../../types";
import { checkPreset } from "../preset-files/check";
import { contentKey } from "../preset-files/identity";
import type { Preset } from "../preset-files/types";
import { followMine, myPresets } from "../preset-creator/mine";
import { presetFolder, setPresetStore } from "../preset-creator/store";
import type { PresetStore } from "../preset-files/folder";
import { install as installCreator } from "../variety-creator/install";
import { APPLY_COMMAND } from "../variety-creator/apply";
import { carvingEntries, entriesFor, SET_COMMAND } from "../varieties/entries";
import { installVarieties } from "../varieties/install";
import { reloadVarieties, setSources } from "../varieties/load";
import { baseVarieties, setVarietyList, varietyById } from "../varieties/varieties";
import { VarietyChoice } from "./Choice";
import { baseFamily, FAMILIES, familyOf } from "./families";
import { choose, familiesIn, inUse, itemsFor, offered, onShelf, search, tried } from "./items";
import { WARNINGS, warningOf } from "./warnings";
import { filesNow, keptNow, QUICK, quick, readKept, toggleStar, used } from "./kept";
import { pictureKey } from "./pictures";
import { createPreview } from "./preview";
import it from "./it.json";
import en from "./en.json";

const object = (id: string, stitch: object): DesignObject => ({ id, name: id, thread: "t", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [rectPath(0, 0, 20, 20)], stitch: stitch as StitchParams });
const fill = (more = {}) => ({ ...defaultStitch("fill"), method: "tatami", ...more });
const variety = (n: number, name: string, data: object, more = {}): Preset => ({ type: "variety", id: `3f0c2a4e-0000-4000-8000-${String(n).padStart(12, "0")}`, rev: 1, name, data: data as Preset["data"], ...more });
const app = () => useStore.getState();
const load = (...objects: DesignObject[]) => app().setDoc({ ...emptyDoc(), objects } as StitchDocument, { history: false });
const get = (id: string) => app().doc.objects.find((o) => o.id === id)!;
const tick = () => new Promise((ok) => setTimeout(ok, 0));

async function run() {
  setLanguage("it");
  const files = new Map<string, Uint8Array>();
  const disk: PresetStore = {
    list: async () => [...files.keys()].map((name) => ({ name, isDirectory: false })),
    read: async (n) => files.get(n)!,
    write: async (n, b) => void files.set(n, b),
    rename: async (a, b) => { files.set(b, files.get(a)!); files.delete(a); },
    remove: async (n) => void files.delete(n),
  };
  setPresetStore(() => disk);
  installVarieties();
  installCreator();
  setVarietyList([...baseVarieties(), { id: "vecchia", name: { it: "Età", en: "Age" }, type: "tatami", values: { offsetPattern: [0, 0.3] }, user: true, family: "stone" }]);
  await followMine();
  const folder = await presetFolder();
  await folder.installAll([
    { preset: variety(1, "Vèntaglio", { type: "fill", offsetPattern: [0, 0.25, 0.5] }, { names: { en: "Fans" }, family: "animal" }) },
    { preset: variety(2, "Senza famiglia", { type: "fill", offsetPattern: [0, 0.1] }, { family: "com.example.boh" }) },
    { preset: variety(3, "Intreccio", { type: "satin", splitOffsetPattern: [0, 0.4] }, { family: "weave" }) },
  ]);
  check(myPresets("variety").length === 3, "three presets of the person's");

  // ---- what is offered
  const items = (o: DesignObject) => itemsFor(o, "it");
  const mine = (o: DesignObject) => items(o).filter((i) => i.mine);
  const tat = object("t", fill());
  const sat = object("s", defaultStitch("satin"));
  const expected = [...entriesFor("tatami", "it"), ...carvingEntries()].map((e) => e.id);
  check(items(tat).slice(0, expected.length).map((i) => i.key).join() === expected.join() && items(tat).length === expected.length + 2, "a fill: all the old list had, then the person's presets");
  check(items(sat).length === entriesFor("satin", "it").length + 1 && items(sat).some((i) => i.name === "Intreccio") && !items(sat).some((i) => i.name === "Vèntaglio"), "a column: only those of the satin");
  check(itemsFor(object("r", { ...defaultStitch("satin"), foam: true }), "it").length === 0, "none on foam");
  check(new Set(items(tat).map((i) => i.name)).size === items(tat).length, "no two with the same name: a carving says it is one");

  // ---- a choice does what the old list's did, field by field, on different objects
  const starts: DesignObject[] = [tat, object("c", fill({ carve: "waves", carveSize: 9 })), object("r", fill({ lengthRange: [2, 4], offsetRange: [0, 1], seed: 3 })), object("l", fill({ lengthPattern: [4, 2], maxStitchLength: 3 })), sat, object("sr", { ...defaultStitch("satin"), splitLengthRange: [2, 4], bisatin: true })];
  let same = 0;
  let all = 0;
  for (const o of starts)
    for (const i of items(o)) {
      const mine = myPresets("variety").find((p) => i.key === `preset:${p.id}`);
      const old = [...entriesFor(o.stitch.type === "fill" ? "tatami" : "satin", "it"), ...carvingEntries(o.stitch)].find((e) => e.id === i.key);
      load(o);
      const doc = app().doc;
      const shown = tried(i, [o.id])(doc);
      choose(i, [o.id]);
      const now = JSON.stringify(get(o.id));
      load(o);
      if (mine) runCommand(APPLY_COMMAND, { ids: [o.id], data: mine.data, ref: { id: mine.id, rev: mine.rev } });
      else runCommand(SET_COMMAND, { ids: [o.id], patch: old!.patch });
      all++;
      if (now === JSON.stringify(get(o.id)) && JSON.stringify(shown.objects[0].stitch) === JSON.stringify(get(o.id).stitch) && itemsFor(get(o.id), "it").find((x) => x.key === i.key)!.on) same++;
    }
  check(same === all && all > 50, `${same} of ${all}: the same object as the old list, the same shown while trying, and then in use`);

  // ---- in use
  load(tat);
  check(inUse(tat, items(tat))?.key === "normale" && inUse(object("x", fill({ offsetPattern: [0.123] })), items(object("x", fill({ offsetPattern: [0.123] })))) === null, "«Normale», and none for values of its own");
  const html = (o: DesignObject) => renderToStaticMarkup(createElement(VarietyChoice, { o, targets: [o.id] }));
  check(html(object("x", fill({ offsetPattern: [0.123] }))).includes(t("n.custom")) && html(object("x", fill({ lengthRange: [2, 4] }))).includes(`>${t("n.random")}<`) && html(tat).includes(t("q.v.create")), "the panel says own values and chance, and has «Create variety»");

  // ---- families and search
  const names = (xs: { name: string }[]) => xs.map((i) => i.name).join();
  check(FAMILIES.length === 11 && [it, en].every((c) => FAMILIES.every((f) => `q.w.family.${f}` in c)), "eleven families, with a name in both languages");
  check(["tatami", "satin"].every((k) => entriesFor(k as "tatami", "it").every((e) => e.id === "vecchia" || baseFamily(e.id))) && carvingEntries().every((e) => baseFamily(e.id)), "each of the program's varieties has one");
  check(listVarieties.every((v) => familyOf(v.preset.family)) && baseFamily("mattoni") === "geometric" && baseFamily("carve:waves") === "lines" && baseFamily("normale") === "plain" && baseFamily("vecchia") === null, "read from the program's own presets, in their field");
  check(JSON.stringify(FAMILIES) === JSON.stringify([...(JSON.parse(readFileSync("../schema/nsd.schema.json", "utf8")).$defs.Preset.properties.family.description as string).split("Known values:")[1].split(". ")[0].matchAll(/"(\w+)"/g)].map((m) => m[1])), "the families are those of the standard, in its order");
  check(familyOf("com.example.boh") === null && familyOf(3) === null, "a family not known is none");
  check(names(onShelf(mine(tat), "animal", [])) === "Vèntaglio" && onShelf(items(tat), "animal", []).length === 8 && onShelf(items(tat), "all", []).some((i) => i.name === "Senza famiglia") && names(onShelf(items(tat), "mine", [])) === "Età,Senza famiglia,Vèntaglio", "a shelf: its own; without a family only among all");
  check(names(onShelf(mine(tat), "stone", [])) === "Età", "an old .json file of the person too, by the family it says");
  check(familiesIn(mine(tat)).join() === "animal,stone" && familiesIn(mine(sat)).join() === "weave" && familiesIn(items(tat)).join() === FAMILIES.join(), "a family with nothing in it is not shown");
  check(names(search(items(tat), " VENTÀGL ")) === "Vèntaglio" && names(search(items(tat), "fans")) === "Vèntaglio" && names(search(mine(tat), "eta")) === "Età" && search(items(tat), "").length === items(tat).length && search(items(tat), "ventaglio zebra").length === 0, "the search: capitals, accents, the other language");
  check(names(search(mine(tat), "animali")) === "Vèntaglio" && names(search(mine(tat), "SKINS")) === "Vèntaglio" && names(search(items(tat), "pelli venta")) === "Vèntaglio" && search(items(tat), "animali").length === 8, "and the family's name, in both languages, with the name");
  check(search(onShelf(items(tat), "stone", []), "ventaglio").length === 0, "in a family it looks only there");
  const p = variety(9, "A", { type: "fill", offsetPattern: [0, 0.5] });
  check(contentKey(p) === contentKey({ ...p, family: "plain" } as Preset) && checkPreset({ ...p, family: "plain" }).length === 0 && (await folder.list("variety")).some((x) => x.family === "animal"), "the family does not change which variety it is, no warning, and it is kept in the file");

  // ---- warnings, and the one no longer offered
  const ends = new Set(listVarieties.map((v) => v.end));
  check(Object.keys(WARNINGS).length === 35 && Object.keys(WARNINGS).every((k) => ends.has(k)) && [it, en].every((c) => Object.values(WARNINGS).flat().every((w) => `q.w.warn.${w}` in c)), "35 warnings, each of a variety there is, in both languages");
  check(items(tat).find((i) => i.key === "vette")?.warning === `${it["q.w.warn.short"]} ${it["q.w.warn.large"]}` && !items(tat).find((i) => i.key === "sabbia")?.warning && mine(tat).every((i) => !i.warning) && warningOf("toString") === null, "said for those that have one, two when there are two; never for the person's");
  const tweed = object("w", fill(items(tat).find((i) => i.key === "tweed")!.data));
  check(html(tweed).includes("data-q-warning") && !html(tat).includes("data-q-warning"), "and in the object's properties, while it has it");
  const gone = (xs: { key: string }[]) => xs.some((i) => i.key === "multicolonna");
  const old = object("m", fill({ maxStitchLength: 2, offsetPattern: [0, 0] }));
  check(!gone(offered(items(tat), [])) && offered(items(tat), []).length === items(tat).length - 1 && gone(offered(items(tat), ["multicolonna"])), "Multicolonna is no longer offered, unless it is a favourite");
  check(inUse(old, items(old))?.name === "Multicolonna" && gone(offered(items(old), [])) && html(old).includes(">Multicolonna<"), "a design that has it: its name, and its place in the window");

  // ---- favourites and last used
  check([null, "{", "[]", '{"starred":3,"last":{"tatami":[1,"a"]}}'].every((x) => Array.isArray(readKept(x).starred) && Array.isArray(readKept(x).last.satin)) && readKept('{"last":{"tatami":[1,"a"]}}').last.tatami.join() === "a", "damaged notes: read for what they are worth");
  const keys = items(tat).map((i) => i.key);
  for (const k of [...keys, keys[0]]) used("tatami", k);
  check(keptNow().last.tatami.length === QUICK && keptNow().last.tatami[0] === keys[0] && keptNow().last.satin.length === 0, "the last used: the newest first, no repeats, each kind its own");
  for (const k of keys.slice(3, 9)) toggleStar(k);
  const row = quick(items(tat), "tatami").map((i) => i.key);
  check(row.length === QUICK && new Set(row).size === QUICK && row.slice(0, 4).join() === keys.slice(3, 7).join() && row[4] === keys[0], "the row: four favourites and the last used");
  for (const k of keys.slice(3, 9)) toggleStar(k);
  used("tatami", "preset:gone");
  check(keptNow().starred.length === 0 && !quick(items(tat), "tatami").some((i) => i.key === "preset:gone"), "one no longer there is passed over");
  check(pictureKey("tatami", { offsetPattern: [0, 0.5], carve: undefined }) === pictureKey("tatami", { offsetPattern: [0, 0.5] }) && pictureKey("tatami", { offsetPattern: [0, 0.5] }) !== pictureKey("tatami", { offsetPattern: [0, 0.4] }), "a picture is kept under what it shows");
  const carved = (carveSize: number) => pictureKey("tatami", { carve: "waves", carveSize });
  check(carved(40) === carved(8) && carved(6) !== carved(8), "a large carving is drawn smaller, so its motif shows");

  // ---- trying
  const plan = (n: string) => ({ n }) as unknown as PlanData;
  const own = plan("own");
  let doc = { ...emptyDoc(), name: "0" } as StitchDocument;
  let shown: PlanData | null = own;
  let fail = false;
  const asked: { name: string; go: () => void }[] = [];
  const pv = createPreview({
    doc: () => doc,
    shown: () => shown,
    show: (x) => void (shown = x),
    own: () => undefined,
    plan: (d) => new Promise((ok, no) => asked.push({ name: d.name, go: () => (fail ? no(new Error("prova")) : ok(plan(d.name))) })),
  });
  const to = (name: string) => (d: StitchDocument) => ({ ...d, name });
  const at = () => (shown as unknown as { n: string }).n;
  const start = doc;
  pv.show(to("a"));
  pv.show(to("b"));
  pv.show(to("c"));
  asked[0].go();
  await tick();
  asked[1].go();
  await tick();
  check(asked.map((x) => x.name).join() === "a,c" && at() === "c" && doc === start, "crossing many: one at a time, the last one wins, the design is not touched");
  pv.show((d) => d);
  await tick();
  check(shown === own, "one that changes nothing: the design's own stitches");
  pv.show(to("d"));
  pv.back();
  asked[2].go();
  await tick();
  check(shown === own, "left before it is ready: nothing is shown");
  pv.show(to("e"));
  asked[3].go();
  await tick();
  shown = plan("new");
  pv.back();
  check(at() === "new", "stitches the program made since are left there");
  shown = own;
  pv.show(to("f"));
  doc = { ...doc, name: "changed" };
  asked[4].go();
  await tick();
  check(shown === own, "the design changed meanwhile: an old try is not shown");
  pv.show(to("g"));
  asked[5].go();
  await tick();
  pv.settle(() => (doc = { ...doc, name: "g" }));
  check(at() === "g", "applied: it stays until the program has sewn it");
  shown = own;
  pv.show(to("h"));
  asked[6].go();
  await tick();
  pv.settle(() => {});
  check(shown === own, "applied where nothing changes: its own stitches");
  fail = true;
  const error = console.error;
  console.error = () => {};
  pv.show(to("i"));
  asked[7].go();
  await tick();
  console.error = error;
  fail = false;
  check(shown === own, "the engine fails: the design's own stitches");
  pv.show(to("l"));
  await tick();
  check(asked.length === 9, "and the next one is tried");

  setLanguage("en");
  check([it, en].every((c) => c["q.w.none.here"].includes(`“${c["q.w.all"]}”`)), "nothing found: the text names the button as it is written (B49)");
  // the favourites follow the person's varieties (B46)
  const file = (name: string, offsets: number[]) => JSON.stringify({ id: "sabbia", name: { it: name, en: name }, type: "tatami", values: { offsetPattern: offsets } });
  const mineDir: Record<string, string> = { "a.json": file("Mia sabbia", [0, 0.3]), "b.json": file("Altra sabbia", [0, 0.4]) };
  setSources({ list: async () => Object.keys(mineDir).map((name) => ({ name, isDirectory: false })), read: async (f) => mineDir[f.replace("varieta/", "")] });
  for (const k of [...keptNow().starred]) toggleStar(k);
  toggleStar("sabbia");
  used("tatami", "sabbia");
  await reloadVarieties();
  check(filesNow()?.["b.json"] === "mia-sabbia-2" && keptNow().starred.join() === "mia-sabbia" && keptNow().last.tatami[0] === "mia-sabbia", "the star on the person's Sabbia goes with it, and the last used");
  toggleStar("sabbia");
  toggleStar("mia-sabbia-2");
  delete mineDir["a.json"];
  await reloadVarieties();
  check(keptNow().starred.join() === "mia-sabbia,sabbia,mia-sabbia-2" && varietyById("mia-sabbia-2")?.name.it === "Altra sabbia" && !varietyById("mia-sabbia"), "only once: a star on the program's stays there; without the other file, the id is the same");
  check(readKept(JSON.stringify(keptNow())).files?.["b.json"] === "mia-sabbia-2" && [3, [], { a: 1 }].every((files) => !Object.keys(readKept(JSON.stringify({ files })).files ?? {}).length), "the ids are kept between one start and the next, damaged ones are not read");
  setSources(null);
  done("varieties window");
}
void run();
