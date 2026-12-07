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

import type { StitchDocument } from "../../types";
import { useStore } from "../../store";
import { t } from "./i18n";

export type ReplaceableAction = "optimizeOrder";

export interface ActionReplacementEntry {
  /** "<module>.<name>", unique. */
  id: string;
  module: string;
  action: ReplaceableAction;
  run(doc: StitchDocument): StitchDocument | null | Promise<StitchDocument | null>;
}

const entries = new Map<ReplaceableAction, ActionReplacementEntry>();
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

/** The replacement of an action, if a module registered one. */
export const actionReplacement = (action: ReplaceableAction): ActionReplacementEntry | undefined => entries.get(action);

/** Run the replacement of `action`: false when there is none (Filum's own action runs), else true once
 *  it has run (applied, or not applied with a message). */
export async function replaceAction(action: ReplaceableAction): Promise<boolean> {
  const e = entries.get(action);
  if (!e) return false;
  if (running.has(action)) return true;
  const s = useStore.getState();
  const start = s.doc;
  let next: StitchDocument | null;
  running.add(action);
  const busy = setTimeout(() => useStore.getState().toast(t("core.action.running"), "info"), BUSY_AFTER);
  try {
    next = await e.run(start);
  } catch (err) {
    console.error(`nova: the replacement of "${action}" (module "${e.module}") failed`, err);
    useStore.getState().toast(t("core.action.failed", { message: (err as Error)?.message ?? String(err) }), "error");
    return true;
  } finally {
    clearTimeout(busy);
    running.delete(action);
  }
  if (!next) return true;
  if (useStore.getState().doc !== start) {
    useStore.getState().toast(t("core.action.changed_meanwhile"), "info");
    return true;
  }
  const result = next;
  useStore.getState().commit(() => result);
  return true;
}
