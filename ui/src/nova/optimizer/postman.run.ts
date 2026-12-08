// Module r: the postman's route of module b's study translated (postman.ts), planned by the engine
// (emulated stretches until module 0's satin in stretches) and measured with the bench's measure.
// node scripts/r-postino.mjs <design.nsd> <route best-*.json> <out folder>
// Writes <out>/<name>.json = { before, after } as r-ritroso does (for module b's PNG), and
// <out>/<name>-tratti.json: the visits and passages in the format agreed with module 0.
import "../core/testkit";
import { readFileSync, writeFileSync } from "node:fs";
import type { StitchDocument } from "../../types";
import { planOf } from "../font-creator/fontkit";
import { readProject } from "../format/read";
import { overLines } from "./lettersOnEngine";
import { benchNumbers, measurePlan } from "./planMeasure";
import { asStretches, emulate, translate, type Route } from "./postman";

const [NSD, ROUTE, OUT] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv.slice(2);
const name = NSD.replace(/^.*\//, "").replace(/\.nsd$/, "");
const doc = readProject(NSD, readFileSync(NSD)).doc;
const R = JSON.parse(readFileSync(ROUTE, "utf8")) as Route;
const t = translate(doc, R);
const visits = t.steps.filter((s) => s.type === "visit");
const passages = t.steps.filter((s) => s.type === "passage");
const len = (l: [number, number][]) =>
  l
    .slice(1)
    .reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);
console.log(
  `traduzione: ${visits.length} visite, ${passages.length} passaggi, pezzi non trovati ${t.unplaced.length}`,
);
for (const why of ["hidden", "sight", "covered", "gap"] as const) {
  const ps = passages.filter((p) => p.type === "passage" && p.why === why);
  console.log(
    `  passaggi ${why}: ${ps.length}, ${ps.reduce((s, p) => s + (p.type === "passage" ? len(p.line) : 0), 0).toFixed(1)} mm`,
  );
}
let holes = 0;
let overlaps = 0;
for (const v of t.cover.values()) {
  if (v[0][0] > 1e-3) holes++;
  if (v[v.length - 1][1] < 1 - 1e-3) holes++;
  for (let i = 1; i < v.length; i++)
    if (v[i][0] > v[i - 1][1] + 1e-3) holes++;
    else if (v[i][0] < v[i - 1][1] - 1e-3) overlaps++;
}
const cols = doc.objects.filter((o) => o.stitch.type === "satin").length;
console.log(
  `  colonne ${cols}, visitate ${t.cover.size}; buchi ${holes}, sovrapposizioni ${overlaps}`,
);
const after: StitchDocument = { ...doc, objects: emulate(doc, t) };
const dump = (d: StitchDocument) => {
  const p = planOf(d);
  return {
    objects: d.objects.map((o) => ({
      id: o.id,
      type: o.stitch.type,
      group:
        o.group ?? (o.text as { group?: string } | undefined)?.group ?? null,
      text: !!o.text,
      paths: o.paths.map((sp) => ({
        closed: sp.closed,
        nodes: sp.nodes.map((n) => n.p),
      })),
    })),
    plan: {
      coords: Array.from(p.coords),
      flags: Array.from(p.flags),
      objects: Array.from(p.objects),
      stats: p.stats,
    },
  };
};
const p0 = planOf(doc);
const p1 = planOf(after);
const m1 = measurePlan(after.objects, p1);
console.log("modello (b):", JSON.stringify(R.tot));
console.log(
  "main:",
  JSON.stringify(benchNumbers(measurePlan(doc.objects, p0))),
);
console.log("piano vero (tratti emulati):", JSON.stringify(benchNumbers(m1)));
console.log(
  "  linee sopra colonne già cucite (mm):",
  overLines(m1)
    .map((l) => l.length)
    .sort((a, b) => b - a)
    .slice(0, 20)
    .map((v) => v.toFixed(2))
    .join(" "),
);
writeFileSync(
  `${OUT}/${name}.json`,
  JSON.stringify({ before: dump(doc), after: dump(after) }),
);
writeFileSync(
  `${OUT}/${name}-tratti.json`,
  JSON.stringify({ steps: t.steps, objects: asStretches(doc, t) }),
);
