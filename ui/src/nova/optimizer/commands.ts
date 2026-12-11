// Module r (optimizer): the commands and the lettering pass (phase 2).
//
// - r.optimize.design: the whole design. r.optimize.group {ids}: the group of those objects (a «Dividi e
//   dirigi» group, a lettering, objects grouped together, or just them). One command, one Undo step.
// - Never worse than today: when the way the objects are sewn today measures as well or better, the
//   design is left as it is (bestRoute).
// - «Optimize stitch order» (Filum's, from the menu, the bar and the thread window) runs
//   r.optimize.design instead (module 0's replacement, one commit, not applied if the design changed
//   while it computed).
// - A lettering r has optimized is left to r (module k's owner hook): k.rami gives the letters as laid
//   out, and r.lettering, after it, optimizes them again whenever the lettering is regenerated.

import type { DesignObject, StitchDocument } from "../../types";
import type { TextSpec } from "../../lib/text";
import { bestRoute } from "./input";
import { measure, type Measure } from "./measure";
import {
  ALGORITHM_A,
  applyRoute,
  docModel,
  groupScope,
  optimizationsOf,
  paramsOf,
  routeObjects,
  todayOfDoc,
  type Built,
} from "./doc";
import { t } from "./texts";
import { broken, contradiction } from "./vincoli";
import { optimizeDesignA } from "./stradaA";
import type { EngineCentre } from "./postman";

export interface OptimizeParams {
  /** Starts and ends set by hand: kept or overridden (absent: the design's parameter; «ask» keeps). */
  manualSE?: "keep" | "override";
  /** Apply the route even when today's sewing measures as well (after an edit: «ri-ottimizza»). */
  force?: boolean;
  /**
   * «A»: strada A (stradaA.ts), the porting under way (rev 1920, stage 1): the postman's walk over the columns,
   * made visits and passages. Only on request until stage 3 («mai peggio di oggi», the order rules) is in.
   */
  strada?: "A";
  /** Strada A: the rounds and the tries of each round (absent: the study's, 150 and 400). */
  rounds?: number;
  tries?: number;
  /** Strada A: the engine's centre of a satin, to set visit ends on its rows (absent: no snapping). */
  centreOf?: (docJson: string, id: string) => EngineCentre | null;
}

export interface Outcome {
  doc: StitchDocument;
  /** Nothing to optimize, or today's sewing kept: the design is the one given. */
  changed: boolean;
  before: Measure | null;
  after: Measure | null;
  /** Not optimized because two of the user's order rules contradict each other: the warning, in Italian. */
  warning?: string;
}

/** The same objects, numbers within a micron (a design read again from its file is rounded). */
function sameObjects(
  a: readonly DesignObject[],
  b: readonly DesignObject[],
): boolean {
  const norm = (x: readonly DesignObject[]) =>
    JSON.stringify(x, (_k, v) =>
      typeof v === "number" ? Math.round(v * 1000) / 1000 : v,
    );
  return norm(a) === norm(b);
}

function optimize(
  doc: StitchDocument,
  built: Built,
  rec: { level: "group" | "design"; group?: string },
  force = false,
): Outcome {
  if (!built.model.pieces.some((p) => !p.fixed))
    return { doc, changed: false, before: null, after: null };
  // the user's order rules (nova.order): two that contradict each other, no optimization and a warning
  const c = contradiction(built.scope.filter((o) => built.objects.has(o.id)));
  if (c)
    return {
      doc,
      changed: false,
      before: null,
      after: null,
      warning: c.message,
    };
  const today = todayOfDoc(built);
  // today's order breaking a rule is no order to keep
  const keep =
    !force &&
    !broken(built.scope.filter((o) => built.objects.has(o.id))).length;
  const best = bestRoute(built.model, keep ? today : null);
  const before = measure(built.model, today);
  const after = measure(built.model, best.steps);
  if (best.kept) return { doc, changed: false, before, after: before };
  const next = applyRoute(doc, built, best.steps, rec);
  // the same objects as now (optimized already, by the same rule): nothing to change
  if (
    !force &&
    sameObjects(next.objects, doc.objects) &&
    optimizationsOf(doc).some((x) => x.status === "optimized")
  )
    return { doc, changed: false, before, after: before };
  return { doc: next, changed: true, before, after };
}

/** The whole design optimized. */
export function optimizeDesign(
  doc: StitchDocument,
  p: OptimizeParams = {},
): Outcome {
  if (p.strada === "A") {
    const a = optimizeDesignA(doc, { rounds: p.rounds ?? 150, tries: p.tries ?? 400, centreOf: p.centreOf });
    return { doc: a.doc, changed: true, before: null, after: null };
  }
  return optimize(doc, docModel(doc, null, p), { level: "design" }, p.force);
}

/** The group of some objects optimized. */
export function optimizeGroup(
  doc: StitchDocument,
  p: OptimizeParams & { ids: readonly string[] },
): Outcome {
  const scope = groupScope(doc, p.ids);
  if (!scope.ids.size)
    return { doc, changed: false, before: null, after: null };
  return optimize(
    doc,
    docModel(doc, scope.ids, p),
    { level: "group", group: scope.group },
    p.force,
  );
}

const mm = (x: number) => (Math.round(x * 10) / 10).toLocaleString();

/** The message after an optimization. */
export function outcomeText(o: Outcome): string {
  if (o.warning) return o.warning;
  if (!o.before) return t("r.nothing");
  if (!o.changed || !o.after) return t("r.same");
  return t("r.done", {
    beforeTrims: o.before.trims,
    afterTrims: o.after.trims,
    beforeJumps: o.before.jumps,
    afterJumps: o.after.jumps,
    beforeSight: mm(o.before.sight),
    afterSight: mm(o.after.sight),
  });
}

// --- letterings --------------------------------------------------------------------------------------

/** Whether r optimizes a lettering of this design (module k's owner hook). Without the design: no. */
export function ownsLettering(
  spec: TextSpec,
  doc: Readonly<StitchDocument> | undefined,
): boolean {
  if (!doc) return false;
  const ids = new Set(
    doc.objects.filter((o) => o.text?.group === spec.group).map((o) => o.id),
  );
  // strada A's record («r/A») owns no lettering: its letters are not optimized again by the old way (rev 2034)
  return optimizationsOf(doc as StitchDocument).some(
    (x) =>
      x.status === "optimized" &&
      x.algorithm !== ALGORITHM_A &&
      (x.group === spec.group ||
        (x.level === "design" && x.objectIds.some((id) => ids.has(id)))),
  );
}

/** r.lettering: the letters of a lettering r owns, optimized again (k.rami has laid them out as the font has them). */
export function letteringPass(
  spec: TextSpec,
  objects: DesignObject[],
  doc: Readonly<StitchDocument> | undefined,
): DesignObject[] {
  if (!doc || !ownsLettering(spec, doc)) return objects;
  const mini = {
    ...(doc as StitchDocument),
    objects,
    nova: { ...(doc.nova ?? { schemaVersion: 1 }), splitGroups: [] },
  } as StitchDocument;
  const built = docModel(mini, null);
  if (!built.model.pieces.some((p) => !p.fixed)) return objects;
  const best = bestRoute(built.model, todayOfDoc(built));
  if (best.kept) return objects;
  const hidden = objects.filter((o) => !o.visible && !built.links.has(o.id));
  return [...routeObjects(built, best.steps), ...hidden];
}

// --- after an edit (r.9) -------------------------------------------------------------------------------

export type AfterEditChoice = "reoptimize" | "follow";

export interface AfterEditParams {
  /** Objects the edit changed or moved in the order. */
  changed: readonly string[];
  /** The user's answer for each optimization asked about (by its id), and whether not to ask again. */
  answers?: Record<string, AfterEditChoice>;
  dontAsk?: readonly string[];
}

/** The optimizations an edit touches (optimized ones only). */
export function touchedBy(doc: StitchDocument, changed: readonly string[]) {
  const set = new Set(changed);
  return optimizationsOf(doc).filter(
    (x) => x.status === "optimized" && x.objectIds.some((id) => set.has(id)),
  );
}

/** What to do with each optimization an edit touched: the record's own answer when the user said not
 *  to ask again, else the design's parameter, else the user's answer; null: to ask (nothing done). */
export function choiceFor(
  doc: StitchDocument,
  x: ReturnType<typeof touchedBy>[number],
  answers: Record<string, AfterEditChoice> = {},
): AfterEditChoice | null {
  if (x.dontAsk && x.params.afterEdit !== "ask")
    return x.params.afterEdit as AfterEditChoice;
  const p = paramsOf(doc).afterEdit;
  if (p !== "ask") return p;
  return answers[x.id] ?? null;
}

/**
 * After an edit to optimized objects: optimize again, or follow the edit (the group is no longer
 * «ottimizzato»: status "following"), as the parameter or the user's answer says. «Non chiedere più per
 * questo gruppo»: the answer is kept in the record (dontAsk, and its afterEdit). Unanswered: no change.
 */
export function afterEdit(
  doc: StitchDocument,
  p: AfterEditParams,
): StitchDocument {
  let out = doc;
  for (const x of touchedBy(doc, p.changed)) {
    const choice = choiceFor(doc, x, p.answers);
    if (!choice) continue;
    const keep = p.dontAsk?.includes(x.id)
      ? { dontAsk: true, params: { ...x.params, afterEdit: choice } }
      : {};
    if (choice === "follow") {
      out = withRecord(out, x.id, { ...keep, status: "following" });
      continue;
    }
    const ids = new Set(
      x.objectIds.filter((id) => out.objects.some((o) => o.id === id)),
    );
    const scope = x.group ? groupScope(out, [...ids]) : null;
    const o =
      x.level === "design"
        ? optimizeDesign(out, { force: true })
        : optimizeGroup(out, { ids: [...(scope?.ids ?? ids)], force: true });
    out = o.doc;
    if (p.dontAsk?.includes(x.id)) {
      const last = optimizationsOf(out)[optimizationsOf(out).length - 1];
      if (last) out = withRecord(out, last.id, keep);
    }
  }
  return out;
}

function withRecord(
  doc: StitchDocument,
  id: string,
  patch: Partial<ReturnType<typeof optimizationsOf>[number]>,
): StitchDocument {
  const list = optimizationsOf(doc).map((x) =>
    x.id === id ? { ...x, ...patch } : x,
  );
  return {
    ...doc,
    nova: {
      ...(doc.nova ?? { schemaVersion: 1 }),
      optimizations: list,
    } as StitchDocument["nova"],
  };
}
