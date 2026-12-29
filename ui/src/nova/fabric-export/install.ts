// Module m, B116: «Esporta per tessuti…» in the File menu; the window in its own root, one at a time.

import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { useStore } from "../../store";
import { isTauri } from "../../lib/platform";
import { registerMenuItem } from "../core/registry";
import { t } from "../core/i18n";
import { finishFirst, unfinished, warnPendingWork } from "../core/pendingWork";
import { FabricExportWindow, type FabricExportHost } from "./Window";
import { machineFormats, pickFolder, programIo, showInFolder } from "./io";
import "./texts";

let open = false;

/** The window over the program (not a second while one is open). */
export async function openFabricExport(host: FabricExportHost = { io: programIo(), formats: machineFormats, pickFolder, showInFolder }): Promise<void> {
  if (open || typeof document === "undefined") return;
  // as «Esporta»: the lettering being edited first, and what is not in the file yet said (module q, B69; m, B40)
  if (unfinished() && !(await finishFirst())) return;
  warnPendingWork();
  open = true;
  const el = document.createElement("div");
  el.dataset.nova = "m";
  document.body.appendChild(el);
  const root = createRoot(el);
  const close = () => {
    open = false;
    setTimeout(() => {
      root.unmount();
      el.remove();
    }, 0);
  };
  // the design as it is now: the window works on copies of it, the open design never changes
  root.render(createElement(FabricExportWindow, { doc: useStore.getState().doc, host, onClose: close }));
}

export function install(): () => void {
  const off = registerMenuItem({ id: "m.fabricExport", module: "m", menu: "File", label: "m.fx.menu", run: () => (isTauri ? void openFabricExport() : useStore.getState().toast(t("m.fx.desktop"), "info")) });
  return off;
}
