// The window while a long action computes (module 0; Signor Poletti, rev 1971): «Optimizing…» over the
// design with the time gone by and Stop. While it is open the design cannot be changed: the window covers
// the canvas and the menus, and keys, paste and drops outside it go nowhere. It closes by itself at the end.

import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Dialog, fmtTime } from "../../components/ui";
import { t } from "./i18n";

/** The open window: `close()` at the end; `stopped` settles when the user presses Stop. */
export interface ProgressHandle {
  close(): void;
  stopped: Promise<void>;
}
export type ProgressOpener = (title: string) => ProgressHandle;

let opener: ProgressOpener | null = null;
/** Tests: a window of their own (null: the real one again). */
export const setProgressOpener = (fn: ProgressOpener | null): void => {
  opener = fn;
};

let open = 0;
let idle: (() => void)[] = [];

/** Settles once no progress window is open (at once if none is): a window that follows one waits for it. */
export const afterProgress = (): Promise<void> => (open ? new Promise((r) => idle.push(r)) : Promise.resolve());

/** The window, or null where there is none to show (no document, as in the tests). */
export function openProgress(title: string): ProgressHandle | null {
  const h = opener ? opener(title) : typeof document === "undefined" ? null : openProgressWindow(title);
  if (!h) return h;
  open++;
  let done = false;
  return {
    stopped: h.stopped,
    close: () => {
      h.close();
      if (done) return;
      done = true;
      if (--open) return;
      const ws = idle;
      idle = [];
      for (const w of ws) w();
    },
  };
}

/** m:ss, whole seconds gone by */
export const elapsedText = (ms: number): string => fmtTime(Math.floor(ms / 1000));

/** The keys the window itself answers: move between its controls, press Stop, Esc (= Stop). */
const WINDOW_KEYS = new Set(["Tab", "Enter", " ", "Escape"]);

/** Whether an input event is kept from the program while the window is open: everything outside the window
 *  (keys, paste, drops, the wheel, clicks beside it); inside it, any key but the window's own and any paste
 *  or drop. Clicks inside the window are its own. */
export function blocked(type: string, where: "dialog" | "beside" | "outside", key?: string): boolean {
  if (where !== "dialog") return true;
  if (type.startsWith("key")) return !WINDOW_KEYS.has(key ?? "");
  return !(type.startsWith("pointer") || type.startsWith("mouse") || type === "click" || type === "wheel" || type === "contextmenu");
}

export function ProgressWindow({ title, started, onStop }: { title: string; started: number; onStop: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  return (
    <Dialog
      title={title}
      nova="core"
      onClose={onStop}
      footer={
        <button className="btn" data-nova-anchor="core.progress.stop" autoFocus onClick={onStop}>
          {t("core.progress.stop")}
        </button>
      }
    >
      <p style={{ margin: 0, maxWidth: 380, lineHeight: 1.45 }}>{t("core.progress.text")}</p>
      <p data-nova-anchor="core.progress.elapsed" style={{ margin: "10px 0 0", fontVariantNumeric: "tabular-nums" }}>
        {t("core.progress.elapsed", { time: elapsedText(now - started) })}
      </p>
    </Dialog>
  );
}

const INPUT_EVENTS = ["keydown", "keyup", "keypress", "paste", "cut", "copy", "drop", "dragover", "wheel", "contextmenu", "pointerdown", "mousedown"] as const;

function openProgressWindow(title: string): ProgressHandle {
  const host = document.createElement("div");
  host.dataset.nova = "core";
  document.body.appendChild(host);
  const root = createRoot(host);
  // while it is open the design cannot be changed: input outside the window, and keys other than its own,
  // go nowhere (a click beside it does not close it either)
  const guard = (e: Event) => {
    const target = e.target as Node | null;
    const dialog = host.querySelector(".dialog");
    const where = target && dialog?.contains(target) ? "dialog" : target && host.contains(target) ? "beside" : "outside";
    if (!blocked(e.type, where, (e as KeyboardEvent).key)) return;
    e.stopImmediatePropagation();
    if (e.cancelable) e.preventDefault();
  };
  for (const type of INPUT_EVENTS) window.addEventListener(type, guard, { capture: true, passive: false });
  let stop: () => void = () => {};
  const stopped = new Promise<void>((r) => (stop = r));
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    for (const type of INPUT_EVENTS) window.removeEventListener(type, guard, { capture: true });
    root.unmount();
    host.remove();
  };
  root.render(<ProgressWindow title={title} started={Date.now()} onStop={() => stop()} />);
  return { close, stopped };
}
