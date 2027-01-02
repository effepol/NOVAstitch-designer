// Replacing one of Filum's actions (module 0; contract rev 1888, for module r's optimizer).
//
// - A module registers a replacement for an action Filum runs from several places (today only
//   "optimizeOrder": menu Edit › Optimise stitch order, the bar button, the thread window). Filum's
//   function asks here first; with a replacement registered, that runs instead of Filum's.
// - One replacement per action: a second one is refused (the id already taken throws).
// - The replacement gets the design as it is when the action starts and returns the new design, or
//   null for nothing to apply (it may say why with its own message). It may be async.
// - The result is applied in one commit (one Undo step), and only if the design did not change while
//   it was computed: otherwise nothing is applied and a message says so.
// - A replacement that throws: nothing is applied, an error message; Filum's action does not run.
// - While it computes, a message says so (after BUSY_AFTER ms, so a quick one shows nothing), and the
//   same action asked again meanwhile is ignored.
// - Nothing registered: Filum's action, exactly as before.
// - A replacement may say first that it cannot run on this design (canRun, agreement with r rev 2043: «Optimise
//   design» on a design already optimised): its message as a toast, no confirmation, nothing runs.
// - Before a replacement that changes the whole design (CONFIRM_OF: «Optimise design», rev 2031/2034) the
//   confirmation (confirmWhole.tsx), always; Cancel: nothing runs. (The notice with «Don't show this again» of
//   rev 1949/1968 is gone: rev 2034.)
// - While a replacement with a progress window (PROGRESS_OF, rev 1971) computes, that window stays over the
//   design (time gone by, Stop) and the design cannot be changed; it closes by itself at the end. Stop
//   aborts the replacement (ctx.signal) and leaves the design as it is: nothing applied, no Undo step.
//   Without a window to show (tests) the busy message as before.

import type { StitchDocument } from "../../types";
import { useStore } from "../../store";
import { t } from "./i18n";
import { confirmWholeDesign, type WholeAction } from "./confirmWhole";
import { elapsedText, lastProgressMs, openProgress, type ProgressStep } from "./progress";
import { withFabricRecord } from "./fabricRecord";
import { withRunning } from "./running";
import { optimizeImproved } from "./optimizeSound";

export type ReplaceableAction = "optimizeOrder";

export interface ActionReplacementEntry {
  /** "<module>.<name>", unique. */
  id: string;
  module: string;
  action: ReplaceableAction;
  /** `ctx.signal` aborts when the user presses Stop (NOVAstitch rev 1971): the replacement may end its work. */
  /** NOVAstitch (rev 2208 f): `ctx.progress` shows in the progress window how far the work has gone (r's onProgress). */
  run(doc: StitchDocument, ctx?: { signal: AbortSignal; progress?: (step: ProgressStep) => void }): StitchDocument | null | Promise<StitchDocument | null>;
  /** NOVAstitch (rev 2043): asked before the confirmation; a message (in the current language) when it cannot run on
   *  this design, null when it can. */
  canRun?(doc: StitchDocument): string | null;
  /** NOVAstitch (module r, rev 2787): a line for the confirmation, on the design as it is when the window opens; null: none. */
  noteOf?(doc: StitchDocument): string | null;
}

const entries = new Map<ReplaceableAction, ActionReplacementEntry>();
/** The confirmation shown before an action's replacement runs (the human decision-maker, rev 2031/2034: it changes the whole design). */
export const CONFIRM_OF: Partial<Record<ReplaceableAction, WholeAction>> = { optimizeOrder: "optimize" };
/** The title of the window shown while an action's replacement computes (rev 1971). */
export const PROGRESS_OF: Partial<Record<ReplaceableAction, string>> = { optimizeOrder: "core.progress.optimize.title" };
/** The command that does the same from the Assistant and the bridge: the replacement's result is committed as its own. */
const COMMAND_OF: Record<ReplaceableAction, string> = { optimizeOrder: "r.optimize.design" };
const running = new Set<ReplaceableAction>();
/** After this long, a message says the replacement is still computing (ms). */
export const BUSY_AFTER = 400;

/** Register a replacement; returns the function that removes it. */
export function registerActionReplacement(e: ActionReplacementEntry): () => void {
  const had = entries.get(e.action);
  if (had) throw new Error(`Action "${e.action}" from module "${e.module}": already replaced by "${had.id}" (module "${had.module}")`);
  entries.set(e.action, e);
  return () => {
    if (entries.get(e.action) === e) entries.delete(e.action);
  };
}

const noted = (note: string | null | undefined) => (note ? { note } : {});

/** The replacement of an action, if a module registered one. */
export const actionReplacement = (action: ReplaceableAction): ActionReplacementEntry | undefined => entries.get(action);

/** Run the replacement of `action`: false when there is none (Filum's own action runs), else true once
 *  it has run (applied, or not applied with a message). */
export async function replaceAction(action: ReplaceableAction): Promise<boolean> {
  const e = entries.get(action);
  if (!e) return false;
  if (running.has(action)) return true;
  // a replacement that cannot run on this design says so, before any window
  const refused = e.canRun?.(useStore.getState().doc) ?? null;
  if (refused) {
    useStore.getState().toast(refused, "info");
    return true;
  }
  // the confirmation first (from the menu or the bar: no time limit); the design is taken once it is answered
  const confirm = CONFIRM_OF[action];
  if (confirm) {
    running.add(action);
    let answer: string;
    try {
      answer = await confirmWholeDesign(confirm, { from: "menu", ...noted(e.noteOf?.(useStore.getState().doc)) });
    } finally {
      running.delete(action);
    }
    if (answer !== "confirmed") return true;
  }
  const s = useStore.getState();
  const start = s.doc;
  let next: StitchDocument | null;
  running.add(action);
  const title = PROGRESS_OF[action];
  const progress = title ? openProgress(t(title)) : null;
  const busy = progress ? undefined : setTimeout(() => useStore.getState().toast(t("core.action.running"), "info"), BUSY_AFTER);
  const abort = new AbortController();
  const STOPPED = Symbol("stopped");
  try {
    const job = Promise.resolve().then(() => e.run(start, { signal: abort.signal, progress: (step) => progress?.report?.(step) }));
    // after Stop its end (or its error) is of no interest any more
    job.catch(() => {});
    const out = await Promise.race([job, ...(progress ? [progress.stopped.then(() => STOPPED)] : [])]);
    if (out === STOPPED) {
      abort.abort();
      useStore.getState().toast(t("core.progress.stopped"), "info");
      return true;
    }
    next = out as StitchDocument | null;
    // NOVAstitch (rev 2208 f, with r rev 2209): the last phase, applying the result, is module 0's
    if (next) progress?.report?.({ phase: "apply", done: 0, total: 0.98 });
  } catch (err) {
    console.error(`nova: the replacement of "${action}" (module "${e.module}") failed`, err);
    useStore.getState().toast(t("core.action.failed", { message: (err as Error)?.message ?? String(err) }), "error");
    return true;
  } finally {
    clearTimeout(busy);
    progress?.close();
    running.delete(action);
  }
  if (!next) return true;
  if (useStore.getState().doc !== start) {
    useStore.getState().toast(t("core.action.changed_meanwhile"), "info");
    return true;
  }
  // NOVAstitch (module 0, rev 2225): «Ottimizza disegno» applied: the fabric it was made for in its entry, same Undo step
  const result = action === "optimizeOrder" ? withFabricRecord(start, next) : next;
  // NOVAstitch (module 0, board B297): applied as r's command of the same action: not a manual edit (edited.ts), and module
  // m makes nothing again on it (fratelloWatch.ts: the design is already judged)
  withRunning({ id: COMMAND_OF[action], system: true }, () => useStore.getState().commit(() => result));
  // NOVAstitch (rev 2208 f): at the end, how long it took («Ottimizzato in 0:42»)
  const ms = progress ? lastProgressMs() : null;
  if (action === "optimizeOrder" && ms !== null) useStore.getState().toast(t("core.progress.done", { time: elapsedText(ms) }), "info");
  // NOVAstitch (module 0, rev 2247): the design made better and applied: the sound of the logo (if it is on)
  if (action === "optimizeOrder") optimizeImproved();
  return true;
}
