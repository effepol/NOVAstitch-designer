// Operazioni fra forme on screen (rev 2268, 2276), module m installed:
//   u.1 the fixed row (rev 2338) shows Unisci, Sottrai, Interseca, Escludi and Scambia as symbols, after align and mirror;
//   u.2 on a satin Unisci and Escludi are off, the reason in the tooltip; Sottrai and Interseca on;
//   u.3 Scambia: the other shape commands;
//   u.4 the canvas layer shows who commands and who undergoes, only with two shapes or more;
//   u.5 Filum's combineShapes (the Forma menu, the Shape Builder) goes through the rule: B keeps its id, A stays.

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
import { ContextBar } from "../../components/Bars";
import { canvasLayers, selectionBarButtons } from "../core/registry";
import { setLanguage, t } from "../core/i18n";
import { installSatinTools } from "./install";
import { reselect } from "./fratelloWatch";
import { setHoveredButton } from "./rigaHover";

setLanguage("it");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
(engine as unknown as { booleanShapes: typeof engine.booleanShapes }).booleanShapes = async (doc: StitchDocument, ids: string[], op: string) =>
  JSON.parse(booleanShapes(JSON.stringify(doc), JSON.stringify(ids), op)) as SubPath[];
const off = installSatinTools();

const st = () => useStore.getState();
const sq = (x: number, y: number, w: number): SubPath => ({
  closed: true,
  nodes: (
    [
      [x, y],
      [x + w, y],
      [x + w, y + w],
      [x, y + w],
    ] as Vec2[]
  ).map((p) => ({ p })),
});
const obj = (id: string, paths: SubPath[], stitch: object): DesignObject => ({
  id,
  name: id,
  thread: "T1",
  visible: true,
  locked: false,
  paths,
  stitch: stitch as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
});
const fill = (id: string, p: SubPath) => obj(id, [p], { type: "fill", angle: 0, spacing: 0.4, stitchLength: 3, underlay: false });
const satin = (id: string) => obj(id, [{ closed: false, nodes: [{ p: [5, -5] }, { p: [5, 40] }] }], { type: "satin", width: 4, density: 0.4, pullComp: 0, centerWalk: false, contourUnderlay: false, zigzagUnderlay: false });
function start(objects: DesignObject[], selection: string[]): void {
  const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects };
  useStore.setState({ doc, past: [], future: [], selection, plan: null, toasts: [], tool: "select" } as never);
}
const bar = () => {
  Object.assign(useStore.getInitialState(), { doc: st().doc, selection: st().selection, tool: "select" });
  return renderToStaticMarkup(createElement(ContextBar));
};
// rev 2338: symbols only, the name in aria-label
const button = (html: string, label: string) => html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*data-nova="m"[^>]*>(?:(?!</button>).)*</button>`))?.[0] ?? "";

async function main(): Promise<void> {
  // ---------------------------------------------------------------- u.1
  start([fill("B", sq(0, 0, 20)), fill("A", sq(10, 10, 20))], ["A", "B"]);
  const html = bar();
  const labels = ["Unisci", "Sottrai", "Interseca", "Escludi", "Scambia"];
  check(labels.every((l) => button(html, l)), "u.1 the five buttons in the selection bar");
  check(labels.every((l, i) => i === 0 || html.indexOf(`aria-label="${labels[i - 1]}"`) < html.indexOf(`aria-label="${l}"`)), "u.1 in this order");
  check(labels.every((l) => !/disabled/.test(button(html, l))), "u.1 two fills: all on");
  check(selectionBarButtons().every((b) => b.module === "m"), "u.1 the buttons are module m's");

  // ---------------------------------------------------------------- u.2
  start([satin("S"), fill("A", sq(0, 10, 20))], ["A", "S"]);
  const h2 = bar();
  const why = t("m.forme.noSatin").replace(/[«»']/g, (c) => ({ "'": "&#x27;" })[c as "'"] ?? c);
  check(/disabled/.test(button(h2, "Unisci")) && button(h2, "Unisci").includes(why) && /disabled/.test(button(h2, "Escludi")), "u.2 on a satin Unisci and Escludi off, the reason as tooltip");
  check(!/disabled/.test(button(h2, "Sottrai")) && !/disabled/.test(button(h2, "Interseca")), "u.2 Sottrai and Interseca on");

  // ---------------------------------------------------------------- u.3
  start([fill("B", sq(0, 0, 20)), fill("A", sq(10, 10, 20))], ["A", "B"]);
  selectionBarButtons().find((b) => b.id === "m.forme.swap")!.run();
  check(st().selection.join() === "B,A", "u.3 Scambia: B commands");

  // ---------------------------------------------------------------- u.4
  const layer = canvasLayers().find((l) => l.id === "m.forme.roles");
  check(!!layer && layer.visible!() === false, "u.4 two shapes, pointer elsewhere: off (rev 2338)");
  setHoveredButton("m.forme.unite");
  check(!!layer && layer.visible!() === true, "u.4 the layer is on with two shapes and the pointer on Unisci");
  const drawn: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (o, k: string) => (k in o ? o[k] : k === "measureText" ? () => ({ width: 50 }) : (...a: unknown[]) => (k === "fillText" ? drawn.push(String(a[0])) : undefined)),
    set: (o, k: string, v) => ((o[k] = v), true),
  }) as unknown as CanvasRenderingContext2D;
  layer?.draw(ctx, { scale: 10, ox: 0, oy: 0 });
  check(drawn.join("|") === `${t("m.forme.commands")}|${t("m.forme.undergoes")}`, `u.4 the words: ${drawn.join(" / ")}`);
  st().select(["A"]);
  check(layer?.visible!() === false, "u.4 off with one shape");
  setHoveredButton(null);

  // ---------------------------------------------------------------- u.5
  start([fill("B", sq(0, 0, 20)), fill("A", sq(10, 10, 20))], ["A", "B"]);
  await combineShapes("minusFront");
  check(st().doc.objects.map((o) => o.id).join() === "B,A" && st().past.length === 1, "u.5 the menu's Sottrai: B keeps its id, A stays, one undo step");

  // u.7 the «fratello minore» makes a group again: the group's new pieces take its place in the selection, A stays first
  check(reselect(["A", "p1", "l1", "C"], new Set(["p1", "l1"]), ["p2", "l2"]).join() === "A,p2,l2,C", "u.7 after the brother: A still commands, the others stay");
  check(reselect(["p1", "l1"], new Set(["p1", "l1"]), ["p2", "l2"]).join() === "p2,l2", "u.7 the group alone: its new pieces (f.8)");
  check(reselect(["A", "B"], new Set(["p1"]), ["p2"]).join() === "A,B", "u.7 a group not selected: nothing changes");

  off();
  start([fill("B", sq(0, 0, 20)), fill("A", sq(10, 10, 20))], ["A", "B"]);
  const rest = bar();
check(selectionBarButtons().length === 0 && !/data-nova/.test(rest.slice(rest.indexOf('<div class="contextbar">'))) && !/aria-label="Unisci"/.test(rest), "u.6 module m removed: Filum's bar again, no shape buttons in the fixed row");
  done("forme — on screen");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
