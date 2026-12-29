// Module k (Font Creator): its place in the program, through module 0's
// registry: the panel (opened from Tools › Font Creator and from the View
// menu), the canvas layer of the open cell, the design followed while a cell
// is open; the corner at the foot of the tool rail (06/12).

import { createElement } from "react";
import { Type } from "lucide-react";
import "./texts";
import { registerCanvasLayer, registerLetterCell, registerMenuItem, registerPanel, registerRailCorner } from "../core/registry";
import { FontCreatorPanel } from "./FontCreatorPanel";
import { cellLayer } from "./layer";
import { exitLayer } from "./UscitaSezione";
import { registerIssueCheck } from "../core/issueChecks";
import { cellIssues, enterFontCreator, followDesign, fontStore, FONT_PANEL, loadTappe, session, setBenchRender, setModeBarRender } from "./session";
import { RedBar } from "./RedBar";
import { Cassa, RigaProva } from "./Banco";
import { isTauri } from "../../lib/platform";
import { browserPrefsStore, openPrefs, prefs } from "../core/prefs";
import { registerUserFonts } from "./source";
import { registerFontFiles } from "./nsdStore";
import { registerFontTaker } from "./NsdInstall";
import { registerCommand } from "../core/commands";
import { on } from "../core/events";
import { useStore } from "../../store";
import { setLetterEnds, splitLettering, type SetEndsParams } from "./lettering";
import { authorsPass } from "./authorLetters";
import { registerTextPass } from "../core/textPasses";
import { registerSlot } from "../core/slots";
import { LetteringSection } from "./LetteringSection";
import { warmBases } from "./letteringBase";

export { FONT_PANEL };

export function install(): () => void {
  // the red bar of the mode (k-11)
  setModeBarRender(() => createElement(RedBar));
  // the cassa above the canvas and the test line below it, in step 3 (k-12)
  setBenchRender({ top: () => createElement(Cassa), bottom: () => createElement(RigaProva) });
  const offs = [
    registerPanel({ id: FONT_PANEL, module: "k", title: "k.panel.title", order: 80, icon: Type, render: () => createElement(FontCreatorPanel) }),
    registerMenuItem({ id: "k.open", module: "k", menu: "Tools", label: "k.menu.open", run: () => enterFontCreator(), anchor: "k.menu" }),
    // the corner at the foot of the tool rail, on the bottom bar (06/12, «Correzioni dopo la 0.6.0-2»):
    // order 10, so Studio Assistito (order 0) takes the bottom place and this goes up one
    registerRailCorner({ id: "k.fontCreator", module: "k", label: "k.panel.title", icon: Type, order: 10, run: () => enterFontCreator(), active: () => session().mode }),
    registerCanvasLayer({ id: "k.cell", module: "k", ...cellLayer }),
    // NOVAstitch (module p, P19–P22): the red circle of the exit check on the open letter
    registerCanvasLayer({ id: "p.exit", module: "p", ...exitLayer }),
    // module m (B127): in the cell of a letter «Dividi e dirigi» keeps the jumps (the lettering trims at its real size)
    registerLetterCell(() => session().mode && !!session().editing),
    registerIssueCheck({ id: "k.cell", module: "k", check: (doc) => cellIssues(doc) }),
    followDesign(),
    // the fonts saved in FONT, in the lettering (k.25)
    registerUserFonts(fontStore),
    // NOVAstitch (module q, data, Architect): the font files (.nsd), in the lettering and when one is opened
    registerFontFiles(fontStore),
    registerFontTaker(fontStore),
    // NOVAstitch (module q, data, Architect): with a font that has recipes, every word is measured (recipe/measured.ts)
    // the lettering «a rami»: each letter sewn as a group, right after the layout (module 0's text pass, 06/12)
    registerTextPass({ id: "k.rami", module: "k", pass: (spec, objects, ctx) => authorsPass(spec, objects, ctx) }),
    // its section in a lettering's properties, after Stitches (module 0's slot)
    registerSlot({ id: "k.rami", module: "k", slot: "lettering", Component: LetteringSection }),
    // the commands of module b's row menu and markers (06/12, agreed with b)
    registerCommand<{ group: string }>({ id: "k.lettering.split", label: { it: "Spezza in caratteri", en: "Split into characters" }, apply: splitLettering }),
    registerCommand<SetEndsParams>({ id: "k.lettering.setEnds", label: { it: "Inizio e fine della lettera", en: "Letter start and end" }, apply: setLetterEnds }),
    on("doc.loaded", () => void warmBases(useStore.getState().doc)),
  ];
  // the step one was at with each font (k-10): the app's settings on the desktop, the browser's storage on the web
  (isTauri ? prefs() : openPrefs(browserPrefsStore()))
    .then(loadTappe)
    .catch((e) => console.warn("nova: the Font Creator starts from step 0 (settings not readable)", e));
  return () => offs.forEach((off) => off());
}
