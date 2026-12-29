// NOVAstitch (module m, B40, rev 2462; for module 0's review, as 0 asked): work that will change the design when it
// ends, done off the main thread meanwhile (today «Dividi e dirigi»'s Enter). Save, Export and closing do not wait for
// it: the design in the store is still the one before the work, so the file goes out with it at once; the person is
// told at the start of Save or Export, and asked at closing. When the work ends after a save, its Undo step makes the
// design unsaved again (store.commit).

import { useStore } from "../../store";
import { t } from "./i18n";

// Module q (B68, B71; for module 0's review): a second kind of work, to be finished first: a lettering being edited
// (lib/textOps.ts finishWriting). Whoever needs the design as written asks finishFirst() before reading it; when
// nothing is being edited unfinished() is false and nothing is waited for, as before.
interface Finisher {
  unfinished(): boolean;
  /** (B124) It is being written, and not only worked out where its letters meet (meeting.ts). */
  writing(): boolean;
  /** `whole`: where its letters meet too. */
  finish(whole: boolean): Promise<{ ok: true } | { ok: false; failed: string }>;
  /** It was waited for in vain, and nothing has been edited since. */
  stuck(): boolean;
  /** Gives it up: the design stays without the edit. */
  giveUp(): void;
}
let finisher: Finisher | null = null;
export const setFinisher = (f: Finisher): void => void (finisher = f);
export const unfinished = (): boolean => !!finisher?.unfinished();
/** It can't be finished, and the person was told: only what needs the design as written (Save, Export) still stops. */
export const stuck = (): boolean => unfinished() && !!finisher?.stuck();
export const giveUp = (): void => finisher?.giveUp();
/** A click, a key, a press on the canvas wait for it (not for one that can't be finished: the program would be blocked). */
export const mustWait = (): boolean => !!finisher?.writing() && !stuck();
/** Finishes it now; false: it could not be (the person is told which lettering, and what to do). `whole` false: only what is
 *  being written, for a click or a key (B124). */
export async function finishFirst(whole = true): Promise<boolean> {
  if (!unfinished()) return true;
  const r = await finisher!.finish(whole);
  if (r.ok) return true;
  useStore.getState().toast(t("core.work.notReady", { text: r.failed.replace(/\s+/g, " ").slice(0, 40) }), "error");
  return false;
}

const notices = new Set<() => string>();

/** A work begins: `notice` says what a file written now will not have, in the current language. Returns the function
 *  that ends it, to be called always (applied, thrown away, failed). */
export function beginWork(notice: () => string): () => void {
  const n = () => notice();
  notices.add(n);
  return () => void notices.delete(n);
}

/** What to tell now (one line per work), null when nothing is at work. */
export function pendingNotice(): string | null {
  return notices.size ? [...notices].map((n) => n()).join("\n") : null;
}

/** At the start of Save and Export: the notice as a message (nothing when nothing is at work). */
export function warnPendingWork(): void {
  const n = pendingNotice();
  if (n) useStore.getState().toast(n, "error");
}

/** At closing: the question to ask first (null: nothing at work, close as before). */
export function closeQuestion(): string | null {
  const n = pendingNotice();
  return n && `${n}\n${t("core.work.closeAnyway")}`;
}

/** The desktop window closing: false keeps it open (asked only with a work going on, autosave or not). */
export function mayClose(ask: (question: string) => boolean): boolean {
  const q = closeQuestion();
  return !q || ask(q);
}

/** The browser leaving the page: it asks first only with a work going on. */
export function holdUnload(e: { preventDefault(): void }): void {
  if (notices.size) e.preventDefault();
}
