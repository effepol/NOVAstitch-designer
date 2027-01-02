// Filum's own state changes, sent on the bus: doc.changed, selection.changed,
// view.changed, plan.ready. Installed once at start (main.tsx), and it starts
// the modules (nova/<module>/install.ts, see modules.ts).

import { useStore } from "../../store";
import { emit } from "./events";
import { runningCommand } from "./commands";
import { oneToOneScale } from "./registry";
import { startModules } from "./modules";
import { browserPrefsStore, openPrefs, prefs } from "./prefs";
import { loadOpenPanels } from "./openPanels";
import { loadMachineBase } from "./machineBase";
import { loadOptimizeSound } from "./optimizeSound";
import { isTauri } from "../../lib/platform";
import { installFabricRecord } from "./fabricRecord";

/** Filum's 1× zoom: 96 CSS px per inch (BottomBar). Module c may calibrate it. */
export const FILUM_PX_PER_MM = 96 / 25.4;

let installed: (() => void) | null = null;

export function installBridge(): () => void {
  if (installed) return installed;
  const unsub = useStore.subscribe((s, prev) => {
    if (s.doc !== prev.doc) emit("doc.changed", { commandId: runningCommand()?.id ?? null });
    if (s.selection !== prev.selection) emit("selection.changed", { ids: s.selection });
    if (s.view !== prev.view || s.viewMode !== prev.viewMode)
      emit("view.changed", { mode: s.viewMode, scale: s.view.scale, ox: s.view.ox, oy: s.view.oy, zoomFactor: s.view.scale / oneToOneScale() });
    if (s.plan && s.plan !== prev.plan) emit("plan.ready", { stats: s.plan.stats });
  });
  // the panels open last time (02/12, i3.4): the app's settings on the desktop, the browser's storage on the web
  (isTauri ? prefs() : openPrefs(browserPrefsStore()))
    .then((p) => {
      loadOpenPanels(p);
      // the base values of the Machine section for new designs (rev 1896)
      loadMachineBase(p);
      // the sound at the end of «Ottimizza disegno» (rev 2247)
      loadOptimizeSound(p);
    })
    .catch((e) => console.warn("nova: the open panels start closed, new designs on factory values (settings not readable)", e));
  // NOVAstitch (module 0, rev 2225): the fabric an optimization was made for, and the notice when it changes
  const offFabric = installFabricRecord();
  // the modules hang on Filum through the hooks: start them once
  void startModules();
  installed = () => {
    unsub();
    offFabric();
    installed = null;
  };
  return installed;
}
