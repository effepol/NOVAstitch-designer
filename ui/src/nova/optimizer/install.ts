// Module r (path optimizer): what it registers at start (phase 2).
// - the commands r.optimize.design and r.optimize.group (one Undo step each);
// - «Optimize stitch order» of Filum replaced by r.optimize.design (module 0's hook);
// - its rows in the Machine section («Ottimizzatore del percorso»), saved in nova.optimizer;
// - the lettering pass r.lettering after k.rami, and module k's owner hook.

import type { StitchDocument } from "../../types";
import { useStore } from "../../store";
import { registerCommand } from "../core/commands";
import { registerActionReplacement } from "../core/actionReplacement";
import { askApplyAnyway } from "../core/anyway";
import { registerMachineSetting } from "../core/machineSettings";
import { registerTextPass } from "../core/textPasses";
import { registerLetteringOwner } from "../font-creator/lettering";
import { OVER_MAX, PRESET } from "./params";
import {
  afterEdit,
  letteringPass,
  optimizeDesign,
  optimizeGroup,
  ownsLettering,
  type AfterEditParams,
  type OptimizeParams,
} from "./commands";
import { t } from "./texts";
import { optimizeDesignAInWorker, stradaAText } from "./stradaAClient";
import { openTechReport } from "../core/techReport";

/** The commands (also used by the tests, which do not run install). */
export function registerOptimizerCommands(): () => void {
  const offs = [
    registerCommand<OptimizeParams>({
      id: "r.optimize.design",
      label: { it: "Ottimizza disegno", en: "Optimise design" },
      apply: (doc, p) => optimizeDesign(doc, p ?? {}).doc,
    }),
    registerCommand<AfterEditParams>({
      id: "r.afterEdit",
      label: {
        it: "Ottimizzatore dopo una modifica",
        en: "Optimiser after an edit",
      },
      apply: (doc, p) => afterEdit(doc, p),
    }),
    registerCommand<OptimizeParams & { ids: string[] }>({
      id: "r.optimize.group",
      label: { it: "Ottimizza questo gruppo", en: "Optimise this group" },
      apply: (doc, p) => optimizeGroup(doc, p).doc,
    }),
  ];
  return () => offs.forEach((f) => f());
}

/** The rows of the Machine section. */
export function registerOptimizerSettings(): () => void {
  const choice = (key: string, values: string[]) =>
    values.map((value) => ({ value, label: `r.set.${key}.${value}` }));
  const offs = [
    registerMachineSetting({
      id: "r.hiddenRuns",
      module: "r",
      order: 10,
      key: "hiddenRuns",
      label: "r.set.hiddenRuns",
      title: "r.set.hiddenRuns.title",
      kind: "boolean",
      default: PRESET.hiddenRuns,
    }),
    registerMachineSetting({
      id: "r.runLength",
      module: "r",
      order: 20,
      key: "runLength",
      label: "r.set.runLength",
      title: "r.set.runLength.title",
      kind: "number",
      default: PRESET.runLength,
      unit: t("r.unit.mm"),
      step: 0.1,
      min: 1,
      max: 2.5,
      digits: 1,
    }),
    registerMachineSetting({
      id: "r.fillMargin",
      module: "r",
      order: 30,
      key: "fillMargin",
      label: "r.set.fillMargin",
      title: "r.set.fillMargin.title",
      kind: "number",
      default: PRESET.fillMargin,
      unit: t("r.unit.mm"),
      step: 0.1,
      min: 0,
      max: 5,
      digits: 1,
      advised: [0.8, 1.5],
    }),
    // rev 1989: the design's limit of straight stitch over what is already sewn, nova.optimizer.thresholds.overMax
    // (strada A, its net «mai peggio» and planMeasure)
    registerMachineSetting({
      id: "r.overMax",
      module: "r",
      order: 35,
      key: "thresholds.overMax",
      label: "r.set.overMax",
      title: "r.set.overMax.title",
      kind: "number",
      default: OVER_MAX,
      unit: t("r.unit.mm"),
      step: 0.1,
      min: 0,
      max: 5,
      digits: 1,
      advised: [0.5, 1.5],
    }),
    registerMachineSetting({
      id: "r.manualSE",
      module: "r",
      order: 40,
      key: "manualSE",
      label: "r.set.manualSE",
      title: "r.set.manualSE.title",
      kind: "choice",
      default: PRESET.manualSE,
      options: choice("manualSE", ["ask", "keep", "override"]),
    }),
    registerMachineSetting({
      id: "r.afterEdit",
      module: "r",
      order: 50,
      key: "afterEdit",
      label: "r.set.afterEdit",
      title: "r.set.afterEdit.title",
      kind: "choice",
      default: PRESET.afterEdit,
      options: choice("afterEdit", ["ask", "reoptimize", "follow"]),
    }),
    registerMachineSetting({
      id: "r.colorOrder",
      module: "r",
      order: 60,
      key: "colorOrder",
      label: "r.set.colorOrder",
      title: "r.set.colorOrder.title",
      kind: "choice",
      default: PRESET.colorOrder,
      options: choice("colorOrder", ["keep", "may"]),
    }),
  ];
  return () => offs.forEach((f) => f());
}

/** Strada A's design of the last «Ottimizza disegno» the net left aside, and the design it was made from. */
let aside: { start: StitchDocument; out: StitchDocument; red: boolean } | null = null;

/** «Applica lo stesso» can run: a design left aside, without a red, and the design unchanged since. */
export const canApplyAnyway = (): boolean => !!aside && !aside.red && useStore.getState().doc === aside.start;

/** «Applica lo stesso» (rev 1970): strada A's design left aside by the net, applied as one Undo step. False (nothing
 *  done) with a red, or if the design changed since. */
export function applyAnyway(): boolean {
  const a = aside;
  if (!a || !canApplyAnyway()) return false;
  aside = null;
  useStore.getState().commit(() => a.out);
  return true;
}

export function install(): () => void {
  const offs = [
    registerOptimizerCommands(),
    registerOptimizerSettings(),
    // «Ottimizza disegno» of the menu on strada A (Signor Poletti, rev 1947), off the main thread in r's worker with
    // the engine's rows and the candidates on the real plan; 0 applies the result as one Undo step
    registerActionReplacement({
      id: "r.optimize.design",
      module: "r",
      action: "optimizeOrder",
      // NOVAstitch (module 0, rev 1971): Stop in the progress window aborts the signal, which ends the worker
      run: async (doc: StitchDocument, ctx?: { signal: AbortSignal }) => {
        const { doc: out, report } = await optimizeDesignAInWorker(doc, { rounds: 150, tries: 400 }, ctx?.signal);
        // «mai peggio di oggi» (rev 1970): the design left as it is (no Undo step) unless strada A's is better; strada
        // A's kept aside for «Applica lo stesso», not with a red
        // the technical report (rev 2018–2019) in the three cases (applied, left as it is, red): 0's window, technical
        // builds only (in a release openTechReport does nothing)
        if (report.verdict.keep === "after") {
          aside = null;
          useStore.getState().toast(stradaAText(report), "info");
          void openTechReport(report.tech);
          return out;
        }
        aside = { start: doc, out, red: report.verdict.why === "red" };
        // NOVAstitch (module 0, rev 1987): without a red the message stays in a window until the user chooses
        // «Applica lo stesso» (one Undo step) or «Lascia com'è»; with a red, the toast as before
        if (aside.red) useStore.getState().toast(stradaAText(report), "info");
        else void askApplyAnyway(stradaAText(report)).then((yes) => yes && applyAnyway());
        // 0's window waits by itself for the message and for the answer to «Applica lo stesso»
        void openTechReport(report.tech);
        return null;
      },
    }),
    registerLetteringOwner((spec, doc) => ownsLettering(spec, doc)),
    registerTextPass({
      id: "r.lettering",
      module: "r",
      order: 10,
      pass: (spec, objects, ctx) => letteringPass(spec, objects, ctx.doc),
    }),
  ];
  return () => offs.forEach((f) => f());
}
