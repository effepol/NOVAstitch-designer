// NOVAstitch (module m, B137, rev 2935; the human decision-maker's rule of 10/12, rev 2034): a design Ottimizza made is
// locked whole. The pieces a live entry of Ottimizza names (nova.optimizations[].objectIds still in the design, with the
// visits, passages and sparse satins it made), and the letterings they belong to, behave as with the
// padlock: no move, turn, mirror, centring, scaling, nodes, start and end, stitch type and values, colour, text and font,
// size, deletion, grouping, order. Selecting, looking, showing and hiding, saving, exporting, Undo stay; objects added
// after are free (De-ottimizza keeps them, rev 2264). Worked out from the design, never written in the file: De-ottimizza
// gives each object back the padlock it had (its own `locked`, untouched here).

import type { DesignObject, StitchDocument } from "../../types";
import { defaultDesignOptions } from "../../lib/geometry";
import { DEFAULT_CUT_OVER } from "../../lib/cuts";
import { ownersOf } from "./optimizedRows";
import { SEW_STRAIGHT } from "./trattoScoperto";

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

/** The design's settings that change the stitches (B274, the Architect): each with the value it has when absent, so
 *  writing the value already in force is not a change. Free: name, hoop, guides, images, group names; of the machine
 *  spm, trimSeconds, colorChangeSeconds and profile (a profile that changes one of these is refused whole); of the
 *  options origin and stopPosition; nova.optimizer (it changes nothing until Ottimizza runs again). */
const MACHINE_HELD: Record<string, unknown> = {
  trimDistance: undefined,
  sewThrough: SEW_STRAIGHT,
  jumpUpTo: 0,
  jumpLockOver: 0,
  ties: undefined,
  lockStart: "halfStitch",
  lockEnd: "halfStitch",
  lockScale: 100,
  lockLength: 0.7,
  minStitch: undefined,
  maxStitch: undefined,
  cutter: "trims",
  cutOver: DEFAULT_CUT_OVER,
};
const OPTIONS_HELD = ["threadWeight", "basting", "bastingMargin", "bastingLength"];

function settingsChanged(before: StitchDocument, after: StitchDocument): boolean {
  if (!sameValue(before.fabric, after.fabric)) return true;
  const preset = (d: StitchDocument) => d.nova?.fabricPreset ?? null;
  if (!sameValue(preset(before), preset(after))) return true;
  if (after.machine !== before.machine) {
    const a = before.machine as unknown as Record<string, unknown>, b = after.machine as unknown as Record<string, unknown>;
    for (const [k, unset] of Object.entries(MACHINE_HELD)) if (!sameValue(a?.[k] ?? unset, b?.[k] ?? unset)) return true;
  }
  if (after.options !== before.options) {
    const base = defaultDesignOptions() as unknown as Record<string, unknown>;
    const a = before.options as unknown as Record<string, unknown> | undefined, b = after.options as unknown as Record<string, unknown> | undefined;
    const keys = new Set([...OPTIONS_HELD, ...Object.keys(base), ...Object.keys(a ?? {}), ...Object.keys(b ?? {})].filter((k) => OPTIONS_HELD.includes(k) || k.startsWith("knockdown")));
    for (const k of keys) if (!sameValue(a?.[k] ?? base[k], b?.[k] ?? base[k])) return true;
  }
  return false;
}

/** Whether `after` changes something Ottimizza holds in `before`: a held object taken out, or changed in anything but
 *  `visible` and `locked`; the order of the held objects; or an object that was already there put between two of them
 *  (rev 2231); the colour or the weight of a thread they are sewn with, or that thread taken out. New objects, wherever
 *  they go, do not count (rev 2264). A change of the record itself (a new nova.optimizations: Ottimizza, De-ottimizza,
 *  another design opened) is not an edit and is never refused — so any edit that writes a new nova.optimizations passes
 *  whatever else it changes. On 29/12 only r's commands do: Ottimizza, De-ottimizza and r.afterEdit (which marks an
 *  entry «following», or optimizes it again): whoever adds another must check it here. The design's
 *  settings that change the stitches are held too (B274): see MACHINE_HELD. */
export function changesHeld(before: StitchDocument, after: StitchDocument): boolean {
  if (after === before) return false;
  const opt = (d: StitchDocument) => (d.nova as { optimizations?: unknown } | undefined)?.optimizations;
  if (opt(after) !== opt(before)) return false;
  const held = optimizedHeld(before);
  if (!held.size) return false;
  // the settings that change the stitches (B274), also when the objects and the threads are the same
  if (settingsChanged(before, after)) return true;
  if (after.objects === before.objects && after.threads === before.threads) return false;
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
      // NOVAstitch (module m, B174): and the list entry (Serafil 200/2), which changes the stitches too
      if (!n || n.color.toLowerCase() !== t.color.toLowerCase() || n.weight !== t.weight || !sameValue(n.nova?.yarn, t.nova?.yarn)) return true;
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

/** What a copy of these objects copies (B140, rev 2939: the human decision-maker's yes): a piece Ottimizza holds is copied
 *  as the design before «Ottimizza» had it — its column whole, as many objects as it had there, without visits or
 *  passages — once for all the pieces of one column, in the design before's order; the optimizer's passages and sparse satins are not copied; the rest
 *  as it is. The copy is free (its ids are new). Without the design before in the record (an entry not of strada A):
 *  the pieces as they are. */
export function copiesOf(doc: StitchDocument, objs: DesignObject[]): DesignObject[] {
  const held = optimizedHeld(doc);
  if (!held.size || !objs.some((o) => held.has(o.id))) return objs;
  const ids = new Set(doc.objects.map((o) => o.id));
  const list = ((doc.nova as { optimizations?: { algorithm?: string; objectIds?: unknown; before?: { objects?: DesignObject[] } }[] } | undefined)?.optimizations ?? []).filter(
    (x) => Array.isArray(x.objectIds) && (x.objectIds as unknown[]).some((id) => typeof id === "string" && ids.has(id) && !madeByOptimizer(id)),
  );
  const before = [...list].reverse().find((x) => x.before?.objects?.length)?.before?.objects ?? null;
  if (!before) return objs;
  const column = (o: DesignObject) => (o as { visitOf?: string }).visitOf ?? o.id;
  const ofColumn = new Map<string, DesignObject[]>();
  for (const o of before) ofColumn.set(column(o), [...(ofColumn.get(column(o)) ?? []), o]);
  const owners = ownersOf(doc);
  // the columns asked for, given in the design before's order, where the first of their pieces is
  const asked = new Set<string>();
  const out: DesignObject[] = [];
  let at = -1;
  for (const o of objs) {
    if (!held.has(o.id)) {
      out.push(o);
      continue;
    }
    if (madeByOptimizer(o.id)) continue;
    const c = owners.get(o.id) ?? o.id;
    if (!ofColumn.has(c)) {
      out.push(o);
      continue;
    }
    if (at < 0) at = out.length;
    asked.add(c);
  }
  if (at < 0) return out;
  // what Ottimizza took away (in the design before, no piece of it now: a lettering's joins it sewed another way) goes
  // with the lettering or the group it belonged to, and with a copy of all the pieces it holds
  const now = new Set(doc.objects.map((o) => owners.get(o.id) ?? o.id));
  const chosen = before.filter((o) => asked.has(column(o)));
  const texts = new Set(chosen.map((o) => o.text?.group).filter(Boolean));
  const groups = new Set(chosen.map((o) => o.group).filter(Boolean));
  const allAsked = [...ofColumn.keys()].filter((c) => now.has(c)).every((c) => asked.has(c));
  const gone = (o: DesignObject) => !now.has(column(o)) && (allAsked || (o.text?.group && texts.has(o.text.group)) || (o.group && groups.has(o.group)));
  out.splice(at, 0, ...before.filter((o) => asked.has(column(o)) || gone(o)));
  return out;
}
