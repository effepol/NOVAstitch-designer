// Zona alta a pulsantini (rev 2344, proposta approvata dal decisore): the top zone's buttons (Grid, Target, Start and
// end, Connections, Needle path, Cross…) as small icons, their name in the tooltip, another colour when on; the snaps
// (guides, nodes, grid, objects, hoop) in the same zone after a magnet; the View menu stays.
//   za.1 a button with an icon: no words, its name as aria-label and tooltip; a badge where it has one (the grid's step);
//   za.2 on: another colour (class "on"); off: none;
//   za.3 the five snaps after the others, a magnet with «Aggancia a» before them; a click switches each;
//   za.4 the other modules' buttons have their icon (c: grid, target, cross; b: start and end, connections; d: needle
//        path), marked; the grid's step as a badge;
//   za.5 the title bar draws them through module m's TopBarButtons (components/Bars.tsx, marked).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Target } from "lucide-react";
import { useStore } from "../../store";
import { registerToolbarButton, topBarButtons } from "../core/registry";
import { setLanguage, t } from "../core/i18n";
import { registerSnapButtons } from "./zonaAlta";
import { TopBarButtons } from "./TopBarButtons";
import { snapOn, setSnapOn } from "./guide";
import "./texts";

setLanguage("it");
const html = () => renderToStaticMarkup(createElement(TopBarButtons));
const button = (h: string, name: string) => h.match(new RegExp(`<button[^>]*aria-label="${name.replace(/[()]/g, "\\$&")}"[^>]*>(.*?)</button>`));
const words = (inner: string) => inner.replace(/<[^>]*>/g, "").trim();

let on = false;
registerToolbarButton({ id: "x.target", module: "c", order: 20, label: "m.guide.show", title: "m.snap.menu", icon: Target, run: () => (on = !on), active: () => on });
registerToolbarButton({ id: "x.step", module: "c", order: 10, label: "m.guide.clear", icon: Target, badge: () => "10", run: () => {} });
registerToolbarButton({ id: "x.text", module: "c", order: 15, label: "m.snap.ctrlHint", run: () => {} });
const offSnaps = registerSnapButtons();

// za.1
let h = html();
const tb = button(h, t("m.guide.show"));
check(!!tb && words(tb[1]) === "" && new RegExp(`title="${t("m.guide.show")}`).test(tb[0]) && /<svg/.test(tb[1]), `za.1 icon only, its name as aria-label and tooltip (${tb?.[0]})`);
const st = button(h, t("m.guide.clear"));
check(!!st && words(st[1]) === "10", `za.1 the grid's step as a badge (${st ? words(st[1]) : "missing"})`);
check(h.includes(`>${t("m.snap.ctrlHint")}</button>`), "za.1 a button without an icon keeps its words");

// za.2
check(!/class="[^"]*\bon\b/.test(tb![0]), "za.2 off: no colour");
on = true;
h = html();
check(/class="[^"]*\bon\b/.test(button(h, t("m.guide.show"))![0]), "za.2 on: another colour");

// za.3
const ids = topBarButtons().map((b) => b.id);
const snapIds = ["m.snap.guides", "m.snap.nodes", "m.snap.grid", "m.snap.objects", "m.snap.hoop"];
check(snapIds.every((id) => ids.includes(id)) && snapIds.every((id, i) => i === 0 || ids.indexOf(id) > ids.indexOf(snapIds[i - 1])), `za.3 the five snaps in order (${ids.join(" ")})`);
check(new RegExp(`class="nova-bar-group"[^>]*title="${t("m.snap.menu")}"`).test(h) && h.indexOf("nova-bar-group") < h.indexOf(`aria-label="${t("m.snap.nodes")}"`), "za.3 a magnet with «Aggancia a» before them");
setSnapOn({ guides: true, grid: true, hoop: true });
useStore.setState({ smartGuides: true, prefs: { ...useStore.getState().prefs, snapPoints: true } });
const run = (id: string) => topBarButtons().find((b) => b.id === id)!.run();
run("m.snap.guides");
run("m.snap.grid");
run("m.snap.hoop");
run("m.snap.nodes");
run("m.snap.objects");
const s = useStore.getState();
check(!snapOn().guides && !snapOn().grid && !snapOn().hoop && !s.prefs.snapPoints && !s.smartGuides, "za.3 a click switches each snap");
h = html();
const offTags = snapIds.map((id) => button(h, t(id))?.[0] ?? `missing ${id}`);
check(offTags.every((b) => !b.startsWith("missing") && !/class="[^"]*\bon\b/.test(b)), `za.3 off ones without colour (${offTags.filter((b) => /\bon\b|missing/.test(b)).join(" ")})`);
run("m.snap.guides");
check(/class="[^"]*\bon\b/.test(button(html(), t("m.snap.guides"))![0]), "za.3 on again: coloured");
offSnaps();

// za.4
const src = (f: string) => readFileSync(`src/nova/${f}`, "utf8");
const c = src("view-aids/install.ts"), b = src("sequence/canvas.ts"), d = src("needle-path/install.ts");
const marked = (s: string) => /NOVAstitch \(module m, rev 2344\)/.test(s);
check(/id: "c\.gridStep"[\s\S]{0,400}icon: /.test(c) && /id: "c\.target"[^\n]*icon: /.test(c) && /id: "c\.cursorMode"[\s\S]{0,400}icon: /.test(c) && /badge: /.test(c) && marked(c), "za.4 c: grid (with its step), target, cross");
check(/id: "b\.startEnd"[^\n]*icon: /.test(b) && /id: "b\.links"[^\n]*icon: /.test(b) && marked(b), "za.4 b: start and end, connections");
check(/id: "d\.needlePath"[\s\S]{0,300}icon: /.test(d) && marked(d), "za.4 d: needle path");

// za.5
const bars = readFileSync("src/components/Bars.tsx", "utf8");
check(/<TopBarButtons \/>/.test(bars) && !/topBarButtons\(\)\.map/.test(bars) && /NOVAstitch \(module m, rev 2344\)/.test(bars), "za.5 the title bar draws them through TopBarButtons (marked)");

done("zona alta");
