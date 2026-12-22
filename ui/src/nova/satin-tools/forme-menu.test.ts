// Operazioni fra forme in the menu (rev 2329, 2332): Object ▸ Combine shapes and the Shape Builder's four buttons run
// module m's operations, with the selection bar's names and rules; Filum's own combineShapes is gone.
//   cm.1 the menu's four items have the selection bar's names (Italian and English);
//   cm.2 on and off by the same rule as the bar's buttons (A/B, a group, a satin…), the reason as the item's hint;
//   cm.3 each item gives what the bar's button gives (B keeps its id, A stays, one undo step);
//   cm.4 the Shape Builder's four buttons: the same rule, the same names as titles;
//   cm.5 nothing registered: the items are off and combineShapes changes nothing (a message).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { booleanShapes, initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc, useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { engine } from "../../engine/client";
import { combineShapes } from "../../lib/arrange";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import { BuilderToolBar } from "../../components/ToolOptions";
import { runSelectionButton, selectionBarButtons } from "../core/registry";
import { shapeOpOff, type ShapeOp } from "./forme";
import { registerFormeUi } from "./formeUi";
import { setLanguage, t } from "../core/i18n";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
(engine as unknown as { booleanShapes: typeof engine.booleanShapes }).booleanShapes = async (doc: StitchDocument, ids: string[], op: string) =>
  JSON.parse(booleanShapes(JSON.stringify(doc), JSON.stringify(ids), op)) as SubPath[];

const OPS: ShapeOp[] = ["unite", "minusFront", "intersect", "exclude"];
const st = () => useStore.getState();
const square = (id: string, x: number, y: number, s: number, type = "fill"): DesignObject => {
  const pts: Vec2[] = [
    [x, y],
    [x + s, y],
    [x + s, y + s],
    [x, y + s],
  ];
  return {
    id,
    name: id,
    thread: "T1",
    visible: true,
    locked: false,
    paths: [{ closed: true, nodes: pts.map((p) => ({ p })) }],
    stitch: (type === "fill" ? { type: "fill", angle: 0, spacing: 0.4, stitchLength: 3, underlay: false } : { type: "running", length: 2.5 }) as unknown as DesignObject["stitch"],
    trimAfter: false,
    stopAfter: false,
  };
};
const start = (selection = ["A", "B"], objects = [square("B", 0, 0, 20), square("A", 10, 10, 20)]) => {
  const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects };
  useStore.setState({ doc, past: [], future: [], selection, plan: null, toasts: [], tool: "select" } as never);
};
const result = () => JSON.stringify({ objects: st().doc.objects.map((o) => ({ ...o, id: o.id === "A" || o.id === "B" ? o.id : "new" })), past: st().past.length, sel: st().selection.length });
/** Object ▸ Combine shapes: its four items (the first four of its submenu). */
const combineItems = (): Exclude<MenuItem, string>[] => {
  const obj = buildMenus().Object;
  const sub = obj.find((i) => typeof i !== "string" && i.label === t("filum.menu.combine_shapes")) as Exclude<MenuItem, string> & { sub?: MenuItem[] };
  return (sub?.sub ?? []).slice(0, 4) as Exclude<MenuItem, string>[];
};
const builderBar = () => {
  Object.assign(useStore.getInitialState(), { doc: st().doc, selection: st().selection, toolOptions: st().toolOptions });
  return renderToStaticMarkup(createElement(BuilderToolBar));
};

async function main(): Promise<void> {
  // cm.5 first: nothing registered
  setLanguage("it");
  start();
  check(combineItems().length === 4 && combineItems().every((i) => i.disabled), "cm.5 nothing registered: the four items are off");
  const before = st().doc;
  await combineShapes("unite");
  check(st().doc === before && st().past.length === 0 && (st() as unknown as { toasts: unknown[] }).toasts.length === 1, "cm.5 nothing registered: combineShapes changes nothing, one message");

  const off = registerFormeUi();
  for (const lang of ["it", "en"] as const) {
    setLanguage(lang);
    start();
    const items = combineItems();
    check(JSON.stringify(items.map((i) => i.label)) === JSON.stringify(OPS.map((op) => t(`m.forme.${op}`))), `cm.1 ${lang}: the menu's names are the bar's (${items.map((i) => i.label).join(", ")})`);
  }
  setLanguage("it");

  // cm.2 the same rule: two fills (on), one only, a running stitch with a fill (off where the bar is off)
  const cases: [string, string[], DesignObject[]][] = [
    ["due riempimenti", ["A", "B"], [square("B", 0, 0, 20), square("A", 10, 10, 20)]],
    ["uno solo", ["A"], [square("B", 0, 0, 20), square("A", 10, 10, 20)]],
    ["punto dritto e riempimento", ["A", "B"], [square("B", 0, 0, 20, "running"), square("A", 10, 10, 20)]],
  ];
  for (const [name, sel, objs] of cases) {
    start(sel, objs);
    const items = combineItems();
    const want = OPS.map((op) => shapeOpOff(st().doc, sel, op));
    check(items.every((i, k) => !!i.disabled === (want[k] !== null) && (want[k] === null || i.hint === want[k])), `cm.2 ${name}: on and off as the bar (${want.map((w) => (w === null ? "on" : "off")).join(" ")}), the reason as hint`);
    const bar = builderBar();
    const titles = OPS.map((op) => t(`m.forme.tip.${op}`));
    const btn = (title: string) => bar.match(new RegExp(`<button[^>]*title="${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>`))?.[0] ?? "";
    check(titles.every((tt, k) => btn(tt) !== "" && /disabled/.test(btn(tt)) === (want[k] !== null)), `cm.4 ${name}: the Shape Builder's four buttons, the bar's tips as titles, on and off as the bar`);
  }

  // cm.3 the menu item gives what the bar's button gives
  for (const op of OPS) {
    start();
    await runSelectionButton(selectionBarButtons().find((b) => b.id === `m.forme.${op}`)!);
    await new Promise((r) => setTimeout(r, 50));
    const fromBar = result();
    start();
    await combineItems()[OPS.indexOf(op)].run?.();
    await new Promise((r) => setTimeout(r, 50));
    check(result() === fromBar && st().past.length === 1, `cm.3 ${op}: the menu's item gives the bar's result, one undo step`);
  }
  off();
  done("forme — menu Combina forme");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
