// Module q: the base presets. The files are right for the standard and usable
// here, base.json is what they say, and the hoop lists made from them hold the
// same hoops as the tables they replaced.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { HOOP_GROUPS, HOOPS } from "../../lib/hoops";
import { MACHINES } from "../../lib/machines";
import { CAP_FRAMES, CAP_HOOPS } from "../hoops/capHoops";
import { presetHoops } from "../hoops/hoops";
import { readPresets } from "../preset-files/read";
import { baseVarieties } from "../varieties/varieties";
import { BASE, BASE_ID, baseHoop } from "./base";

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
  check(varieties.length === 12 && varieties.filter((p) => p.data.carve !== undefined).length === 5, "7 varieties and 5 carvings");
  check(varieties.every((p) => p.data.carveSize === undefined), "a carving's size is not in the preset: the object keeps its own");
  // the engine's tests still read the JSON files: until they move, the two say the same
  const lib = path.resolve(process.cwd(), "src/nova/varieties/library");
  for (const v of baseVarieties()) check(JSON.stringify(json(path.join(lib, `${v.id}.json`))) === JSON.stringify(v), `library/${v.id}.json, read by the engine's tests, says the same`);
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
