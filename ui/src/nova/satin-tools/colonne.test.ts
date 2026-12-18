// columnsOf (contract rev 2251, strada R): the columns of a «Dividi e dirigi» group made again from its recipe, with
// Enter's ids, for module r's «Ottimizza». On the tribal 03 sewn by the brother (columns in visits):
//   c.1 the 18 columns, with the ids of Enter's columns (the ids the visits name), the same rails and settings;
//   c.2 the design not touched;
//   c.3 a group the brother left as made: its pieces, as they are;
//   c.4 a group unlinked (a visit deleted by hand): no recipe, null.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import type { StradaAEngine } from "../optimizer/stradaAEngine";
import { columnsOf, groupPlan } from "./group";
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

done("columnsOf: le colonne di un gruppo rifatte dalla ricetta (rev 2251)");
