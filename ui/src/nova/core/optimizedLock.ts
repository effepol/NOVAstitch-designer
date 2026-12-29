// NOVAstitch (module m, B137, rev 2935; the human decision-maker's rule of 10/12, rev 2034): a design Ottimizza made is
// locked whole. The pieces a live entry of Ottimizza names (nova.optimizations[].objectIds still in the design, with the
// visits, passages and sparse satins it made), and the letterings they belong to, behave as with the
// padlock: no move, turn, mirror, centring, scaling, nodes, start and end, stitch type and values, colour, text and font,
// size, deletion, grouping, order. Selecting, looking, showing and hiding, saving, exporting, Undo stay; objects added
// after are free (De-ottimizza keeps them, rev 2264). Worked out from the design, never written in the file: De-ottimizza
// gives each object back the padlock it had (its own `locked`, untouched here).

import type { DesignObject, StitchDocument } from "../../types";
import { ownersOf } from "./optimizedRows";

type Entry = { objectIds?: unknown };

/** The optimizer's passages (-rpN) and sparse copies (-rzN): they alone do not keep an entry alive (rev 2259). */
const madeByOptimizer = (id: string) => /-r[pz]\d+$/.test(id);

const memo = new WeakMap<StitchDocument, ReadonlySet<string>>();

/** The ids of the objects Ottimizza holds in this design (empty: none). */
export function optimizedHeld(doc: StitchDocument): ReadonlySet<string> {
  const known = memo.get(doc);
  if (known) return known;
  const out = new Set<string>();
  const list = (doc.nova as { optimizations?: Entry[] } | undefined)?.optimizations;
  if (Array.isArray(list) && list.length) {
    const ids = new Set(doc.objects.map((o) => o.id));
    const owners = ownersOf(doc);
    for (const x of list) {
      const named = Array.isArray(x?.objectIds) ? (x.objectIds as unknown[]).filter((id): id is string => typeof id === "string") : [];
      // a live entry: one of its own objects is still in the design
      if (!named.some((id) => ids.has(id) && !madeByOptimizer(id))) continue;
      for (const id of named) if (ids.has(id)) out.add(id);
    }
    if (out.size) {
      // the pieces it made, by their original
      for (const o of doc.objects) if (out.has(owners.get(o.id) ?? o.id)) out.add(o.id);
      // the letterings they belong to, whole. Not their groups: «Ottimizza disegno» names every object of the design, so
      // a group's members are named already, and the only ones it would add are objects put in the group after — a copy
      // made in place keeps the group of its original, and a copy is born free (B137.5)
      const texts = new Set<string>();
      for (const o of doc.objects) if (out.has(o.id) && o.text?.group) texts.add(o.text.group);
      for (const o of doc.objects) if (o.text?.group && texts.has(o.text.group)) out.add(o.id);
    }
  }
  memo.set(doc, out);
  return out;
}

/** The object can be changed: not padlocked, not held by Ottimizza. */
export function editable(doc: StitchDocument, o: DesignObject): boolean {
  return !o.locked && !optimizedHeld(doc).has(o.id);
}

/** As `editable`, by id (an id not in the design: editable, there is nothing to hold). */
export function editableId(doc: StitchDocument, id: string): boolean {
  const o = doc.objects.find((x) => x.id === id);
  return !o || editable(doc, o);
}

/** Some of these are held by Ottimizza (not merely padlocked): the notice with «De-ottimizza» is the one to show. */
export function optimizeHolds(doc: StitchDocument, ids: readonly string[]): boolean {
  const held = optimizedHeld(doc);
  return ids.some((id) => held.has(id));
}

/** What may change on an object Ottimizza holds: whether it is shown, and its own padlock. */
const FREE_FIELDS = new Set(["visible", "locked"]);

const sameValue = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Whether `after` changes something Ottimizza holds in `before`: a held object taken out, or changed in anything but
 *  `visible` and `locked`; the order of the held objects; or an object that was already there put between two of them
 *  (rev 2231); the colour or the weight of a thread they are sewn with, or that thread taken out. New objects, wherever
 *  they go, do not count (rev 2264). A change of the record itself (a new nova.optimizations: Ottimizza, De-ottimizza,
 *  another design opened) is not an edit and is never refused — so any edit that writes a new nova.optimizations passes
 *  whatever else it changes. On 29/12 only r's commands do: Ottimizza, De-ottimizza and r.afterEdit (which marks an
 *  entry «following», or optimizes it again): whoever adds another must check it here. The design's own
 *  settings (straight sewing up to, trims, options, hoop) change the stitches without touching an object: not held
 *  here, asked of the Architect (0 on #710). */
export function changesHeld(before: StitchDocument, after: StitchDocument): boolean {
  if (after === before || (after.objects === before.objects && after.threads === before.threads)) return false;
  const opt = (d: StitchDocument) => (d.nova as { optimizations?: unknown } | undefined)?.optimizations;
  if (opt(after) !== opt(before)) return false;
  const held = optimizedHeld(before);
  if (!held.size) return false;
  const now = new Map(after.objects.map((o) => [o.id, o]));
  for (const o of before.objects) {
    if (!held.has(o.id)) continue;
    const n = now.get(o.id);
    if (!n) return true;
    if (n === o) continue;
    const a = o as unknown as Record<string, unknown>, b = n as unknown as Record<string, unknown>;
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!FREE_FIELDS.has(k) && !sameValue(a[k], b[k])) return true;
  }
  // the threads they are sewn with (0 on #710): the colour and the weight, which changes the stitches; a thread taken
  // out. Its name, brand and code are free, and so are the threads no held object uses
  const used = new Set(before.objects.filter((o) => held.has(o.id)).map((o) => o.thread));
  const threadsNow = new Map(after.threads.map((t) => [t.id, t]));
  if (after.threads !== before.threads)
    for (const t of before.threads) {
      if (!used.has(t.id)) continue;
      const n = threadsNow.get(t.id);
      if (!n || n.color.toLowerCase() !== t.color.toLowerCase() || n.weight !== t.weight) return true;
    }
  // the order: the held ones as they were; the objects already there between them, the same ones
  const had = new Set(before.objects.map((o) => o.id));
  const order = (d: StitchDocument) => d.objects.map((o) => o.id).filter((id) => had.has(id));
  const a = order(before), b = order(after);
  const heldOf = (ids: string[]) => ids.filter((id) => held.has(id));
  const ha = heldOf(a), hb = heldOf(b);
  if (ha.length !== hb.length || ha.some((id, i) => id !== hb[i])) return true;
  const between = (ids: string[]) => {
    const first = ids.findIndex((id) => held.has(id));
    let last = ids.length - 1;
    while (last >= 0 && !held.has(ids[last])) last--;
    return new Set(ids.slice(first, last + 1).filter((id) => !held.has(id)));
  };
  const was = between(a);
  for (const id of between(b)) if (!was.has(id)) return true;
  return false;
}

/** `after` with the objects Ottimizza holds that it did not really change (the same values, a new object) taken back
 *  from `before`; when nothing else changed, `before` itself (a drag that has not moved yet leaves no undo step). */
export function keepUnchangedHeld(before: StitchDocument, after: StitchDocument): StitchDocument {
  if (after === before || after.objects === before.objects) return after;
  const held = optimizedHeld(before);
  if (!held.size) return after;
  const was = new Map(before.objects.map((o) => [o.id, o]));
  let changed = false;
  const objects = after.objects.map((o) => {
    const w = was.get(o.id);
    if (w && w !== o && held.has(o.id) && sameValue(w, o)) return w;
    return o;
  });
  for (let i = 0; i < objects.length; i++) if (objects[i] !== after.objects[i]) changed = true;
  if (!changed) return after;
  const same = objects.length === before.objects.length && objects.every((o, i) => o === before.objects[i]);
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const rest = [...keys].every((k) => k === "objects" || (before as unknown as Record<string, unknown>)[k] === (after as unknown as Record<string, unknown>)[k]);
  return same && rest ? before : { ...after, objects };
}
