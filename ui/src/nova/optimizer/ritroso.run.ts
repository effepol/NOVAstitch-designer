// Module r: the bench's designs sewn «a ritroso» (lettersOnEngine), for module b's measure.
// node scripts/r-ritroso.mjs <bench folder> <out folder> [along | corti=<mm>] [names…]
// Writes <out>/<name>.json = { before, after }, each { objects, plan } in the form of the bench's
// oggettiDaDoc and the engine's plan; prints the measured numbers and the jumps between letters.
import "../core/testkit";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import type { StitchDocument } from "../../types";
import { planOf } from "../font-creator/fontkit";
import { readProject } from "../format/read";
import { lettersOnEngine, overLines, overSplit } from "./lettersOnEngine";
import { benchNumbers, measurePlan } from "./planMeasure";

const argv = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv.slice(2);
const [IN, OUT, ...rest] = argv;
// mode: "along" (variant B) or "corti=<mm>" (lines over sewn columns allowed up to <mm>)
const along = rest[0] === "along";
const short = /^corti=([\d.]+)$/.exec(rest[0] ?? "");
const shortOver = short ? Number(short[1]) : undefined;
const names = along || short ? rest.slice(1) : rest;
const dump = (doc: StitchDocument) => {
  const p = planOf(doc);
  return {
    objects: doc.objects.map((o) => ({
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
for (const f of readdirSync(IN)
  .filter((x) => x.endsWith(".nsd"))
  .sort()) {
  const name = f.replace(/\.nsd$/, "");
  if (names.length && !names.some((n) => name.includes(n))) continue;
  const doc = readProject(f, readFileSync(`${IN}/${f}`)).doc;
  const t = performance.now();
  const o = lettersOnEngine(doc, planOf, { along, shortOver });
  const after = o?.doc ?? doc;
  const p0 = planOf(doc);
  const p1 = planOf(after);
  const s = overSplit(after.objects, p1);
  console.log(
    name,
    o
      ? `${o.tries} piani, ${((performance.now() - t) / 1000).toFixed(0)} s`
      : "non è una scritta di lettere satin: invariato",
    JSON.stringify(benchNumbers(measurePlan(doc.objects, p0))),
    "→",
    JSON.stringify(benchNumbers(measurePlan(after.objects, p1))),
    `a vista: lungo l'ultimo punto del satin ${s.along.toFixed(1)}, sopra attraversando ${s.across.toFixed(1)}, sul tessuto nudo ${s.bare.toFixed(1)}`,
  );
  console.log(
    "  linee sopra colonne già cucite (mm, dalla più lunga):",
    overLines(measurePlan(after.objects, p1))
      .map((l) => l.length)
      .sort((a, b) => b - a)
      .map((v) => v.toFixed(2))
      .join(" "),
  );
  if (o)
    console.log(
      "  salti fra lettere (E→S, mm):",
      o.jumps.map((j) => j.length.toFixed(1)).join(" "),
    );
  writeFileSync(
    `${OUT}/${name}.json`,
    JSON.stringify({ before: dump(doc), after: dump(after) }),
  );
}
