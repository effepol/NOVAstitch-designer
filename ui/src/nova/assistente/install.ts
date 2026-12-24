// Module p (the assistant's bridge) starts here: module 0 finds this file and calls install() once.
// On the desktop: the ASSISTENTE folder with its LEGGIMI, the window's side of the bridge (requests,
// consent, the switch), and the program's tools (registerTool). Phase 4: the chat's panel and its button
// (installChatPanel). In the browser build only the tools: the bridge and the chat need the desktop app.

import { createElement } from "react";
import { MessagesSquare } from "lucide-react";
import { isTauri } from "../../lib/platform";
import { t } from "../core/i18n";
import { registerSlot } from "../core/slots";
import { registerPanel, registerRailCorner } from "../core/registry";
import { isPanelOpen, togglePanel } from "../core/openPanels";
import { registerTool } from "./bridge";
import { ASSISTANT_DIR, ensureAssistantFolder, tauriDataFolder } from "./folder";
import { installIndica } from "./indica";
import { readDesign } from "./tools/design";
import { addShape, newDesign, redo, setStitch, transform, undo } from "./tools/edit";
import { deleteObjects, duplicateObjects, selectObjects, setThread } from "./tools/objects";
import { readWarnings, stitchCount } from "./tools/plan";
import { setConnection, setOrder, setStartEnd, setTies } from "./tools/order";
import { optimizeOrder } from "./tools/optimize";
import { importSvg } from "./tools/importSvg";
import { listVarieties, setVariety } from "./tools/varieties";
import { setUnderlay } from "./tools/underlay";
import { lookAtDesign } from "./tools/preview";
import { splitAndDirect } from "./tools/split";
import { setCorners } from "./tools/corners";
import { editNodes, readNodes } from "./tools/nodes";
import { addText, listFonts, setText } from "./tools/text";
import { exportDesign, saveAsNewFile } from "./tools/files";
import { programStatus } from "./tools/status";
import { AssistantSettings, type SettingsSide } from "./Settings";
import { cliPath, desktopGate, desktopSwitch, startDesktopBridge } from "./window";
import { CHAT_PREF, desktopChat, readChatSettings } from "./chatConnections";
import { Chat, desktopChatDeps, LOG_FILE } from "./chat";
import { ChatPanel } from "./ChatPanel";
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
    registerTool("optimize_order", optimizeOrder),
    registerTool("import_svg", importSvg),
    registerTool("split_and_direct", splitAndDirect),
    registerTool("set_corners", setCorners),
    registerTool("read_nodes", readNodes),
    registerTool("edit_nodes", editNodes),
    registerTool("list_varieties", (a) => listVarieties(a)),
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

export const CHAT_PANEL = "p.chat";

/** Phase 4: the chat's panel (left column, from the View menu) and its button in the rail's corner; returns the
 * function that removes them. */
export function installChatPanel(chat: Chat): () => void {
  const offs = [
    registerPanel({ id: CHAT_PANEL, module: "p", title: "p.chat.panel", order: 70, icon: MessagesSquare, render: () => createElement(ChatPanel, { chat }) }),
    // block 4: the corner at the foot of the rail (module 0, 943cc46), above the Font Creator's T (order 10);
    // light grey, the theme's accent when the panel is open (rev 1894). It takes the place of the bar's button.
    registerRailCorner({ id: CHAT_PANEL, module: "p", label: "p.bar.chat", icon: MessagesSquare, order: 20, run: () => togglePanel(CHAT_PANEL), active: () => isPanelOpen(CHAT_PANEL) }),
  ];
  return () => offs.forEach((off) => off());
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
  const folder = tauriDataFolder();
  installChatPanel(
    new Chat(
      desktopChatDeps({
        settings: async () => readChatSettings((await prefs()).get(CHAT_PREF)),
        readFile: (f) => folder.read?.(f) ?? Promise.resolve(null),
        appendLog: (line) => folder.append?.(`${ASSISTANT_DIR}/${LOG_FILE}`, `${line}\n`) ?? Promise.resolve(),
        gate: { ...desktopGate, inProgram: true },
      }),
    ),
  );
  await ensureAssistantFolder(tauriDataFolder()).catch((e) => console.warn("nova p: the ASSISTENTE folder could not be made", e));
  await startDesktopBridge().catch((e) => console.error("nova p: the assistant's bridge did not start", e));
}
