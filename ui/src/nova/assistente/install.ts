// Module p (the assistant's bridge) starts here: module 0 finds this file and calls install() once.
// On the desktop: the ASSISTENTE folder with its LEGGIMI, the window's side of the bridge (requests,
// consent, the switch), and the program's tools (registerTool). In the browser build nothing starts:
// the bridge needs the desktop app.

import { createElement } from "react";
import { MessagesSquare } from "lucide-react";
import { isTauri } from "../../lib/platform";
import { t } from "../core/i18n";
import { registerSlot } from "../core/slots";
import { registerTool } from "./bridge";
import { ensureAssistantFolder, tauriDataFolder } from "./folder";
import { installIndica } from "./indica";
import { readDesign } from "./tools/design";
import { addShape, newDesign, redo, setStitch, transform, undo } from "./tools/edit";
import { deleteObjects, duplicateObjects, selectObjects, setThread } from "./tools/objects";
import { readWarnings, stitchCount } from "./tools/plan";
import { setConnection, setOrder, setStartEnd, setTies } from "./tools/order";
import { listVarieties, setVariety } from "./tools/varieties";
import { setUnderlay } from "./tools/underlay";
import { lookAtDesign } from "./tools/preview";
import { splitAndDirect } from "./tools/split";
import { setCorners } from "./tools/corners";
import { addText, listFonts, setText } from "./tools/text";
import { exportDesign, saveAsNewFile } from "./tools/files";
import { programStatus } from "./tools/status";
import { AssistantSettings, type SettingsSide } from "./Settings";
import { cliPath, desktopSwitch, startDesktopBridge } from "./window";
import { desktopChat } from "./chatConnections";
import { prefs } from "../core/prefs";
import "./texts";

/** The program's tools; returns the function that removes them. */
export function installTools(): () => void {
  const offs = [
    registerTool("program_status", programStatus),
    registerTool("read_design", readDesign),
    registerTool("add_shape", addShape),
    registerTool("transform", transform),
    registerTool("set_stitch", setStitch),
    registerTool("undo", undo),
    registerTool("redo", redo),
    registerTool("new_design", () => newDesign()),
    registerTool("select_objects", selectObjects),
    registerTool("delete_objects", deleteObjects),
    registerTool("duplicate_objects", duplicateObjects),
    registerTool("set_thread", setThread),
    registerTool("list_fonts", () => listFonts()),
    registerTool("add_text", addText),
    registerTool("set_text", setText),
    registerTool("stitch_count", (a) => stitchCount(a)),
    registerTool("read_warnings", (a) => readWarnings(a)),
    registerTool("look_at_design", (a) => lookAtDesign(a)),
    registerTool("set_order", setOrder),
    registerTool("set_start_end", setStartEnd),
    registerTool("set_ties", setTies),
    registerTool("set_connection", setConnection),
    registerTool("split_and_direct", splitAndDirect),
    registerTool("set_corners", setCorners),
    registerTool("list_varieties", () => listVarieties()),
    registerTool("set_variety", setVariety),
    registerTool("set_underlay", setUnderlay),
    registerTool("save_as_new", () => saveAsNewFile()),
    registerTool("export_design", (a) => exportDesign(a)),
  ];
  return () => offs.forEach((off) => off());
}

/** The «Assistito» tab of Preferences, after Filum's; returns the function that removes it. */
export function installSettings(side: SettingsSide): () => void {
  return registerSlot({
    id: "p.assistito",
    module: "p",
    slot: "settings",
    tab: { label: () => t("p.tab"), icon: createElement(MessagesSquare, { size: 15 }) },
    Component: () => createElement(AssistantSettings, { side }),
  });
}

const desktopSettings = (): SettingsSide => ({
  switchSide: desktopSwitch,
  folder: tauriDataFolder(),
  cliPath,
  copy: (text) => navigator.clipboard.writeText(text),
  chat: desktopChat(prefs),
});

export async function install(): Promise<void> {
  installTools();
  if (!isTauri) return;
  installSettings(desktopSettings());
  installIndica();
  await ensureAssistantFolder(tauriDataFolder()).catch((e) => console.warn("nova p: the ASSISTENTE folder could not be made", e));
  await startDesktopBridge().catch((e) => console.error("nova p: the assistant's bridge did not start", e));
}
