// NOVAstitch (module 0, the human decision-maker rev 1988 points 1 and 2):
// 1. back-and-forth lock length: 0.7 mm at the start, at most 1 mm (Filum: 3) as the general setting: machine section,
//    base and presets (the engine clamps the general value too, assemble.rs); an object's own lock is sewn as written (rev 2146);
// 2. shortest stitch 0.3 mm in every new design, the Ink/Stitch preset included (Ink/Stitch: 0.1).

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { emptyDoc } from "../../store";
import filumIt from "../i18n/filum/it.json";
import filumEn from "../i18n/filum/en.json";
import eccezioni from "../i18n/filum/eccezioni-i3.json";
import { INKSTITCH_DEFAULTS, SETTINGS_PRESETS, currentPreset, profileValues, MACHINES } from "../../lib/machines";

const src = (...p: string[]) => readFileSync(path.join(process.cwd(), "src", ...p), "utf8");

// point 1
const settings = src("components", "MachineSettings.tsx");
check(/<Num value=\{m\.lockLength \?\? 0\.7\} unit="mm" step=\{0\.1\} min=\{0\.2\} max=\{1\}/.test(settings), "lock length: 0.7 mm at the start, 0.2 to 1 mm");
check(!/lockLength[^\n]*max=\{3\}/.test(settings), "no 3 mm maximum left");
check(SETTINGS_PRESETS.every((p) => ((p.values as { lockLength?: number }).lockLength ?? 0.7) <= 1), "every preset: lock length at most 1 mm");

// point 2
check(INKSTITCH_DEFAULTS.minStitch === 0.3, "the Ink/Stitch preset: shortest stitch 0.3 mm");
check(emptyDoc().machine.minStitch === 0.3, "a new design: shortest stitch 0.3 mm");
check(SETTINGS_PRESETS.every((p) => p.values.minStitch === 0.3), "every preset, Ink/Stitch and the machines: 0.3 mm");
check(MACHINES.filter((m) => m.id !== "doc").every((m) => profileValues(m).minStitch === 0.3), "the machine profiles stay 0.3 mm");
const fresh = currentPreset(emptyDoc().machine);
check(fresh.preset?.id === "inkstitch" && !fresh.modified, "a new design still reads as the Ink/Stitch preset, not changed");

// the preset's hint says the real values (Architect rev 2138; texts approved rev 2139: NOVAstitch Designer's own preset), a wanted difference from Filum's text, registered
const hint = "filum.dati.inkstitch_preset_hint";
check(
  (filumIt as Record<string, string>)[hint] === "Il preset Ink/Stitch di NOVAstitch Designer, da cui parte un nuovo disegno: punto più corto 0,3 mm, salti 10 mm, 700 ppm e 10 s per rasafilo / cambio colore.",
  "the Ink/Stitch preset's hint, Italian: 0,3 mm and 10 mm",
);
check(
  (filumEn as Record<string, string>)[hint] === "NOVAstitch Designer's Ink/Stitch preset, what a new design starts with: 0.3 mm shortest stitch, 10 mm jumps, 700 spm and 10 s per trim / colour change.",
  "the Ink/Stitch preset's hint, English: 0.3 mm and 10 mm",
);
check(hint in (eccezioni as { chiavi: Record<string, string> }).chiavi, "…registered as a wanted difference from Filum 0.2.1 (eccezioni-i3.json)");

done("j rev 1988 fermature");
