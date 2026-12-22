// columnsOf (contract rev 2251, strada R): the columns of a «Dividi e dirigi» group made again from its recipe, with
// Enter's ids, for module r's «Ottimizza». On the tribal 03 sewn by the brother (columns in visits):
//   c.1 the 18 columns, with the ids of Enter's columns (the ids the visits name), the same rails and settings;
//   c.2 the design not touched;
//   c.3 a group the brother left as made: its pieces, as they are;
//   c.4 a group unlinked (a visit deleted by hand): no recipe, null.
// recipeDoc (rev 2310): the whole group made again from its recipe with ids that do not change from call to call:
//   rd.1 two calls on the same design: the same document, to the byte;
//   rd.2 the same plan as groupPlan: the same objects, order, points and settings, only the ids differ;
//   rd.3 the columns with Enter's ids (the ids the visits name), links «<group>-l1…», contour underlays the record's;
//   rd.4 the group's record names exactly its objects; no id twice in the design; the design not touched;
//   rd.5 a group the brother left as made: the design as it is; unlinked or no such group: null.
//   rd.6 (rev 2322) another object of the same thread drawn before or after the group, after the brother sewed it (its
//        start and end, chosen by the program from the neighbours, are no longer those of Enter): the same 18 columns
//        with Enter's ids; the other objects stay where they are; two calls the same.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import type { StradaAEngine } from "../optimizer/stradaAEngine";
import { columnsOf, groupPlan, recipeDoc } from "./group";
import { brotherDoc } from "./fratello";
import { applySplit, clearSplitMemory, type Line } from "./split";
import tribal from "./tribal.json";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = new StitchEngine() as unknown as StradaAEngine;

type Lines = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Lines };
const shape = { id: "tri", name: "Tribale", thread: "T1", visible: true, locked: false, paths: T.paths, stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true }, trimAfter: false, stopAfter: false } as unknown as DesignObject;
const base: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [shape] };

clearSplitMemory();
const split = applySplit(base, { id: "tri", cuts: T.sua.cuts, directions: T.sua.directions })!;
const enter = groupPlan(split, split.nova!.splitGroups![0])!.doc;
const g = enter.nova!.splitGroups![0];
const cols = enter.objects.filter((o) => g.pieceIds.includes(o.id) && o.stitch.type === "satin");
const sewn = brotherDoc(enter, g.id, eng)!;
check(!!sewn && sewn.objects.some((o) => o.visitOf), "the tribal 03 sewn by the brother, in visits");

const before = JSON.stringify(sewn);
const t0 = Date.now();
const back = columnsOf(sewn, g.id);
const ms = Date.now() - t0;
check(!!back && back.length === 18, `c.1 the tribal's 18 columns made again (${back?.length}, ${ms} ms)`);
const byId = new Map(cols.map((o) => [o.id, o]));
check(!!back && back.every((o) => byId.has(o.id)) && new Set(back.map((o) => o.id)).size === cols.length, "c.1 each with the id of Enter's column");
const same = (a: DesignObject, b: DesignObject) => JSON.stringify([a.paths, a.stitch, a.name, a.thread]) === JSON.stringify([b.paths, b.stitch, b.name, b.thread]);
check(!!back && back.every((o) => same(o, byId.get(o.id)!)), "c.1 the same rails, settings, name and thread as at Enter");
check(JSON.stringify(sewn) === before, "c.2 the design not touched");
// the visits renamed (by hand, or a name the recipe no longer gives): each column found by the visit lying on it
const renamed: StitchDocument = { ...sewn, objects: sewn.objects.map((o) => (o.visitOf ? { ...o, name: "Satin" } : o)) };
const byPlace = columnsOf(renamed, g.id);
check(!!byPlace && byPlace.length === 18 && byPlace.every((o) => byId.has(o.id) && same(o, byId.get(o.id)!)), "c.1 the visits renamed: each column found by its rails, Enter's id");
// renamed and their rails a hair off (0.01 mm): each column found by where its visits lie
const shift = (ps: DesignObject["paths"]) => ps.map((pt) => ({ ...pt, nodes: pt.nodes.map((n) => ({ ...n, p: [n.p[0] + 0.01, n.p[1]] as [number, number] })) }));
const moved: StitchDocument = { ...renamed, objects: renamed.objects.map((o) => (o.visitOf ? { ...o, paths: shift(o.paths) } : o)) };
const byWhere = columnsOf(moved, g.id);
check(!!byWhere && byWhere.length === 18 && byWhere.every((o) => byId.has(o.id) && same(o, byId.get(o.id)!)), "c.1 renamed and rails a hair off: each column found by where its visits lie, Enter's id");

const own = columnsOf(enter, g.id);
check(!!own && own.length === cols.length && own.every((o, k) => o === cols[k]), "c.3 a group of whole columns: its pieces, as they are");

const v = sewn.objects.find((o) => o.visitOf)!;
const broken: StitchDocument = { ...sewn, objects: sewn.objects.filter((o) => o.id !== v.id) };
check(columnsOf(broken, g.id) === null, "c.4 a group unlinked (a visit deleted): no recipe");
check(columnsOf(sewn, "nessuno") === null, "c.4 no such group: null");

// recipeDoc
const otherObj = { ...shape, id: "altro", name: "Altro", paths: shift(T.paths) } as DesignObject;
const withOther: StitchDocument = { ...sewn, objects: [otherObj, ...sewn.objects] };
const before2 = JSON.stringify(withOther);
const r1 = recipeDoc(withOther, g.id);
const r2 = recipeDoc(withOther, g.id);
check(!!r1 && JSON.stringify(r1) === JSON.stringify(r2), "rd.1 two calls: the same document, to the byte");
const plan = groupPlan(withOther, withOther.nova!.splitGroups![0])!.doc;
const plain = (d: StitchDocument) => {
  const at = new Map(d.objects.map((o, k) => [o.id, `#${k}`]));
  const objs = d.objects.map(({ id: _id, ...o }) => o);
  const gs = (d.nova?.splitGroups ?? []).map((x) => ({ ...x, pieceIds: x.pieceIds.map((i) => at.get(i)), linkIds: (x.linkIds ?? []).map((i) => at.get(i)), contourUnderlayId: x.contourUnderlayId && at.get(x.contourUnderlayId), contourUnderlayIds: x.contourUnderlayIds?.map((i) => at.get(i)) }));
  return JSON.stringify({ ...d, objects: objs, nova: { ...d.nova, splitGroups: gs } });
};
check(!!r1 && plain(r1) === plain(plan), "rd.2 the same plan as groupPlan, only the ids differ");
const rg = r1!.nova!.splitGroups!.find((x) => x.id === g.id)!;
const mine = r1!.objects.filter((o) => o.group === g.id);
const sats = mine.filter((o) => o.stitch.type === "satin");
const visitIds = new Set(sewn.objects.filter((o) => o.visitOf).map((o) => o.visitOf!));
check(sats.length === 18 && sats.every((o) => byId.has(o.id) && visitIds.has(o.id) && same(o, byId.get(o.id)!)), "rd.3 the columns with Enter's ids, the ids the visits name");
const links = mine.filter((o) => o.stitch.type !== "satin" && !(rg.contourUnderlayIds ?? []).includes(o.id));
check(links.length > 0 && links.every((o, k) => o.id === `${g.id}-l${k + 1}`), `rd.3 the links «${g.id}-l1…» in the plan's order (${links.map((o) => o.id).join(", ")})`);
const sg = sewn.nova!.splitGroups![0];
check(JSON.stringify(rg.contourUnderlayIds) === JSON.stringify(sg.contourUnderlayIds) && rg.contourUnderlayId === sg.contourUnderlayId, `rd.3 the contour underlays with the record's ids (${JSON.stringify(rg.contourUnderlayIds)})`);
const named = [...rg.pieceIds, ...(rg.linkIds ?? [])];
check(named.length === mine.length && mine.every((o) => named.includes(o.id)) && JSON.stringify(rg.pieceIds) === JSON.stringify(sats.map((o) => o.id)), "rd.4 the record names exactly the group's objects");
check(new Set(r1!.objects.map((o) => o.id)).size === r1!.objects.length && r1!.objects[0] === otherObj, "rd.4 no id twice; the other object as it was");
check(JSON.stringify(withOther) === before2, "rd.4 the design not touched");
check(recipeDoc(enter, g.id) === enter, "rd.5 a group of whole columns: the design as it is");
check(recipeDoc(broken, g.id) === null && recipeDoc(sewn, "nessuno") === null, "rd.5 unlinked, or no such group: null");

// rd.6
// each object outside the group, with whether it comes before or after the group's objects
const sides = (d: StitchDocument) => d.objects.flatMap((o, k) => (o.group ? [] : [[o.id, k < d.objects.findIndex((x) => x.group === g.id)]]));
const near = (id: string, x: number): DesignObject => ({ ...shape, id, name: id, paths: shift(T.paths).map((pt) => ({ ...pt, nodes: pt.nodes.map((n) => ({ ...n, p: [n.p[0] + x, n.p[1]] as [number, number] })) })) }) as DesignObject;
for (const [where, d] of [
  ["dopo", { ...sewn, objects: [...sewn.objects, near("dopo", 60)] }],
  ["prima", { ...sewn, objects: [near("prima", 60), ...sewn.objects] }],
  ["prima e dopo", { ...sewn, objects: [near("prima", -60), ...sewn.objects, near("dopo", 60)] }],
] as [string, StitchDocument][]) {
  const c6 = columnsOf(d, g.id);
  check(!!c6 && c6.length === 18 && c6.every((o) => byId.has(o.id) && same(o, byId.get(o.id)!)), `rd.6 an object of the same thread ${where}: the 18 columns with Enter's ids (${c6?.length ?? null})`);
  const a6 = recipeDoc(d, g.id);
  const others = d.objects.filter((o) => !o.group);
  check(!!a6 && JSON.stringify(a6) === JSON.stringify(recipeDoc(d, g.id)) && a6.objects.filter((o) => !o.group).every((o, k) => o === others[k]) && JSON.stringify(sides(a6)) === JSON.stringify(sides(d)), `rd.6 ${where}: recipeDoc the same at every call, the other objects where they were`);
  const sats6 = a6?.objects.filter((o) => o.group === g.id && o.stitch.type === "satin") ?? [];
  check(sats6.length === 18 && sats6.every((o) => byId.has(o.id)), `rd.6 ${where}: recipeDoc's columns with Enter's ids (${sats6.length})`);
}

done("columnsOf: le colonne di un gruppo rifatte dalla ricetta (rev 2251)");
