// A module's own tab in Preferences (module 0 for module p, the human decision-maker 05/12: «Assistito»), through
// the "settings" space of nova/core/slots.ts. 1: with nothing registered Preferences are Filum's, as
// today; 2: a registered tab comes after Filum's, marked data-nova, and shows its component when chosen
// (openSettings takes its id); 3: removed, Preferences are as before; a tab needs a name.

import { check, done } from "./testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore } from "../../store";
import { SettingsDialog } from "../../components/SettingsDialog";
import { registerSlot } from "./slots";

const serve = (settingsTab: string) => {
  useStore.setState({ settingsTab });
  Object.assign(useStore.getInitialState(), { settingsTab });
};
const render = () => renderToStaticMarkup(createElement(SettingsDialog, { onClose: () => {} }));
const navOf = (html: string) => html.slice(html.indexOf('<nav class="st-nav">'), html.indexOf("</nav>"));
const buttons = (html: string) => navOf(html).match(/<button/g)?.length ?? 0;

// 1 nothing registered
serve("appearance");
const filum = render();
// NOVAstitch (module 0): Filum's tabs counted, not a fixed number (the Digitizer tab left Preferences, rev 2208)
const filumTabs = buttons(filum);
// NOVAstitch (module 0, rev 2356): module m's «Ottimizza» tab (rev 2333/2338) is built in among Filum's, marked
// data-nova="m"; nothing registered: no other module's tab, no registered page
check(filumTabs > 0 && !/<button[^>]*data-nova="(?!m")/.test(navOf(filum)) && !/data-nova-slot/.test(filum), `1 nothing registered: Filum's tabs (${filumTabs}), nothing registered by a module`);
serve("p.assistito");
check(render() === filum, "an unknown tab shows Appearance, as today");

// 2 a module's tab
const off = registerSlot({ id: "p.assistito", module: "p", slot: "settings", tab: { label: () => "Assistito" }, Component: () => createElement("p", null, "Impostazioni dell'assistente") });
serve("appearance");
const withTab = render();
const nav = navOf(withTab);
check(buttons(withTab) === filumTabs + 1 && nav.lastIndexOf("<button") === nav.indexOf('<button data-nova="p"'), "2 the tab comes after Filum's, marked data-nova");
check(/>Assistito<\/button>/.test(nav) && !withTab.includes("Impostazioni dell'assistente"), "with its name; its page only when chosen");
useStore.getState().openSettings("p.assistito");
Object.assign(useStore.getInitialState(), { settingsTab: "p.assistito" });
const chosen = render();
check(chosen.includes('<div data-nova="p" data-nova-slot="settings"><p>Impostazioni dell&#x27;assistente</p></div>'), "chosen (openSettings with its id): its page, in a box marked data-nova");
check(/class="on"[^>]*>Assistito|data-nova="p" class="on"/.test(chosen), "and its tab is the one lit");

// 3 removed
off();
serve("appearance");
check(render() === filum, "3 removed: Preferences as before");
let refused = false;
try {
  registerSlot({ id: "p.nameless", module: "p", slot: "settings", Component: () => null });
} catch {
  refused = true;
}
check(refused, "a Preferences tab without a name is refused");

done("settingsTab");
