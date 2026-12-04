// Module k (Font Creator): its place in the program, through module 0's
// registry: the panel (opened from Tools › Font Creator and from the View
// menu), the canvas layer of the open cell, the design followed while a cell
// is open.

import { createElement } from "react";
import { Type } from "lucide-react";
import "./texts";
import { registerCanvasLayer, registerMenuItem, registerPanel } from "../core/registry";
import { openPanel } from "../core/openPanels";
import { FontCreatorPanel } from "./FontCreatorPanel";
import { cellLayer } from "./layer";
import { registerIssueCheck } from "../core/issueChecks";
import { cellIssues, followDesign, fontStore } from "./session";
import { registerUserFonts } from "./source";

export const FONT_PANEL = "k.fontCreator";

export function install(): () => void {
  const offs = [
    registerPanel({ id: FONT_PANEL, module: "k", title: "k.panel.title", order: 80, icon: Type, render: () => createElement(FontCreatorPanel) }),
    registerMenuItem({ id: "k.open", module: "k", menu: "Tools", label: "k.menu.open", run: () => openPanel(FONT_PANEL), anchor: "k.menu" }),
    registerCanvasLayer({ id: "k.cell", module: "k", ...cellLayer }),
    registerIssueCheck({ id: "k.cell", module: "k", check: (doc) => cellIssues(doc) }),
    followDesign(),
    // the fonts saved in FONT, in the lettering (k.25)
    registerUserFonts(fontStore),
  ];
  return () => offs.forEach((off) => off());
}
