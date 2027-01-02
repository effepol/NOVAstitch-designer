// NOVAstitch (module 0, rev 2247): at the end of «Ottimizza disegno», only when the design was made better, the
// sound of the logo (contenuti claude/architetto-banco 0602db3, comunicazione/suono-logo/suono-logo-F3.wav, in
// ui/public/suoni). «Nessun miglioramento trovato»: no sound. Preferences: «Suono a fine ottimizzazione», on by default
// (a setting of the app, in its settings file: not in the document, not undoable).
import { useSyncExternalStore } from "react";
import type { Prefs } from "./prefs";
import { t } from "./i18n";
import { Row, Toggle } from "../../components/ui";

export const OPTIMIZE_SOUND_PREF = "optimizeSound";
export const OPTIMIZE_SOUND_URL = "/suoni/suono-logo.wav";

let on = true;
let saveTo: Prefs | null = null;
const listeners = new Set<() => void>();
const changed = () => {
  for (const fn of [...listeners]) fn();
};

/** The sound is played by the webview; tests put their own player. */
let player: () => void = () => {
  try {
    void new Audio(OPTIMIZE_SOUND_URL).play().catch(() => {});
  } catch {
    // no audio (a test, a webview without sound): nothing to play
  }
};
export function setSoundPlayer(p: () => void): () => void {
  const before = player;
  player = p;
  return () => void (player = before);
}

/** At start: the choice saved last time (none: on). */
export function loadOptimizeSound(p: Prefs): void {
  on = p.get(OPTIMIZE_SOUND_PREF) !== false;
  saveTo = p;
  changed();
}

export const optimizeSoundOn = (): boolean => on;

/** From Preferences: saved at once. */
export async function setOptimizeSound(v: boolean): Promise<void> {
  if (saveTo) await saveTo.set(OPTIMIZE_SOUND_PREF, v);
  on = v;
  changed();
}

/** «Ottimizza disegno» made the design better and applied it: the sound, if it is on. */
export function optimizeImproved(): void {
  if (on) player();
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
export const useOptimizeSound = (): boolean => useSyncExternalStore(subscribe, optimizeSoundOn);

/** The Preferences row, after the base values (they are for «Ottimizza disegno» too). */
export function OptimizeSoundRow() {
  const value = useOptimizeSound();
  return (
    <Row label={t("core.sound.optimize")}>
      <Toggle on={value} onChange={(v) => void setOptimizeSound(v)} />
    </Row>
  );
}
