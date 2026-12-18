// Corrections of 0.2, points 1, 2 and 4 (module 0; Signor Poletti, 02/12; tests c.1, c.2, c.4):
// c.1 no «filza» in the Italian catalogues (Filum's and the modules'): «punto dritto»; English unchanged;
// c.2 new designs lock «back and forth» at the start and the end; files without their own lock style
//     sew as before (the core's default does not change);
// c.4 the modules' fields of satin and fill can go before Underlay (place "beforeUnderlay"): the
//     varieties (module n) sit there.

import { check, done } from "./testkit";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { emptyDoc } from "../../store";
import { NEW_DESIGN_LOCK, withNewDesignLocks } from "./newDesign";
import { INKSTITCH_DEFAULTS } from "../../lib/machines";
import { fullPlan } from "../sequence/dst";
import { defaultSatin } from "../../lib/geometry";
import type { DesignObject, StitchDocument } from "../../types";
import { registerStitchFields, stitchFieldsFor } from "./stitchTypes";
import enF from "../i18n/filum/en.json";
import origine from "../i18n/filum/origine-0.2.1.json";

const root = path.join(process.cwd(), "src");
const src = (...p: string[]) => readFileSync(path.join(root, ...p), "utf8");
const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(path.join(dir, f)).isDirectory() ? walk(path.join(dir, f)) : f === "it.json" ? [path.join(dir, f)] : []));

// --- c.1
const catalogs = walk(path.join(root, "nova"));
const withFilza = catalogs.flatMap((f) => Object.entries(JSON.parse(readFileSync(f, "utf8")) as Record<string, string>).filter(([, v]) => /filz/i.test(v)).map(([k]) => `${path.relative(root, f)}:${k}`));
check(catalogs.length > 5 && withFilza.length === 0, `c.1 no «filza» in the ${catalogs.length} Italian catalogues (${withFilza.join(", ") || "none"})`);
const it = JSON.parse(src("nova", "i18n", "filum", "it.json")) as Record<string, string>;
check(it["filum.pannelli.run"] === "Punto dritto" && it["filum.finestre.converti.satinToStroke.label"] === "Satin → punto dritto", "«Filza» → «Punto dritto», «Satin → filza» → «Satin → punto dritto»");
// NOVAstitch: the Route window's line went with the routing tools (rev 2303); the same words in the conversions' summary
check(/linee a punto dritto/i.test(it["filum.finestre.conv_n_running_line.other"]), "«linee in filza» → «linee a punto dritto»");
const o = origine as Record<string, { testo: string }>;
check(["filum.pannelli.run", "filum.barre.run", "filum.digitalizza.running"].every((k) => (enF as Record<string, string>)[k] === o[k].testo), "English unchanged («Run», «Running»…)");

// --- c.2
check(NEW_DESIGN_LOCK === "backForth", "c.2 the lock of new designs: back and forth");
const fresh = withNewDesignLocks(emptyDoc());
check(fresh.machine.lockStart === "backForth" && fresh.machine.lockEnd === "backForth", "a new design locks back and forth at the start and the end");
const nd = src("lib", "actions.ts").slice(src("lib", "actions.ts").indexOf("export function newDesign"));
// (rev 1896: the user's base values of the Machine section go over it, withMachineBase)
check(/const doc = withMachineBase\(withNewDesignLocks\(emptyDoc\(\)\)\);/.test(nd) && /const design = withMachineBase\(withNewDesignLocks\(\{ \.\.\.doc, machine: \{ \.\.\.preset\.values/.test(nd), "File › New makes it, with or without a machine chosen (lib/actions.ts newDesign)");
check(emptyDoc().machine.lockStart === undefined && !("lockStart" in INKSTITCH_DEFAULTS) && !("lockEnd" in INKSTITCH_DEFAULTS), "the defaults that fill an opened file have no lock style: old files stay as they are");
const sat = (doc: StitchDocument): StitchDocument => ({
  ...doc,
  threads: [{ id: "T", name: "T", color: "#cc0000", brand: "", code: "" }],
  objects: [{ id: "s", name: "s", thread: "T", visible: true, locked: false, trimAfter: false, stopAfter: false, paths: [{ closed: false, nodes: [{ p: [10, 10] }, { p: [60, 10] }] }], stitch: { type: "satin", ...defaultSatin(), width: 4 } } as DesignObject],
});
const old = fullPlan(sat(emptyDoc()));
const again = fullPlan(sat(emptyDoc()));
const neu = fullPlan(sat(fresh));
const same = (a: typeof old, b: typeof old) => a.coords.length === b.coords.length && a.coords.every((v, i) => v === b.coords[i]);
check(same(old, again), "a file without a lock style: the same stitches as before");
check(!same(old, neu), "a new design: different lock stitches (back and forth)");

// --- c.4
const off = registerStitchFields({ id: "test.v", module: "test", type: "satin", place: "beforeUnderlay", Fields: () => null });
check(stitchFieldsFor("satin", "beforeUnderlay").some((f) => f.id === "test.v") && !stitchFieldsFor("satin").some((f) => f.id === "test.v"), "c.4 satin fields with place «beforeUnderlay» go there, not at the end");
off();
const dock = src("components", "Dock.tsx");
const before = [...dock.matchAll(/novaFields\("beforeUnderlay"\)\}\s*\n\s*<Section(?:\s*\n\s*)?\s*(?:name="\w+"\s*)?title=\{t\("filum\.pannelli\.underlay"\)\}/g)].length;
check(before === 2, `in Dock.tsx, right before the Underlay section of satin and of fill (${before} of 2)`);
const inst = src("nova", "varieties", "install.ts");
check(/id: "n\.fill"[^)]*place: "beforeUnderlay"/.test(inst) && /id: "n\.satin"[^)]*place: "beforeUnderlay"/.test(inst), "module n's varieties: place «beforeUnderlay» for satin and tatami");

done("correzioni 0.2, punti 1, 2, 4");
