// Interface, notes of 01/12 (module 0, the human decision-maker):
// 0.ui.1 a registered drawing tool with hint(): its label shows at the bottom
//        centre for 10 s when the tool is chosen, and again at every new choice
//        (as pen, curve and satin's hints, nova/core/canvasHint.ts);
// 0.ui.2 Studio with an empty design: no welcome page; Assisted: it is there;
// 0.ui.3 a tool with after: "guides" sits right after the stitch direction
//        lines and before the rectangle; without after, at the end.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore } from "../../store";
import { drawingToolHint, railTools, registerDrawingTool } from "./registry";
import { hintVisible, markToolPicked } from "./canvasHint";
import { setModeSource, welcomePageShown } from "./mode";
import { ToolRail } from "../../components/Bars";
import { t } from "../i18n/filum";

const Icon = () => createElement("svg", { "data-icon": "x" });
const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");

// --- 0.ui.1 the tool's hint
let text: string | null = "Clic: primo punto";
const offA = registerDrawingTool({ id: "test.dopo", module: "test", label: "test.dopo", icon: Icon, after: "guides", hint: () => text, onPointer: () => {} });
const offB = registerDrawingTool({ id: "test.fondo", module: "test", label: "test.fondo", icon: Icon, onPointer: () => {} });
const offC = registerDrawingTool({ id: "test.rotto", module: "test", label: "test.rotto", icon: Icon, hint: () => { throw new Error("rotto"); }, onPointer: () => {} });
check(drawingToolHint("test.dopo") === "Clic: primo punto", "the hint of a registered tool");
text = null;
check(drawingToolHint("test.dopo") === null, "hint() null: no label");
text = "Clic: secondo punto";
check(drawingToolHint("test.dopo") === "Clic: secondo punto", "the hint can change with the tool's state");
check(drawingToolHint("test.fondo") === null && drawingToolHint("pen") === null, "no hint(): no label (Filum's tools keep their own)");
check(drawingToolHint("test.rotto") === null, "a hint() that fails shows nothing, the canvas goes on");
markToolPicked(1000);
check(hintVisible(1000 + 9_999, false) && !hintVisible(1000 + 10_000, false), "the same 10 s as pen, curve and satin");
useStore.getState().setTool("test.dopo" as never);
check(hintVisible(Date.now() + 5_000, false), "choosing the tool (again) starts the 10 s again");
const canvas = src("canvas", "Canvas.tsx");
check(/drawingToolHint\(s\.tool\)/.test(canvas) && /tooltip: hintVisible\(Date\.now\(\), !!dragRef\.current\) \? iRef\.current\.tooltip : null/.test(canvas), "the canvas draws it as the label, at the bottom centre, by the same rule");

// --- 0.ui.3 where the tools go in the rail
const r = railTools();
check(r.after.get("guides")?.map((d) => d.id).join() === "test.dopo", "after: \"guides\" goes after the stitch direction lines");
check(r.end.map((d) => d.id).join() === "test.fondo,test.rotto", "without after: at the end");
const ghost = registerDrawingTool({ id: "test.fantasma", module: "test", label: "test.fantasma", icon: Icon, after: "nessuno" as never, onPointer: () => {} });
check(railTools().end.some((d) => d.id === "test.fantasma"), "after a tool that is not in the rail: at the end, never lost");
ghost();
const rail = renderToStaticMarkup(createElement(ToolRail));
const titleOf = (s: string) => rail.indexOf(`title="${s}`);
const g = titleOf(t("filum.barre.stitch_direction_d_drag_across"));
const re = titleOf(t("filum.barre.rectangle_r"));
const dopo = titleOf("test.dopo");
check(dopo > g && g >= 0 && dopo < re, `right after the stitch direction lines, before the rectangle (${g} < ${dopo} < ${re})`);
const between = rail.slice(g, re);
check(!between.includes("grp-sep"), "no separate group around it");
const fondo = rail.indexOf('title="test.fondo"');
check(fondo > titleOf(t("filum.barre.gradient_g_colour_gradients_density")) && fondo < titleOf("test.rotto"), "without after: after Filum's tools, in their order, as before");
check((rail.match(/data-nova="test"/g) ?? []).length === 3, "every module tool marked data-nova");
offA(); offB(); offC();
const plain = renderToStaticMarkup(createElement(ToolRail));
check(!/data-nova="test"/.test(plain), "tools removed, the rail is Filum's again");

// --- 0.ui.2 the welcome page
setModeSource(() => "studio");
check(!welcomePageShown(0), "Studio, empty design: no welcome page, the canvas stays empty");
setModeSource(null);
check(!welcomePageShown(0), "no mode set (Studio by default): no welcome page");
setModeSource(() => "assisted");
check(welcomePageShown(0), "Assisted, empty design: the welcome page");
check(!welcomePageShown(3), "Assisted with a design: no welcome page");
setModeSource(null);
const app = src("App.tsx");
check(/function EmptyHint\(\) \{[\s\S]{0,400}if \(!welcomePageShown\(n\)\) return null;/.test(app), "Filum's welcome page (App.tsx EmptyHint) asks the mode");

done("interfaccia, note del 01/12");
