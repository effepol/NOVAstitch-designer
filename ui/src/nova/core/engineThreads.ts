// The threads the engine adds to the plan by itself (correzioni della build 0.3.0-3, 04/12):
// the knockdown's ("knockdown", crates/core/src/assemble.rs) and the appliqué fabric's
// ("nova.applique", stitches/applique.rs). The engine names them in English, and the exported
// file keeps those names (the engine is not touched); the interface shows them translated.

import type { PlanData, Thread } from "../../types";
import { t } from "../i18n/filum";

const SHOWN: Record<string, () => string> = {
  knockdown: () => t("filum.finestre.knockdown"),
  "nova.applique": () => t("filum.pannelli.applique"),
};

/** The name the interface shows for a thread of the plan (the engine's own threads translated). */
export const shownThreadName = (th: Pick<Thread, "id" | "name">): string => SHOWN[th.id]?.() ?? th.name;

/** The plan with the engine's own threads named in the current language. */
export function withShownThreadNames(plan: PlanData): PlanData {
  if (!plan.threads.some((th) => th.id in SHOWN)) return plan;
  return { ...plan, threads: plan.threads.map((th) => (th.id in SHOWN ? { ...th, name: shownThreadName(th) } : th)) };
}
