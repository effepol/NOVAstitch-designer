// Prova del decisore sulla build .1 (rev 2338): with the «Angoli» tool the pointer vanished on the canvas. Cause: the
// tool refuses module c's cross (crosshair: false, it shows a hand), but with a cross on the canvas hid the system
// cursor whatever the tool: neither cross nor pointer. And Preferences' English text named a menu that is gone.
//   ac.1 cross on, «Angoli»: the system cursor stays (its hand); a tool that shows the cross: hidden, as before;
//   ac.2 cross off: never hidden;
//   ac.3 the canvas asks per tool (Canvas.tsx), not only whether a cross is on;
//   ac.4 Preferences' text names View ▸ Snap to in every language that has it; the English one is an i.3 exception
//        («chiavi», decided by the Architect, rev 2338).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import { setSystemCursorHidden, systemCursorHiddenFor } from "../core/registry";
import { CORNER_TOOL, registerCornerTool } from "./cornerTool";

const off = registerCornerTool();
setSystemCursorHidden(true);
check(!systemCursorHiddenFor(CORNER_TOOL), "ac.1 cross on, «Angoli»: the system cursor stays");
check(systemCursorHiddenFor("pen") && systemCursorHiddenFor("select"), "ac.1 cross on, a tool with the cross: hidden as before");
setSystemCursorHidden(false);
check(!systemCursorHiddenFor(CORNER_TOOL) && !systemCursorHiddenFor("pen"), "ac.2 cross off: never hidden");
off();

const canvas = readFileSync("src/canvas/Canvas.tsx", "utf8");
check(/systemCursorHiddenFor\(tool\) \? " nova-no-cursor"/.test(canvas) && !/systemCursorHidden\(\) \? " nova-no-cursor"/.test(canvas), "ac.3 the canvas asks for the tool in use");

const it = JSON.parse(readFileSync("src/nova/i18n/filum/it.json", "utf8"));
const en = JSON.parse(readFileSync("src/nova/i18n/filum/en.json", "utf8"));
const exc = JSON.parse(readFileSync("src/nova/i18n/filum/eccezioni-i3.json", "utf8"));
const K = "filum.finestre.smart_guides_and_point_snapping";
check(it[K].includes("Visualizza ▸ Aggancia a") && en[K].includes("View ▸ Snap to") && !en[K].includes("View ▸ Snapping"), `ac.4 both languages name the menu as it is («${en[K]}»)`);
check(K in exc.chiavi && /2338/.test(exc.chiavi[K]), "ac.4 the English change is an i.3 exception (rev 2338)");

done("angoli — il puntatore resta");
