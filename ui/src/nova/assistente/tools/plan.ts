// Module p, tools stitch_count and read_warnings: the stitch count, the sewing time and the warnings of
// the open design, from the engine's plan (store.ts plans every change on the next frame). The tool waits
// for the plan of the design as it is now, at most `wait_seconds`; past that it is refused («timeout»)
// and nothing changes. Neither changes the design.

import { planOf, useStore } from "../../../store";
import { computeIssues } from "../../../lib/issues";
import type { PlanData, StitchDocument } from "../../../types";
import { CommandError } from "../../core/commands";
import { t } from "../../core/i18n";
import "../texts";

/** Where the plan comes from: the store (the tests give their own). */
export interface PlanSource {
  doc(): StitchDocument;
  /** The plan of exactly this design, once the engine has made it. */
  planOf(d: StitchDocument): PlanData | undefined;
  /** The editor's plan now, whether it is planning, its error. */
  current(): { plan: PlanData | null; planning: boolean; error: string | null };
}

export const storePlan: PlanSource = {
  doc: () => useStore.getState().doc,
  planOf: (d) => planOf.get(d),
  current: () => {
    const s = useStore.getState();
    return { plan: s.plan, planning: s.planning, error: s.planError };
  },
};

const STEP_MS = 100;
// a change the engine does not see (a reference picture) starts no planning: after this, the editor's plan is it
const SETTLE_MS = 600;

/** The plan of the design as it is when asked, waiting at most `limitMs`. */
export async function waitForPlan(limitMs: number, src: PlanSource = storePlan, sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<{ doc: StitchDocument; plan: PlanData }> {
  const doc = src.doc();
  for (let waited = 0; ; waited += STEP_MS) {
    const own = src.planOf(doc);
    if (own) return { doc, plan: own };
    const c = src.current();
    if (!c.planning && c.error && waited >= SETTLE_MS) throw new CommandError("plan_failed", t("p.tool.plan_failed", { error: c.error }));
    if (!c.planning && c.plan && !c.error && waited >= SETTLE_MS && src.doc() === doc) return { doc, plan: c.plan };
    if (waited >= limitMs) throw new CommandError("timeout", t("p.tool.plan_timeout", { s: Math.round(limitMs / 1000) }), "wait_seconds");
    await sleep(STEP_MS);
  }
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export async function stitchCount(a: Record<string, unknown>, src: PlanSource = storePlan): Promise<Record<string, unknown>> {
  const { doc, plan } = await waitForPlan(((a.wait_seconds as number) ?? 20) * 1000, src);
  const st = plan.stats;
  return {
    stitches: st.stitches,
    jumps: st.jumps,
    trims: st.trims,
    color_changes: st.colorChanges,
    stops: st.stops,
    width_mm: r1(st.width),
    height_mm: r1(st.height),
    thread_m: r1(st.threadM),
    bobbin_m: r1(st.bobbinM),
    seconds: Math.round(st.seconds),
    minutes: r1(st.seconds / 60),
    machine_speed_spm: doc.machine?.spm,
    colors: plan.threads.map((th, i) => ({ thread: th.id, name: th.name, color: th.color, stitches: st.stitchesPerColor[i] ?? 0, thread_m: r1(st.threadPerColorM[i] ?? 0) })),
  };
}

export async function readWarnings(a: Record<string, unknown>, src: PlanSource = storePlan): Promise<Record<string, unknown>> {
  const { doc, plan } = await waitForPlan(((a.wait_seconds as number) ?? 20) * 1000, src);
  const issues = computeIssues(doc, plan).filter((i) => a.include_info === true || i.level !== "info");
  const nameOf = (id: string) => doc.objects.find((o) => o.id === id)?.name ?? null;
  return {
    // check: which check gave it (the part of the issue's id before «:», e.g. 0.short), so the model can tell them apart
    warnings: issues.map((i) => ({ check: i.id.split(":")[0], level: i.level, object: i.objId || null, object_name: i.objId ? nameOf(i.objId) : null, title: i.title, detail: i.detail, at: [r1(i.at[0]), r1(i.at[1])], has_fix_in_panel: !!i.fix })),
  };
}
