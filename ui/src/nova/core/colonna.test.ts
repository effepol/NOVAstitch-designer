// The tool rail after 0.6 (il decisore umano, 06/12, «Correzioni dopo la 0.6.0-2»):
// 1 a tool that replaces one of Filum's chooses its place with `after`, like the others (module m: Satin,
//   Two-rail satin, Split and direct, Directions; the key D stays);
// 2 the corner at the foot of the rail, on the bottom bar (registerRailCorner): buttons that open a mode or a
//   panel, ordered from the bottom (the Font Creator now, Studio Assistito below it later); without room it
//   follows the tools, never over them;
// 3 without hooks the rail is the same as today.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore } from "../../store";
import { railCorner, railTools, registerDrawingTool, registerRailCorner, toolForKey } from "./registry";
import { ToolRail } from "../../components/Bars";
import { addCatalog, setLanguage } from "./i18n";
import { t } from "../i18n/filum";

setLanguage("en");
const Icon = () => createElement("svg", { "data-icon": "x" });
const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");
const rail = () => renderToStaticMarkup(createElement(ToolRail));
const titles = (html: string) => [...html.matchAll(/<button[^>]*title="([^"]*)"/g)].map((m) => m[1].replace(/&#x27;/g, "'").replace(/&amp;/g, "&"));
addCatalog(
  { "test.due": "Satin a due binari", "test.dividi": "Dividi e dirigi", "test.direzioni": "Direzioni", "test.font": "Font Creator", "test.studio": "Studio Assistito" },
  { "test.due": "Two-rail satin", "test.dividi": "Split and direct", "test.direzioni": "Directions", "test.font": "Font Creator", "test.studio": "Assisted Studio" },
);

// 3 nothing registered: the rail as today
const today = rail();
check(!/rail-corner/.test(today) && railCorner().length === 0, "3 nothing registered: no corner");
const spool = t("filum.barre.thread_colours");
check(titles(today).at(-1) === spool && /<\/button><\/nav>$/.test(today), "the rail ends with Import, Digitize and Thread colours, as in Filum");

// 1 the order: module m's tools as they register (Two-rail satin, Split and direct after "guides", then Directions)
const satin = t("filum.barre.satin_column_s_click_drag");
const offs = [
  registerDrawingTool({ id: "m.twoRails", module: "m", label: "test.due", icon: Icon, key: "W", after: "guides", onPointer: () => {} }),
  registerDrawingTool({ id: "m.split", module: "m", label: "test.dividi", icon: Icon, key: "K", after: "guides", onPointer: () => {} }),
];
const at = (html: string) => {
  const l = titles(html);
  const i = l.indexOf(satin);
  return l.slice(i, i + 5);
};
let off = registerDrawingTool({ id: "m.directions", module: "m", label: "test.direzioni", icon: Icon, key: "D", replaces: "guides", onPointer: () => {} });
check(at(rail()).join(" | ") === [satin, "Directions (D)", "Two-rail satin (W)", "Split and direct (K)", t("filum.barre.rectangle_r")].join(" | "), `1 without after: in Filum's place, first after Satin, as on 05/12 (${at(rail()).join(" | ")})`);
off();
off = registerDrawingTool({ id: "m.directions", module: "m", label: "test.direzioni", icon: Icon, key: "D", replaces: "guides", after: "guides", onPointer: () => {} });
check(at(rail()).join(" | ") === [satin, "Two-rail satin (W)", "Split and direct (K)", "Directions (D)", t("filum.barre.rectangle_r")].join(" | "), `with after: "guides": Satin, Two-rail satin, Split and direct, Directions (${at(rail()).join(" | ")})`);
check(railTools().after.get("guides")?.map((d) => d.id).join() === "m.twoRails,m.split,m.directions" && !railTools().end.length, "in the registry: in after's place, in the order they register");
check(toolForKey("d")?.id === "m.directions" && !titles(rail()).includes(t("filum.barre.stitch_direction_d_drag_across")), "the key D stays the new tool's, and Filum's Stitch direction is still gone");
useStore.getState().setTool("guides" as never);
check(useStore.getState().tool === "m.directions", "Filum's ways to Stitch direction still open it");
useStore.getState().setTool("select");
off();
for (const o of offs) o();

// 2 the corner
let fontOpen = false;
const ran: string[] = [];
const offFont = registerRailCorner({ id: "k.fontCreator", module: "k", label: "test.font", icon: Icon, order: 10, run: () => ran.push("k"), active: () => fontOpen });
let html = rail();
check(/<div class="rail-corner" data-nova="core"><button data-nova="k"[^>]*title="Font Creator"[^>]*>/.test(html), "2 a corner button: in the corner, marked with its module and with its name");
check(html.indexOf(`title="${spool}"`) < html.indexOf("rail-corner") && /<\/div><\/nav>$/.test(html), "the corner is the rail's last part, after Thread colours (on the bottom bar)");
check(/aria-pressed="false"/.test(html.slice(html.indexOf("rail-corner"))) && !/class="icon-btn on"[^>]*title="Font Creator"/.test(html), "closed: not pressed");
fontOpen = true;
html = rail();
check(/class="icon-btn on"[^>]*title="Font Creator"[^>]*aria-pressed="true"/.test(html), "open (active): pressed");
railCorner()[0].run();
check(ran.join() === "k", "a click runs it");
const offStudio = registerRailCorner({ id: "p.studio", module: "p", label: "test.studio", icon: Icon, order: 0, run: () => ran.push("p") });
html = rail();
const corner = titles(html.slice(html.indexOf("rail-corner")));
check(corner.join() === "Font Creator,Assisted Studio" && railCorner().map((c) => c.id).join() === "k.fontCreator,p.studio", `order from the bottom: Studio Assistito (order 0) on the bottom bar, the Font Creator one place up (${corner.join(" | ")})`);
const offBad = registerRailCorner({ id: "x.bad", module: "x", label: "test.font", icon: Icon, order: 5, run: () => {}, active: () => { throw new Error("rotto"); } });
check(/data-nova="x" class="icon-btn "[^>]*aria-pressed="false"/.test(rail()), "an active() that fails: shown, not pressed; the rail goes on");
offBad();
let twice = false;
try {
  registerRailCorner({ id: "k.fontCreator", module: "k2", label: "test.font", icon: Icon, run: () => {} });
} catch {
  twice = true;
}
check(twice, "the same id twice is refused");

// the corner's place: after the empty space, on the bottom bar; without room it follows the tools (no overlap)
const css = readFileSync(path.join(process.cwd(), "src", "styles.css"), "utf8");
const rule = css.match(/\.toolrail \.rail-corner \{([^}]*)\}/)?.[1] ?? "";
check(/display: flex;/.test(rule) && /flex-direction: column;/.test(rule) && /margin-top: auto;/.test(rule) && /padding-top: var\(--sp-3\);/.test(rule), "CSS: pushed to the foot of the rail (margin-top: auto), with a gap above it");
check(!/position:\s*(absolute|fixed|sticky)/.test(rule), "CSS: in the flow of the rail, not laid over it: in a low window it comes after the tools");
check(/\.toolrail \{[^}]*flex-direction: column;[^}]*overflow-y: auto;/.test(css), "the rail is a column that scrolls when it has no room (Filum's)");
// contract rev 1894: closed, the theme's text colour (light grey on the dark theme); open, the accent chosen in the theme
const closed = css.match(/\.toolrail \.rail-corner \.icon-btn \{([^}]*)\}/)?.[1] ?? "";
const open = css.match(/\.toolrail \.rail-corner \.icon-btn\.on \{([^}]*)\}/)?.[1] ?? "";
check(/color: var\(--text\);/.test(closed), "rev 1894 closed: the icon in the theme's text colour (#dddddd, light grey, on the dark theme)");
check(/color: var\(--accent\);/.test(open) && /background: var\(--accent-soft\);/.test(open), "rev 1894 open: the icon in the theme's accent, on a soft accent");
check(/\[data-theme="dark"\] \{[^}]*--text: #dddddd;/.test(css), "the dark theme's text colour is light grey");

// 3 removed: the rail as before
offStudio();
offFont();
check(rail() === today && railCorner().length === 0, "3 removed: the rail is exactly as before");
check(/\{!isReplaced\(t\.tool\) && <RailButton/.test(src("components", "Bars.tsx")) && /corner\.length > 0 &&/.test(src("components", "Bars.tsx")), "Bars.tsx: Filum's RAIL as it was, the corner only with buttons");

done("tool rail after 0.6 (order and corner)");
