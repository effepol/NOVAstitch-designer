// Licensing-clean build and the optional downloads (npm run test:match):
// nothing with a non-redistributable licence is bundled (the fonts: module w, B48), every download is
// described by a pinned pack, and the chart converter matches the build's.

import { corelEntries, corelTitle, gplText } from "./corelPalette.mjs";
import { PACK_IDS, type DownloadPack } from "./downloadStore";

// The UI has no Node types; the checks run in Node (bundled to CommonJS).
declare const process: { cwd(): string; exit(code: number): never };
declare function require(m: string): unknown;
const { existsSync, readdirSync, readFileSync } = require("node:fs") as {
  existsSync(p: string): boolean;
  readdirSync(p: string): string[];
  readFileSync(p: string, enc: "utf8"): string;
};
const path = require("node:path") as { resolve(...p: string[]): string; join(...p: string[]): string };
const { createHash } = require("node:crypto") as { createHash(a: string): { update(s: string): { digest(e: "hex"): string } } };

let failed = 0;
const check = (ok: boolean, msg: string) => {
  console.log((ok ? "ok   " : "FAIL ") + msg);
  if (!ok) failed++;
};

const pub = path.resolve(process.cwd(), existsSync("ui/public") ? "ui/public" : "public");
const json = <T>(p: string): T => JSON.parse(readFileSync(path.join(pub, p), "utf8")) as T;

// --- packs
const packs = PACK_IDS.map((id) => json<DownloadPack>(`downloads/${id}.json`));
for (const p of packs) {
  check(/^[0-9a-f]{40}$/.test(p.version) && p.base.includes(p.version), `${p.id}: pinned to a commit (${p.version.slice(0, 10)})`);
  check(p.base.startsWith("https://raw.githubusercontent.com/"), `${p.id}: downloads from the author's repository`);
  check(!!p.license.name && /^https:\/\//.test(p.license.url) && p.license.terms.length > 40, `${p.id}: has a licence name, link and summary`);
  check(p.items.length > 0 && p.items.every((it) => it.files.length > 0 && it.files.every(([f, n]) => !!f && n > 0)), `${p.id}: every item lists its files with sizes`);
  check(p.bytes === p.items.reduce((n, it) => n + it.files.reduce((m, f) => m + f[1], 0), 0), `${p.id}: total size matches the files`);
  check(new Set(p.items.map((i) => i.id)).size === p.items.length, `${p.id}: item ids are unique`);
}
const byId = new Map(packs.map((p) => [p.id, p]));

// --- fonts: NOVAstitch (module w, B48): the program's own font files, each with a licence that lets them be shared, and
// no font to download any more
type Row = { key: string; name: string; file: string; license: string };
const fonts = json<{ fonts: Row[] }>("nsd-fonts/index.json").fonts;
const nc = (l: string) => /\bNC\b|non.?commercial|\bND\b|no.?deriv/i.test(l);
check(fonts.length === 26 && fonts.every((f) => /SIL Open Font License|Apache License/.test(f.license) && !nc(f.license)), `the ${fonts.length} included fonts: open licences only (SIL OFL, Apache)`);
check(fonts.every((f) => existsSync(path.join(pub, "nsd-fonts", f.file))) && new Set(fonts.map((f) => f.key)).size === fonts.length, "every included font has its file, and an id of its own");
// NOVAstitch (module q, data, Architect; human decision-maker, rev 3082): and says what it is in English too
const english = JSON.parse(readFileSync(path.join(pub, "../src/nova/font-creator/included.en.json"), "utf8")) as Record<string, { name: string; description: string }>;
check(fonts.every((f) => english[f.key]?.name === f.name && english[f.key].description) && Object.keys(english).length === fonts.length, "every included font has its English description");
check(!existsSync(path.join(pub, "embroidery-fonts")) && !PACK_IDS.some((id) => /font/.test(id)) && !existsSync(path.join(pub, "downloads", "nc-fonts.json")), "no Ink/Stitch font in the app, and none to download");

// --- thread charts: Embroidery Nerds charts are listed, not bundled
type Chart = { id: string; source: string; download?: string };
const charts = json<{ charts: Chart[] }>("palettes/index.json").charts;
check(charts.filter((c) => c.source === "embroiderynerd").every((c) => c.download === "embroiderynerd-charts"), "every Embroidery Nerds chart is an optional download");
check(!existsSync(path.join(pub, "palettes", "en")) || readdirSync(path.join(pub, "palettes", "en")).length === 0, "no Embroidery Nerds chart files in the app");
const chartPack = byId.get("embroiderynerd-charts")!;
check(charts.filter((c) => c.download).every((c) => chartPack.items.some((i) => i.id === c.id)), "every downloadable chart is in the chart pack");
// NOVAstitch (module q, 2026-12-23, Architect): the lists without the chart named after a commercial program
check(chartPack.items.length === 163 && chartPack.items.every((i) => charts.some((c) => c.id === i.id && c.download === chartPack.id)), "the chart pack lists 163 charts, each in the chart index");
const leftOut = "b7238f47d017fc12"; // the chart's file name, hashed
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
check(![...charts, ...chartPack.items].some((c) => hash(c.id.replace("en/", "")).startsWith(leftOut)), "the chart named after a commercial program is in neither list");
check(charts.filter((c) => !c.download).every((c) => existsSync(path.join(pub, "palettes", `${c.id}.nsd`))), "every bundled chart has its file");

// --- chart conversion (the same code the build used for the bundled charts)
const xml = `<?xml version="1.0"?><palette guid="x" name="Madeira - Polyneon &amp; Co">
<colors><page>
<color cs="RGB" tints="1,0,0" name="1621 - Rust"/>
<color cs="RGB" tints="0.5,0.5,0.5" name="Yellow C - Yellow C"/>
<color cs="RGB" tints="0,0,1" name="Red 032 C"/>
<color cs="CMYK" tints="0,0,0,1" name="skip"/>
</page></colors></palette>`;
const t = corelTitle(xml, "x");
check(t.brand === "Madeira" && t.name === "Madeira Polyneon & Co", "chart title: brand and name");
const es = corelEntries(xml);
check(es.length === 3, "only RGB colours");
check(es[0].code === "1621" && es[0].name === "Rust" && es[0].rgb.join() === "255,0,0", "code first, then the name");
check(es[1].code === "" && es[1].name === "Yellow C", "a label without a number is a name");
check(es[2].code === "Red032C" && es[2].name === "Red 032 C", "a numbered label keeps its name, coded without spaces");
const gpl = gplText("Embroidery Nerds: Madeira Polyneon", es);
check(gpl.startsWith("GIMP Palette\nName: Embroidery Nerds: Madeira Polyneon\n") && gpl.includes("255   0   0\tRust 1621"), "GIMP palette text");

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
console.log("all passed");
