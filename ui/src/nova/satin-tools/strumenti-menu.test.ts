// Nomi del menu Strumenti (rev 2329, 2332, punto 3): module m's tools show a short name in the Tools menu and their
// description in the item's tooltip (hint); the rail's tooltip keeps the description.
//   sm.1 each of m's four tools: in the menu its short name (Italian and English), the description as hint;
//   sm.2 the short name is the description's own name (the words before «:»);
//   sm.3 a module tool without a short name keeps its name in the menu, with no hint (as before);
//   sm.4 each tool once: «Direzioni» (in place of Stitch direction, placed after it) was listed twice;
//   sm.5 a tool in place of a Filum tool, «after» a tool the menu does not have: in the replaced tool's place (0's note on #478).

import { check, done } from "../core/testkit";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import { registerDrawingTool } from "../core/registry";
import { registerSatinTools } from "./tools";
import { registerCornerTool } from "./cornerTool";
import { setLanguage, t } from "../core/i18n";
import { t as filumT } from "../i18n/filum";
import "./texts";

const offs = [registerSatinTools(), registerCornerTool()];
const TOOLS = ["twoRails", "split", "directions", "corners"] as const;
const entries = (): Exclude<MenuItem, "-">[] => buildMenus().Tools.filter((it): it is Exclude<MenuItem, "-"> => it !== "-");

for (const lang of ["it", "en"] as const) {
  setLanguage(lang);
  const items = entries();
  for (const id of TOOLS) {
    const name = t(`m.tool.name.${id}`);
    const desc = t(`m.tool.${id}`);
    const it = items.find((x) => x.label === name);
    check(!!it && it.nova === "m" && it.hint === desc && !items.some((x) => x.label === desc), `sm.1 ${lang} ${id}: «${name}» in the menu, the description as hint`);
    check(desc.split(":")[0].trim() === name && name.split(" ").length <= 4, `sm.2 ${lang} ${id}: «${name}» is the description's own name`);
  }
}

setLanguage("en");
const seen = entries().map((x) => x.label);
check(TOOLS.every((id) => seen.filter((l) => l === t(`m.tool.name.${id}`)).length === 1) && !seen.includes(filumT("filum.menu.stitch_direction")), `sm.4 each of m's tools once, Stitch direction gone (${seen.join(", ")})`);
const off = registerDrawingTool({ id: "x.prova", module: "x", label: "m.tool.split", icon: () => null, onPointer: () => {} });
const plain = entries().find((x) => x.nova === "x");
check(!!plain && plain.label === t("m.tool.split") && plain.hint === undefined, "sm.3 a tool without a short name: its name, no hint (as before)");
off();
offs.forEach((f) => f());
const offR = registerDrawingTool({ id: "x.altrove", module: "x", label: "m.tool.split", replaces: "guides", after: "nessuno" as never, icon: () => null, onPointer: () => {} });
const labels = entries().map((x) => x.label);
check(labels.filter((l) => l === t("m.tool.split")).length === 1 && labels.indexOf(t("m.tool.split")) === labels.indexOf(filumT("filum.menu.gradient")) + 1, `sm.5 «after» a tool not in the menu: in the replaced tool's place (${labels.join(", ")})`);
offR();
done("strumenti — nomi del menu");
