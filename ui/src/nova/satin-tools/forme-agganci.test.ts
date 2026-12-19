// Operazioni fra forme (rev 2276): the two hooks module m adds to Filum, under module 0's conditions.
//   1) nothing registered: the selection bar (Bars.tsx, row 2 since rev 2338) has Filum's buttons only; combineShapes
//      (lib/arrange.ts) changes nothing and says so with one message — Filum's own operation is gone (rev 2332);
//   2) register, then unregister: back as before; since rev 2338 a registered button is in the fixed row above
//      (FixedBar.tsx), as a symbol after align, distribute and mirror;
//   3) the hook is asked before any selection or history change; «not mine» (false): nothing changes, one message;
//   4) registerShapeBoolean is a single holder: a second one fails naming the first;
//   5) a selection button whose run fails: the error stays in the module (0's review of #463, note 1);
//   6) an operation that fails once it is module m's: true (Filum does not start over a half change), the design
//      unchanged, a message (0's review of #463, note 2).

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
import { registerSelectionButton, registerShapeBoolean, runSelectionButton, selectionBarButtons } from "../core/registry";
import { shapeOp } from "./forme";
import { setLanguage } from "../core/i18n";

setLanguage("en");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
// the engine's worker does not run in Node: the same wasm function, called here
(engine as unknown as { booleanShapes: typeof engine.booleanShapes }).booleanShapes = async (doc: StitchDocument, ids: string[], op: string) =>
  JSON.parse(booleanShapes(JSON.stringify(doc), JSON.stringify(ids), op)) as SubPath[];

const st = () => useStore.getState();
const square = (id: string, x: number, y: number, s: number): DesignObject => {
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
    stitch: { type: "fill", angle: 0, spacing: 0.4, stitchLength: 3, underlay: false } as unknown as DesignObject["stitch"],
    trimAfter: false,
    stopAfter: false,
  };
};
const start = () => {
  const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [square("B", 0, 0, 20), square("A", 10, 10, 20)] };
  useStore.setState({ doc, past: [], future: [], selection: ["A", "B"], plan: null, toasts: [] } as never);
};
// server rendering reads the store's initial state (zustand): the current one copied there
const bar = () => {
  Object.assign(useStore.getInitialState(), { doc: st().doc, selection: st().selection });
  return renderToStaticMarkup(createElement(ContextBar));
};
// rev 2338: the context bar draws the fixed row (module m's, data-nova="m") and then Filum's bar (row 2)
const row2 = (html: string) => html.slice(html.indexOf('<div class="contextbar">'));
const row1 = (html: string) => html.slice(0, html.indexOf('<div class="contextbar">'));
// the result's id is new each time (uid): compared without it
const result = () => JSON.stringify({ objects: st().doc.objects.map((o) => ({ ...o, id: o.id === "A" || o.id === "B" ? o.id : "new" })), past: st().past.length, sel: st().selection.length });

async function main(): Promise<void> {
  // ------------------------------------------------------------------ 1) nothing registered
  start();
  check(selectionBarButtons().length === 0, "1: no selection button registered");
  const filumBar = bar();
  check(/objects selected/.test(row2(filumBar)) && !/data-nova/.test(row2(filumBar)) && /^<div class="contextbar nova-fixed-bar" data-nova="m"/.test(row1(filumBar)), "1: row 2 has Filum's buttons only (no data-nova); row 1 is module m's");
  check((row2(filumBar).match(/class="vsep"/g) ?? []).length === 1 && !/class="vsep"/.test(row1(filumBar)), "1: row 2 one separator (align went up), row 1 none with no shape button");

  const filumOut: Record<string, string> = {};
  for (const op of ["unite", "minusFront", "intersect", "exclude"] as const) {
    start();
    await combineShapes(op);
    filumOut[op] = result();
    const said = (st() as unknown as { toasts: unknown[] }).toasts.length;
    check(st().doc.objects.length === 2 && st().past.length === 0 && said === 1, `1: ${op} — nothing changes, one message (rev 2332: Filum's own operation removed)`);
  }

  // ------------------------------------------------------------------ 2) register, then unregister
  start();
  const offB = registerSelectionButton({ id: "m.test", module: "m", label: "Prova", enabled: (s) => (s.length > 1 ? null : "no"), run: () => {} });
  const withB = bar();
  check(/aria-label="Prova"[^>]*data-nova="m"/.test(row1(withB)) && !/Prova</.test(withB) && !/Prova/.test(row2(withB)), "2: a registered button shows in the fixed row, a symbol with its name (no words), not in row 2");
  check(row1(withB).indexOf('aria-label="Prova"') > row1(withB).lastIndexOf('class="seg"'), "2: the module's button comes after align, distribute and mirror");
  offB();
  check(bar() === filumBar, "2: unregistered: the same markup as Filum's");

  const seen: { op: string; objects: number; past: number; sel: string }[] = [];
  let answer = true;
  const offS = registerShapeBoolean({
    id: "m.forme",
    module: "m",
    run: async (op) => {
      seen.push({ op, objects: st().doc.objects.length, past: st().past.length, sel: st().selection.join(",") });
      return answer;
    },
  });
  start();
  await combineShapes("minusFront");
  check(seen.length === 1 && seen[0].op === "minusFront", "3: the registered operation is asked with the op");
  check(seen[0].objects === 2 && seen[0].past === 0 && seen[0].sel === "A,B", "3: asked before any selection or history change");
  check(st().doc.objects.length === 2 && st().past.length === 0, "3: «mine» (true): Filum's path does not run");
  answer = false;
  for (const op of ["unite", "minusFront", "intersect", "exclude"] as const) {
    start();
    await combineShapes(op);
    check(result() === filumOut[op], `3: «not mine» (false): ${op} changes nothing, as with nothing registered`);
  }

  // 4) a single holder
  let msg = "";
  try {
    registerShapeBoolean({ id: "x.altro", module: "x", run: async () => false });
  } catch (e) {
    msg = String(e);
  }
  check(/m\.forme|"m"/.test(msg), `4: a second holder fails naming the first (${msg.slice(0, 80)})`);

  offS();
  for (const op of ["unite", "minusFront", "intersect", "exclude"] as const) {
    start();
    await combineShapes(op);
    check(result() === filumOut[op], `2: unregistered: ${op} changes nothing again`);
  }
  start();
  check(bar() === filumBar, "2: unregistered: the selection bar is Filum's again");

  // 5) a button's run that fails
  let thrown = false;
  try {
    runSelectionButton({ id: "x.rotto", module: "x", label: "x", run: () => { throw new Error("rotto"); } });
  } catch {
    thrown = true;
  }
  check(!thrown, "5: a selection button whose run fails: the error stays in the module");

  // 6) module m's operation failing after it took it
  start();
  const before = st().doc;
  const said = await shapeOp("minusFront", async () => {
    throw new Error("motore rotto");
  });
  const toasts = (st() as unknown as { toasts: { text: string; kind?: string }[] }).toasts;
  check(said === true && st().doc === before && st().past.length === 0, "6: an operation failing once it is module m's: true, the design unchanged, no undo step");
  check(toasts.some((x) => x.kind === "error" && x.text.length > 0), `6: with a message (${toasts.map((x) => x.text).join(" | ")})`);
  done("forme — hooks");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
