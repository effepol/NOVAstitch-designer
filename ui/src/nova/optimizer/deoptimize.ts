// Module r: «De-ottimizza» and strada A's record (rev 2031, 2034, 2038). All pure: the commands and their confirmation
// are in install.ts.
// - The record: «Ottimizza disegno» on strada A writes one entry in nova.optimizations, algorithm «r/A», level design,
//   with the design before whole (before.objects, standard b8f3839). Earlier entries go: the whole design is in scope.
// - A design is optimized only when it has such an entry (rev 2251): no signs read from the objects, because the
//   «fratello minore» of a «Dividi e dirigi» group writes visits (visitOf) and passages («-rpN») too, and that design
//   is not optimized (before, the bar said «De-ottimizza» and «Ottimizza disegno» was refused on it). Rev 2259 still
//   holds: the optimizer's passages and sparse copies an entry of strada A names, left alone in the design (the entry no
//   longer live), are De-ottimizza's to take out; the brother writes no entry, so its passes are never read so.
// - De-ottimizza: with before, the design before comes back whole (what was changed since is lost, Undo brings it
//   back); without it, only the columns are put back together (the first visit of each in its place, as the column)
//   and the passages go.
// - Rev 2259 (the human decision-maker, the session of the app): an entry is good only while its objects are in the design (at
//   least one, the rule of the save, nova/format/serialize.ts); after «cancella tutto» the new design is one never
//   optimized. De-ottimizza never brings back an object the user deleted: of the design before, only the objects with a
//   piece still in the design (itself or a visit of it; the optimizer's passages and sparse copies are not pieces).
// - Rev 2264 (the human decision-maker): De-ottimizza keeps the objects added after «Ottimizza disegno», after the design before,
//   in their order; the confirmation does not count them as lost.
// - Rev 2651: the design before comes back where the design is now (doveSta.ts).

import type { DesignObject, StitchDocument } from "../../types";
import { whereTheyAre } from "./doveSta";
import { ALGORITHM_A, isPassage, optimizationsOf, paramsOf, type Optimization } from "./doc";
import { withGroupRecords } from "./ricetta";

type Visit = DesignObject & { visitOf?: string; span?: unknown };
const visitOf = (o: DesignObject) => (o as Visit).visitOf;


/** Strada A's entry of a design, if any (the last one still with its objects in the design, rev 2259). */
export function recordA(doc: StitchDocument): Optimization | undefined {
  const ids = new Set(doc.objects.map((o) => o.id));
  return [...optimizationsOf(doc)].reverse().find((x) => x.algorithm === ALGORITHM_A && live(x, ids));
}

/** Not a piece of an object of the design before: the optimizer's passages (-rpN) and sparse copies (-rzN). */
const madeByOptimizer = (id: string) => /-r[pz]\d+$/.test(id);

/** Rev 2259 with rev 2251: objects made by the optimizer (passages, sparse copies) that an entry of strada A names,
 *  still in the design; never the brother's passes, which no entry names. */
const leftovers = (doc: StitchDocument): boolean => {
  const named = new Set(optimizationsOf(doc).filter((x) => x.algorithm === ALGORITHM_A && Array.isArray(x.objectIds)).flatMap((x) => x.objectIds));
  return doc.objects.some((o) => madeByOptimizer(o.id) && named.has(o.id));
};

/** An entry with an object of its own still in the design (rev 2259; the optimizer's passages and sparse copies left
 *  alone do not keep it). */
const live = (x: Optimization, ids: ReadonlySet<string>) =>
  Array.isArray(x.objectIds) && x.objectIds.some((id) => ids.has(id) && !madeByOptimizer(id));

/** The same points, all as far from where they were. */
const onlyMoved = (was: DesignObject, now: DesignObject): boolean => {
  const a = was.paths.flatMap((p) => p.nodes.map((n) => n.p)), b = now.paths.flatMap((p) => p.nodes.map((n) => n.p));
  return a.length === b.length && a.every((p, i) => Math.hypot(b[i][0] - p[0] - b[0][0] + a[0][0], b[i][1] - p[1] - b[0][1] + a[0][1]) < 0.01);
};

/** The design before of an entry without the objects the user deleted since (rev 2259): an object of the design before
 *  goes when the entry had a piece of it (itself, or a visit «<id>-vN») and none is in the design any more (itself, or
 *  an object with visitOf it); one the entry had no piece of stays. */
function beforeKept(x: Optimization, doc: StitchDocument): DesignObject[] {
  const before = x.before?.objects ?? [];
  // the design before may have visits of its own (a «Dividi e dirigi» group as the brother made it): they count by their
  // column too, a visit's number is not the same after Ottimizza (board B240: a piece of the group was lost)
  const column = (o: DesignObject) => visitOf(o) ?? o.id;
  const ids = new Set(before.map(column));
  const had = new Set<string>(), has = new Set<string>();
  for (const id of x.objectIds) {
    if (madeByOptimizer(id)) continue;
    const m = /^(.*)-v\d+$/.exec(id);
    had.add(m && ids.has(m[1]) ? m[1] : id);
  }
  for (const o of doc.objects) if (!madeByOptimizer(o.id)) has.add(visitOf(o) ?? o.id);
  const pieceOf = new Map<string, DesignObject>();
  for (const o of doc.objects) if (!madeByOptimizer(o.id) && !pieceOf.has(visitOf(o) ?? o.id)) pieceOf.set(visitOf(o) ?? o.id, o);
  const kept = before.filter((o) => !had.has(column(o)) || has.has(column(o)));
  // where a visit is now: its column's piece, only when it is the same one moved (the column made again may run the other way)
  for (const o of kept) {
    const now = visitOf(o) && !pieceOf.has(o.id) ? pieceOf.get(column(o)) : undefined;
    if (now && onlyMoved(o, now)) pieceOf.set(o.id, now);
  }
  return whereTheyAre(kept, pieceOf);
}

/** `after` (strada A's design of `before`) with its entry: the design before whole, every earlier entry out. */
export function withRecordA(before: StitchDocument, after: StitchDocument): StitchDocument {
  // the entries whose objects are all gone do not count (rev 2259): a design drawn again starts from r-1
  const ids = new Set(before.objects.map((o) => o.id));
  const n = Math.max(0, ...optimizationsOf(before).filter((x) => live(x, ids)).map((x) => Number(/^r-(\d+)$/.exec(x.id)?.[1] ?? 0))) + 1;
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
  if (recordA(doc) || leftovers(doc)) return { ok: true, kind: "columns" };
  return { ok: false, why: "not-optimized" };
}

/** The button says «De-ottimizza» (0's registerDeoptimize). */
export const designOptimized = (doc: StitchDocument): boolean => canDeoptimize(doc).ok;

/**
 * Changed since «Ottimizza disegno» (0's confirmation then says what is lost): objects taken out or moved in the
 * order, or an object with a manual edit (nova.edited, module 0) its origin in the design before did not have. A
 * change the edit record does not see (one that marks nothing) is not seen here either. Objects added since are not
 * lost (rev 2264: De-ottimizza keeps them), wherever they are in the order.
 */
export function editedSince(doc: StitchDocument): boolean {
  const x = recordA(doc);
  if (!x) return false;
  const added = new Set(addedSince(x, doc).map((o) => o.id));
  const ids = doc.objects.map((o) => o.id).filter((id) => !added.has(id));
  if (ids.length !== x.objectIds.length || ids.some((id, i) => id !== x.objectIds[i])) return true;
  const was = new Map((x.before?.objects ?? []).map((o) => [o.id, new Set(o.nova?.edited ?? [])]));
  return doc.objects.some((o) => {
    const origin = visitOf(o) ?? o.id.replace(/-rp\d+$/, "");
    const before = was.get(origin) ?? new Set<string>();
    return (o.nova?.edited ?? []).some((n) => !before.has(n));
  });
}

/** The objects added after the entry (rev 2264): not among its objects, nor a passage or sparse copy of the optimizer. */
function addedSince(x: Optimization, doc: StitchDocument): DesignObject[] {
  const had = new Set(x.objectIds);
  return doc.objects.filter((o) => !had.has(o.id) && !madeByOptimizer(o.id));
}

/** «De-ottimizza» (pure; the command is one Undo step). The design as it is when it cannot be done. */
export function deoptimizeDesign(doc: StitchDocument): StitchDocument {
  const can = canDeoptimize(doc);
  if (!can.ok) return doc;
  const x = recordA(doc);
  // the entry goes, and so do strada A's entries whose objects are all gone (rev 2259)
  const ids = new Set(doc.objects.map((o) => o.id));
  const optimizations = optimizationsOf(doc).filter((y) => y !== x && (y.algorithm !== ALGORITHM_A || live(y, ids)));
  const nova = { ...doc.nova, optimizations } as StitchDocument["nova"];
  // the groups' records (nova.splitGroups) were written anew by «Ottimizza» with its own objects' ids (visits,
  // passages; withGroupRecords): made again on the objects put back, else the group reads as broken and a change of
  // its overlap makes it fall apart into its pieces (module m, list 0.7 item 9)
  if (can.kind === "whole") return withGroupRecords({ ...doc, objects: [...beforeKept(x!, doc), ...addedSince(x!, doc)], nova });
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
  return withGroupRecords({ ...doc, objects, nova });
}
