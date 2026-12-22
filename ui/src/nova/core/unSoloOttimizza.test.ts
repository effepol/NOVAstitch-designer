// NOVAstitch (module 0, contract rev 2315): one way into Optimise. The thread panel's «Optimise stitch order» is gone (it
// ran the same optimizeOrder as the bar, module r's strada A, with another name); the menu's item stays, named as the bar's
// button, without the hint, and like the bar it becomes «De-optimise» (module r's run) on an optimised design.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { emptyDoc } from "../../store";
import { optimizeOrder } from "../../lib/actions";
import { buildMenus, flattenMenus, optimiseItem } from "../../components/menuModel";
import { registerDeoptimize } from "./optimizeButton";
import { t as coreT } from "./i18n";
import { t } from "../i18n/filum";

const src = (...p: string[]) => path.join(process.cwd(), "src", ...p);

// --- the thread panel has no Optimise button
const tm = readFileSync(src("components", "ThreadManager.tsx"), "utf8");
check(!/optimizeOrder|optimise_stitch_order|reorder_objects_to_minimise_colour/.test(tm), "the thread panel has no «Optimise stitch order» button");

// --- the menu: the bar's name, no hint
const doc = emptyDoc();
const plain = optimiseItem(doc);
check(plain.label === t("filum.barre.optimise").trim() && plain.run === optimizeOrder && !plain.hint, `the menu's item is the bar's «${t("filum.barre.optimise").trim()}», no hint, the same optimizeOrder`);
const inMenus = flattenMenus(buildMenus()).filter(({ item }) => item.run === optimizeOrder);
check(inMenus.length === 1, `one Optimise in the menus (${inMenus.map(({ path }) => path.join(" › ")).join("; ")})`);

// --- on an optimised design: «De-optimise», with module r's run, as the bar
let ran = 0;
const off = registerDeoptimize({ isOptimized: (d) => d === doc, run: async () => void ran++ });
const de = optimiseItem(doc);
check(de.label === coreT("core.deoptimize.button") && de.nova === "core", `on an optimised design the menu says «${coreT("core.deoptimize.button")}» (marked, as the bar)`);
de.run?.();
check(ran === 1, "and runs module r's De-optimise");
check(optimiseItem(emptyDoc()).label === t("filum.barre.optimise").trim(), "a design not optimised: Optimise");
off();
check(optimiseItem(doc).label === t("filum.barre.optimise").trim(), "nothing registered: Optimise");

done("un solo ingresso per Ottimizza (rev 2315)");
