// Module p, B7 (rev 2432): what entered claude/r-motore on 23/12, as the model sees it through the bridge.
// Varieties by family and name (module q's window, #542): list_varieties gives each one's family, finds by
// family and by words of a name (either language, accents and capitals aside); read_design says an object's
// family; one of the person's own varieties from the Variety Creator is given as the window gives it, one Undo
// step. Short pieces (#540): read_warnings says which check gave a warning; a piece shorter than the machine's
// minimum stitch is «0.short». Presets opened as a file (#533): no tool installs them; import_svg says so.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch, rectPath } from "../../lib/geometry";
import type { DesignObject, PlanData, StitchDocument, StitchParams } from "../../types";
import { install as installCore } from "../core/install";
import { setLanguage } from "../core/i18n";
import type { Preset } from "../preset-files/types";
import type { PresetStore } from "../preset-files/folder";
import { followMine, myPresets } from "../preset-creator/mine";
import { presetFolder, setPresetStore } from "../preset-creator/store";
import { install as installCreator } from "../variety-creator/install";
import { installVarieties } from "../varieties/install";
import { baseVarieties, setVarietyList, varietyById, varietyPatch } from "../varieties/varieties";
import { runCommand } from "../core/commands";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";
import { readWarnings, type PlanSource } from "./tools/plan";
import tools from "./strumenti.json";

const object = (id: string, stitch: object, w = 20): DesignObject => ({ id, name: id, thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [rectPath(10, 10, w, w)], stitch: stitch as StitchParams });
const fill = () => ({ ...defaultStitch("fill"), method: "tatami" });
const variety = (n: number, name: string, data: object, more = {}): Preset => ({ type: "variety", id: `3f0c2a4e-0000-4000-8000-${String(n).padStart(12, "0")}`, rev: 1, name, data: data as Preset["data"], ...more });

async function main() {
  setLanguage("it");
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
  installCore();
  installVarieties();
  installCreator();
  installTools();
  setVarietyList(baseVarieties());
  await followMine();
  await (await presetFolder()).installAll([
    { preset: variety(1, "Ventaglio", { type: "fill", offsetPattern: [0, 0.25, 0.5] }, { names: { en: "Fans" }, family: "animal" }) },
    { preset: variety(2, "Senza famiglia", { type: "fill", offsetPattern: [0, 0.1] }, { family: "com.example.boh" }) },
  ]);
  check(myPresets("variety").length === 2, "two varieties of the person's, from the Variety Creator");

  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);
  const S = () => useStore.getState();
  S().setDoc({ ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [object("a", fill()), object("s", defaultStitch("satin"))] } as StitchDocument, { history: false });
  S().set({ past: [], future: [], selection: [] });

  // --- the list, with families
  // with no filter only the families and the counts (B10); each kind asked on its own gives them all
  const all: Record<string, any> = { ...result(await call("list_varieties", { kind: "tatami" }))!, satin: result(await call("list_varieties", { kind: "satin" }))!.satin };
  const ids = (l: any[]) => l.map((v) => v.id);
  check(all.families.length === 11 && all.families[0].id === "plain" && all.families[0].name === "Lisci", "list_varieties: the eleven families, id and name");
  check(all.tatami.find((v: any) => v.id === "normale")?.family === "plain" && all.tatami.find((v: any) => v.id === "carve:diamonds")?.family === "geometric", "  the program's and the carvings have their family");
  const sq = all.tatami.find((v: any) => v.id === "preset:3f0c2a4e-0000-4000-8000-000000000001");
  check(sq?.family === "animal" && sq.user === true && sq.name === "Ventaglio", "  a Variety Creator one: id «preset:…», its family, user");
  check(all.tatami.find((v: any) => v.name === "Senza famiglia")?.family === null, "  an unknown family: null (only among all)");
  check(!ids(all.satin).some((id: string) => id.startsWith("carve:") || id.startsWith("preset:")), "  satin: no carvings, not the tatami presets");

  const geo = result(await call("list_varieties", { family: "geometric", kind: "tatami" }))!;
  check(geo.tatami.length > 0 && geo.tatami.every((v: any) => v.family === "geometric") && geo.satin === undefined, "by family and kind: only those");
  const found = result(await call("list_varieties", { search: "fans" }))!;
  check(ids(found.tatami).join() === "preset:3f0c2a4e-0000-4000-8000-000000000001" && found.satin.length === 0, "by name, in the other language: «fans» finds «Ventaglio»");
  const accent = result(await call("list_varieties", { search: "VENTAGLIÒ", family: "animal" }))!;
  check(accent.tatami.length === 1, "  capitals and accents do not count, with the family too");
  check(refused(await call("list_varieties", { family: "pesci" }), "bad_argument", "family"), "a family that does not exist: refused");

  // --- giving the person's variety, reading it back
  let r = await call("set_variety", { ids: ["a"], variety: "preset:3f0c2a4e-0000-4000-8000-000000000001" });
  const st = S().doc.objects[0].stitch as unknown as Record<string, unknown>;
  check(r.ok && JSON.stringify(st.offsetPattern) === "[0,0.25,0.5]" && S().past.length === 1, "set_variety with a «preset:…»: the variety's fields, one Undo step");
  check(result(r)!.objects[0].variety === "preset:3f0c2a4e-0000-4000-8000-000000000001" && result(r)!.objects[0].family === "animal", "  the answer says it and its family");
  const design = result(await call("read_design"))!;
  const a = design.objects.find((o: any) => o.id === "a");
  check(a.variety.variety === "preset:3f0c2a4e-0000-4000-8000-000000000001" && a.variety.family === "animal", "read_design: the object's variety and family");
  check(design.objects.find((o: any) => o.id === "s").variety.family === "plain", "  «Normale» on a satin: plain");
  check(refused(await call("set_variety", { ids: ["a"], variety: "preset:3f0c2a4e-0000-4000-8000-000000000001", random: true }), "bad_argument", "variety"), "a «preset:…» with «Casuale»: refused");
  check(refused(await call("set_variety", { ids: ["s"], variety: "preset:3f0c2a4e-0000-4000-8000-000000000001" }), "unknown_variety", "variety"), "a tatami preset on a satin: refused");
  check(S().past.length === 1, "  the refusals changed nothing");
  S().undo();
  check((S().doc.objects[0].stitch as unknown as Record<string, unknown>).offsetPattern === undefined || JSON.stringify((S().doc.objects[0].stitch as any).offsetPattern) !== "[0,0.25,0.5]", "Undo: the variety goes");

  // --- B11 (rev after #565): the answer with no filter, the warnings, a variety no longer offered
  const bare = result(await call("list_varieties"))!;
  const counted = bare.families.reduce((n: number, f: any) => n + f.tatami + f.satin, 0);
  check(bare.count.tatami + bare.count.satin > 100 && bare.families.every((f: any) => typeof f.tatami === "number" && typeof f.satin === "number"), `no filter: the families with how many varieties each kind has (${bare.count.tatami} tatami, ${bare.count.satin} satin)`);
  check(counted <= bare.count.tatami + bare.count.satin && counted > 0, "  the families' counts are of the varieties listed");
  check(ids(bare.tatami).join() === ["normale", ...ids(all.tatami).filter((id: string) => all.tatami.find((v: any) => v.id === id).user)].join() && ids(bare.satin).join() === "normale", "  and only «Normale» and the user's own, no program's variety, no carving");
  check(typeof bare.message === "string" && /family, search o kind/.test(bare.message), "  the message says to ask with family, search or kind");
  check(JSON.stringify(bare).length < JSON.stringify(all).length / 4, `  much shorter than the full list (${JSON.stringify(bare).length} against ${JSON.stringify(all).length} characters)`);
  const warned = all.tatami.find((v: any) => typeof v.warning === "string" && v.warning.length > 0 && !v.user);
  check(!!warned, `with a filter: a variety with its warning (${warned?.id}: ${warned?.warning})`);
  check(!all.tatami.some((v: any) => v.id === "multicolonna"), "  a variety the program no longer offers is not listed (multicolonna)");
  r = await call("set_variety", { ids: ["a"], variety: warned.id });
  check(r.ok && result(r)!.objects[0].warning === warned.warning, "set_variety: the answer says the variety's warning");
  check(result(await call("read_design"))!.objects.find((o: any) => o.id === "a").variety.warning === warned.warning, "read_design: the object's variety's warning");
  const steps = S().past.length;
  check(refused(await call("set_variety", { ids: ["a"], variety: "multicolonna" }), "retired", "variety") && S().past.length === steps, "set_variety with a variety no longer offered: refused «retired», nothing changed");
  // an object that has it already (an old design) keeps it, as in the window
  runCommand("n.variety.set", { ids: ["a"], patch: varietyPatch("tatami", varietyById("multicolonna")!) });
  check(result(await call("read_design"))!.objects.find((o: any) => o.id === "a").variety.variety === "multicolonna", "  an object that has it already (an old design): read_design says it");
  r = await call("set_variety", { ids: ["a"], variety: "multicolonna" });
  check(r.ok && result(r)!.changed === false && result(r)!.objects[0].variety === "multicolonna", "  on it, given again: not refused, nothing to change");
  S().undo();
  S().undo();


  // --- short pieces
  S().setDoc({ ...S().doc, objects: [object("a", fill()), object("tiny", defaultStitch("running"), 0.1)] }, { history: false });
  const plan = { coords: new Float32Array(), flags: new Uint8Array(), objects: new Uint32Array(), threads: S().doc.threads, stats: { stitches: 0, jumps: 0, trims: 0, colorChanges: 0, stops: 0, width: 0, height: 0, threadM: 0, bobbinM: 0, seconds: 0, threadPerColorM: [], stitchesPerColor: [] } } as unknown as PlanData;
  const src: PlanSource = { doc: () => S().doc, planOf: () => plan, current: () => ({ plan, planning: false, error: null }) };
  const w = (await readWarnings({}, src)).warnings as any[];
  const short = w.filter((x) => x.check === "0.short");
  check(short.length === 1 && short[0].object === "tiny" && /Font Creator/.test(short[0].detail), "read_warnings: the piece shorter than the minimum stitch, check 0.short, with what to do");
  check(w.every((x) => typeof x.check === "string" && x.check.length > 0), "  every warning says its check");

  // --- the descriptions the model reads
  const desc = (name: string) => (tools.tools as { name: string; description: string }[]).find((x) => x.name === name)!.description;
  check(/0\.short/.test(desc("read_warnings")) && /Font Creator/.test(desc("read_warnings")) && /ask first/.test(desc("read_warnings")), "read_warnings' description: 0.short, ask first, the Font Creator");
  check(/family/.test(desc("list_varieties")) && /search/.test(desc("list_varieties")) && /preset:/.test(desc("list_varieties")), "list_varieties' description: family, search, the person's");
  check(/notice/.test(desc("save_as_new")) && /notice/.test(desc("export_design")) && /tell the user/.test(desc("export_design")), "save_as_new and export_design: notice, said to the user");
  check(/left button draws a cut/.test(desc("split_and_direct")) && /right button draws a direction/.test(desc("split_and_direct")) && /first click its line to choose it/.test(desc("split_and_direct")), "split_and_direct: the left and the right button by hand, an end moved after choosing its line (#576)");
  check(/Catalogo delle varietà \(PDF\)/.test(desc("list_varieties")) && /warning/.test(desc("list_varieties")) && /retired/.test(desc("set_variety")), "list_varieties: the PDF catalogue and the warnings; set_variety: retired");
  check(/Installa preset/.test(desc("import_svg")) && /cannot install/.test(desc("import_svg")), "import_svg's description: presets are opened as a file by the user");

  done("assistente/novita");
}
void main();
