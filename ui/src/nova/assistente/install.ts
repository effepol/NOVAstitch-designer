// Module p (the assistant's bridge) starts here: module 0 finds this file and calls install() once.
// On the desktop: the ASSISTENTE folder with its LEGGIMI, the window's side of the bridge (requests,
// consent, the switch), and the program's tools (registerTool). In the browser build nothing starts:
// the bridge needs the desktop app.

import { isTauri } from "../../lib/platform";
import { registerTool } from "./bridge";
import { ensureAssistantFolder, tauriDataFolder } from "./folder";
import { programStatus } from "./tools/status";
import { startDesktopBridge } from "./window";
import "./texts";

/** The program's tools; returns the function that removes them. */
export function installTools(): () => void {
  const offs = [registerTool("program_status", programStatus)];
  return () => offs.forEach((off) => off());
}

export async function install(): Promise<void> {
  installTools();
  if (!isTauri) return;
  await ensureAssistantFolder(tauriDataFolder()).catch((e) => console.warn("nova p: the ASSISTENTE folder could not be made", e));
  await startDesktopBridge().catch((e) => console.error("nova p: the assistant's bridge did not start", e));
}
