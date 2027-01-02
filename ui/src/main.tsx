import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import { startLanguage } from "./nova/core/language";
import { registerCoreItems } from "./nova/core/menu";
// NOVAstitch (rev 2078): «Optimise running and triple stitch too»
import { registerOptimizeRuns } from "./nova/core/optimizeRuns";
import { flushAutosave, loadAutosave, useStore } from "./store";
import { engine } from "./engine/client";
import { newDesign, openDroppedFiles, openLaunchFiles } from "./lib/actions";
import { setFabricDefaults } from "./lib/geometry";
import { calibratedDefaults } from "./lib/calibration";
import { composedFabricDefaults } from "./nova/core/objectDefaults";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { isTauri } from "./lib/platform";
import { installBridge } from "./nova/core/bridge";
import { installWritingInput } from "./nova/core/writingInput";
import { resumeWriting } from "./lib/textOps"; // NOVAstitch (module q, data, Architect, B69)
import { holdUnload, mayClose, finishFirst, unfinished } from "./nova/core/pendingWork"; // NOVAstitch (module m, B40, rev 2462)
import { t } from "./nova/i18n/filum";
import { t as coreT } from "./nova/core/i18n"; // NOVAstitch (module q, data, Architect, B71)

// NOVAstitch: Filum's changes of document, selection, view and plan go on the event bus
installBridge();

// New objects start from the design fabric's calibrated numbers (Calibrate fabric…).
// NOVAstitch: module 0's composed function: the modules' values (module e: the preset), the calibration on top
setFabricDefaults(composedFabricDefaults(() => calibratedDefaults(useStore.getState().doc.fabric)));

// NOVAstitch: the interface language (the system's, or the one chosen and saved)
void startLanguage();
registerCoreItems();
registerOptimizeRuns();

// Restore the last session (when autosave is on), or open the sample design
// on first launch. A restored design with changes not in a file stays unsaved.
// NOVAstitch (module 0, contract rev 2051): no sample design: the first launch opens the empty design of «New»
const restored = useStore.getState().prefs.autosave ? loadAutosave() : null;
useStore.setState({ doc: restored?.doc ?? newDesign(), saved: !restored?.dirty, past: [], future: [] });
// NOVAstitch (module q, data, Architect, B69): the lettering the last session was editing
if (restored) void resumeWriting();
// leaving: the last edits go into the autosave (it waits 600 ms after an edit)
window.addEventListener("pagehide", () => void flushAutosave());
window.addEventListener("beforeunload", (e) => {
  void flushAutosave();
  // NOVAstitch (module m, B40, rev 2462): a work not finished (its result not in the design yet): the browser asks first
  holdUnload(e);
});
// NOVAstitch (module q, data, Architect, B69): a click or a shortcut finds the lettering being edited finished
installWritingInput();
// Desktop: closing the window. With autosave on the design comes back at the
// next start; without it, unsaved changes are asked about first.
let closeUnfinished = false;
if (isTauri)
  void import("@tauri-apps/api/window").then(({ getCurrentWindow }) =>
    getCurrentWindow().onCloseRequested((e) => {
      // NOVAstitch (module q, data, Architect, B69): the lettering being edited first, then the window closes
      if (unfinished() && !closeUnfinished) {
        e.preventDefault();
        return void finishFirst().then((ok) => {
          // it can't be: asked first; closed all the same, the autosave keeps the edit for the next start
          if (!ok && !confirm(coreT("core.work.closeWriting"))) return;
          closeUnfinished = !ok;
          return getCurrentWindow().close();
        });
      }
      // the yes is for this closing only: stopped further on, the next one finishes the lettering first again
      closeUnfinished = false;
      // NOVAstitch (module m, B40, rev 2462): a work not finished: asked first, with what the file will not have
      if (!mayClose(confirm)) return e.preventDefault();
      // what the autosave couldn't keep (it's off, or the design didn't fit) is asked about
      const kept = flushAutosave();
      const s = useStore.getState();
      if (!kept && !s.saved && s.doc.objects.length && !confirm(t("filum.barre.close_without_saving_your_changes"))) e.preventDefault();
    }),
  );
document.documentElement.dataset.theme = useStore.getState().theme;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

// A file dropped anywhere opens like one dropped on the canvas (the panels,
// menus and timeline have no drop zone: the window would navigate to the file).
window.addEventListener("dragover", (e) => {
  if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
});
window.addEventListener("drop", (e) => {
  const files = [...(e.dataTransfer?.files ?? [])];
  if (!files.length || e.defaultPrevented) return;
  e.preventDefault();
  if (!document.querySelector(".backdrop")) void openDroppedFiles(files);
});

// Desktop: a file Filum was opened with replaces the restored design.
void openLaunchFiles();

// dev builds, and production builds made with VITE_PERF=1 for profiling
if (import.meta.env.DEV || import.meta.env.VITE_PERF) Object.assign(window, { __store: useStore, __engine: engine });
