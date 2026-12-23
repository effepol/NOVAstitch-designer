// NOVAstitch (module q): a thread chart of the program as a preset file, .nsd
// (NSD standard, SPEC §15, type "threadChart"). bundle-inkstitch.mjs and
// bundle-cotona.mjs write the charts of ui/public/palettes with it, one file a
// chart, so that the program loads one at a time.

import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const hex = (rgb) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");

/** The charts' credits, by the source in index.json. The licence stays the source's: converting a chart does not change it. */
const CREDITS = {
  inkstitch: (url) => ({ author: "Ink/Stitch authors", license: { spdx: "GPL-3.0-or-later" }, origin: url }),
  madeira: (url) => ({ license: { text: "Colours sampled from the maker's published colour card; no licence stated.", url }, origin: url }),
};

/** Charts changed since they are presets: their revision (the others are at 1). */
const REV = { "Simthread-Glow-In-The-Dark-15-Colors": 2, "Simthread-Polyester-63-Brother-Colors": 2 };

/** The measured colour of the two Simthread charts, the last column: "22.34,-0.6,-0.46". */
const LAB = /^-?\d+(\.\d+)?(,-?\d+(\.\d+)?){2}$/;

/**
 * The colours of an Ink/Stitch .gpl, read as the engine does (parse_gpl,
 * crates/core/src/threads.rs): the last word is the code when it has a digit.
 * After a measured colour the word before it is the code, "n/a" for none: the
 * engine takes the measure for the code.
 */
export function gplColours(text) {
  const out = [];
  for (const line of text.split("\n")) {
    const l = line.trim();
    if (!l || l.startsWith("#") || l === "GIMP Palette" || l.startsWith("Columns:") || l.startsWith("Name:")) continue;
    const [r, g, b, ...rest] = l.split(/\s+/);
    const rgb = [r, g, b].map((v) => (/^\d+$/.test(v ?? "") ? Number(v) : NaN));
    if (!rgb.every((v) => v <= 255)) continue;
    if (rest.length > 2 && LAB.test(rest.at(-1))) {
      const lab = rest.pop().split(",").map(Number);
      const code = rest.pop();
      out.push({ rgb, name: rest.join(" "), code: code === "n/a" ? "" : code, lab });
      continue;
    }
    const coded = rest.length > 1 && /[0-9]/.test(rest.at(-1));
    out.push({ rgb, name: (coded ? rest.slice(0, -1) : rest).join(" "), code: coded ? rest.at(-1) : "" });
  }
  return out;
}

/** The file of a chart: `chart` as in index.json, `url` its source's, `colours` of { rgb, name, code, lab? }. */
export function chartNsd(chart, url, colours) {
  const series = plain(chart.name).startsWith(plain(chart.brand)) ? chart.name.slice(chart.brand.length).replace(/^[\s-]+/, "") : "";
  const { id, name, brand } = { ...chart, id: `app.novastitch.designer.threads.${plain(chart.name).replace(/[^a-z0-9]+/g, "-")}` };
  const threads = colours.map((c) => ({ name: c.name, color: hex(c.rgb), ...(c.code ? { code: c.code } : {}), ...(c.lab ? { lab: c.lab } : {}) }));
  const line = (v) => JSON.stringify(v);
  return [
    "{",
    `"version": 1, "content": "presets", "name": ${line(`Preset: filati ${name}`)}, "threads": [], "objects": [],`,
    `"nova": ${line({ schemaVersion: 1, app: { name: "NOVAstitch Designer", version } })},`,
    `"presets": [{"type": "threadChart", "id": ${line(id)}, "rev": ${REV[chart.id] ?? 1}, "name": ${line(name)},`,
    ...Object.entries(CREDITS[chart.source](url)).map(([k, v]) => `${line(k)}: ${line(v)},`),
    `"data": {"brand": ${line(brand)}, ${series ? `"series": ${line(series)}, ` : ""}"threads": [`,
    threads.map(line).join(",\n"),
    "]}}]",
    "}",
    "",
  ].join("\n");
}
