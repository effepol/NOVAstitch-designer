// Operazioni fra forme sui tracciati non ancora digitalizzati (rev 2342: import SVG come tracciati senza punto,
// {"type":"none"}). The engine takes a closed «none» as a full area (region.rs object_cover).
//   ft.1 Unisci two closed tracciati: one, still without stitches;
//   ft.2 Sottrai: a tracciato B minus a fill A stays a tracciato; a fill B minus a tracciato A stays a fill;
//   ft.3 Interseca two tracciati: a tracciato;
//   ft.4 an open tracciato (an SVG stroke) is a line: Sottrai clips it and it stays without stitches;
//   ft.5 Unisci / Escludi with an open tracciato: off, with the reason (as a running stitch).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { booleanShapes, initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { engine } from "../../engine/client";
import { setLanguage, t } from "../core/i18n";
import "./texts";
import { shapeOp, shapeOpOff } from "./forme";

setLanguage("it");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
(engine as unknown as { booleanShapes: typeof engine.booleanShapes }).booleanShapes = async (doc: StitchDocument, ids: string[], op: string) =>
  JSON.parse(booleanShapes(JSON.stringify(doc), JSON.stringify(ids), op)) as SubPath[];

const st = () => useStore.getState();
const sq = (x: number, y: number, s: number): SubPath => ({ closed: true, nodes: ([[x, y], [x + s, y], [x + s, y + s], [x, y + s]] as Vec2[]).map((p) => ({ p })) });
const obj = (id: string, paths: SubPath[], stitch: DesignObject["stitch"]): DesignObject => ({ id, name: id, thread: `T${id}`, visible: true, locked: false, paths, stitch, trimAfter: false, stopAfter: false });
const none = (id: string, p: SubPath) => obj(id, [p], { type: "none" });
const fill = (id: string, p: SubPath) => obj(id, [p], { type: "fill", angle: 30, spacing: 0.4, stitchLength: 3, underlay: false } as unknown as DesignObject["stitch"]);
const open = (id: string) => obj(id, [{ closed: false, nodes: [{ p: [-5, 10] }, { p: [40, 10] }] }], { type: "none" });
function start(objects: DesignObject[], selection: string[]): void {
  const threads = objects.map((o) => ({ id: o.thread, name: o.thread, color: "#cc0000", brand: "", code: "" }));
  useStore.setState({ doc: { ...emptyDoc(), threads, objects } as StitchDocument, past: [], future: [], selection, plan: null, toasts: [] } as never);
}
const area = (o: DesignObject | undefined) =>
  !o ? 0 : Math.abs(o.paths.reduce((s, sp) => s + sp.nodes.reduce((a, n, i) => { const m = sp.nodes[(i + 1) % sp.nodes.length].p; return a + n.p[0] * m[1] - m[0] * n.p[1]; }, 0) / 2, 0));
const get = (id: string) => st().doc.objects.find((o) => o.id === id);

async function main(): Promise<void> {
  // ft.1
  start([none("A", sq(0, 0, 20)), none("B", sq(10, 0, 20))], ["A", "B"]);
  await shapeOp("unite");
  const objs = st().doc.objects;
  check(objs.length === 1 && objs[0].stitch.type === "none" && Math.abs(area(objs[0]) - 600) < 1, `ft.1 Unisci: one tracciato, no stitches (${objs.map((o) => `${o.id}:${o.stitch.type}:${area(o).toFixed(0)}`).join(" ")})`);

  // ft.2
  start([fill("A", sq(0, 0, 20)), none("B", sq(10, 0, 20))], ["A", "B"]);
  await shapeOp("minusFront");
  check(get("B")?.stitch.type === "none" && Math.abs(area(get("B")) - 200) < 1 && get("A")?.stitch.type === "fill", `ft.2 tracciato B minus fill A: still a tracciato (${get("B")?.stitch.type}, ${area(get("B")).toFixed(0)} mm²)`);
  start([none("A", sq(0, 0, 20)), fill("B", sq(10, 0, 20))], ["A", "B"]);
  await shapeOp("minusFront");
  check(get("B")?.stitch.type === "fill" && Math.abs(area(get("B")) - 200) < 1, `ft.2 fill B minus tracciato A: still a fill (${get("B")?.stitch.type}, ${area(get("B")).toFixed(0)} mm²)`);

  // ft.3
  start([none("A", sq(0, 0, 20)), none("B", sq(10, 0, 20))], ["A", "B"]);
  await shapeOp("intersect");
  check(get("B")?.stitch.type === "none" && Math.abs(area(get("B")) - 200) < 1 && !get("A"), `ft.3 Interseca: a tracciato (${get("B")?.stitch.type}, ${area(get("B")).toFixed(0)} mm²)`);

  // ft.4
  start([none("A", sq(0, 0, 20)), open("L")], ["A", "L"]);
  await shapeOp("minusFront");
  const l = get("L");
  const xs = l ? l.paths.flatMap((sp) => sp.nodes.map((n) => n.p[0])) : [];
  check(!!l && l.stitch.type === "none" && l.paths.length === 1 && Math.min(...xs) === -5 && Math.max(...xs) <= 0.01 && !!get("L·2" as string) === false && st().doc.objects.filter((o) => o.stitch.type === "none" && o.paths.every((sp) => !sp.closed)).length === 2 && l.paths.every((sp) => !sp.closed) && xs.every((x) => x <= 0.01 || x >= 19.99), `ft.4 open tracciato minus A: clipped, still a line without stitches (${l?.paths.length} pieces, x ${xs.map((x) => x.toFixed(1)).join(",")})`);

  // ft.5
  start([none("A", sq(0, 0, 20)), open("L")], ["A", "L"]);
  check(shapeOpOff(st().doc, ["A", "L"], "unite") === t("m.forme.noSatin") && shapeOpOff(st().doc, ["A", "L"], "exclude") === t("m.forme.noSatin"), "ft.5 Unisci / Escludi with an open tracciato: off, the reason");
  check(shapeOpOff(st().doc, ["A", "L"], "minusFront") === null, "ft.5 Sottrai on");
  done("forme sui tracciati");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
