// Module q: the program's thread charts as presets. What the program loads is,
// colour by colour, what it loaded from the .gpl files before (tabelle-prima.json:
// how many colours and the SHA-256 of [name, code, colour, brand] of each, taken
// with the engine's reader before the conversion); every file is right, says whose
// it is, and is what scripts/chart-nsd.mjs writes.

import { check, done } from "../core/testkit";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { loadChart, loadChartIndex } from "../../lib/threads";
import { setLanguage } from "../core/i18n";
import { BASE_ID } from "../base-presets/base";
import { checkPreset } from "../preset-files/check";
import { NotADesignError, refuseOther } from "../preset-files/notice";
import { readPresets } from "../preset-files/read";
import type { Data, Preset } from "../preset-files/types";
import before from "./tabelle-prima.json";

const pub = path.resolve(process.cwd(), "public");
const dir = path.join(pub, "palettes");
const json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const asked: string[] = [];
globalThis.fetch = (async (url: string) => {
  asked.push(url);
  const f = path.join(pub, url);
  return existsSync(f) ? new Response(readFileSync(f)) : new Response("", { status: 404 });
}) as typeof fetch;

type Chart = { id: string; name: string; brand: string; source: string; count: number; download?: string };
type Colour = { rgb: number[]; name: string; code: string };

async function run() {
  setLanguage("it");
  const index = json(path.join(dir, "index.json")) as { sources: Record<string, { url: string }>; charts: Chart[] };
  const ours = index.charts.filter((c) => !c.download);
  const old = before as unknown as Record<string, [number, string]>;
  check(ours.length === 78 && Object.keys(old).sort().join() === ours.map((c) => c.id).sort().join(), "78 charts, the same as before");

  // ---- the colours, as the program loads them
  await loadChartIndex();
  check(asked.join() === "/palettes/index.json", "no chart is loaded until someone looks at it");
  const other: string[] = [];
  let colours = 0;
  for (const c of ours) {
    const list = await loadChart(c.id);
    colours += list.length;
    const hash = createHash("sha256").update(JSON.stringify(list.map((e) => [e.name, e.code, e.color, e.brand]))).digest("hex");
    if (list.length !== old[c.id][0] || list.length !== c.count || hash !== old[c.id][1] || !list.every((e) => e.lab.every(Number.isFinite))) other.push(c.id);
  }
  check(!other.length && colours === 21061, `name, code, colour and brand of ${colours} colours, as before (${other.length} charts differ) ${other.slice(0, 3).join(" ")}`);
  check(asked.length === 1 + ours.length, "one file a chart");
  await loadChart("Non-ce").then(
    () => check(false, "a chart that is not there"),
    (e: Error) => check(/404/.test(e.message), "a chart that is not there: an error, as before"),
  );

  // ---- the files
  const files = [...readdirSync(dir), ...readdirSync(path.join(dir, "madeira"))].filter((f) => f !== "index.json" && f !== "madeira");
  check(files.length === 78 && files.every((f) => f.endsWith(".nsd")), "nothing else among the charts");
  const presets: Preset[] = [];
  const script = path.resolve(process.cwd(), "scripts/chart-nsd.mjs").replace(/\\/g, "/").replace(/^\//, "");
  const { chartNsd, gplColours } = (await import(`file:///${script}`)) as { chartNsd(c: Chart, url: string, l: Colour[]): string; gplColours(t: string): Colour[] };
  const version = /("app":\{[^}]*"version":)"[^"]*"/;
  for (const c of ours) {
    const bytes = readFileSync(path.join(dir, `${c.id}.nsd`));
    const r = readPresets(c.id, bytes);
    const p = r.entries[0]?.preset;
    presets.push(p);
    const right = r.entries.length === 1 && !r.problems.length && !r.entries[0].findings.length && p.type === "threadChart" && p.name === c.name && p.data.brand === c.brand;
    const list = (p.data.threads as { name: string; color: string; code?: string }[]).map((x) => ({ name: x.name, code: x.code ?? "", rgb: [1, 3, 5].map((i) => parseInt(x.color.slice(i, i + 2), 16)) }));
    const same = chartNsd(c, index.sources[c.source].url, list).replace(version, "$1") === new TextDecoder().decode(bytes).replace(version, "$1");
    if (!right || !same) check(false, `${c.id}.nsd: ${right ? "not what chart-nsd.mjs writes" : "not right"}`);
  }
  check(new Set(presets.map((p) => p.id)).size === 78 && presets.every((p) => p.id.startsWith(`${BASE_ID}threads.`)), "78 base presets, each with its own id");
  check(ours.every((c, i) => (c.source === "inkstitch" ? presets[i].license?.spdx === "GPL-3.0-or-later" && !!presets[i].author : /no licence stated/.test(presets[i].license?.text ?? "")) && presets[i].origin === index.sources[c.source].url), "each says its licence and where it comes from");
  const gpl = "GIMP Palette\r\nName: X\r\nColumns: 4\r\n# RGB\r\n  1   2   3\t\t Dark Red 0012\r\n255 0 9 Ecru Ecru\r\n9 9 9 7\r\n300 0 0 No 1\r\n";
  check(JSON.stringify(gplColours(gpl).map((x) => [x.rgb.join(), x.name, x.code])) === JSON.stringify([["1,2,3", "Dark Red", "0012"], ["255,0,9", "Ecru Ecru", ""], ["9,9,9", "7", ""]]), "the script reads a .gpl as the engine does");

  // ---- the type
  const chart = (data: Data) => checkPreset({ type: "threadChart", id: "x", rev: 1, name: "X", data }).map((f) => `${f.level} ${f.code} ${f.field}`).join();
  const one = { name: "Red", color: "#C00000" };
  check(chart({ brand: "B", series: "S", threads: [{ ...one, code: "0012", lab: [1, 2, 3] }, one] }) === "", "a chart with everything: right");
  check(chart({ threads: [] }) === "error missing brand,error empty threads", "no maker, no colours: refused");
  const wrong: unknown[] = [{ name: "", color: "#c00000" }, { name: "R", color: "red" }, { name: "R" }, { ...one, code: 12 }, { ...one, code: "" }, { ...one, lab: [1, 2] }, null];
  check(wrong.every((x) => chart({ brand: "B", threads: [one, x] }) === "error wrong threads"), "a wrong colour: refused");
  check(chart({ brand: "B", threads: [one], weight: 40 }) === "warning leftOut weight", "a field of later: said, not used");
  try {
    refuseOther("fili.nsd", json(path.join(dir, "DMC.nsd")));
    check(false, "a chart opened as a design");
  } catch (e) {
    check(e instanceof NotADesignError && e.message.includes("(filati)"), `opened as a design, it says what it is: ${(e as Error).message}`);
  }

  // ---- the standard: the schema here follows effepol/nsd-format, where the type is on its way (contract rev 2394)
  const schemaDir = path.resolve(process.cwd(), "../schema");
  const schema = json(path.join(schemaDir, "nsd.schema.json"));
  if (schema.$defs.ThreadChartData) {
    const ajv = new Ajv2020({ strict: true, validateFormats: false });
    ajv.addSchema(json(path.join(schemaDir, "core.schema.json")));
    const valid = ajv.compile(schema);
    check(ours.every((c) => valid(json(path.join(dir, `${c.id}.nsd`)))), "every file is right for the standard");
  } else console.log("note: the schema does not have threadChart yet: the files are checked by checkPreset only");
}

run().then(() => done("thread charts"));
