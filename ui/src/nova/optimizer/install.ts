// Module r (path optimizer): what it registers at start (phase 2).
// - the commands r.optimize.design (strada A, rev 2034–2038), r.deoptimize.design and r.optimize.group (one Undo step
//   each); the old road's whole-design command, for r's tests only, in registerClassicOptimize;
// - «Optimize stitch order» of Filum replaced by strada A (module 0's hook), and the bar's «De-ottimizza» (registerDeoptimize);
// - its rows in the Machine section («Ottimizzatore del percorso»), saved in nova.optimizer;
// - the lettering pass r.lettering after k.rami, and module k's owner hook.

import type { StitchDocument } from "../../types";
import { useStore } from "../../store";
import { CommandError, registerCommand, runCommandAsync, type CommandContext } from "../core/commands";
import { registerActionReplacement } from "../core/actionReplacement";
import { confirmWholeDesign } from "../core/confirmWhole";
import { registerDeoptimize } from "../core/optimizeButton";
import { askApplyAnyway, tellNoImprovement } from "../core/anyway";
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
import { optimizeDesignAInWorker, stradaAText, type StradaAReport } from "./stradaAClient";
import { openTechReport } from "../core/techReport";
import { canDeoptimize, deoptimizeDesign, designOptimized, editedSince } from "./deoptimize";

/** Strada A's design of the last «Ottimizza disegno» the net left aside, and the design it was made from. */
let aside: { start: StitchDocument; out: StitchDocument; red: boolean } | null = null;
/** An «Ottimizza disegno» on strada A is going on (De-ottimizza waits; a second one is refused). */
let optimizing = false;
export const optimizingNow = (): boolean => optimizing;

/** The outcome of the last «Ottimizza disegno» (rev for module p, «nessun miglioramento»): whether the design changed,
 *  why it was left as it is, and the message the user sees (stradaAText, in the current language). null before the
 *  first one ends. Set when the command's strada A ends, before runCommandAsync resolves; «Applica lo stesso» after it
 *  does not change it. */
export type OptimizeOutcome = { changed: boolean; why?: "same" | "worse" | "red"; text: string };
let lastOutcome: OptimizeOutcome | null = null;
export const lastOptimizeOutcome = (): OptimizeOutcome | null => lastOutcome;
/** The outcome of strada A's report through the net (also used by the tests). */
export const outcomeOf = (report: StradaAReport): OptimizeOutcome =>
  report.verdict.keep === "after" ? { changed: true, text: stradaAText(report) } : { changed: false, why: report.verdict.why, text: stradaAText(report) };

/** Strada A's answer for `doc` (the worker's `job`, started by the caller), with the net «mai peggio di oggi» (rev 1970): its design when it is better, else
 *  null (left aside for «Applica lo stesso», the message says why). Messages: the toast, or 0's window. */
async function stradaA(doc: StitchDocument, job: Promise<{ doc: StitchDocument; report: StradaAReport }>): Promise<{ out: StitchDocument | null; report: StradaAReport }> {
  optimizing = true;
  let got: { doc: StitchDocument; report: StradaAReport };
  try {
    got = await job;
  } finally {
    optimizing = false;
  }
  const { doc: out, report } = got;
  lastOutcome = outcomeOf(report);
  // «mai peggio di oggi» (rev 1970): the design left as it is (no Undo step) unless strada A's is better; strada
  // A's kept aside for «Applica lo stesso», not with a red
  if (report.verdict.keep === "after") {
    aside = null;
    useStore.getState().toast(stradaAText(report), "info");
    // the technical report (rev 2018–2019) in the three cases (applied, left as it is, red): 0's window, technical
    // builds only (in a release openTechReport does nothing)
    void openTechReport(report.tech);
    return { out, report };
  }
  aside = { start: doc, out, red: report.verdict.why === "red" };
  // NOVAstitch (module 0, rev 1987): without a red the message stays in a window until the user chooses
  // «Applica lo stesso» (one Undo step) or «Lascia com'è»; with a red, the toast as before
  if (aside.red) useStore.getState().toast(stradaAText(report), "info");
  // NOVAstitch (module 0, contract rev 2197): it improves nothing: no window, «Nessun miglioramento trovato»
  else if (report.verdict.why === "same") void tellNoImprovement();
  else void askApplyAnyway(stradaAText(report)).then((yes) => yes && applyAnyway());
  // 0's window waits by itself for the message and for the answer to «Applica lo stesso»
  void openTechReport(report.tech);
  return { out: null, report };
}

/** Why a command does not do it: from the Assistant or the bridge a CommandError (rev 2038), from the menu the message. */
function refuse(ctx: CommandContext | undefined, code: string, text: string): null {
  if (ctx) throw new CommandError(code, text);
  useStore.getState().toast(text, "info");
  return null;
}

type OptimizePrepared = { start: StitchDocument; out: StitchDocument } | null;
type DeoptimizePrepared = { start: StitchDocument } | null;

/** «De-ottimizza» of the menu and the bar (0's registerDeoptimize; rev 2038): why not, else 0's confirmation (in the
 *  command's prepare), then one Undo step and the message. */
export async function deoptimizeDesignAction(): Promise<void> {
  const can = canDeoptimize(useStore.getState().doc, optimizing);
  try {
    await runCommandAsync("r.deoptimize.design", {});
  } catch (err) {
    useStore.getState().toast((err as Error)?.message ?? String(err), "error");
    return;
  }
  const now = useStore.getState().doc;
  if (can.ok && !designOptimized(now)) useStore.getState().toast(t(`r.deoptimize.done.${can.kind}`), "info");
}

/** The commands (also used by the tests, which do not run install). */
export function registerOptimizerCommands(): () => void {
  const offs = [
    // «Ottimizza disegno» on strada A (rev 2034–2038): not on a design already optimized (De-ottimizza first); from the
    // Assistant or the bridge 0's confirmation first (from the menu replaceAction has asked it already); the result
    // through the net «mai peggio di oggi»; one Undo step
    registerCommand<OptimizeParams>({
      id: "r.optimize.design",
      label: { it: "Ottimizza disegno", en: "Optimise design" },
      prepare: async (doc, _p, ctx?: CommandContext): Promise<OptimizePrepared> => {
        if (optimizing) return refuse(ctx, "running", t("r.deoptimize.why.running"));
        if (designOptimized(doc)) return refuse(ctx, "optimized", t("r.optimize.already"));
        if (ctx) {
          const answer = await confirmWholeDesign("optimize", { from: ctx.source });
          if (answer !== "confirmed") throw new CommandError(answer, t(`r.confirm.${answer}`));
        }
        const { out } = await stradaA(doc, optimizeDesignAInWorker(doc, { rounds: 150, tries: 400 }));
        return out ? { start: doc, out } : null;
      },
      apply: (doc, _p, prepared) => {
        const p = prepared as OptimizePrepared;
        if (!p) return doc;
        if (doc !== p.start) throw new CommandError("changed", t("r.optimize.changed"));
        return p.out;
      },
    }),
    // «De-ottimizza» (rev 2031–2038): why not (canDeoptimize), else 0's confirmation (lost changes said), then the
    // design before back (or the columns put back together); one Undo step, which also brings the changes back
    registerCommand<Record<string, never>>({
      id: "r.deoptimize.design",
      label: { it: "De-ottimizza", en: "De-optimise" },
      prepare: async (doc, _p, ctx?: CommandContext): Promise<DeoptimizePrepared> => {
        const can = canDeoptimize(doc, optimizing);
        if (!can.ok) return refuse(ctx, can.why === "running" ? "running" : "not_optimized", t(`r.deoptimize.why.${can.why}`));
        const answer = await confirmWholeDesign("deoptimize", { editedSince: editedSince(doc), from: ctx?.source ?? "menu" });
        if (answer !== "confirmed") return ctx ? (() => { throw new CommandError(answer, t(`r.confirm.${answer}`)); })() : null;
        return { start: doc };
      },
      apply: (doc, _p, prepared) => {
        const p = prepared as DeoptimizePrepared;
        if (!p) return doc;
        if (doc !== p.start) throw new CommandError("changed", t("r.deoptimize.changed"));
        return deoptimizeDesign(doc);
      },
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

/** The old road's «Ottimizza disegno» (sync, one Undo step): r's tests of the old road only, not registered at start. */
export function registerClassicOptimize(): () => void {
  return registerCommand<OptimizeParams>({
    id: "r.optimize.classic",
    label: { it: "Ottimizza disegno (strada vecchia)", en: "Optimise design (old road)" },
    apply: (doc, p) => optimizeDesign(doc, p ?? {}).doc,
  });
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
      // already optimized: De-ottimizza first (rev 2034); 0 says it before its confirmation (canRun, rev 2043/2045)
      canRun: (doc: StitchDocument) => (designOptimized(doc) ? t("r.optimize.already") : null),
      run: async (doc: StitchDocument, ctx?: { signal: AbortSignal }) => {
        // the design may have changed since canRun (no confirmation in between from elsewhere): the same refusal
        if (designOptimized(doc)) return refuse(undefined, "optimized", t("r.optimize.already"));
        return (await stradaA(doc, optimizeDesignAInWorker(doc, { rounds: 150, tries: 400 }, ctx?.signal))).out;
      },
    }),
    // the bar's «Ottimizza» becomes «De-ottimizza» on an optimized design (module 0, rev 2038)
    registerDeoptimize({ isOptimized: designOptimized, run: deoptimizeDesignAction }),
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
