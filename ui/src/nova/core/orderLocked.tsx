// «Disegno ottimizzato: per cambiare l'ordine, De-ottimizza prima» (module 0, PR 4, 16/12): the order Ottimizza made is
// kept. b.reorder refuses a reorder that moves a piece of Ottimizza or puts an object between two of them, wherever it
// comes from (the Sequence panel, the Assisted mode, the bridge): a CommandError «optimized» for the caller, and this
// notice for the user, with r's «De-ottimizza» (when r has it for this design) and «Chiudi». The Sequence panel shows
// the same notice when a row with Ottimizza's pieces is dragged or its connection icon clicked.

import { createRoot } from "react-dom/client";
import { Dialog } from "../../components/ui";
import { useStore } from "../../store";
import { CommandError } from "./commands";
import { t } from "./i18n";
import { deoptimizeFor } from "./optimizeButton";

type Opener = (canDeoptimize: boolean) => Promise<boolean>;
let opener: Opener | null = null;
/** Tests: answer instead of the window (true: «De-ottimizza»; null: the window again). */
export function setOrderLockedOpener(o: Opener | null): void {
  opener = o;
}

/** The window: the text, «De-ottimizza» (when r can) and «Chiudi» (Esc and × too). */
export function OrderLockedWindow({ canDeoptimize, onAnswer }: { canDeoptimize: boolean; onAnswer: (deoptimize: boolean) => void }) {
  return (
    <Dialog
      title={t("core.sequence.locked.title")}
      nova="core"
      onClose={() => onAnswer(false)}
      footer={
        <>
          {canDeoptimize && (
            <button className="btn" onClick={() => onAnswer(true)}>
              {t("core.deoptimize.button")}
            </button>
          )}
          <button className="btn primary" autoFocus onClick={() => onAnswer(false)}>
            {t("core.sequence.close")}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, maxWidth: 460, lineHeight: 1.45 }}>{t("core.sequence.locked")}</p>
    </Dialog>
  );
}

function openWindow(canDeoptimize: boolean): Promise<boolean> {
  if (typeof document === "undefined") {
    useStore.getState().toast(t("core.sequence.locked"), "info");
    return Promise.resolve(false);
  }
  const host = document.createElement("div");
  host.dataset.nova = "core";
  document.body.appendChild(host);
  const root = createRoot(host);
  return new Promise((resolve) => {
    const answer = (yes: boolean) => {
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
      resolve(yes);
    };
    root.render(<OrderLockedWindow canDeoptimize={canDeoptimize} onAnswer={answer} />);
  });
}

let open = false;
/** The notice (one at a time); «De-ottimizza» runs r's De-optimise (with its confirmation). */
export async function tellOrderLocked(): Promise<void> {
  if (open) return;
  open = true;
  const de = deoptimizeFor(useStore.getState().doc);
  let yes: boolean;
  try {
    yes = await (opener ?? openWindow)(!!de);
  } finally {
    open = false;
  }
  if (yes && de) await de.run().catch((e) => console.error("nova: De-optimise failed", e));
}

/** For b.reorder: the notice, after the command has ended, and the refusal for the caller. */
export function refuseReorder(): CommandError {
  queueMicrotask(() => void tellOrderLocked());
  return new CommandError("optimized", t("core.sequence.locked"));
}
