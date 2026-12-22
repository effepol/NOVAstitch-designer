// Module p: optimize_order (contracts rev 2033, 2034, 2037, 2038, 2045). Module r's «Ottimizza disegno»
// (r.optimize.design) and «De-ottimizza» (r.deoptimize.design), from the model, always with the user's yes:
//   1. without user_confirmed: true → refused (the model asks the user in the chat first);
//   2. optimize: without design_finished: true → refused with the question of rev 2034; a design already
//      optimized (designOptimized, r) → refused before the window, with r's text «prima De-ottimizza»;
//   3. unoptimize: canDeoptimize (r) says no → refused before the window, with r's reason;
//   4. the command runs with the request's source ("assistant" from the program's chat, "bridge" from the
//      chat app): r asks 0's confirmation window (confirmWholeDesign), which waits 2 minutes at most.
// The answer: confirmed (the user clicked yes), changed (the design changed: one Undo step), the order.
// Cancelled or no answer: confirmed false, the design as it was; the model does not try again by itself.
// «changed» (the design changed meanwhile): refused, nothing applied; the model reads the design again and
// asks the user. «running»: refused with r's reason.
// Optimize's message is r's own (lastOptimizeOutcome, contract rev 2126): the measures before → after, or why
// the design was left as it is. Since rev 2251 the user reads only «Nessun miglioramento trovato» (no «Applica lo
// stesso» window any more); the model gets r's why (same, worse, red) and a sentence for it.

import { useStore } from "../../../store";
import { CommandError, runCommandAsync } from "../../core/commands";
import { t } from "../../core/i18n";
import { canDeoptimize, designOptimized } from "../../optimizer/deoptimize";
import { lastOptimizeOutcome, optimizingNow } from "../../optimizer/install";
import "../../optimizer/texts";
import { requestSource } from "../bridge";
import { sewingOrder } from "./order";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, text: string, field?: string): never => {
  throw new CommandError(code, text, field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

export async function optimizeOrder(a: Args): Promise<Record<string, unknown>> {
  const action = a.action === "unoptimize" ? "unoptimize" : "optimize";
  if (a.user_confirmed !== true) refuse("needs_confirmation", t(`p.tool.optimize_ask_user.${action}`), "user_confirmed");
  const doc = useStore.getState().doc;
  let kind: "whole" | "columns" | null = null;
  if (action === "optimize") {
    if (a.design_finished !== true) refuse("design_not_finished", t("p.tool.optimize_finished"), "design_finished");
    if (designOptimized(doc)) refuse("optimized", t("r.optimize.already"));
  } else {
    const can = canDeoptimize(doc, optimizingNow());
    if (!can.ok) refuse(can.why === "running" ? "running" : "not_optimized", t(`r.deoptimize.why.${can.why}`));
    else kind = can.kind;
  }
  const command = action === "optimize" ? "r.optimize.design" : "r.deoptimize.design";
  const earlier = lastOptimizeOutcome();
  try {
    await runCommandAsync(command, {}, { source: requestSource() });
  } catch (e) {
    const code = e instanceof CommandError ? e.code : null;
    // the user said no, or did not answer in 2 minutes: not a refusal, an answer
    if (code === "cancelled" || code === "expired")
      return { action, confirmed: false, changed: false, message: t(`p.tool.optimize_${code}`), ...state() };
    if (code === "changed") refuse("changed", `${(e as Error).message} ${t("p.tool.optimize_changed")}`);
    throw e;
  }
  const changed = useStore.getState().doc !== doc;
  const done = { action, confirmed: true, changed, order: sewingOrder(), ...state() };
  if (action === "unoptimize")
    return { ...done, message: changed ? t(`r.deoptimize.done.${kind ?? "whole"}`) : t("p.tool.optimize_same") };
  // r's outcome of this Ottimizza (a new object at each run; the earlier one if r gave none)
  const outcome = lastOptimizeOutcome();
  const r = outcome && outcome !== earlier ? outcome : null;
  if (changed) return { ...done, message: r ? `${r.text} ${t("p.tool.optimize_undo")}` : t("p.tool.optimize_done") };
  if (!r) return { ...done, message: t("p.tool.optimize_same") };
  const why = r.why ?? "same";
  return { ...done, why, message: `${r.text}. ${t(`p.tool.optimize_left.${why}`)}` };
}
