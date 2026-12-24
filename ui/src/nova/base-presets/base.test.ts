// Module q: the base presets. The files are right for the standard and usable
// here, base.json is what they say, and the hoop lists made from them hold the
// same hoops as the tables they replaced.

import { check, done } from "../core/testkit";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { HOOP_GROUPS, HOOPS } from "../../lib/hoops";
import { MACHINES } from "../../lib/machines";
import { CAP_FRAMES, CAP_HOOPS } from "../hoops/capHoops";
import { presetHoops } from "../hoops/hoops";
import { contentKey } from "../preset-files/identity";
import { readPresets } from "../preset-files/read";
import { entriesFor } from "../varieties/Panel";
import { baseCarvings, baseVarieties, setVarietyList } from "../varieties/varieties";
import vEn from "../varieties/en.json";
import vIt from "../varieties/it.json";
import "../varieties/texts";
import { setLanguage } from "../core/i18n";
import type { Preset } from "../preset-files/types";
import { BASE, BASE_ID, baseHoop, listVarieties, RETIRED } from "./base";

const dir = path.resolve(process.cwd(), "src/nova/base-presets");
const schemaDir = path.resolve(process.cwd(), "../schema");
const json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const ajv = new Ajv2020({ strict: true, validateFormats: false });
ajv.addSchema(json(path.join(schemaDir, "core.schema.json")));
const valid = ajv.compile(json(path.join(schemaDir, "nsd.schema.json")));

async function run() {
  const { FILES, baseJson } = (await import(`file:///${path.join(dir, "make.mjs").replace(/\\/g, "/").replace(/^\//, "")}`)) as { FILES: string[]; baseJson(): string };
  check(readFileSync(path.join(dir, "base.json"), "utf8") === baseJson(), "base.json is made from the .nsd files (node ui/src/nova/base-presets/make.mjs)");

  for (const f of FILES) {
    const bytes = readFileSync(path.join(dir, `${f}.nsd`));
    check(!!valid(JSON.parse(new TextDecoder().decode(bytes))), `${f}.nsd is right for the standard: ${ajv.errorsText(valid.errors)}`);
    const r = readPresets(`${f}.nsd`, bytes);
    check(!r.problems.length && r.entries.length > 0 && r.entries.every((e) => e.usable && !e.findings.length), `${f}.nsd: ${r.entries.length} presets, nothing to say`);
  }

  const ids = BASE.map((p) => p.id);
  check(new Set(ids).size === ids.length && ids.every((id) => id.startsWith(BASE_ID)), `${ids.length} base presets, each with its own id`);
  const hoops = BASE.filter((p) => p.type === "hoop");
  check(hoops.length === 137 && hoops.every((p) => p.name === p.data.name), "137 hoops; the preset's name is the one a design gets");

  // the lists, as they were in the tables
  check(HOOPS.length === 84 && HOOP_GROUPS.join() === "Generic,Brother / Baby Lock,Brother PR (multi-needle),Janome / Elna,Bernina,Pfaff / Husqvarna Viking,Singer", `the hoop list: ${HOOPS.length} in ${HOOP_GROUPS.length} groups`);
  check(HOOPS.every((h) => h.name.endsWith(h.label) && h.label.length > 0), "each label is the name without its maker");
  const frames = MACHINES.flatMap((m) => m.frames.map((f) => ({ m, f })));
  check(presetHoops().length === HOOPS.length + frames.length, `the hoops to choose: ${presetHoops().length}`);
  check(frames.every(({ m, f }) => hoops.some((p) => p.name === `${m.brand} ${f.name}` && p.data.width === f.width && p.data.height === f.height && p.data.shape === f.shape)), "every machine's frame is a base preset, with the maker's name first");
  check(CAP_FRAMES.join() === "pr-cap,pr-widecap", `the cap frames: ${CAP_FRAMES.join()}`);
  check(CAP_HOOPS.join() === "Cap 130 × 60 mm,Brother PR Cap frame 13 × 6 cm,Brother PR Wide cap frame 36 × 6 cm (10-needle)", `the cap hoops: ${CAP_HOOPS.join()}`);
  const varieties = BASE.filter((p) => p.type === "variety");
  check(varieties.length === 112 && varieties.filter((p) => p.data.carve !== undefined).length === 5 && varieties.filter((p) => p.data.type === "satin").length === 37, "107 varieties, 37 of them for the satin, and 5 carvings");
  const seen = (what: (p: Preset) => string) => new Set(varieties.map(what)).size;
  check(seen((p) => contentKey(p)) === 112 && seen((p) => `${p.data.type} ${p.name}`) === 112 && seen((p) => `${p.data.type} ${p.names?.en}`) === 112, "no two that sew the same, none with another's name in its list");
  check(json(path.join(dir, "varieta.nsd")).license.spdx === "GPL-3.0-or-later", "the varieties have the program's licence, said once for the file");
  check(varieties.every((p) => p.license?.spdx === "GPL-3.0-or-later") && [...RETIRED].every((id) => varieties.some((p) => p.id === `${BASE_ID}variety.${id}`)), "in the program each has it, so its copies too; those retired are still there");
  check(varieties.every((p) => p.data.carveSize === undefined), "a carving's size is not in the preset: the object keeps its own");
  // names: the program's from the catalogue, varieties and carvings alike; the person's from their file (rev 2365)
  const text = (c: Record<string, string>, p: Preset) => (p.data.carve === undefined ? c[`n.variety.${p.id.slice(`${BASE_ID}variety.`.length)}`] : c[`n.carve.${p.data.carve}`]);
  for (const p of varieties) {
    const [it, en] = [text(vIt, p), text(vEn, p)];
    const same = p.data.carve === undefined ? p.name === it && p.names?.en === en : p.name === `Carving ${it.toLowerCase()}` && p.names?.en === `${en} carving`;
    check(!!it && !!en && same, `${p.id}: named in the catalogue, and the file says the same (${it}, ${en})`);
  }
  setVarietyList([...baseVarieties().map((v) => ({ ...v, name: { it: "x", en: "x" } })), { id: "mia", name: { it: "La mia", en: "Mine" }, type: "satin", values: {}, user: true }]);
  setLanguage("en");
  check(entriesFor("satin", "en").map((e) => e.name).join() === [vEn["n.normal"], ...baseVarieties().filter((v) => v.type === "satin").map((v) => (vEn as Record<string, string>)[`n.variety.${v.id}`]), "Mine"].join(), "in the list: the program's name from the catalogue, the person's from their file");
  setLanguage("it");
  check(entriesFor("satin", "it").map((e) => e.name).join() === [vIt["n.normal"], ...baseVarieties().filter((v) => v.type === "satin").map((v) => (vIt as Record<string, string>)[`n.variety.${v.id}`]), "La mia"].join(), "the same in Italian");
  setVarietyList([]);

  // a stitch this program does not know: skipped and said, never a tatami
  const odd = (id: string, data: Record<string, unknown>) => ({ end: id, preset: { type: "variety", id: `${BASE_ID}variety.${id}`, rev: 1, name: id, data } as Preset });
  const strange = [odd("a", { type: "cross", lengthPattern: [3] }), odd("b", { lengthPattern: [3] }), odd("c", { type: "toString", offsetPattern: [0] }), odd("d", { type: "cross", carve: "waves" }), odd("e", { type: "satin", carve: "waves" })];
  const said: string[] = [];
  const warn = console.warn;
  console.warn = (m: string) => void said.push(m);
  const [vs, cs] = [baseVarieties([...strange, ...listVarieties]), baseCarvings([...strange, ...listVarieties])];
  const once = said.splice(0).length;
  const clean = baseVarieties().length === 107 && baseCarvings().length === 5 && !said.length;
  console.warn = warn;
  check(vs.length === 107 && cs.length === 5 && !vs.some((v) => strange.some((s) => s.end === v.id)), "a preset of another stitch is skipped, the rest is there");
  check(once === 2 * strange.length && clean, `each is said (${once} warnings), and nothing for the program's own`);

  // the engine's tests still read the JSON files of the first seven: until they move, the two say the same
  const lib = path.resolve(process.cwd(), "src/nova/varieties/library");
  const inLib = baseVarieties().filter((v) => existsSync(path.join(lib, `${v.id}.json`)));
  check(inLib.length === 7 && readdirSync(lib).filter((f) => f.endsWith(".json")).length === 7, "seven files there, all of the program's");
  for (const v of inLib) check(JSON.stringify(json(path.join(lib, `${v.id}.json`))) === JSON.stringify(v), `library/${v.id}.json, read by the engine's tests, says the same`);
  let error = "";
  try {
    baseHoop("nope");
  } catch (e) {
    error = (e as Error).message;
  }
  check(error.includes("nope"), "a preset that is not there is an error, not an empty hoop");
}
run().then(() => done("module q, the base presets"), (e) => {
  console.error(e);
  process.exit(1);
});
