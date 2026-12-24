// Module r: straight and triple stitch lines in strada A (study rev 2058–2059, contract rev 2078, 2082).
// - pd.1 closed lines (rings, the flag's stars) over another colour's fill, 2.0 mm apart: the route goes from ring to
//   ring through their nearest vertices, every ring sewn once, no trim between them (only the colour's last one);
// - pd.2 a ring is sewn whole: its line, from where the route enters to where it leaves, covers every node of it;
// - pd.3 an open line with the user's start and end, not locked, enters the route (rev 2078 point 2): drawn first, it
//   is sewn between the two columns it lies between, whole, with no trim in the thread;
// - pd.4 the same line locked stays as drawn (its object unchanged);
// - pd.5 optimizeRuns false (in the design, nova.optimizer.optimizeRuns, or the parameter): the lines stay as before,
//   the same output as with the parameter false; absent = true;
// - pd.6 rev 2090 (prova 1a): a triple whose ends lie on two columns' end edges is not «over» them: it enters the route,
//   column → triple → column, no trim in the thread;
// - pd.7 rev 2090–2092 (prova 1b): a triple of a thread sewn after covers (rule rev 2059): the first thread's two columns,
//   28 mm apart, are joined by a passage along the triple's line, no trim between them;
// - pd.8 the option off (hiddenAlongLines false, or the parameter): along the line only up to «Cucitura dritta», so a
//   trim between the two columns again;
// - pd.9 rev 2095–2096 (prova 2b): a square of running and four columns at its corners, one thread. On: one trim, the
//   end's; the first option off: no hidden way along the square longer than «Cucitura dritta», the trims in the plan;
// - pd.10 the second option off alone: thread 1 trims between its columns (1b); the first option off turns it off too.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { FLAG } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { fillRect, satin } from "../font-creator/fontkit";
import { StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizeDesignAWith, planWith, type StradaAEngine } from "./stradaAEngine";
import { PROGRAM_SEARCH } from "./params";

const eng = new StitchEngine() as unknown as StradaAEngine;
const BLUE = { id: "b", name: "Blu", color: "#0033aa", brand: "", code: "" };
const WHITE = { id: "w", name: "Bianco", color: "#ffffff", brand: "", code: "" };
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const P = PROGRAM_SEARCH;
const run = defaultStitch("running") as DesignObject["stitch"];
const ring = (id: string, x: number, y: number, s: number): DesignObject =>
  ({ id, name: id, thread: "w", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: run,
     paths: [{ closed: true, nodes: [{ p: [x, y] }, { p: [x + s, y] }, { p: [x + s, y + s] }, { p: [x, y + s] }] }] }) as DesignObject;

// pd.1, pd.2: a blue field, then four white squares of 4 mm in a row, 2.0 mm apart, drawn in a scrambled order
{
  const rings = [ring("R3", 14, 2, 4), ring("R1", 2, 2, 4), ring("R4", 20, 2, 4), ring("R2", 8, 2, 4)];
  const doc: StitchDocument = { ...emptyDoc(), threads: [BLUE, WHITE], objects: [{ ...fillRect("F", 0, 0, 32, 8, 0), thread: "b" }, ...rings] };
  const out = optimizeDesignAWith(eng, doc, P).doc.objects;
  const ids = rings.map((r) => r.id);
  const sewn = out.filter((o) => ids.includes(o.id));
  check(sewn.length === 4 && new Set(sewn.map((o) => o.id)).size === 4, `pd.1 every ring sewn once (${out.map((o) => o.id).join(" ")})`);
  const plan = planWith(eng, { ...doc, objects: out });
  const white = new Set(out.flatMap((o, k) => (o.thread === "w" ? [k] : [])));
  const first = plan.objects.findIndex((k) => white.has(k)), last = plan.objects.length - 1 - [...plan.objects].reverse().findIndex((k) => white.has(k));
  let trims = 0;
  for (let i = first; i < last; i++) if (plan.flags[i] & FLAG.TRIM) trims++;
  check(trims === 0, `pd.1 no trim between the rings (${trims})`);
  const near = (q: number[], l: number[][]) => l.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6);
  const whole = sewn.every((o) => {
    const r = rings.find((x) => x.id === o.id)!;
    const line = o.paths[0].nodes.map((n) => n.p as number[]);
    return r.paths[0].nodes.every((n) => near(n.p as number[], line));
  });
  check(whole, "pd.2 every ring sewn whole: its line holds all its corners");
}

// pd.3–pd.5: two columns 5 mm apart and an open line between them with the user's start and end, drawn first
{
  const L = { ...ring("L", 0, 0, 0), thread: "k1", paths: [{ closed: false, nodes: [{ p: [0, 2.5] }, { p: [10, 2.5] }] }], start: [0, 2.5], end: [10, 2.5] } as DesignObject;
  const cols = [satin("A", 0, 0, 10, 0, 2), satin("B", 0, 5, 10, 5, 2)].map((o) => ({ ...o, thread: "k1" }));
  const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [L, ...cols] };
  const of = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id;
  const out = optimizeDesignAWith(eng, doc, P).doc.objects;
  const order = out.filter((o) => !/-rp\d+$/.test(o.id)).map(of);
  const l = out.find((o) => o.id === "L");
  const ends = l ? [l.paths[0].nodes[0].p, l.paths[0].nodes[l.paths[0].nodes.length - 1].p].map((p) => (p as number[]).join(",")).sort().join(" ") : "";
  const plan = planWith(eng, { ...doc, objects: out });
  // the thread's last trim, at the design's end, is not between objects
  const endAt = plan.flags.findIndex((f) => !!(f & FLAG.END));
  const trims = plan.flags.filter((f, i) => !!(f & FLAG.TRIM) && i < endAt - 1).length;
  check(order.indexOf("L") > 0 && order.indexOf("L") < order.length - 1 && ends === "0,2.5 10,2.5" && trims === 0,
    `pd.3 the line with the user's start and end, not locked, is sewn whole between the columns, no trim (${order.join(" ")}; ${ends}; trims ${trims})`);
  const locked = { ...doc, objects: [{ ...L, locked: true }, ...cols] };
  const lo = optimizeDesignAWith(eng, locked, P).doc.objects;
  check(lo[0].id === "L" && JSON.stringify(lo[0]) === JSON.stringify({ ...L, locked: true }), "pd.4 locked, the line stays as drawn, first");
  const off = optimizeDesignAWith(eng, doc, { ...P, runs: false }).doc.objects;
  const offDoc = optimizeDesignAWith(eng, { ...doc, nova: { ...doc.nova, optimizer: { ...doc.nova?.optimizer, optimizeRuns: false } } } as StitchDocument, P).doc.objects;
  check(off[0].id === "L" && JSON.stringify(off[0]) === JSON.stringify(L), "pd.5 runs false: the line stays as drawn, first");
  check(JSON.stringify(offDoc) === JSON.stringify(off), "pd.5 nova.optimizer.optimizeRuns false: the same output as the parameter false");
}

// pd.6–pd.8: two columns 28 mm apart, a triple arc from the top of one to the top of the other (b's prove 1a and 1b)
{
  const arc = [[36, 42.5], [39.5, 40.97], [43, 39.67], [46.5, 38.8], [50, 38.5], [53.5, 38.8], [57, 39.67], [60.5, 40.97], [64, 42.5]];
  const col = (id: string, x: number) => ({ ...satin(id, x, 42.5, x, 57.5, 3), thread: "k1" }) as DesignObject;
  const tri = (thread: string) => ({ ...ring("T", 0, 0, 0), thread, stitch: { ...run, beanRepeats: 2 }, paths: [{ closed: false, nodes: arc.map((p) => ({ p })) }] }) as DesignObject;
  const inner = (doc: StitchDocument, out: DesignObject[], th: string) => {
    const plan = planWith(eng, { ...doc, objects: out });
    const ks = new Set(out.flatMap((o, k) => (o.thread === th ? [k] : [])));
    const idx = Array.from(plan.objects).flatMap((k, i) => (ks.has(k) ? [i] : []));
    let n = 0;
    for (let i = idx[0]; i < idx[idx.length - 1]; i++) if (plan.flags[i] & FLAG.TRIM) n++;
    return n;
  };
  const mono: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [col("C1", 36), col("C2", 64), tri("k1")] };
  const o1 = optimizeDesignAWith(eng, mono, P).doc.objects;
  const t1 = o1.find((o) => o.id === "T");
  check(!!t1 && t1.link === "join" && inner(mono, o1, "k1") === 0, `pd.6 the triple on the columns' ends is in the route, no trim (${o1.map((o) => o.id).join(" ")})`);
  const bi: StitchDocument = { ...emptyDoc(), threads: [RED, BLUE], objects: [col("C1", 36), col("C2", 64), tri("b")] };
  const o2 = optimizeDesignAWith(eng, bi, P).doc.objects;
  const pass = o2.filter((o) => /-rp\d+$/.test(o.id) && o.thread === "k1");
  const along = pass.some((o) => o.paths[0].nodes.length > 4);
  check(inner(bi, o2, "k1") === 0 && along, `pd.7 thread 1 goes along the later triple, no trim between its columns (${o2.map((o) => o.id).join(" ")})`);
  const off = optimizeDesignAWith(eng, { ...bi, nova: { ...bi.nova, optimizer: { ...bi.nova?.optimizer, hiddenAlongLines: false } } } as StitchDocument, P).doc.objects;
  const offP = optimizeDesignAWith(eng, bi, { ...P, alongLines: false }).doc.objects;
  check(inner(bi, off, "k1") === 1 && JSON.stringify(off) === JSON.stringify(offP), `pd.8 the option off: a trim between the columns again (${inner(bi, off, "k1")})`);
}

// pd.9, pd.10 (rev 2095–2096)
{
  const sq: DesignObject = { ...ring("Q", 30, 30, 40), thread: "k1" };
  const col = (id: string, x: number, y0: number, y1: number) => ({ ...satin(id, x, y0, x, y1, 3), thread: "k1" }) as DesignObject;
  const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [sq, col("AS", 30, 15, 30), col("AD", 70, 15, 30), col("BD", 70, 70, 85), col("BS", 30, 70, 85)] };
  const trims = (d: StitchDocument, out: DesignObject[]) => { const pl = planWith(eng, { ...d, objects: out }); let n = 0; for (const f of pl.flags) if (f & FLAG.TRIM) n++; return n; };
  const on = optimizeDesignAWith(eng, doc, P).doc.objects;
  check(trims(doc, on) === 1, `pd.9 on: one trim, the end's (${trims(doc, on)})`);
  const offDoc = { ...doc, nova: { ...doc.nova, optimizer: { ...doc.nova?.optimizer, hiddenAlongLines: false } } } as StitchDocument;
  const off = optimizeDesignAWith(eng, offDoc, P).doc.objects;
  // the length of each passage that runs along the square (its stretches with both ends on one side)
  const onSq = (q: number[]) => ((Math.abs(q[0] - 30) < 1e-6 || Math.abs(q[0] - 70) < 1e-6) && q[1] > 30 - 1e-6 && q[1] < 70 + 1e-6) || ((Math.abs(q[1] - 30) < 1e-6 || Math.abs(q[1] - 70) < 1e-6) && q[0] > 30 - 1e-6 && q[0] < 70 + 1e-6);
  const ways = off.filter((o) => /-rp\d+$/.test(o.id)).map((o) => o.paths[0].nodes.reduce((t, n, i, a) => (i && onSq(n.p) && onSq(a[i - 1].p) ? t + Math.hypot(n.p[0] - a[i - 1].p[0], n.p[1] - a[i - 1].p[1]) : t), 0));
  const asked = off.filter((o) => o.trimAfter).length + 1;
  check(Math.max(0, ...ways) <= 3 + 1e-6 && trims(offDoc, off) === asked && asked > 1, `pd.9 the first option off: no passage along the square longer than 3 mm (${Math.max(0, ...ways).toFixed(2)}), every trim in the plan (${trims(offDoc, off)} of ${asked})`);
  const arc = [[36, 42.5], [43, 39.67], [50, 38.5], [57, 39.67], [64, 42.5]];
  const tri = { ...ring("T", 0, 0, 0), thread: "b", stitch: { ...run, beanRepeats: 2 }, paths: [{ closed: false, nodes: arc.map((p) => ({ p })) }] } as DesignObject;
  const bi: StitchDocument = { ...emptyDoc(), threads: [RED, BLUE], objects: [col("C1", 36, 42.5, 57.5), col("C2", 64, 42.5, 57.5), tri] };
  const k1 = (d: StitchDocument, out: DesignObject[]) => { const pl = planWith(eng, { ...d, objects: out }); let n = 0, last = -1; for (let i = 0; i < pl.flags.length; i++) { if (pl.flags[i] & FLAG.TRIM) { if (last >= 0 && out[last].thread === "k1") n++; } else if (!(pl.flags[i] & FLAG.COMMANDS)) last = pl.objects[i]; } return n; };
  const o2 = optimizeDesignAWith(eng, bi, { ...P, alongOtherLines: false }).doc.objects;
  const o3 = optimizeDesignAWith(eng, bi, { ...P, alongLines: false, alongOtherLines: true }).doc.objects;
  check(k1(bi, o2) === 1 && JSON.stringify(o3) === JSON.stringify(o2), `pd.10 the second option off: a trim on thread 1 (${k1(bi, o2)}); the first off turns it off too`);
}

done("puntoDritto");
