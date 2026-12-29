// Interface of 0.3 (the human decision-maker, 02/12; test i3.3, module 0's part): the
// Layers tab is gone from the left panel (its functions are in module b's
// Sequence panel: eye, lock, preview, groups, pictures), and with it its
// «collapse groups» button. Thumb (an object's small picture) stays, exported
// for module b. The old panel, its filter and their texts are gone (keys in «tolte»).

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyDoc, useStore } from "../../store";
import { registerPanel } from "./registry";
import { setLanguage } from "./i18n";
import { OutlinePanel } from "../../components/Panels";
import * as Dock from "../../components/Dock";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
setLanguage("en");
check(useStore.getInitialState().outlineTab === "b.sequence", "at start the left panel shows Sequence");
registerPanel({ id: "b.sequence", module: "b", title: "b.title", render: () => createElement("p", null, "SEQUENZA") });
const doc = { ...emptyDoc() };
useStore.setState({ doc, outlineTab: "b.sequence" });
Object.assign(useStore.getInitialState(), { doc, outlineTab: "b.sequence" });
const html = renderToStaticMarkup(createElement(OutlinePanel, { side: "left", mainRef: { current: null } as never }));
const tabs = [...html.matchAll(/role="tab"[^>]*>(.*?)<\/button>/g)].map((m) => m[1].replace(/<[^>]+>/g, ""));
check(!tabs.some((x) => /^Layers/.test(x)), `no Layers tab (tabs: ${tabs.join(" | ")})`);
// NOVAstitch (module m, rev 2332, point 4: B): Issues is an icon, its name as aria-label
check(html.includes("SEQUENZA") && /role="tab"[^>]*aria-label="Issues"/.test(html), "Sequence shown, Issues there");
check(!/Collapse all groups|Expand all groups/.test(html), "no «collapse groups» button");
const panels = src("components", "Panels.tsx");
check(!/LayersPanel|FoldAllGroups|id: "layers"/.test(panels), "Panels.tsx: no Layers tab, no FoldAllGroups");
check(typeof Dock.Thumb === "function" && !("LayersPanel" in Dock) && !("FoldAllGroups" in Dock), "Dock.tsx exports Thumb for module b; LayersPanel and FoldAllGroups are gone");
check(!/KIND_FILTERS/.test(src("lib", "layerTools.ts")), "KIND_FILTERS (the Layers filter) is gone");
check(typeof Dock.setGroupsFolded === "function", "setGroupsFolded stays (module b uses it)");
setLanguage("it");
done("interfaccia 0.3, niente Livelli");
