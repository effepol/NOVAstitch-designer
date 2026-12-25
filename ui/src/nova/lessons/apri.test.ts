// NOVAstitch (module m for module g, B68 point 1, B71): Aiuto ▸ Lezioni opens the Lessons tab, as Visualizza ▸
// Lezioni does. Found by w: the Help item showed the tab only if it was already open (it chose it without opening it).
//
// lo.1 from the Help menu, the Lessons tab closed: it opens, it is shown, the panel on the left is visible.
// lo.2 already open: it is shown again, still once in the open tabs.

import { check, done } from "../core/testkit";
import { useStore } from "../../store";
import { menuItems } from "../core/registry";
import { closePanel, isPanelOpen, openPanelIds } from "../core/openPanels";
import { installLessonsUi, LESSONS_PANEL } from "./install";

const off = installLessonsUi();
const help = menuItems().find((m) => m.id === "g.lessons");
check(!!help && help.menu === "Help", "the Help menu has Lezioni");

closePanel(LESSONS_PANEL);
useStore.getState().set({ outlineTab: "issues" });
useStore.getState().setLayout({ showOutline: false });
help?.run();
check(isPanelOpen(LESSONS_PANEL), "lo.1 Aiuto ▸ Lezioni with the tab closed: the tab opens");
check(useStore.getState().outlineTab === LESSONS_PANEL, "lo.1 …and it is the one shown");
check(useStore.getState().layout.showOutline === true, "lo.1 …in the panel on the left, shown");

useStore.getState().set({ outlineTab: "issues" });
help?.run();
check(useStore.getState().outlineTab === LESSONS_PANEL && openPanelIds().filter((x) => x === LESSONS_PANEL).length === 1, "lo.2 already open: shown again, once in the tabs");

off();
done("Aiuto ▸ Lezioni apre la scheda (B68)");
