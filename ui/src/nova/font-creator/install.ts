// Module k (Font Creator): its place in the program, through module 0's
// registry: the panel (opened from Tools › Font Creator and from the View
// menu), the canvas layer of the open cell, the design followed while a cell
// is open.

import { createElement } from "react";
import { Type } from "lucide-react";
import "./texts";
import { registerCanvasLayer, registerMenuItem, registerPanel } from "../core/registry";
import { FontCreatorPanel } from "./FontCreatorPanel";
import { cellLayer } from "./layer";
import { registerIssueCheck } from "../core/issueChecks";
import { cellIssues, enterFontCreator, followDesign, fontStore, FONT_PANEL, loadTappe, setBenchRender, setModeBarRender } from "./session";
import { RedBar } from "./RedBar";
import { Cassa, RigaProva } from "./Banco";
import { isTauri } from "../../lib/platform";
import { browserPrefsStore, openPrefs, prefs } from "../core/prefs";
import { registerUserFonts } from "./source";

export { FONT_PANEL };

export function install(): () => void {
  // the red bar of the mode (k-11)
  setModeBarRender(() => createElement(RedBar));
  // the cassa above the canvas and the test line below it, in step 3 (k-12)
  setBenchRender({ top: () => createElement(Cassa), bottom: () => createElement(RigaProva) });
  const offs = [
    registerPanel({ id: FONT_PANEL, module: "k", title: "k.panel.title", order: 80, icon: Type, render: () => createElement(FontCreatorPanel) }),
    registerMenuItem({ id: "k.open", module: "k", menu: "Tools", label: "k.menu.open", run: () => enterFontCreator(), anchor: "k.menu" }),
    registerCanvasLayer({ id: "k.cell", module: "k", ...cellLayer }),
    registerIssueCheck({ id: "k.cell", module: "k", check: (doc) => cellIssues(doc) }),
    followDesign(),
    // the fonts saved in FONT, in the lettering (k.25)
    registerUserFonts(fontStore),
  ];
  // the step one was at with each font (k-10): the app's settings on the desktop, the browser's storage on the web
  (isTauri ? prefs() : openPrefs(browserPrefsStore()))
    .then(loadTappe)
    .catch((e) => console.warn("nova: the Font Creator starts from step 0 (settings not readable)", e));
  return () => offs.forEach((off) => off());
}
