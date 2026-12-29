// «Apply anyway» (module 0, the human decision-maker rev 1987): when «Optimise design» leaves the design as it is (r's net
// «never worse than today», rev 1970) and the result has no red, r's message stays in a window until the user
// chooses: «Apply anyway» (the optimised design, one Undo step) or «Leave as it is». Esc and × are «Leave as it is».
// With a red there is no window: r's message is a plain toast.
// NOVAstitch (module 0, contract rev 2197): when the optimised design improves nothing («same») there is no window
// either: a plain notice, «No improvement found».

import { createRoot } from "react-dom/client";
import { Dialog } from "../../components/ui";
import { useStore } from "../../store";
import { t } from "./i18n";
import { afterProgress, elapsedText, lastProgressMs } from "./progress";

type Opener = (text: string) => Promise<boolean>;
let opener: Opener | null = null;

/** Tests: answer instead of the window (null: the window again). */
export function setAnywayOpener(o: Opener | null): void {
  opener = o;
}

/** The window: r's message, «Leave as it is» and «Apply anyway». */
export function AnywayWindow({ text, onAnswer }: { text: string; onAnswer: (apply: boolean) => void }) {
  return (
    <Dialog
      title={t("core.anyway.title")}
      nova="core"
      onClose={() => onAnswer(false)}
      footer={
        <>
          <button className="btn" data-nova-anchor="core.anyway.apply" onClick={() => onAnswer(true)}>
            {t("core.anyway.apply")}
          </button>
          <button className="btn primary" data-nova-anchor="core.anyway.leave" autoFocus onClick={() => onAnswer(false)}>
            {t("core.anyway.leave")}
          </button>
        </>
      }
    >
      <p style={{ margin: 0, maxWidth: 460, lineHeight: 1.45 }}>{text}</p>
    </Dialog>
  );
}

let openNow: Promise<boolean> | null = null;
function openWindow(text: string): Promise<boolean> {
  if (openNow) return Promise.resolve(false);
  const host = document.createElement("div");
  host.dataset.nova = "core";
  document.body.appendChild(host);
  const root = createRoot(host);
  openNow = new Promise((resolve) => {
    const answer = (apply: boolean) => {
      openNow = null;
      // after the click that closed it has finished
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
      resolve(apply);
    };
    root.render(<AnywayWindow text={text} onAnswer={answer} />);
  });
  return openNow;
}

/** NOVAstitch (rev 2018): settles once the «Apply anyway» window has been answered (at once if none is open):
 *  the technical report opens after it. */
export const afterAnyway = async (): Promise<void> => {
  if (openNow) await openNow;
};

/** r's message in a window that stays until the user chooses: true for «Apply anyway». It opens once the
 *  «Optimising…» window has closed. Without a window (no document): the message as a toast, and false. */
export async function askApplyAnyway(text: string): Promise<boolean> {
  await afterProgress();
  if (opener) return opener(text);
  if (typeof document === "undefined") {
    useStore.getState().toast(text, "info");
    return false;
  }
  return openWindow(text);
}

/** NOVAstitch (module 0, contract rev 2197): «Optimise design» improved nothing: a plain notice, once the
 *  «Optimising…» window has closed. */
export async function tellNoImprovement(): Promise<void> {
  await afterProgress();
  // NOVAstitch (rev 2208 f): with the time the window was open, «Nessun miglioramento trovato · 0:42»
  const ms = lastProgressMs();
  useStore.getState().toast(ms === null ? t("core.anyway.none") : t("core.anyway.noneTime", { time: elapsedText(ms) }), "info");
}
