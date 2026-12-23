// NOVAstitch (module m, B40, rev 2462; for module 0's review): work that will change the design when it ends, done
// off the main thread meanwhile (today «Dividi e dirigi»'s Enter). Save, Export and closing do not wait for it: the
// file goes out at once with the design as it is (the work's result not in it yet), and the person is told at that
// moment. When the work ends after a save, its Undo step makes the design unsaved again (store.commit).

import { useStore } from "../../store";
import { t } from "./i18n";

export interface PendingWork {
  /** "<module>.<name>:<what>", unique while it runs. */
  id: string;
  module: string;
  /** What the file does not have yet, in the current language (e.g. «Dividi e dirigi» has not finished on «A»). */
  notInFile: () => string;
}

const works = new Map<string, PendingWork>();

/** A work begins; returns the function that ends it (called once it is applied, thrown away or failed). */
export function beginWork(w: PendingWork): () => void {
  works.set(w.id, w);
  return () => {
    if (works.get(w.id) === w) works.delete(w.id);
  };
}

/** The works going on, oldest first. */
export const pendingWork = (): PendingWork[] => [...works.values()];

/** At Save and Export: what the file just written does not have, one message each (nothing when no work goes on). */
export function warnPendingWork(): void {
  for (const w of works.values()) useStore.getState().toast(w.notInFile(), "error");
}

/** At closing: the question to ask first (null: nothing at work, close as before). */
export function closeQuestion(): string | null {
  if (!works.size) return null;
  return [...[...works.values()].map((w) => w.notInFile()), t("core.work.closeAnyway")].join("\n");
}
