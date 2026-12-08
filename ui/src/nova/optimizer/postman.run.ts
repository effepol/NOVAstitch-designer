// Module r: the postman's route of module b's study translated (postman.ts), planned by the engine
// (emulated stretches until module 0's satin in stretches) and measured with the bench's measure.
// node scripts/r-postino.mjs <design.nsd> <route best-*.json> <out folder>
// Writes <out>/<name>.json = { before, after } as r-ritroso does (for module b's PNG), and
// <out>/<name>-tratti.json: the visits and passages in the format agreed with module 0.
import "../core/testkit";
import { readFileSync, writeFileSync } from "node:fs";
import type { DesignObject, StitchDocument } from "../../types";
import { planOf } from "../font-creator/fontkit";
import { readProject } from "../format/read";
import { overLines } from "./lettersOnEngine";
import { benchNumbers, measurePlan } from "./planMeasure";
import { asStretches, emulate, translate, type Route, type Visit } from "./postman";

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
// the engine today ends a satin on whichever rail its stitches give: the visits that end on the other rail than
// their exit are sewn again with the rails swapped (only the emulation; module 0 reads span.exit)
const vis = t.steps.filter((s): s is Visit => s.type === "visit");
const miss = (objs: DesignObject[], p: ReturnType<typeof planOf>) => {
  const lastAt = new Map<number, number>();
  for (let i = 0; i < p.flags.length; i++)
    if (!(p.flags[i] & (31 | 64 | 128))) lastAt.set(p.objects[i], i);
  const out = new Map<Visit, number>();
  let nv = 0;
  objs.forEach((o, k) => {
    if (!/-v\d+$/.test(o.id)) return;
    const v = vis[nv++];
    const i = lastAt.get(k);
    if (!v?.exit || i === undefined) return;
    // the satin is widened past its rails (pull compensation): what counts is which rail end the last stitch is nearest
    const q: [number, number] = [p.coords[2 * i], p.coords[2 * i + 1]];
    const ends = o.paths.flatMap((sp) => [sp.nodes[0].p, sp.nodes[sp.nodes.length - 1].p]);
    const near = ends.reduce((b, e) => (Math.hypot(e[0] - q[0], e[1] - q[1]) < Math.hypot(b[0] - q[0], b[1] - q[1]) ? e : b));
    out.set(v, Math.hypot(near[0] - v.exit[0], near[1] - v.exit[1]));
  });
  return out;
};
const first = emulate(doc, t);
const m0 = miss(first, planOf({ ...doc, objects: first }));
const swap = new Set([...m0].filter(([, x]) => x > 0.05).map(([v]) => v));
const second = emulate(doc, t, swap);
const m2 = miss(second, planOf({ ...doc, objects: second }));
for (const v of [...swap]) if ((m2.get(v) ?? 0) >= (m0.get(v) ?? 0)) swap.delete(v);
const after: StitchDocument = { ...doc, objects: emulate(doc, t, swap) };
const m3 = [...miss(after.objects, planOf(after)).values()];
console.log(
  `  visite con uscita ${m3.length}: rotaie scambiate ${swap.size}; finite sulla rotaia sbagliata ${m3.filter((x) => x > 0.05).length} (prima ${[...m0.values()].filter((x) => x > 0.05).length})`,
);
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
