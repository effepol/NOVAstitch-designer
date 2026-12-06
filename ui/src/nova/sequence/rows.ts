// Module b: the rows of the sequence list. One row per object in sewing order
// (the order of doc.objects); the objects of one lettering that sew one after
// the other make one row. Stitch counts come from the plan.

import { FLAG, type DesignObject, type PlanData, type StitchDocument } from "../../types";
import { hasEndTie, hasStartTie, tiesOf } from "./commands";
import { buildLayerRows, type GroupLayerRow } from "../../lib/layerRows";
import { branchOf, branches, sameBranch, type Branch } from "./branch";
import { isSplit, letterRuns, withLetters } from "./letters";

export interface SequenceRow {
  /** The first object's id: stable while the row exists. */
  key: string;
  /** The objects of the row, in sewing order. */
  ids: string[];
  first: DesignObject;
  last: DesignObject;
  /** A lettering (one row for all its objects). */
  text: boolean;
  /** Tie at the start of the row (its first object) and at its end (its last object). */
  startTie: boolean;
  endTie: boolean;
  trimAfter: boolean;
  stopAfter: boolean;
  /** Own start / end point set (not automatic). */
  start: boolean;
  end: boolean;
  /** A «Dividi e dirigi» group or satin corners (module m): one row, its own start and end. */
  split?: { group: string; name: string; source: DesignObject };
  /** A letter of a lettering split into its letters (module k, «Spezza in caratteri»): its number and its character. */
  letter?: { group: string; n: number; char: string };
}

export function sequenceRows(doc: StitchDocument): SequenceRow[] {
  const rows: SequenceRow[] = [];
  let cur: DesignObject[] = [];
  const close = () => {
    if (!cur.length) return;
    const first = cur[0];
    const last = cur[cur.length - 1];
    rows.push({
      key: first.id,
      ids: cur.map((o) => o.id),
      first,
      last,
      text: !!first.text,
      startTie: hasStartTie(tiesOf(first)),
      endTie: hasEndTie(tiesOf(last)),
      trimAfter: last.trimAfter,
      stopAfter: last.stopAfter,
      start: !!first.start,
      end: !!last.end,
    });
    cur = [];
  };
  for (const o of doc.objects) {
    const prev = cur[cur.length - 1];
    if (!prev || !o.text || prev.text?.group !== o.text.group) close();
    cur.push(o);
  }
  close();
  return rows;
}

/** Stitches per object id in a plan of `doc` (commands — jumps, trims, colour changes, stops, end — are not stitches). */
export function stitchesPerObject(doc: StitchDocument, plan: Pick<PlanData, "flags" | "objects">): Map<string, number> {
  const out = new Map<string, number>();
  const n = Math.min(plan.flags.length, plan.objects.length);
  for (let i = 0; i < n; i++) {
    if (plan.flags[i] & FLAG.COMMANDS) continue;
    const o = doc.objects[plan.objects[i]];
    if (o) out.set(o.id, (out.get(o.id) ?? 0) + 1);
  }
  return out;
}

/** The stitches of a row; undefined while no count is known for its objects. */
export function rowStitches(row: SequenceRow, counts: Map<string, number> | null): number | undefined {
  if (!counts) return undefined;
  let n = 0;
  let known = false;
  for (const id of row.ids) {
    const c = counts.get(id);
    if (c !== undefined) (n += c), (known = true);
  }
  return known ? n : 0;
}

/**
 * Dropping row `from` on row `over` (above or below it): where its objects go,
 * as the parameters of b.reorder; null when the order would not change.
 */
export function dropTarget(rows: SequenceRow[], from: string, over: string, at: "above" | "below"): { ids: string[]; toIndex: number } | null {
  const src = rows.find((r) => r.key === from);
  if (!src || from === over) return null;
  // the index among the objects without the moved ones
  let toIndex = 0;
  for (const r of rows) {
    if (r.key === from) continue;
    if (r.key === over) {
      if (at === "below") toIndex += r.ids.length;
      const all = rows.flatMap((x) => x.ids);
      const rest = all.filter((id) => !src.ids.includes(id));
      const next = [...rest.slice(0, toIndex), ...src.ids, ...rest.slice(toIndex)];
      return next.every((id, i) => id === all[i]) ? null : { ids: src.ids, toIndex };
    }
    toIndex += r.ids.length;
  }
  return null;
}

/** Studio: the objects whose sewn connection to the next, chosen by hand, stays uncovered (module 0's plan.links). */
export function uncoveredJoins(doc: StitchDocument, plan: Pick<PlanData, "links"> | null | undefined, assisted: boolean): Set<string> {
  const out = new Set<string>();
  if (assisted) return out;
  for (const l of plan?.links ?? []) {
    const id = doc.objects[l.from]?.id;
    if (l.kind === "sew" && l.manual && l.visible && id && !sameBranch(doc, id, doc.objects[l.to]?.id)) out.add(id);
  }
  return out;
}

/** A row of the panel (interface 0.3, i3.3): an object (or a lettering) or a group's header. */
export type PanelRow =
  | { kind: "object"; key: string; row: SequenceRow; depth: number; member?: string }
  | { kind: "group"; key: string; g: GroupLayerRow };

/** The sequence row of some objects (a lettering's), first and last in sewing order. */
export function rowOf(doc: StitchDocument, ids: string[], index: ReadonlyMap<string, number> = indexOf(doc)): SequenceRow {
  const objs = ids.map((id) => doc.objects[index.get(id)!]).filter(Boolean).sort((a, b) => index.get(a.id)! - index.get(b.id)!);
  const first = objs[0];
  const last = objs[objs.length - 1];
  return {
    key: first.id,
    ids: objs.map((o) => o.id),
    first,
    last,
    text: !!first.text,
    startTie: hasStartTie(tiesOf(first)),
    endTie: hasEndTie(tiesOf(last)),
    trimAfter: last.trimAfter,
    stopAfter: last.stopAfter,
    start: !!first.start,
    end: !!last.end,
  };
}

/** Where each object is in the sewing order (built once per document: a row is looked up in it, not the whole list). */
const indexes = new WeakMap<DesignObject[], Map<string, number>>();
export function indexOf(doc: StitchDocument): ReadonlyMap<string, number> {
  let m = indexes.get(doc.objects);
  if (!m) indexes.set(doc.objects, (m = new Map(doc.objects.map((o, i) => [o.id, i]))));
  return m;
}

/** The one row of a «Dividi e dirigi» group: its pieces and links, its start and end (nova.splitGroups). */
export function branchRow(doc: StitchDocument, b: Branch, index: ReadonlyMap<string, number> = indexOf(doc)): SequenceRow {
  const row = rowOf(doc, b.ids, index);
  return { ...row, start: !!b.g.start, end: !!b.g.end, split: { group: b.g.id, name: b.g.source.name, source: b.g.source } };
}

/**
 * The panel's rows in sewing order (the first sewn at the top), with Filum's groups:
 * Filum's own rows of the Layers (lib/layerRows), built on the objects the other way
 * round, so a group's header shows above its first object; folded groups hide their rows.
 * A «Dividi e dirigi» group is one row (branching invisible to the user, 03/12); a group
 * of Filum's made only of its pieces shows no header of its own.
 */
export function panelRows(doc: StitchDocument, folded: ReadonlySet<string> = new Set()): PanelRow[] {
  // Filum's groups that hold nothing but one «Dividi e dirigi» group: their objects sit in the group above
  const parents = doc.groupParents ?? {};
  const groupOf = new Map(doc.objects.map((o) => [o.id, o.group]));
  const members = new Map<string, string[]>();
  for (const o of doc.objects) if (o.group) members.set(o.group, [...(members.get(o.group) ?? []), o.id]);
  const nested = new Set(Object.values(parents));
  const pure = new Set<string>();
  for (const b of branches(doc)) {
    for (const gid of new Set(b.ids.map((id) => groupOf.get(id)).filter((x): x is string => !!x))) {
      if (!nested.has(gid) && (members.get(gid) ?? []).every((id) => branchOf(doc, id) === b)) pure.add(gid);
    }
  }
  const lift = (g: string | undefined): string | undefined => (g && pure.has(g) ? lift(parents[g]) : g);
  const objects = pure.size
    ? doc.objects.map((o) => {
        if (!o.group || !pure.has(o.group)) return o;
        const { group: _g, ...rest } = o;
        void _g;
        const up = lift(o.group);
        return (up ? { ...rest, group: up } : rest) as DesignObject;
      })
    : doc.objects;
  const out: PanelRow[] = [];
  const shown = new Set<string>();
  const index = indexOf(doc);
  for (const r of buildLayerRows([...objects].reverse(), folded, doc.groupNames ?? {}, doc.groupParents)) {
    if (r.kind === "group") {
      out.push({ kind: "group", key: r.key, g: r });
      continue;
    }
    const b = branchOf(doc, r.ids[0]);
    if (b) {
      if (shown.has(b.g.id)) continue;
      shown.add(b.g.id);
      const row = branchRow(doc, b, index);
      out.push({ kind: "object", key: row.key, row, depth: r.depth, member: r.member });
      continue;
    }
    const row = rowOf(doc, r.ids, index);
    // a lettering split into its letters (module k): one row per letter
    if (row.text && isSplit(row.first) && withLetters()) {
      const group = row.first.text!.group;
      for (const l of letterRuns(doc, row.ids)) {
        const lr: SequenceRow = { ...rowOf(doc, l.ids, index), letter: { group, n: l.letter, char: l.char } };
        out.push({ kind: "object", key: lr.key, row: lr, depth: r.depth, member: r.member });
      }
      continue;
    }
    out.push({ kind: "object", key: row.key, row, depth: r.depth, member: r.member });
  }
  return out;
}

/** Where objects `from` go when dropped on the row of objects `to` (above: before it in sewing order); null: nowhere new. */
export function dropOnto(doc: StitchDocument, from: string[], to: string[], at: "above" | "below"): { ids: string[]; toIndex: number } | null {
  const moving = new Set(from);
  if (!from.length || to.some((id) => moving.has(id))) return null;
  const all = doc.objects.map((o) => o.id);
  const rest = all.filter((id) => !moving.has(id));
  const pos = to.map((id) => rest.indexOf(id)).filter((i) => i >= 0);
  if (!pos.length) return null;
  const toIndex = at === "above" ? Math.min(...pos) : Math.max(...pos) + 1;
  const ids = all.filter((id) => moving.has(id));
  const next = [...rest.slice(0, toIndex), ...ids, ...rest.slice(toIndex)];
  return next.every((id, i) => id === all[i]) ? null : { ids, toIndex };
}

/**
 * The selection after a click on a row (correction 4 of build 0.3.0-2, 03/12; as on the design):
 * with Ctrl/Cmd or Shift the row's objects are added, or taken away when they are all selected
 * already; without keys the row's objects replace the selection. A row is added or taken away whole.
 */
export function clickSelection(selection: string[], ids: string[], additive: boolean): string[] {
  if (!additive) return [...ids];
  const has = new Set(selection);
  if (ids.length && ids.every((id) => has.has(id))) {
    const out = new Set(ids);
    return selection.filter((id) => !out.has(id));
  }
  return [...selection, ...ids.filter((id) => !has.has(id))];
}
