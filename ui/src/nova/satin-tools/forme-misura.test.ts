// Operazioni fra forme, the hard rule of the decisore umano: on the tribal and on every continuous shape, the group
// that an operation makes has zero trims, zero passages over the sewing and zero jumps (measured as «Ottimizza
// disegno» judges a group: groupMeasure on the engine's real plan).
//   m.1 the bench's shapes L and U (fratello-forme.json), a «Dividi e dirigi» group, bitten by A: still continuous: 0 / 0 / 0;
//   m.2 a satin column bitten on one side (it becomes a group): 0 / 0 / 0;
//   m.3 the tribal «sua» (tribal.json) bitten by A on its outline: no jump, no passage over, no trim more than its parts need.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { booleanShapes, initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { engine } from "../../engine/client";
import type { StradaAEngine } from "../optimizer/stradaAEngine";
import { setLanguage } from "../core/i18n";
import "./texts";
import { shapeOp } from "./forme";
import { brotherDoc, groupMeasure } from "./fratello";
import { editGroup } from "./group";
import { applySplit, groupIds, type Line } from "./split";
import { satinOutline } from "./outline";
import forme from "./fratello-forme.json";
import tribal from "./tribal.json";

setLanguage("it");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
(engine as unknown as { booleanShapes: typeof engine.booleanShapes }).booleanShapes = async (doc: StitchDocument, ids: string[], op: string) =>
  JSON.parse(booleanShapes(JSON.stringify(doc), JSON.stringify(ids), op)) as SubPath[];
const eng = new StitchEngine() as unknown as StradaAEngine;

const st = () => useStore.getState();
const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
const sq = (x: number, y: number, w: number, h = w) =>
  ring([
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);
const FILL = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true };
const obj = (id: string, paths: SubPath[], stitch: object): DesignObject => ({ id, name: id, thread: "T1", visible: true, locked: false, paths, stitch: stitch as DesignObject["stitch"], trimAfter: false, stopAfter: false });
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects });
// as in the app: after the group is made, the «fratello minore» gives its route when it is better (fratelloWatch)
const measure = () => {
  let d = st().doc;
  let g = (d.nova?.splitGroups ?? [])[0];
  if (!g) return null;
  d = brotherDoc(d, g.id, eng) ?? d;
  g = (d.nova?.splitGroups ?? []).find((x) => x.id === g!.id)!;
  const ids = new Set(groupIds(g));
  const m = groupMeasure(d, d.objects.filter((o) => ids.has(o.id)), eng);
  return { trims: m.trims, jumps: m.jumps, over: m.pieces, parts: new Set(g.pieceIds).size };
};
// the group's final trim does not count (rule of the decisore umano)
const zero = (m: ReturnType<typeof measure>) => !!m && m.trims <= 1 && m.jumps === 0 && m.over === 0;
async function cut(doc: StitchDocument, a: SubPath): Promise<void> {
  const A = obj("A", [a], { ...FILL, type: "fill" });
  const ids = doc.objects.map((o) => o.id);
  useStore.setState({ doc: { ...doc, objects: [...doc.objects, A] }, past: [], future: [], selection: ["A", ...ids], plan: null, toasts: [] } as never);
  await shapeOp("minusFront");
}

async function main(): Promise<void> {
  // ---------------------------------------------------------------- m.1 L and U
  const F = forme as unknown as Record<string, { outer: Vec2[]; holes: Vec2[][]; cuts: Line[] }>;
  const shapeDoc = (k: string) => applySplit(docOf([obj(`forma-${k}`, [ring(F[k].outer), ...F[k].holes.map(ring)], FILL)]), { id: `forma-${k}`, cuts: F[k].cuts, directions: [] });
  for (const [k, a] of [
    ["L", sq(-1, 12.5, 4, 3)],
    ["U", sq(4, -1, 2, 1.6)],
  ] as const) {
    useStore.setState({ doc: shapeDoc(k) } as never);
    const before = measure();
    await cut(shapeDoc(k), a);
    const after = measure();
    check(!!before && !!after && after.parts === before.parts, `m.1 «${k}»: its cuts still cut (${after?.parts} pieces, ${before?.parts} before)`);
    check(zero(before) && zero(after) && st().past.length === 1, `m.1 «${k}» bitten by A: ${JSON.stringify(after)} (before ${JSON.stringify(before)})`);
  }

  // ---------------------------------------------------------------- m.2 a satin column bitten
  const satin = obj("S", [{ closed: false, nodes: [{ p: [5, -5] }, { p: [5, 40] }] }], { type: "satin", width: 4, density: 0.4, pullComp: 0.1, centerWalk: false, contourUnderlay: true, zigzagUnderlay: false });
  await cut(docOf([satin]), sq(6, 10, 10));
  const m2 = measure();
  check(zero(m2), `m.2 a satin bitten on one side: ${JSON.stringify(m2)}`);

  // ---------------------------------------------------------------- m.3 the tribal
  const T = tribal as unknown as { paths: DesignObject["paths"]; sua: { cuts: Line[]; directions: Line[] } };
  const tri = applySplit(docOf([obj("tri", T.paths, FILL)]), { id: "tri", cuts: T.sua.cuts, directions: T.sua.directions });
  useStore.setState({ doc: tri } as never);
  const t0 = measure()!;
  const p0 = T.paths[0].nodes[0].p;
  const centres = (d: StitchDocument) =>
    (d.nova?.splitGroups?.[0]?.pieceIds ?? []).map((id) => {
      // the centre of the piece's area (its outline), not of its nodes: the outline fitted again has other nodes
      const r = satinOutline(d.objects.find((o) => o.id === id)!) ?? [];
      let [a, cx, cy] = [0, 0, 0];
      r.forEach((p, i) => {
        const q = r[(i + 1) % r.length];
        const k = p[0] * q[1] - q[0] * p[1];
        a += k;
        cx += (p[0] + q[0]) * k;
        cy += (p[1] + q[1]) * k;
      });
      // how near A's square it comes (Chebyshev distance from A's centre, minus its half side)
      const near = Math.min(...r.map((p) => Math.max(Math.abs(p[0] - p0[0]), Math.abs(p[1] - p0[1])))) - 1;
      return [cx / (3 * a), cy / (3 * a), near] as [number, number, number];
    });
  // the reference: the group made again with A in the design and no bite (A after it is a new neighbour: the
  // program's start and end follow the neighbours, Signor Poletti 02/12 point 10)
  const g0 = tri.nova!.splitGroups![0];
  const withA = { ...tri, objects: [...tri.objects, obj("A", [sq(p0[0] - 1, p0[1] - 1, 2)], FILL)] };
  const far = centres(editGroup(withA, { group: g0.id, cuts: g0.cuts, rungs: g0.rungs, laps: g0.laps ?? [] })).filter((c) => c[2] > 2);
  await cut(tri, sq(p0[0] - 1, p0[1] - 1, 2));
  const after = centres(st().doc);
  const moved = far.filter((c) => !after.some((k) => Math.hypot(k[0] - c[0], k[1] - c[1]) < 0.2));
  check(!moved.length, `m.3 the tribal's pieces more than 2 mm from A stay (${far.length - moved.length} of ${far.length})`);
  const t1 = measure();
  check(!!t1 && t1.jumps === 0 && t1.over === 0 && t1.trims <= 1 && st().past.length === 1, `m.3 the tribal bitten by A: ${JSON.stringify(t1)} (before ${JSON.stringify(t0)})`);

  done("forme — the hard rule");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
