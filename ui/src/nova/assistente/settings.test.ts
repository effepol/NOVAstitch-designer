// Module p, P4: the «Assistito» tab of Preferences. 1 it comes after Filum's eight, marked data-nova="p",
// named in the current language; 2 its page: the switch (off at the start), the two files, how to connect
// Claude (with the placeholder while the path is not known); 3 the switch opens and closes the bridge;
// 4 removed: Preferences are Filum's again.

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore } from "../../store";
import { SettingsDialog } from "../../components/SettingsDialog";
import { setLanguage } from "../core/i18n";
import { installSettings } from "./install";
import { setSwitch, switchState } from "./switch";
import { PLACEHOLDER } from "./config";
import type { SettingsSide } from "./Settings";

async function main() {
  setLanguage("it");
  const serve = (settingsTab: string) => {
    useStore.setState({ settingsTab });
    Object.assign(useStore.getInitialState(), { settingsTab });
  };
  const render = () => renderToStaticMarkup(createElement(SettingsDialog, { onClose: () => {} }));
  const navOf = (html: string) => html.slice(html.indexOf('<nav class="st-nav">'), html.indexOf("</nav>"));

  serve("appearance");
  const filum = render();

  const calls: string[] = [];
  const side: SettingsSide = {
    switchSide: {
      save: async (on) => void calls.push(`save ${on}`),
      open: async () => void calls.push("open"),
      close: async () => void calls.push("close"),
    },
    folder: { ensureDir: async () => {}, exists: async () => false, write: async () => {} },
    cliPath: async () => null,
    copy: async () => {},
  };
  const off = installSettings(side);

  // 1 the tab
  const nav = navOf(render());
  // after Filum's tabs, however many it shows (the «Digitalizzatore» one is out since rev 2153/2208)
  const tabs = nav.match(/<button/g)?.length ?? 0;
  check(tabs >= 2 && (nav.match(/<button data-nova="p"/g)?.length ?? 0) === 1 && nav.lastIndexOf("<button") === nav.indexOf('<button data-nova="p"'), `1 the tab comes after Filum's ${tabs - 1}, marked data-nova="p"`);
  check(nav.includes("Assistito</button>"), "  named «Assistito»");
  setLanguage("en");
  check(navOf(render()).includes("Assisted</button>"), "  «Assisted» in English");
  setLanguage("it");

  // 2 its page
  useStore.getState().openSettings("p.assistito");
  serve("p.assistito");
  const page = render();
  check(page.includes('data-nova="p" data-nova-slot="settings"'), "2 its page, in the box marked data-nova");
  check(page.includes("Consenti il collegamento") && page.includes("Spento: nessuna app di chat può collegarsi.") && !/toggle on/.test(page), "  the switch, off at the start");
  check(page.includes("manuale-modelli.md") && page.includes("regole-digitalizzatore.md"), "  the two files of ASSISTENTE");
  check(page.includes("Copia la configurazione per Claude") && page.includes(`claude mcp add --scope user novastitch -- ${PLACEHOLDER} mcp`), "  the button and the line for Claude Code");
  check(page.includes(`sostituisci «${PLACEHOLDER}»`), "  while the path is not known, the placeholder is explained");

  // 3 the switch
  await setSwitch(true, side.switchSide);
  check(switchState().on && calls.join(",") === "save true,open", "3 switched on: saved and the bridge opened");
  check(render().includes("Acceso: il programma ascolta solo su questo computer"), "  the page says it is on");
  calls.length = 0;
  await setSwitch(false, side.switchSide);
  check(!switchState().on && calls.join(",") === "close,save false", "  switched off: the bridge closed and saved");

  // 4 removed
  off();
  serve("appearance");
  check(render() === filum, "4 removed: Preferences are Filum's again");

  done("assistente/settings");
}
void main();
