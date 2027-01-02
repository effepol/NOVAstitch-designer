// Module k (Font Creator): the icon in the corner at the foot of the tool rail (k.40; the human decision-maker,
// 06/12, «Correzioni dopo la 0.6.0-2»).
// - the Font Creator's icon is in module 0's corner (registerRailCorner), on the bottom bar, marked "k"
//   and named with the panel's title
// - a click opens the mode as Tools › Font Creator… does; pressed while in the mode
// - Tools › Font Creator… stays
// - the place comes from the registry's order (10): Studio Assistito (order 0) takes the bottom and the
//   Font Creator goes up one, no fixed positions
// - removed with the module: no corner left

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { menuItems, railCorner, registerRailCorner } from "../core/registry";
import { ToolRail } from "../../components/Bars";
import { install } from "./install";
import { wireAppEngine } from "./fontkit";
import { closeFontCreator, session } from "./session";

(async () => {
  setLanguage("it");
  const off = install();
  await wireAppEngine();
  const rail = () => renderToStaticMarkup(createElement(ToolRail));
  const corner = (html: string) => html.slice(html.indexOf("rail-corner"));
  const titles = (html: string) => [...html.matchAll(/<button[^>]*title="([^"]*)"/g)].map((m) => m[1]);

  let html = rail();
  check(/<div class="rail-corner" data-nova="core"><button data-nova="k"[^>]*title="Creatore di font"/.test(html), "k.40 the icon in the corner at the foot of the rail, marked k, named «Creatore di font»");
  check(railCorner().map((c) => c.id).join() === "k.fontCreator" && railCorner()[0].order === 10, "k.40 …registered with order 10");
  check(/aria-pressed="false"/.test(corner(html)), "k.40 outside the mode: not pressed");
  check(menuItems().some((m) => m.id === "k.open" && m.menu === "Tools"), "k.40 Tools › Creatore di font… stays");

  railCorner().find((c) => c.id === "k.fontCreator")!.run();
  check(session().mode, "k.40 a click on the icon opens the mode, as the menu does");
  html = rail();
  check(/class="icon-btn on"[^>]*title="Creatore di font"[^>]*aria-pressed="true"/.test(html), "k.40 in the mode: pressed");
  closeFontCreator();
  check(!session().mode && /aria-pressed="false"/.test(corner(rail())), "k.40 «Esci»: not pressed any more");

  const Icon = () => createElement("svg");
  const offStudio = registerRailCorner({ id: "test.studio", module: "p", label: "k.panel.title", icon: Icon, order: 0, run: () => {} });
  check(railCorner().map((c) => c.id).join() === "k.fontCreator,test.studio", "k.40 with a corner of order 0 (Studio Assistito): it takes the bottom, the Font Creator one place up");
  check(titles(corner(rail())).length === 2, "k.40 …two buttons in the corner");
  offStudio();

  off();
  check(railCorner().length === 0 && !/rail-corner/.test(rail()), "k.40 the module removed: no corner left");
  done("Font Creator: the icon in the rail's corner (k.40)");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
