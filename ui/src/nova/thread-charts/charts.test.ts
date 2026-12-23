// Module q: the program's thread charts as presets. What the program loads is,
// colour by colour, what it loaded from the .gpl files before (tabelle-prima.json:
// how many colours and the SHA-256 of [name, code, colour, brand] of each, taken
// with the engine's reader before the conversion), but for two Simthread charts,
// whose code was the measured colour and whose name ended with the code; every file is right, says whose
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
type Colour = { rgb: number[]; name: string; code: string; lab?: number[] };

/** The two charts corrected on 23/12 (revision 2): what they give now, as in tabelle-prima.json. */
const CORRECTED: Record<string, [number, string]> = {
  "Simthread-Glow-In-The-Dark-15-Colors": [15, "9a709082a89e55d8d8d0650cb0a72e972a4cc8c90023a92c075daeddf814088e"],
  "Simthread-Polyester-63-Brother-Colors": [63, "32d5dadafcc86920d4ccd94662522889ac40c983ece02a1588aa8970e6b8493d"],
};

async function run() {
  setLanguage("it");
  const index = json(path.join(dir, "index.json")) as { sources: Record<string, { url: string }>; charts: Chart[] };
  const ours = index.charts.filter((c) => !c.download);
  const old = { ...(before as unknown as Record<string, [number, string]>), ...CORRECTED };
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
  check(!other.length && colours === 21061, `name, code, colour and brand of ${colours} colours, as before or as corrected (${other.length} charts differ) ${other.slice(0, 3).join(" ")}`);
  check(asked.length === 1 + ours.length, "one file a chart");
  const black = (await loadChart("Simthread-Polyester-63-Brother-Colors"))[0];
  check(black.name === "Black" && black.code === "900" && black.color === "#343636", "Simthread: «Black», code 900");
  const glow = await loadChart("Simthread-Glow-In-The-Dark-15-Colors");
  check(glow[0].name === "N. Yellow" && glow.every((e) => e.code === "" && !/n\/a/.test(e.name)), "Simthread that glows: names without «n/a», no code");
  const measured: string[] = [];
  for (const c of ours) if ((await loadChart(c.id)).some((e) => /,/.test(e.code) || /^n\/a$/i.test(e.code))) measured.push(c.id);
  check(!measured.length, `no chart has a measure for a code ${measured.join(" ")}`);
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
    const list = (p.data.threads as { name: string; color: string; code?: string; lab?: number[] }[]).map((x) => ({ name: x.name, code: x.code ?? "", lab: x.lab, rgb: [1, 3, 5].map((i) => parseInt(x.color.slice(i, i + 2), 16)) }));
    const same = chartNsd(c, index.sources[c.source].url, list).replace(version, "$1") === new TextDecoder().decode(bytes).replace(version, "$1");
    if (!right || !same) check(false, `${c.id}.nsd: ${right ? "not what chart-nsd.mjs writes" : "not right"}`);
  }
  check(new Set(presets.map((p) => p.id)).size === 78 && presets.every((p) => p.id.startsWith(`${BASE_ID}threads.`)), "78 base presets, each with its own id");
  check(ours.every((c, i) => (c.source === "inkstitch" ? presets[i].license?.spdx === "GPL-3.0-or-later" && !!presets[i].author : /no licence stated/.test(presets[i].license?.text ?? "")) && presets[i].origin === index.sources[c.source].url), "each says its licence and where it comes from");
  const gpl = "GIMP Palette\r\nName: X\r\nColumns: 4\r\n# RGB\r\n  1   2   3\t\t Dark Red 0012\r\n255 0 9 Ecru Ecru\r\n9 9 9 7\r\n300 0 0 No 1\r\n";
  check(JSON.stringify(gplColours(gpl).map((x) => [x.rgb.join(), x.name, x.code])) === JSON.stringify([["1,2,3", "Dark Red", "0012"], ["255,0,9", "Ecru Ecru", ""], ["9,9,9", "7", ""]]), "the script reads a .gpl as the engine does");

  check(ours.every((c, i) => presets[i].rev === (c.id in CORRECTED ? 2 : 1)), "the two charts corrected are at revision 2");
  const lab = gplColours(" 52  54  54  Dark Grey  0707  22.34,-0.6,-15.0\n1 2 3 N. Yellow n/a 88.08,-18.93,83.81\n1 2 3 Red 1,2\n");
  check(JSON.stringify(lab.map((x) => [x.name, x.code, x.lab])) === JSON.stringify([["Dark Grey", "0707", [22.34, -0.6, -15]], ["N. Yellow", "", [88.08, -18.93, 83.81]], ["Red", "1,2", null]]), "a measured colour after the code is not the code");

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

  // ---- the standard
  const schemaDir = path.resolve(process.cwd(), "../schema");
  const ajv = new Ajv2020({ strict: true, validateFormats: false });
  ajv.addSchema(json(path.join(schemaDir, "core.schema.json")));
  const valid = ajv.compile(json(path.join(schemaDir, "nsd.schema.json")));
  check(ours.every((c) => valid(json(path.join(dir, `${c.id}.nsd`)))), "every file is right for the standard");
}

run().then(() => done("thread charts"));
