// Module q: choosing a variety or a carving of the program sews what it sewed
// before the base presets. The old way is written here in full: the values as
// they were in library/*.json and in the code. Each is put on objects that are
// new, that have another variety, that have a carving, that have «Casuale»:
// the object and every stitch of the plan are compared.
// Since B7 (rev 2370) a variety turns «Casuale» off, as a carving did already:
// that is the one difference from before (varieties/casuale.test.ts).

import { check, done } from "../core/testkit";
import { defaultStitch, rectPath } from "../../lib/geometry";
import type { DesignObject } from "../../types";
import { design, planOf, thread } from "../worksheet/testkit";
import { setLanguage } from "../core/i18n";
import { carvingEntries, entriesFor } from "../varieties/Panel";
import { setSources, reloadVarieties } from "../varieties/load";
import "../varieties/texts";
import { patchObject, type VarietyKind } from "../varieties/varieties";

type Values = Record<string, unknown>;
const third = [0, 0.333333, 0.666667];
const BEFORE: { kind: VarietyKind; id: string; it: string; en: string; values: Values }[] = [
  { kind: "satin", id: "lungo-corto-satin", it: "Lungo-corto", en: "Long-short", values: { splitLengthPattern: [4, 2], splitOffsetPattern: third } },
  { kind: "tatami", id: "lungo-corto-tatami", it: "Lungo-corto", en: "Long-short", values: { lengthPattern: [4, 2], offsetPattern: third } },
  { kind: "tatami", id: "mattoni", it: "Mattoni", en: "Brickwork", values: { maxStitchLength: 4, offsetPattern: [1, 0, 1, 0, 1, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5] } },
  { kind: "tatami", id: "multicolonna", it: "Multicolonna", en: "Multi-column", values: { maxStitchLength: 2, offsetPattern: [0, 0] } },
  { kind: "tatami", id: "piatto", it: "Piatto", en: "Flat", values: { maxStitchLength: 3.5, offsetPattern: [0, 0.34, 0.66, 1, 0.33, 0.67] } },
  { kind: "tatami", id: "rotante", it: "Rotante", en: "Rotating", values: { maxStitchLength: 4, offsetPattern: [0.96, 0.84, 0.8, 0.68, 0.64, 0.52, 0.48, 0.36, 0.32, 0.19, 0.16, 0.04] } },
  { kind: "tatami", id: "zigzag", it: "Zig-zag", en: "Zigzag", values: { maxStitchLength: 4, offsetPattern: [0.85, 0.7, 0.5, 0.35, 0.15, 0, 0.15, 0.35, 0.5, 0.7, 0.85, 1] } },
  ...([["diamonds", "Rombi", "Diamonds"], ["waves", "Onde", "Waves"], ["chevrons", "Spina di pesce", "Chevrons"], ["bricks", "Mattoni", "Bricks"], ["circles", "Cerchi", "Circles"]] as const).map(([carve, it, en]) => ({ kind: "tatami" as const, id: `carve:${carve}`, it, en, values: { carve } })),
];

const base: Record<VarietyKind, DesignObject> = {
  tatami: { id: "o", name: "o", thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [rectPath(10, 10, 30, 24)], stitch: defaultStitch("fill") } as DesignObject,
  satin: { id: "o", name: "o", thread: "t1", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed: false, nodes: [{ p: [10, 30] }, { p: [50, 30] }] }], stitch: { ...defaultStitch("satin"), width: 12 } } as DesignObject,
};
const STARTS: Record<VarietyKind, [string, Values][]> = {
  tatami: [["new", {}], ["with another variety", { lengthPattern: [3, 1.5], offsetPattern: [0, 0.2] }], ["with a carving of 9 mm", { carve: "waves", carveSize: 9 }], ["with «Casuale»", { lengthRange: [2.5, 4.5], offsetRange: [0, 1], seed: 7 }]],
  satin: [["new", {}], ["with another variety", { splitLengthPattern: [3, 1.5], splitOffsetPattern: [0, 0.2] }], ["with «Casuale»", { splitLengthRange: [2.5, 4.5], splitOffsetRange: [0, 1], randomSeed: 7 }]],
};
const sorted = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));

/** The object as the program made it before: the sequences replaced, a carving instead of a variety, the size kept; «Casuale» off (B7). */
function old(o: DesignObject, kind: VarietyKind, values: Values): DesignObject {
  const st = { ...(o.stitch as unknown as Values) };
  const gone = kind === "satin" ? ["splitLengthPattern", "splitOffsetPattern", "splitLengthRange", "splitOffsetRange"] : ["lengthPattern", "offsetPattern", "carve", "lengthRange", "offsetRange"];
  for (const k of gone) delete st[k];
  Object.assign(st, values);
  if (values.carve && st.carveSize === undefined) st.carveSize = 6;
  return { ...o, stitch: st as unknown as DesignObject["stitch"] };
}
const plan = (o: DesignObject) => {
  const p = planOf(design([o], [thread("t1", "#c00000")]));
  return { n: p.flags.length, text: `${p.coords.join()}|${p.flags.join()}|${sorted(p.stats)}` };
};

async function run() {
  setSources(null);
  await reloadVarieties();
  for (const lang of ["it", "en"] as const) {
    setLanguage(lang);
    const now = [...entriesFor("satin", lang).slice(1), ...entriesFor("tatami", lang).slice(1), ...carvingEntries()].filter((e) => BEFORE.some((b) => b.id === e.id)).map((e) => `${e.id} ${e.name}`);
    const was = BEFORE.map((b) => `${b.id} ${b[lang]}`);
    check(now.join("; ") === was.join("; "), `the same entries, in the same order, in ${lang}: ${now.join("; ")}`);
  }
  // those added since (rev 2481): each sews, and not what another does
  for (const kind of ["tatami", "satin"] as const) {
    const all = [...entriesFor(kind, "it"), ...(kind === "tatami" ? carvingEntries(base[kind].stitch) : [])];
    const sewn = all.map((e) => plan(patchObject(base[kind], e.patch)));
    check(all.length === (kind === "tatami" ? 76 : 38) && sewn.every((p) => p.n > 50) && new Set(sewn.map((p) => p.text)).size === all.length, `${kind}: ${all.length} entries with «Normale», ${new Set(sewn.map((p) => p.text)).size} different plans`);
  }
  const plans = new Set<string>();
  for (const b of BEFORE)
    for (const [what, has] of STARTS[b.kind]) {
      const o = { ...base[b.kind], stitch: { ...base[b.kind].stitch, ...has } } as DesignObject;
      const e = [...entriesFor(b.kind, "it"), ...carvingEntries(o.stitch)].find((x) => x.id === b.id)!;
      const now = patchObject(o, e.patch);
      const was = old(o, b.kind, b.values);
      const [p, q] = [plan(now), plan(was)];
      if (what === "new") plans.add(p.text);
      check(sorted(now.stitch) === sorted(was.stitch) && p.text === q.text && p.n > 50, `${b.id} on an object ${what}: the same values and the same ${p.n} stitches`);
    }
  check(plans.size === BEFORE.length, `each sews its own way on a new object (${plans.size} plans)`);
}
run().then(() => done("module q, the varieties applied"), (e) => {
  console.error(e);
  process.exit(1);
});
