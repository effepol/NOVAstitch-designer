// Module p: the desktop glue. Hears the requests the desktop side sends (the event nova-ponte-request,
// src-tauri/src/nova_ponte.rs), answers each with nova_ponte_reply, opens and closes the bridge with
// the switch, and asks the user's consent with the program's own dialog.

import { isDragging } from "../core/dragging";
import { t } from "../core/i18n";
import { prefs } from "../core/prefs";
import { handleRequest, type Gate, type WindowRequest } from "./bridge";
import { PREF_KEY, setSwitch, switchOn, type SwitchSide } from "./switch";
import "./texts";

export const REQUEST_EVENT = "nova-ponte-request";

const invoke = async <T>(cmd: string, args?: Record<string, unknown>): Promise<T> => (await import("@tauri-apps/api/core")).invoke<T>(cmd, args);

export const desktopSwitch: SwitchSide = {
  save: async (on) => (await prefs()).set(PREF_KEY, on),
  open: () => invoke("nova_ponte_start"),
  close: () => invoke("nova_ponte_stop"),
};

export const desktopGate: Gate = {
  switchOn,
  async askConsent() {
    const { ask } = await import("@tauri-apps/plugin-dialog");
    return ask(t("p.consent.question"), { title: t("p.consent.title"), kind: "warning", okLabel: t("p.consent.allow"), cancelLabel: t("p.consent.deny") });
  },
  dragging: isDragging,
};

/** novastitch.exe's path beside the program (Windows), or null where the program does not know it. */
export async function cliPath(): Promise<string | null> {
  try {
    return (await invoke<string | null>("nova_ponte_cli_path")) ?? null;
  } catch {
    return null;
  }
}

/** Starts the window's side: hears requests; with the switch saved on, opens the bridge (a new key). */
export async function startDesktopBridge(): Promise<void> {
  const { listen } = await import("@tauri-apps/api/event");
  await listen<WindowRequest>(REQUEST_EVENT, async (e) => {
    const reply = await handleRequest(e.payload, desktopGate);
    await invoke("nova_ponte_reply", { id: e.payload.id, result: reply }).catch((err) => console.warn("nova p: a reply came too late", err));
  });
  if ((await prefs()).get<boolean>(PREF_KEY) === true) await setSwitch(true, desktopSwitch);
}
