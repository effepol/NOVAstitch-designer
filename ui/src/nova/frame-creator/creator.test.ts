// Module q, Frame Creator: what is inside a hoop, its rounded corners too; what
// a design gets and keeps; the person's hoops in the pickers; the panel; the
// texts. The real engine sews the designs that are checked.

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { check, done } from "../core/testkit";
import { chooseHoop, hoopGroups, hoopRefListed } from "../core/hoopChoice";
import { runCommand } from "../core/commands";
import { setLanguage } from "../core/i18n";
import { defaultStitch, rectPath } from "../../lib/geometry";
import { hoopEditor } from "../core/registry";
import { pickHoopOption } from "../../components/Bars";
import { useStore } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { installHoopsApp } from "../hoops/install";
import { baseOf } from "../base-presets/base";
import { checkPreset } from "../preset-files/check";
import type { PresetStore } from "../preset-files/folder";
import { canonical } from "../preset-files/identity";
import type { Data } from "../preset-files/types";
import { install as installPresets } from "../preset-creator/install";
import { myPresets } from "../preset-creator/mine";
import { presetFolder, setPresetStore } from "../preset-creator/store";
import { design, planOf, thread } from "../worksheet/testkit";
import { APPLY_HOOP, applyHoop } from "./apply";
import { tryHoop, triedHoop } from "./canvas";
import { installFrameCreator } from "./install";
import { cornerExportChecks, cornerIssues } from "./issues";
import { dataOfDesign, fitOf, hoopOfData, inside, kindOfData, radiusOf, sameArea, withField, type FullHoop } from "./model";
import { FrameCreatorPanel, HoopDrawing } from "./Panel";
import type { Preset } from "../preset-files/types";
import { editMyHoop, hoopSession as s, rename, startCopy, startFromDesign, startNew } from "./session";
import it from "./it.json";
import en from "./en.json";

setLanguage("it");
const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);
const box = (id: string, x: number, y: number, w: number, h: number): DesignObject =>
  ({ id, name: id, thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [rectPath(x, y, w, h)], stitch: { ...defaultStitch("fill"), pullComp: 0 } }) as DesignObject;
const doc = (...o: DesignObject[]): StitchDocument => design(o, [thread("t1", "#c00000")]);
const fit = (d: StitchDocument, h: Data) => fitOf(d, planOf(d), hoopOfData({ name: "x", ...h }));

// ---- what is inside
const r20 = hoopOfData({ name: "a", width: 100, height: 60, cornerRadius: 20 });
check(inside(r20, 50, 0) && inside(r20, 0, 30) && inside(r20, 20, 0) && !inside(r20, 1, 1) && !inside(r20, 99, 59) && !inside(r20, 101, 30), "a rounded rectangle: the sides are in, the corners out");
const k = 20 - 20 * Math.SQRT1_2;
check(inside(r20, k + 0.01, k + 0.01, 0) && !inside(r20, k - 0.01, k - 0.01, 0), "the corner is a quarter of a circle of that radius");
check(radiusOf(hoopOfData({ name: "a", width: 100, height: 60, cornerRadius: 80 })) === 30, "a radius too large counts as half the shorter side");
check(radiusOf({ name: "a", width: 9, height: 9, shape: "oval", cornerRadius: 3 }) === 0, "an ellipse has no corners");
const plain: FullHoop = { name: "a", width: 100, height: 60 };
check(inside(plain, 0, 0) && inside(plain, 100, 60) && !inside(plain, -1, 0), "without a radius, the program's own rule");

// ---- the design against the hoop, stitch by stitch
const d1 = doc(box("angolo", 0, 0, 20, 20), box("centro", 40, 25, 20, 10), box("fuori", 90, 20, 30, 10));
const f1 = fit(d1, { width: 100, height: 60, cornerRadius: 20 });
check(same(f1.out, [{ id: "angolo", name: "angolo", corner: true }, { id: "fuori", name: "fuori", corner: false }]) && f1.points > 100, `which stick out, and how: ${JSON.stringify(f1.out)}`);
check(!fit(d1, { width: 130, height: 60 }).out.length, "without the radius, in a wider hoop: all in");
const d2 = doc(box("a", 30, 30, 60, 40));
check(fit(d2, { width: 80, height: 60 }).centred && !fit(d2, { width: 50, height: 60 }).centred, "out where it is, in when centred: said; too large: not");
check(fit(doc(), { width: 80, height: 60 }).points === 0, "an empty design: no stitch looked at");
const oval = fit(doc(box("a", 0, 0, 100, 60)), { width: 100, height: 60, shape: "oval" });
check(oval.out.length === 1 && !oval.out[0].corner, "an oval: the corners of the box are out");

// ---- the data
check(same(withField({ name: "a", width: 9, height: 9, cornerRadius: 2 }, "shape", "oval"), { name: "a", width: 9, height: 9, shape: "oval" }), "an oval takes the radius away");
check(["shape:rect", "kind:flat", "cornerRadius:0", "brand:", "outer:"].every((x) => {
  const [key, v] = x.split(":");
  return !(key in withField({ name: "a", [key]: "y" }, key, key === "cornerRadius" ? 0 : key === "outer" ? undefined : v));
}), "what says nothing is not written");
const full: Data = { name: "Tondo", width: 120, height: 90, cornerRadius: 15, outer: { width: 160, height: 130 }, kind: "cap", brand: "M", code: "7" };
const put = applyHoop(d1, { data: full, ref: { id: "u1", name: "Tondo", rev: 1 } });
check(same(put.hoop, { name: "Tondo", width: 120, height: 90, cornerRadius: 15, outer: { width: 160, height: 130 } }) && put.nova?.hoopKind === "cap" && put.nova.hoopRef?.id === "u1", "what the design gets");
check(put.objects === d1.objects && applyHoop(put, { data: full, ref: { id: "u1", name: "Tondo", rev: 1 } }) === put, "the objects as they were; the same hoop again changes nothing");
const { brand: _b, code: _c, ...kept } = full;
check(same(dataOfDesign(put), kept), "and back, from the design");
const again = readProject("a.nsd", new TextEncoder().encode(nsdText(put))).doc;
check(same(again.hoop, put.hoop) && again.nova?.hoopKind === "cap", "saved and opened: the radius and the outer size are there");
check(planOf(put).coords.join() === planOf(applyHoop(d1, { data: { ...full, cornerRadius: 0 }, ref: null })).coords.join(), "the engine sews the same with the fields it does not know");
check(baseOf("hoop").every((p) => same(hoopOfData(p.data), { name: p.data.name, width: p.data.width, height: p.data.height, ...(p.data.shape ? { shape: p.data.shape } : {}) })), "a base hoop gives what it gave");

// ---- the issue
const cut = applyHoop(d1, { data: { name: "x", width: 130, height: 60, cornerRadius: 20 }, ref: null });
check(cornerIssues(cut, planOf(cut)).map((i) => i.objId).join() === "angolo" && !cornerIssues(d1, planOf(d1)).length && !cornerIssues(cut, null).length, "Issues: only what is in a cut corner; none without a radius or a plan");

// ---- the export's line: the same rule, a warning (B10)
const line = cornerExportChecks(cut, planOf(cut));
check(line.length === 1 && line[0].level === "warn" && line[0].title === it["q.f.issue.corner"] && line[0].detail.startsWith("angolo: ") && line[0].detail.includes("raggio 20 mm"), `Export: a warning with the object's name (${line[0]?.detail})`);
check(!cornerExportChecks(d1, planOf(d1)).length && !cornerExportChecks(cut, null).length, "Export: nothing to say without a radius or a plan");
const inHere = applyHoop(doc(box("centro", 40, 25, 20, 10)), { data: { name: "x", width: 130, height: 60, cornerRadius: 20 }, ref: null });
check(!cornerExportChecks(inHere, planOf(inHere)).length, "Export: nothing to say when all is inside the rounded corners");
const five = applyHoop(doc(box("a", 0, 0, 9, 9), box("b", 121, 0, 9, 9), box("c", 0, 51, 9, 9), box("d", 121, 51, 9, 9), box("e", 1, 1, 7, 7)), { data: { name: "x", width: 130, height: 60, cornerRadius: 20 }, ref: null });
check(cornerIssues(five, planOf(five)).length === 5 && cornerExportChecks(five, planOf(five))[0].detail.startsWith("a, b, c e altri 2: "), "Export: one line for many objects, the first three by name");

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

async function run() {
  setPresetStore(() => disk);
  const off = installFrameCreator();
  await installPresets();
  const prefs = new Map<string, string>();
  const app = await installHoopsApp({ read: async (f: string) => prefs.get(f) ?? null, write: async (f: string, x: string) => void prefs.set(f, x), rename: async (a: string, b: string) => void prefs.set(b, prefs.get(a)!), remove: async () => {} } as never, { show: () => {} });
  const st = () => useStore.getState();
  st().setDoc(d1, { history: false });

  // ---- the work
  startNew();
  check(s.get().step === "make" && !s.ready(), "a new hoop: to be drawn, not to be saved without a name");
  s.change((p) => rename({ ...p, data: { ...p.data, ...full } }, "Tondo mio"));
  check(s.ready() && s.get().draft!.data.name === "Tondo mio", "the name is the preset's and the hoop's");
  check(await s.save(), "saved");
  const id = s.get().saved!.id;
  check(myPresets("hoop").map((p) => p.id).join() === id && hoopGroups().find((g) => g.id === "q.hoops")!.list()[0].name === "Tondo mio", "at once in the hoop pickers");

  // ---- picked, as any hoop
  let past = st().past.length;
  pickHoopOption(`user:${id}`);
  check((st().doc.hoop as FullHoop).cornerRadius === 15 && st().doc.nova?.hoopKind === "cap" && st().doc.nova?.hoopRef?.id === id && st().past.length === past + 1, "picked from the bar: radius, kind and link, one Undo step");
  check(hoopRefListed(st().doc.nova?.hoopRef), "and shown as chosen");
  st().undo();
  check(same(st().doc.hoop, d1.hoop), "Undo gives the hoop back");
  chooseHoop({ source: "preset", id: "hoops:100 × 100 mm" }, () => check(false, "not reached"));
  check(!("cornerRadius" in st().doc.hoop) && st().doc.nova?.hoopRef === null, "another hoop after it keeps nothing of it");
  const old = await app.hoops.add({ name: "Vecchio", width: 50, height: 50, shape: "rect", kind: "flat" });
  pickHoopOption(`user:${old}`);
  check(st().doc.hoop.name === "Vecchio" && st().doc.nova?.hoopRef?.id === old, "module a's own hoops as before");

  // ---- a design carries copies of what it refers to, and only that (SPEC §15)
  const saved = () => JSON.parse(nsdText(st().doc)) as { presets?: { id: string; rev: number }[]; nova: { hoopRef: { rev?: number } | null } };
  pickHoopOption(`user:${id}`);
  const file = saved();
  check(file.presets?.map((p) => `${p.id} ${p.rev}`).join() === `${id} 1` && file.nova.hoopRef?.rev === 1, "saved with a copy of the hoop, and its revision");
  const there = readProject("b.nsd", new TextEncoder().encode(nsdText(st().doc))).doc;
  const kept2 = new Map(files);
  s.go("open");
  await s.remove(id);
  check(!myPresets().length && (JSON.parse(nsdText(there)) as { presets?: unknown[] }).presets?.length === 1, "without the preset in the folder, the design keeps its copy");
  for (const [n, b] of kept2) files.set(n, b);
  await s.refresh(true);
  check(nsdText(there) === nsdText(readProject("b.nsd", new TextEncoder().encode(nsdText(there))).doc), "opened and saved again: the same bytes");
  chooseHoop({ source: "preset", id: "hoops:100 × 100 mm" }, () => check(false, "not reached"));
  check(saved().presets === undefined, "nothing refers to it any more: no copy");
  s.go("open");
  hoopEditor()!.editHoop(id);
  check(s.get().draft?.id === id && !!s.get().saved, "«Edit hoop» on a preset opens it here");
  const variety: Preset = { type: "variety", id: "44444444-4444-4444-8444-444444444444", rev: 1, name: "Non un telaio", data: { type: "fill", lengthPattern: [4, 2], offsetPattern: [0, 0.5] } };
  await (await presetFolder()).install(variety);
  check(myPresets("variety").length === 1 && editMyHoop(variety.id) === false && s.get().draft?.id === id, "a preset that is not a hoop is not opened here");
  await (await presetFolder()).remove(variety.id);

  // ---- copies, and what is said
  startCopy(baseOf("hoop")[0]);
  const copy = s.get().draft!;
  check(copy.name === "100 × 100 mm (copia)" && copy.data.name === copy.name && copy.origin === baseOf("hoop")[0].id, "a copy of a base hoop");
  check(sameArea(copy, [])?.data.width === 100 && sameArea({ ...copy, data: { ...copy.data, cornerRadius: 5 } }, []) === null, "the same sizes as another: said; not with other corners");
  st().setDoc(put, { history: false });
  s.go("open");
  startFromDesign();
  check(s.get().draft!.name === "" && s.get().draft!.data.cornerRadius === 15 && kindOfData(s.get().draft!.data) === "cap", "from the design's hoop, name to be given");
  check(checkPreset({ ...s.get().draft!, name: "a", data: { ...s.get().draft!.data, name: "a", outer: { width: 100, height: 100 } } }).map((f) => `${f.level} ${f.code}`).join() === "warning outer", "an outer size smaller than the area is said");

  // ---- Prova: the hoop over the design, which does not change
  const before = st().doc;
  tryHoop(full);
  check(same(triedHoop(), hoopOfData(full)) && st().doc === before, "tried without touching the design");
  tryHoop(null);
  check(triedHoop() === null, "and gone after");
  past = st().past.length;
  runCommand(APPLY_HOOP, { data: { ...full, width: 200 }, ref: null });
  check(st().doc.hoop.width === 200 && st().doc.nova?.hoopRef === null && st().past.length === past + 1, "«Use in this design»: one step, no link when not saved");

  // ---- the panel and the texts
  s.go("open");
  for (const [lang, cat] of [["it", it], ["en", en]] as const) {
    setLanguage(lang);
    const html = renderToStaticMarkup(createElement(FrameCreatorPanel)) + renderToStaticMarkup(createElement(HoopDrawing, { d: full, size: 200, measures: true }));
    check(html.includes(cat["q.f.new"]) && html.includes("120 mm") && html.includes('rx="15"') && !/q\.[cf]\.[a-z]/.test(html), `the panel in ${lang}`);
  }
  check(Object.keys(it).join() === Object.keys(en).join(), "the same texts in both languages");
  app.uninstall();
  off();
}
run().then(() => done("module q, the Frame Creator"), (e) => {
  console.error(e);
  process.exit(1);
});
