// The sound at the end of «Ottimizza disegno» (module 0, rev 2247):
// s.1 the design made better and applied: the sound of the logo, once
// s.2 «Nessun miglioramento trovato» (the engine gives nothing back), a failure, or the design changed
//     meanwhile: no sound
// s.3 with «Suono a fine ottimizzazione» off: never; back on: again. Saved in the app's settings (on when never set)
// s.4 Preferences: the row, with its texts (it/en); the sound file is the logo's (contenuti 0602db3), a WAV
import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { StitchDocument } from "../../types";
import { emptyDoc, useStore } from "../../store";
import { registerActionReplacement, replaceAction } from "./actionReplacement";
import { setConfirmWholeOpener } from "./confirmWhole";
import { loadOptimizeSound, optimizeSoundOn, OPTIMIZE_SOUND_PREF, OPTIMIZE_SOUND_URL, setOptimizeSound, setSoundPlayer } from "./optimizeSound";
import { openPrefs } from "./prefs";
import { setLanguage } from "./i18n";
import it from "./it.json";
import en from "./en.json";

setLanguage("it");
let played = 0;
const offPlayer = setSoundPlayer(() => void played++);
const before: StitchDocument = { ...emptyDoc(), name: "prima" } as StitchDocument;
const better: StitchDocument = { ...emptyDoc(), name: "dopo" } as StitchDocument;

async function run(action: "optimizeOrder", give: () => StitchDocument | null): Promise<number> {
  useStore.getState().setDoc(before, { history: false });
  const off = registerActionReplacement({ id: "s.test", module: "s", action, run: give });
  const was = played;
  await replaceAction(action);
  off();
  return played - was;
}

async function main(): Promise<void> {
  useStore.setState({ toast: () => {} } as never);
  setConfirmWholeOpener(async () => "confirmed");
  const files = new Map<string, string>();
  const prefs = await openPrefs({ read: async (n) => files.get(n) ?? null, write: async (n, x) => void files.set(n, x), rename: async (a, b) => void (files.set(b, files.get(a)!), files.delete(a)) });
  loadOptimizeSound(prefs);
  check(optimizeSoundOn(), "s.3 on by default (never set)");

  // s.1
  check((await run("optimizeOrder", () => better)) === 1 && useStore.getState().doc === better, "s.1 the design made better and applied: the sound, once");

  // s.2
  check((await run("optimizeOrder", () => null)) === 0, "s.2 «Nessun miglioramento trovato»: no sound");
  check(
    (await run("optimizeOrder", () => {
      throw new Error("rotto");
    })) === 0,
    "s.2 a failure: no sound",
  );
  check(
    (await run("optimizeOrder", () => {
      useStore.getState().setDoc({ ...before, name: "cambiato" } as StitchDocument, { history: false });
      return better;
    })) === 0,
    "s.2 the design changed meanwhile (not applied): no sound",
  );

  // s.3
  await setOptimizeSound(false);
  check(!optimizeSoundOn() && JSON.parse(files.get("nova-prefs.json")!).values[OPTIMIZE_SOUND_PREF] === false, "s.3 off: saved in the app's settings");
  check((await run("optimizeOrder", () => better)) === 0, "s.3 off: no sound even when the design is made better");
  loadOptimizeSound(await openPrefs({ read: async (n) => files.get(n) ?? null, write: async (n, x) => void files.set(n, x), rename: async (a, b) => void (files.set(b, files.get(a)!), files.delete(a)) }));
  check(!optimizeSoundOn(), "s.3 off stays off at the next start");
  await setOptimizeSound(true);
  check((await run("optimizeOrder", () => better)) === 1, "s.3 back on: the sound again");

  // s.4
  const T = (j: unknown, k: string) => (j as Record<string, string>)[k];
  check(T(it, "core.sound.optimize") === "Suono a fine ottimizzazione" && !!T(en, "core.sound.optimize") && !!T(it, "core.sound.section") && !!T(en, "core.sound.note"), "s.4 the texts (it/en)");
  const ui = path.join(process.cwd());
  check(/<OptimizeSoundRow \/>/.test(readFileSync(path.join(ui, "src", "components", "SettingsDialog.tsx"), "utf8")), "s.4 Preferences show the row");
  const wav = readFileSync(path.join(ui, "public", OPTIMIZE_SOUND_URL.slice(1)));
  check(wav.subarray(0, 4).toString() === "RIFF" && wav.subarray(8, 12).toString() === "WAVE", `s.4 the sound file is a WAV (${wav.length} bytes)`);

  setConfirmWholeOpener(null);
  offPlayer();
}

main().then(() => done("suono a fine Ottimizza"));
