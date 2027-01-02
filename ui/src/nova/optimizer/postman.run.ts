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
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import {
  asStretches,
  emulate,
  rowSnap,
  translate,
  type EngineCentre,
  type Route,
  type Visit,
} from "./postman";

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
    const ends = o.paths.flatMap((sp) => [
      sp.nodes[0].p,
      sp.nodes[sp.nodes.length - 1].p,
    ]);
    const near = ends.reduce((b, e) =>
      Math.hypot(e[0] - q[0], e[1] - q[1]) <
      Math.hypot(b[0] - q[0], b[1] - q[1])
        ? e
        : b,
    );
    out.set(v, Math.hypot(near[0] - v.exit[0], near[1] - v.exit[1]));
  });
  return out;
};
const first = emulate(doc, t);
const m0 = miss(first, planOf({ ...doc, objects: first }));
const swap = new Set([...m0].filter(([, x]) => x > 0.05).map(([v]) => v));
const second = emulate(doc, t, swap);
const m2 = miss(second, planOf({ ...doc, objects: second }));
for (const v of [...swap])
  if ((m2.get(v) ?? 0) >= (m0.get(v) ?? 0)) swap.delete(v);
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
// the visits' ends where the engine cuts, between two rows (module 0, satinCentre): only with an engine that has it
const eng = new StitchEngine() as unknown as {
  satinCentre?: (doc: string, id: string) => unknown;
};
const docJson = JSON.stringify(doc);
const snap =
  typeof eng.satinCentre === "function"
    ? rowSnap((id) => {
        const r = eng.satinCentre!(docJson, id);
        return r == null
          ? null
          : ((typeof r === "string" ? JSON.parse(r) : r) as EngineCentre);
      })
    : undefined;
const stretches = asStretches(doc, t, snap);
const plain = asStretches(doc, t);
const plainById = new Map(
  plain.map((o) => [
    o.id,
    (o as { span?: { from: number[]; to: number[] } }).span,
  ]),
);
const moved = stretches.filter((o) => {
  const a = (o as { span?: { from: number[]; to: number[] } }).span;
  const b = plainById.get(o.id);
  return (
    a &&
    b &&
    (Math.hypot(a.from[0] - b.from[0], a.from[1] - b.from[1]) > 1e-6 ||
      Math.hypot(a.to[0] - b.to[0], a.to[1] - b.to[1]) > 1e-6)
  );
}).length;
const dropped = plain.length - stretches.length;
console.log(
  snap
    ? `  visite fra due file (satinCentre del motore): ${moved} con estremi spostati, ${dropped} senza file tolte`
    : "  motore senza satinCentre: estremi delle visite come li dà il giro",
);
writeFileSync(
  `${OUT}/${name}-tratti.json`,
  JSON.stringify({ steps: t.steps, objects: stretches }),
);

// with an engine that sews visits (module 0, #337): the visits themselves planned and measured, and per column
// the cover stitches of its visits against main's whole column (equal, +1 per joint where two visits meet)
if (snap) {
  const real: StitchDocument = { ...doc, objects: stretches as DesignObject[] };
  const p2 = planOf(real);
  writeFileSync(
    `${OUT}/${name}-motore.json`,
    JSON.stringify({ after: dump(real) }),
  );
  const m2 = measurePlan(real.objects, p2);
  console.log(
    "piano vero (visite del motore):",
    JSON.stringify(benchNumbers(m2)),
  );
  console.log(
    "  linee sopra colonne già cucite (mm):",
    overLines(m2)
      .map((l) => l.length)
      .sort((a, b) => b - a)
      .slice(0, 20)
      .map((v) => v.toFixed(2))
      .join(" "),
  );
  if (
    (globalThis as { process?: { env?: Record<string, string | undefined> } })
      .process?.env?.LINES
  )
    for (const l of overLines(m2).filter((x) => x.length > 1.0)) {
      let bi = 0;
      let bd = Infinity;
      for (let i = 0; i < p2.flags.length; i++) {
        const dd = Math.hypot(
          p2.coords[2 * i] - l.at[0],
          p2.coords[2 * i + 1] - l.at[1],
        );
        if (dd < bd) [bd, bi] = [dd, i];
      }
      const around = [-3, -2, -1, 0, 1, 2]
        .map((k) => bi + k)
        .filter((i) => i >= 0 && i < p2.flags.length)
        .map(
          (i) => `${real.objects[p2.objects[i]].id.slice(-10)}:${p2.flags[i]}`,
        );
      console.log(
        `    linea ${l.length.toFixed(2)} a (${l.at.map((v) => v.toFixed(2))}): ${around.join(" ")}`,
      );
    }
  const cover = (
    objs: DesignObject[],
    p: ReturnType<typeof planOf>,
    key: (o: DesignObject) => string,
  ) => {
    const n = new Map<string, number>();
    for (let i = 0; i < p.flags.length; i++) {
      if (p.flags[i] & (31 | 64 | 128)) continue;
      const o = objs[p.objects[i]];
      if (o.stitch.type !== "satin") continue;
      n.set(key(o), (n.get(key(o)) ?? 0) + 1);
    }
    return n;
  };
  const before = cover(doc.objects, planOf(doc), (o) => o.id);
  const after = cover(
    real.objects,
    p2,
    (o) => (o as { visitOf?: string }).visitOf ?? o.id,
  );
  const visits = new Map<string, number>();
  for (const o of real.objects) {
    const v = (o as { visitOf?: string }).visitOf;
    if (v) visits.set(v, (visits.get(v) ?? 0) + 1);
  }
  const off: string[] = [];
  let empty = 0;
  for (const [id, n] of before) {
    const joints = Math.max(0, (visits.get(id) ?? 1) - 1);
    const got = after.get(id) ?? 0;
    if (got < n || got > n + joints)
      off.push(`${id} ${n}→${got} (visite ${visits.get(id) ?? 0})`);
  }
  real.objects.forEach((o, k) => {
    if (!(o as { visitOf?: string }).visitOf) return;
    let c = 0;
    for (let i = 0; i < p2.flags.length; i++)
      if (p2.objects[i] === k && !(p2.flags[i] & (31 | 64 | 128))) c++;
    if (c === 0) {
      empty++;
      const sp = (o as { span?: { from: number[]; to: number[] } }).span!;
      const id = (o as { visitOf?: string }).visitOf!;
      const r = eng.satinCentre!(docJson, id);
      const ec = (
        r == null ? null : typeof r === "string" ? JSON.parse(r) : r
      ) as EngineCentre | null;
      console.log(
        `    vuota ${o.id}: da ${sp.from.map((v) => v.toFixed(3))} a ${sp.to.map((v) => v.toFixed(3))}, colonna ${ec?.total.toFixed(2)} mm, file ${ec?.rows.map((x) => x.toFixed(2)).join(" ")}`,
      );
    }
  });
  console.log(
    `  colonne con copertura diversa da main (oltre +1 per giunta): ${off.length}; visite senza punti: ${empty}`,
  );
  for (const s of off.slice(0, 12)) console.log("   ", s);
}
