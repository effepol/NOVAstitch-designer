// NOVAstitch (rev 3071): Filum's Shape Builder is out of the program: «Combine shapes» does it.
//   sb.1 no way in: rail, key, menus (Find a command reads them), shortcuts
//   sb.2 «Divide into regions» stays, and the key B is free
//   sb.3 a border that crosses itself: the advice names the nodes, and moving a point does solve it

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ToolRail } from "../../components/Bars";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import { shapeProblems } from "../../lib/shapeCheck";
import type { DesignObject, Vec2 } from "../../types";
import { t } from "../i18n/filum";
import { setLanguage } from "./i18n";
import { FILUM_TOOL_KEYS, toolForKey } from "./registry";

type Item = Exclude<MenuItem, "-">;
const flat = (items: MenuItem[]): Item[] => items.flatMap((i) => (i === "-" ? [] : [i, ...flat(i.sub ?? [])]));
const word = { it: /generatore di forme/i, en: /shape builder/i };
for (const lang of ["it", "en"] as const) {
  setLanguage(lang);
  const all = flat(Object.values(buildMenus()).flat());
  check(all.length > 100 && !all.some((i) => word[lang].test(`${i.label} ${i.hint ?? ""}`) || i.kbd === "B"), `sb.1 ${lang}: no menu item, no B`);
  check(!word[lang].test(renderToStaticMarkup(createElement(ToolRail))), `sb.1 ${lang}: no button in the rail`);
  check(all.some((i) => i.label === t("filum.menu.divide_into_regions")), `sb.2 ${lang}: «Divide into regions» stays`);
}
check(!readFileSync("src/components/Dialogs.tsx", "utf8").includes("shape_builder"), "sb.1 not among the shortcuts");
check(!/: "builder"/.test(readFileSync("src/App.tsx", "utf8")) && !FILUM_TOOL_KEYS.includes("b") && !toolForKey("b"), "sb.2 the key B is free");

const shape = (pts: Vec2[]) => ({ id: "a", visible: true, paths: [{ closed: true, nodes: pts.map((p) => ({ p })) }], stitch: { type: "fill", method: "tatami" } }) as unknown as DesignObject;
for (const lang of ["it", "en"] as const) {
  setLanguage(lang);
  const warned = shapeProblems(shape([[0, 0], [20, 22], [20, 0], [0, 15]]));
  check(warned.length === 1 && !!warned[0].at && warned[0].detail.includes(t("filum.barre.edit_nodes")) && warned[0].detail.includes("(A)") && !word[lang].test(warned[0].detail), `sb.3 ${lang}: the advice names the node tool`);
}
check(!shapeProblems(shape([[0, 0], [20, 0], [20, 22], [0, 15]])).length, "sb.3 the points moved, no crossing: no warning");
done("no Shape Builder");
