// The confirmation before an action that changes the whole design (module 0; the human decision-maker, rev 2031/2034,
// agreement with r and p rev 2037–2038).
// - «Optimise design» and «De-optimise» ask here first, from the menu, the bar button, the Assistant and p's bridge
//   alike: the window is clicked by the user, besides any confirmation in the chat.
// - One window: a band «⚠ Changes the whole design», the text, and before «Optimise» the sentence on how long the
//   calculation can take. No «Don't show this again» (it was in the notice of rev 1949/1968, removed at rev 2034).
// - «De-optimise» after changes made since the optimisation: the band says they are lost, and Cancel is the
//   button chosen by Enter.
// - The answer is a promise: "confirmed", "cancelled" (Cancel, Esc, ×, or a window already open), or "expired":
//   from the Assistant or the bridge the window closes by itself after 2 minutes without a click (rev 2038).
//   From the menu it waits.
// - Without a window to show it in (no document, the tests without an opener): "confirmed", as before.

import { createRoot } from "react-dom/client";
import { Dialog } from "../../components/ui";
import { t } from "./i18n";

export type WholeAction = "optimize" | "deoptimize";
export type WholeFrom = "menu" | "assistant" | "bridge";
export type WholeAnswer = "confirmed" | "cancelled" | "expired";
export interface WholeOptions {
  /** «De-optimise» only: the design was changed after it was optimised (those changes are lost). */
  editedSince?: boolean;
  /** NOVAstitch (module r, rev 2787): «Optimise» only: a line to read before going on, under the time. */
  note?: string;
  /** Where the action comes from; the menu when left out. */
  from?: WholeFrom;
}

/** From the Assistant or the bridge, the window closes by itself after this long (ms, rev 2038). */
export const EXPIRE_AFTER = 2 * 60 * 1000;
/** How long the window waits for a click: from the Assistant or the bridge EXPIRE_AFTER, from the menu for ever (null). */
export const expiryOf = (from: WholeFrom | undefined): number | null => (from === "assistant" || from === "bridge" ? EXPIRE_AFTER : null);

export type ConfirmWholeOpener = (action: WholeAction, opts: WholeOptions) => Promise<WholeAnswer>;
let opener: ConfirmWholeOpener | null = null;
/** Tests: answer instead of the window (null: the window again). */
export const setConfirmWholeOpener = (fn: ConfirmWholeOpener | null): void => {
  opener = fn;
};

/** The texts of the window: keys under core.confirm.* */
export function wholeTexts(action: WholeAction, opts: WholeOptions = {}): { title: string; band: string; text: string; time?: string; note?: string; ask: string; go: string; cancel: string; safe: boolean } {
  const lost = action === "deoptimize" && !!opts.editedSince;
  return {
    title: t(`core.confirm.${action}.title`),
    band: t(lost ? "core.confirm.band_lost" : "core.confirm.band"),
    text: t(lost ? "core.confirm.deoptimize.text_lost" : `core.confirm.${action}.text`),
    time: action === "optimize" ? t("core.confirm.optimize.time") : undefined,
    note: action === "optimize" ? opts.note : undefined,
    ask: t("core.confirm.ask"),
    go: t(`core.confirm.${action}.go`),
    cancel: t("core.confirm.cancel"),
    // the changes made since would be lost: Cancel is the button Enter chooses
    safe: lost,
  };
}

/** The window: the band, the text (the time it can take before «Optimise»), Cancel and the action. */
export function ConfirmWholeWindow({ action, opts = {}, onAnswer }: { action: WholeAction; opts?: WholeOptions; onAnswer: (a: WholeAnswer) => void }) {
  const w = wholeTexts(action, opts);
  return (
    <Dialog
      title={w.title}
      nova="core"
      onClose={() => onAnswer("cancelled")}
      footer={
        <>
          <button className={w.safe ? "btn primary" : "btn"} data-nova-anchor="core.confirm.cancel" autoFocus={w.safe} onClick={() => onAnswer("cancelled")}>
            {w.cancel}
          </button>
          <button className={w.safe ? "btn" : "btn primary"} data-nova-anchor={`core.confirm.${action}.go`} autoFocus={!w.safe} onClick={() => onAnswer("confirmed")}>
            {w.go}
          </button>
        </>
      }
    >
      <div style={{ maxWidth: 460 }}>
        <div
          data-nova-confirm="band"
          style={{ display: "flex", gap: 8, alignItems: "center", padding: "8px 10px", marginBottom: 10, borderRadius: 6, background: "color-mix(in srgb, var(--warning-text) 14%, transparent)", color: "var(--warning-text)", fontWeight: 600 }}
        >
          <span aria-hidden="true" style={{ fontSize: 16 }}>
            ⚠
          </span>
          {w.band}
        </div>
        <p style={{ margin: 0, lineHeight: 1.45 }}>{w.text}</p>
        {w.time && <p style={{ margin: "8px 0 0", lineHeight: 1.45 }}>{w.time}</p>}
        {w.note && <p data-nova-confirm="note" style={{ margin: "8px 0 0", lineHeight: 1.45, fontWeight: 600 }}>{w.note}</p>}
        <p style={{ margin: "8px 0 0", lineHeight: 1.45 }}>{w.ask}</p>
      </div>
    </Dialog>
  );
}

let openNow = false;
function openWindow(action: WholeAction, opts: WholeOptions): Promise<WholeAnswer> {
  // one window at a time: a second request while one is open is cancelled
  if (openNow) return Promise.resolve("cancelled");
  openNow = true;
  const host = document.createElement("div");
  host.dataset.nova = "core";
  document.body.appendChild(host);
  const root = createRoot(host);
  return new Promise((resolve) => {
    let answered = false;
    const wait = expiryOf(opts.from);
    const timer = wait === null ? undefined : setTimeout(() => answer("expired"), wait);
    const answer = (a: WholeAnswer) => {
      if (answered) return;
      answered = true;
      clearTimeout(timer);
      openNow = false;
      // after the click that closed it has finished
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
      resolve(a);
    };
    root.render(<ConfirmWholeWindow action={action} opts={opts} onAnswer={answer} />);
  });
}

/** Before an action that changes the whole design: the user's answer (rev 2031–2038). */
export async function confirmWholeDesign(action: WholeAction, opts: WholeOptions = {}): Promise<WholeAnswer> {
  if (opener) return opener(action, opts);
  if (typeof document === "undefined") return "confirmed";
  return openWindow(action, opts);
}
