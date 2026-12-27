// The window while a long action computes (module 0; Signor Poletti, rev 1971): «Optimizing…» over the
// design with the time gone by and Stop. While it is open the design cannot be changed: the window covers
// the canvas and the menus, and keys, paste and drops outside it go nowhere. It closes by itself at the end.
// NOVAstitch (module 0, rev 2208 f, proposal approved; callback agreed with r, rev 2209): with reports (ctx.progress of a
// replacement: r's StradaAProgress) the phases with a tick as they end, the thread at work, a bar of the whole work and
// the time left (an estimate after the first 10 %). Without reports the window is as before.

import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Dialog, fmtTime } from "../../components/ui";
import { t } from "./i18n";

/** The phases of «Ottimizza disegno», as r reports them (stradaA.ts StradaAPhase); «apply» is module 0's. */
export const PHASES = ["read", "order", "links", "check", "apply"] as const;
export type ProgressPhase = (typeof PHASES)[number];
/** One report: the phase, the fraction done in it, the fraction of the whole work (0..1), and in «order» and «check» the thread. */
export interface ProgressStep {
  phase: ProgressPhase;
  done: number;
  total: number;
  thread?: { index: number; of: number };
  // NOVAstitch (module q, data, Architect, B139): how far, in words («34 of 102 letters»), under the text
  note?: string;
}

/** The open window: `close()` at the end; `stopped` settles when the user presses Stop; `report` shows how far the work has gone. */
export interface ProgressHandle {
  close(): void;
  stopped: Promise<void>;
  report?(step: ProgressStep): void;
}

/** Each phase: done, at work, or still to come. */
export function phaseStates(step: ProgressStep | null | undefined): ("done" | "now" | "todo")[] {
  const at = step ? PHASES.indexOf(step.phase) : -1;
  return PHASES.map((_, i) => (at < 0 ? "todo" : i < at ? "done" : i === at ? "now" : "todo"));
}

/** The time left, in ms: none before 10 % of the work, then elapsed × (1 − f) / f. */
export function remainingMs(elapsed: number, total: number): number | null {
  if (!(total >= 0.1)) return null;
  return Math.max(0, (elapsed * (1 - Math.min(1, total))) / total);
}

let lastMs: number | null = null;
/** How long the last progress window stayed open, in ms (null: none yet): the notice at the end says it. */
export const lastProgressMs = (): number | null => lastMs;
// NOVAstitch (module q, data, Architect): `text`: another long action says what it does; its reports have no phases to
// tick, only the bar and the times (the Font Creator's recipes)
export type ProgressOpener = (title: string, text?: string) => ProgressHandle;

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
export function openProgress(title: string, text?: string): ProgressHandle | null {
  const h = opener ? opener(title, text) : typeof document === "undefined" ? null : openProgressWindow(title, text);
  if (!h) return h;
  open++;
  let done = false;
  const started = Date.now();
  let best = 0;
  return {
    stopped: h.stopped,
    // the fraction of the whole work never goes back
    report: (step: ProgressStep) => {
      best = Math.max(best, Number.isFinite(step.total) ? step.total : 0);
      h.report?.({ ...step, total: best });
    },
    close: () => {
      h.close();
      if (done) return;
      done = true;
      lastMs = Date.now() - started;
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

export function ProgressWindow({ title, text, started, onStop, step }: { title: string; text?: string; started: number; onStop: () => void; step?: ProgressStep | null }) {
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
      <p style={{ margin: 0, maxWidth: 380, lineHeight: 1.45 }}>{text ?? t("core.progress.text")}</p>
      {step && (
        <>
          {step.note && (
            <p data-nova-anchor="core.progress.note" style={{ margin: "10px 0 0", fontVariantNumeric: "tabular-nums" }}>
              {step.note}
            </p>
          )}
          {!text && <ul data-nova-anchor="core.progress.phases" style={{ listStyle: "none", padding: 0, margin: "10px 0 0", lineHeight: 1.6 }}>
            {PHASES.map((p, i) => {
              const state = phaseStates(step)[i];
              return (
                <li key={p} style={{ opacity: state === "todo" ? 0.55 : 1, fontWeight: state === "now" ? 600 : undefined }}>
                  <span style={{ display: "inline-block", width: 18 }}>{state === "done" ? "✓" : state === "now" ? "›" : ""}</span>
                  {t(`core.progress.phase.${p}`)}
                  {state === "now" && step.thread ? t("core.progress.thread", { index: step.thread.index, of: step.thread.of }) : ""}
                </li>
              );
            })}
          </ul>}
          <progress data-nova-anchor="core.progress.bar" max={1} value={Math.max(0, Math.min(1, step.total))} style={{ width: "100%", margin: "8px 0 0" }} />
        </>
      )}
      <p data-nova-anchor="core.progress.elapsed" style={{ margin: "10px 0 0", fontVariantNumeric: "tabular-nums" }}>
        {t("core.progress.elapsed", { time: elapsedText(now - started) })}
      </p>
      {step && (
        <p data-nova-anchor="core.progress.remaining" style={{ margin: "4px 0 0", fontVariantNumeric: "tabular-nums" }}>
          {(() => {
            const left = remainingMs(now - started, step.total);
            return left === null ? t("core.progress.estimating") : t("core.progress.remaining", { time: elapsedText(left) });
          })()}
        </p>
      )}
    </Dialog>
  );
}

const INPUT_EVENTS = ["keydown", "keyup", "keypress", "paste", "cut", "copy", "drop", "dragover", "wheel", "contextmenu", "pointerdown", "mousedown"] as const;

function openProgressWindow(title: string, text?: string): ProgressHandle {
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
  const started = Date.now();
  const show = (step: ProgressStep | null) => root.render(<ProgressWindow title={title} text={text} started={started} onStop={() => stop()} step={step} />);
  show(null);
  return { close, stopped, report: (step) => !closed && show(step) };
}
