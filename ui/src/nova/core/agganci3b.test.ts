// The Font Creator's interface 3B, module 0's three hooks (the human decision-maker, 04/12): a mode bar between
// the title bar and the context bar, strips fixed above and below the canvas, and Ctrl S (with File › Save
// and the save button) to the module while its mode is on. Each is registered and removed; one holder at a
// time; without modules the window and Ctrl S are as in Filum. (Measures on the real window: agganci3b.mjs.)

import { check, done } from "./testkit";
import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import path from "node:path";
import { activeModeBar, canvasStrip, saveKeyTaker, showCanvasStrip, showModeBar, takeSaveKey } from "./registry";
import { CanvasStrip, ModeBarSlot, useCanvasStrips, useModeBar } from "./ModeBar";
import { saveKey } from "./saveKey";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const html = (c: FunctionComponent<any>, props: object = {}) => renderToStaticMarkup(createElement(c, props));
const hook = <T,>(fn: () => T): T => {
  let v!: T;
  renderToStaticMarkup(createElement(() => ((v = fn()), null)));
  return v;
};
const throws = (fn: () => unknown, re: RegExp) => {
  try {
    fn();
    return false;
  } catch (e) {
    return re.test(String((e as Error).message));
  }
};

// a) the mode bar
check(html(ModeBarSlot) === "" && !hook(useModeBar) && activeModeBar() === null, "no module: no mode bar, the window's grid as in Filum");
const offBar = showModeBar({ id: "k.bar", module: "k", render: () => createElement("span", null, "Font") });
const bar = html(ModeBarSlot);
check(bar === '<div class="nova-mode-bar" data-nova="k"><span>Font</span></div>' && hook(useModeBar), `a module's mode bar, marked data-nova (${bar})`);
check(throws(() => showModeBar({ id: "x.bar", module: "x", render: () => null }), /module "k" already shows one/), "a second mode bar: error naming the module that holds it");
offBar();
check(html(ModeBarSlot) === "" && !hook(useModeBar), "removed: no mode bar");
offBar();
check(activeModeBar() === null, "removing twice does nothing");

// b) the strips
check(html(CanvasStrip, { side: "top" }) === "" && html(CanvasStrip, { side: "bottom" }) === "" && hook(useCanvasStrips) === null, "no module: no strips, the center's grid as in Filum");
const offTop = showCanvasStrip({ id: "k.cassa", module: "k", side: "top", height: 60, render: () => createElement("i", null, "A B C") });
check(/^<div class="nova-canvas-strip nova-canvas-strip-top" data-nova="k" style="height:60px"><i>A B C<\/i><\/div>$/.test(html(CanvasStrip, { side: "top" })), "the top strip, marked data-nova, 60 px");
{ const b = html(CanvasStrip, { side: "bottom" }); check(/^<div class="nova-canvas-strip nova-canvas-strip-bottom" data-nova="core" style="height:0(px)?"><\/div>$/.test(b), `the other row is there, 0 px: the canvas keeps its row (${b})`); }
check(hook(useCanvasStrips) === "60px minmax(0, 1fr) 0px auto 36px", "the center's rows: the strip, the canvas, the player, the bottom bar");
const offBottom = showCanvasStrip({ id: "k.prova", module: "k", side: "bottom", height: 48, render: () => "prova" });
check(hook(useCanvasStrips) === "60px minmax(0, 1fr) 48px auto 36px" && canvasStrip("bottom")?.height === 48, "both strips: the canvas between them, smaller by 108 px");
check(throws(() => showCanvasStrip({ id: "x.t", module: "x", side: "top", height: 10, render: () => null }), /module "k" already shows one/), "one strip a side");
check(throws(() => showCanvasStrip({ id: "x.h", module: "x", side: "top", height: 0, render: () => null }), /height/), "a height above 0 px");
offTop();
offBottom();
check(html(CanvasStrip, { side: "top" }) === "" && hook(useCanvasStrips) === null, "removed: no strips");

// c) Ctrl S
const calls: string[] = [];
const fallback = async (saveAs: boolean) => void calls.push(`design ${saveAs}`);
const run = async () => {
  await saveKey(false, fallback);
  await saveKey(true, fallback);
  check(calls.join() === "design false,design true", "no module: Ctrl S and Ctrl Shift S save the design");
  calls.length = 0;
  const offSave = takeSaveKey({ id: "k.save", module: "k", save: (saveAs) => void calls.push(`font ${saveAs}`) });
  await saveKey(false, fallback);
  await saveKey(true, fallback);
  check(calls.join() === "font false,font true", "the module's mode: Ctrl S and Ctrl Shift S to the module, the design not saved");
  check(throws(() => takeSaveKey({ id: "x.save", module: "x", save: () => {} }), /module "k" already shows one/), "one module at a time");
  offSave();
  calls.length = 0;
  await saveKey(false, fallback);
  check(calls.join() === "design false" && saveKeyTaker() === null, "the mode over: Ctrl S saves the design again");

  // where they are wired
  const src = (f: string) => readFileSync(path.resolve(process.cwd(), "src", f), "utf8");
  const app = src("App.tsx");
  check(!/saveDocument/.test(app) && (app.match(/saveKey\(e\.shiftKey\)/g) ?? []).length === 2, "App.tsx: both places of Ctrl S go through saveKey");
  check(/<TitleBar \/>[\s\S]*<ModeBarSlot \/>\s*<ContextBar \/>/.test(app), "App.tsx: the mode bar between the title bar and the context bar");
  check(/<CanvasStrip side="top" \/>\s*<div style=\{\{ position: "relative"[\s\S]*?<\/div>\s*<CanvasStrip side="bottom" \/>/.test(app), "App.tsx: the canvas between the two strips");
  check(/onClick=\{\(\) => void saveKey\(\)\}/.test(src("components/MenuBar.tsx")), "the title bar's save button goes through saveKey");
  const menu = src("components/menuModel.ts");
  check(/filum\.menu\.save"\)[^\n]*saveKey\(\)/.test(menu) && /filum\.menu\.save_as"\)[^\n]*saveKey\(true\)/.test(menu), "File › Save and Save as go through saveKey");
  done("Font Creator 3B: mode bar, canvas strips, Ctrl S");
};
void run();
