// Module r: «De-ottimizza» and strada A's record (rev 2031, 2034, 2038). All pure: the commands and their confirmation
// are in install.ts.
// - The record: «Ottimizza disegno» on strada A writes one entry in nova.optimizations, algorithm «r/A», level design,
//   with the design before whole (before.objects, standard b8f3839). Earlier entries go: the whole design is in scope.
// - A design is optimized when it has such an entry, or, optimized before the entry existed, visits (visitOf) or the
//   optimizer's passages («-rpN»).
// - De-ottimizza: with before, the design before comes back whole (what was changed since is lost, Undo brings it
//   back); without it, only the columns are put back together (the first visit of each in its place, as the column)
//   and the passages go.

import type { DesignObject, StitchDocument } from "../../types";
import { ALGORITHM_A, isPassage, optimizationsOf, paramsOf, type Optimization } from "./doc";

type Visit = DesignObject & { visitOf?: string; span?: unknown };
const visitOf = (o: DesignObject) => (o as Visit).visitOf;

/** Strada A's entry of a design, if any (the last one). */
export const recordA = (doc: StitchDocument): Optimization | undefined =>
  [...optimizationsOf(doc)].reverse().find((x) => x.algorithm === ALGORITHM_A);

/** Signs of an optimization without the entry: visits or the optimizer's passages. */
const signs = (doc: StitchDocument) => doc.objects.some((o) => !!visitOf(o) || isPassage(o));

/** `after` (strada A's design of `before`) with its entry: the design before whole, every earlier entry out. */
export function withRecordA(before: StitchDocument, after: StitchDocument): StitchDocument {
  const n = Math.max(0, ...optimizationsOf(before).map((x) => Number(/^r-(\d+)$/.exec(x.id)?.[1] ?? 0))) + 1;
  const entry: Optimization = {
    id: `r-${n}`,
    level: "design",
    objectIds: after.objects.map((o) => o.id),
    algorithm: ALGORITHM_A,
    params: { ...paramsOf(before) },
    status: "optimized",
    before: { objects: before.objects },
  };
  return { ...after, nova: { ...(after.nova ?? { schemaVersion: 1 }), optimizations: [entry] } as StitchDocument["nova"] };
}

export type CanDeoptimize = { ok: true; kind: "whole" | "columns" } | { ok: false; why: "not-optimized" | "running" };

/** Whether «De-ottimizza» can be done, and how; else why not (rev 2038). `running`: an «Ottimizza disegno» is going on. */
export function canDeoptimize(doc: StitchDocument, running = false): CanDeoptimize {
  if (running) return { ok: false, why: "running" };
  if (recordA(doc)?.before) return { ok: true, kind: "whole" };
  if (recordA(doc) || signs(doc)) return { ok: true, kind: "columns" };
  return { ok: false, why: "not-optimized" };
}

/** The button says «De-ottimizza» (0's registerDeoptimize). */
export const designOptimized = (doc: StitchDocument): boolean => canDeoptimize(doc).ok;

/**
 * Changed since «Ottimizza disegno» (0's confirmation then says what is lost): objects added, taken out or moved in the
 * order, or an object with a manual edit (nova.edited, module 0) its origin in the design before did not have. A
 * change the edit record does not see (one that marks nothing) is not seen here either.
 */
export function editedSince(doc: StitchDocument): boolean {
  const x = recordA(doc);
  if (!x) return false;
  const ids = doc.objects.map((o) => o.id);
  if (ids.length !== x.objectIds.length || ids.some((id, i) => id !== x.objectIds[i])) return true;
  const was = new Map((x.before?.objects ?? []).map((o) => [o.id, new Set(o.nova?.edited ?? [])]));
  return doc.objects.some((o) => {
    const origin = visitOf(o) ?? o.id.replace(/-rp\d+$/, "");
    const before = was.get(origin) ?? new Set<string>();
    return (o.nova?.edited ?? []).some((n) => !before.has(n));
  });
}

/** «De-ottimizza» (pure; the command is one Undo step). The design as it is when it cannot be done. */
export function deoptimizeDesign(doc: StitchDocument): StitchDocument {
  const can = canDeoptimize(doc);
  if (!can.ok) return doc;
  const x = recordA(doc);
  const optimizations = optimizationsOf(doc).filter((y) => y !== x);
  const nova = { ...doc.nova, optimizations } as StitchDocument["nova"];
  if (can.kind === "whole") return { ...doc, objects: x!.before!.objects, nova };
  // the columns put back together: the first visit of each, as the column, where it is; the other visits and the
  // passages out; everything else as it is
  const seen = new Set<string>();
  const objects: DesignObject[] = [];
  for (const o of doc.objects) {
    if (isPassage(o)) continue;
    const of = visitOf(o);
    if (!of) {
      objects.push(o);
      continue;
    }
    if (seen.has(of)) continue;
    seen.add(of);
    const { visitOf: _v, span: _s, ...column } = o as Visit;
    objects.push({ ...column, id: of } as DesignObject);
  }
  return { ...doc, objects, nova };
}
