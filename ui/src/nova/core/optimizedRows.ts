// NOVAstitch (module 0, rev 2208 g / rev 2160, proposal approved 16/12): after «Ottimizza disegno» the Sequence shows
// one row for every original object, its name, in the place of its first visit. The pieces Ottimizza made have no
// row of their own: the visits (visitOf, id «<original>-vN»), the passages («<original>-rpN») and the sparse satins
// («<original>-rzN»); a click on the row selects them all (the row's ids). The row has a small «optimized» mark,
// «Diviso da Ottimizza in N tratti» (more than one visit). The document does not change: only what the Sequence shows.
// A row with Ottimizza's pieces keeps Ottimizza's order (16/12): no dragging and no change of its connection here; the
// attempt shows «Disegno ottimizzato: per cambiare l'ordine, De-ottimizza prima» with the «De-optimise» button.

import type { DesignObject, StitchDocument } from "../../types";
import type { PanelRow, SequenceRow } from "../sequence/rows";

/** A row of the Sequence, with the number of stretches Ottimizza split its object into (none: not split). */
export type OptimizedRow = SequenceRow & { optimized?: number };

const PIECE = /^(.+)-(v|rp|rz)\d+$/;

/** The original object each object belongs to: a visit's visitOf; a passage's or a sparse satin's id before
 *  «-rpN» / «-rzN» (when that original is known: one of its visits, or the object itself); else its own id. */
export function ownersOf(doc: StitchDocument): Map<string, string> {
  const visitOf = (o: DesignObject) => (o as { visitOf?: string | null }).visitOf ?? null;
  const known = new Set<string>();
  for (const o of doc.objects) {
    known.add(o.id);
    const v = visitOf(o);
    if (v) known.add(v);
  }
  const out = new Map<string, string>();
  for (const o of doc.objects) {
    const v = visitOf(o);
    if (v) {
      out.set(o.id, v);
      continue;
    }
    const m = PIECE.exec(o.id);
    out.set(o.id, m && m[2] !== "v" && known.has(m[1]) ? m[1] : o.id);
  }
  return out;
}

/** The panel's rows with Ottimizza's pieces joined to their original's row (in the place of the first one sewn). */
export function joinOptimized(doc: StitchDocument, rows: PanelRow[], rowOf: (doc: StitchDocument, ids: string[]) => SequenceRow): PanelRow[] {
  const owners = ownersOf(doc);
  // nothing made by Ottimizza: the rows as they are
  if (doc.objects.every((o) => owners.get(o.id) === o.id)) return rows;
  const pieces = new Map<string, string[]>();
  for (const o of doc.objects) {
    const w = owners.get(o.id)!;
    pieces.set(w, [...(pieces.get(w) ?? []), o.id]);
  }
  const visits = (w: string) => doc.objects.filter((o) => (o as { visitOf?: string | null }).visitOf === w).length;
  const ownerOfRow = (r: PanelRow): string | null => {
    if (r.kind !== "object" || r.row.split || r.row.letter || r.row.text) return null;
    const ws = new Set(r.row.ids.map((id) => owners.get(id) ?? id));
    return ws.size === 1 ? [...ws][0] : null;
  };
  // the first sewn of each original's pieces is the place of its row
  const index = new Map(doc.objects.map((o, i) => [o.id, i]));
  const firstOf = new Map<string, number>();
  for (const [w, ids] of pieces) firstOf.set(w, Math.min(...ids.map((id) => index.get(id)!)));
  const out: PanelRow[] = [];
  const placed = new Set<string>();
  for (const r of rows) {
    const w = ownerOfRow(r);
    if (w === null || r.kind !== "object" || (pieces.get(w) ?? []).length < 2) {
      out.push(r);
      continue;
    }
    if (placed.has(w)) continue;
    // the row stands where the first piece is sewn: wait for that piece's row
    if (!r.row.ids.some((id) => index.get(id) === firstOf.get(w))) {
      const firstRowComes = rows.some((x) => x.kind === "object" && x.row.ids.some((id) => index.get(id) === firstOf.get(w)));
      if (firstRowComes) continue;
    }
    placed.add(w);
    const n = visits(w);
    const row: OptimizedRow = { ...rowOf(doc, pieces.get(w)!), ...(n ? { optimized: n } : {}) };
    out.push({ ...r, key: row.key, row });
  }
  return out;
}

/** Whether some of these objects were made by Ottimizza: a visit, a passage or a sparse satin. */
export function hasOptimizerPieces(doc: StitchDocument, ids: readonly string[]): boolean {
  const owners = ownersOf(doc);
  return ids.some((id) => (owners.get(id) ?? id) !== id);
}

/** The order b.reorder would give (the same arithmetic). */
function reordered(doc: StitchDocument, ids: readonly string[], toIndex: number): DesignObject[] {
  const moving = new Set(ids);
  const rest = doc.objects.filter((o) => !moving.has(o.id));
  const at = Math.max(0, Math.min(rest.length, Math.round(toIndex)));
  return [...rest.slice(0, at), ...doc.objects.filter((o) => moving.has(o.id)), ...rest.slice(at)];
}

/** The objects whose order Ottimizza chose (rev 2231): every one listed in nova.optimizations[].objectIds, whole or
 *  split, and every piece it made (-vN, -rpN, -rzN, a visit). Empty without nova.optimizations. */
export function optimizedIds(doc: StitchDocument): Set<string> {
  const list = (doc.nova as { optimizations?: unknown } | undefined)?.optimizations;
  const out = new Set<string>();
  if (!Array.isArray(list) || !list.length) return out;
  for (const x of list) for (const id of Array.isArray(x?.objectIds) ? (x.objectIds as unknown[]) : []) if (typeof id === "string") out.add(id);
  const owners = ownersOf(doc);
  for (const o of doc.objects) if ((owners.get(o.id) ?? o.id) !== o.id) out.add(o.id);
  return out;
}

/** On a design with nova.optimizations, whether a reorder breaks Ottimizza's order (PR 4, 16/12; rev 2231): it moves
 *  an object whose order Ottimizza chose (optimizedIds), or it puts an object added after (not in it) between two of
 *  them. A reorder that changes nothing is not refused. */
export function reorderRefused(doc: StitchDocument, ids: readonly string[], toIndex: number): boolean {
  const kept = optimizedIds(doc);
  if (!kept.size) return false;
  const next = reordered(doc, ids, toIndex);
  if (next.every((o, i) => o === doc.objects[i])) return false;
  if (ids.some((id) => kept.has(id))) return true;
  const inKept = (o: DesignObject) => kept.has(o.id);
  const first = next.findIndex(inKept);
  const last = next.length - 1 - [...next].reverse().findIndex(inKept);
  const moving = new Set(ids);
  return first >= 0 && next.some((o, i) => moving.has(o.id) && i > first && i < last);
}
