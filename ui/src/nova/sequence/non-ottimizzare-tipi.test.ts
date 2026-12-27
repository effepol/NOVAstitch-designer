// Module m, B103 (the human decision-maker, rev 2779): «Non ottimizzare» on its own for the stitch types Ottimizza leaves as they are.
//
// nt.1 one definition, beside fillKept (optimizer/tipiRiempimento.ts): kept are every fill but tatami and its varieties
//      (spiral, gradient layer…), a satin over foam, bisatin, multi-column, an appliqué, a running line with ripple or
//      zigzag; not kept: tatami, a plain satin, a plain running line, a closed one too (the shape does not count).
// nt.2 such an object shows «Non ottimizzare» by itself, with nothing written in the file; its own tip.
// nt.3 its lock has two states only: the click goes Non ottimizzare → Bloccato → Non ottimizzare; the menu has no Libero.
// nt.4 the stitch type changed: spiral → tatami, free again (three states); locked stays locked; tatami → spiral, «Non
//      ottimizzare»; a «Non ottimizzare» chosen by hand on a tatami is still there after a spiral and back.
// nt.5 a lettering or a group: by itself only when all its parts are of a kept type.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument } from "../../types";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { stitchKept } from "../optimizer/tipiRiempimento";
import { nextOptimize, optimizeState } from "../core/noOptimize";
import { setOptimize } from "./commands";
import { optimizeMenu } from "./SequencePanel";
import { setLanguage, t } from "../core/i18n";
import "./texts";
setLanguage("it");

const sq = (id: string, stitch: object, closed = true): DesignObject =>
  ({ id, name: id, thread: "T1", visible: true, locked: false, paths: [{ closed, nodes: [[0, 0], [10, 0], [10, 10], [0, 10]].map((p) => ({ p })) }], stitch, trimAfter: false, stopAfter: false }) as unknown as DesignObject;
const tatami = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true };
const spiral = { ...tatami, method: "spiral" };
const sat = satin("S", 0, 0, 10, 0, 2);
const run = { type: "running", length: 2.5 };
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "", color: "#000000", brand: "", code: "" }], objects }) as StitchDocument;

// nt.1
const kept: [string, DesignObject][] = [
  ["spirale", sq("a", spiral)],
  ["strato di sfumatura", sq("b", { ...tatami, gradient: { kind: "blend" } })],
  ["satin sulla schiuma", { ...sat, stitch: { ...sat.stitch, foam: { contourPasses: 1, densityFactor: 1.45, caps: true } } } as DesignObject],
  ["bisatin", { ...sat, stitch: { ...sat.stitch, bisatin: true } } as DesignObject],
  ["più colonne", { ...sat, stitch: { ...sat.stitch, multi: true } } as DesignObject],
  ["applicazione", sq("c", { type: "applique", placement: true, placementLength: 3 })],
  ["punto dritto a onde", sq("d", { ...run, ripple: { lines: 3 } }, false)],
  ["punto dritto a zigzag", sq("e", { ...run, zigzag: { width: 2, spacing: 1, pullComp: 0, angle: 0 } }, false)],
];
const worked: [string, DesignObject][] = [["tatami", sq("f", tatami)], ["satin", sat], ["punto dritto", sq("g", run, false)], ["punto dritto chiuso", sq("h", run, true)]];
for (const [n, o] of kept) check(stitchKept(o) !== null, `nt.1 fermo: ${n} (${stitchKept(o)})`);
for (const [n, o] of worked) check(stitchKept(o) === null, `nt.1 lo lavora: ${n} (${stitchKept(o)})`);

// nt.2
const sp = sq("a", spiral);
check(optimizeState([sp]) === "fixed" && !JSON.stringify(sp).includes("noOptimize"), "nt.2 una spirale: «Non ottimizzare» da sola, niente nel file");
check(t("b.opt.fixed").startsWith("Ottimizza non lavora questo tipo di punto: resta com'è."), `nt.2 il suggerimento: «${t("b.opt.fixed")}»`);

// nt.3
check(nextOptimize("fixed") === "locked", "nt.3 clic: Non ottimizzare → Bloccato");
const lockedSp = setOptimize(docOf([sp]), { ids: ["a"], state: "locked" }).objects[0];
check(optimizeState([lockedSp]) === "locked" && nextOptimize("locked", true) === "noOptimize", "nt.3 …Bloccato → Non ottimizzare");
const backSp = setOptimize(docOf([lockedSp]), { ids: ["a"], state: "noOptimize" }).objects[0];
check(optimizeState([backSp]) === "fixed" && !JSON.stringify(backSp).includes("noOptimize") && !backSp.locked, "nt.3 …di nuovo Non ottimizzare da solo, niente scritto");
const menu = optimizeMenu(["a"], "fixed").map((m) => (m === "-" ? "-" : m.label));
check(JSON.stringify(menu) === JSON.stringify(["Bloccato", "Non ottimizzare"]), `nt.3 il menu senza Libero: ${menu.join(", ")}`);
check(optimizeMenu(["f"], "free").length === 3, "nt.3 un tatami: i tre stati nel menu");

// nt.4
const toTatami = { ...sp, stitch: tatami } as DesignObject;
check(optimizeState([toTatami]) === "free", "nt.4 spirale → tatami: torna libero");
check(optimizeState([{ ...lockedSp, stitch: tatami } as DesignObject]) === "locked", "nt.4 bloccato resta bloccato");
check(optimizeState([{ ...sq("f", tatami), stitch: spiral } as DesignObject]) === "fixed", "nt.4 tatami → spirale: Non ottimizzare");
const hand = setOptimize(docOf([sq("f", tatami)]), { ids: ["f"], state: "noOptimize" }).objects[0];
const round = { ...({ ...hand, stitch: spiral } as DesignObject), stitch: tatami } as DesignObject;
check(optimizeState([round]) === "noOptimize", "nt.4 scelto a mano sul tatami: resta dopo la spirale e ritorno");

// nt.5
check(optimizeState([sp, sq("b", spiral)]) === "fixed", "nt.5 tutte le parti ferme: da solo");
check(optimizeState([sp, sq("f", tatami)]) === "mixed", "nt.5 una parte tatami: no");
done("Non ottimizzare per i tipi fermi (B103)");
