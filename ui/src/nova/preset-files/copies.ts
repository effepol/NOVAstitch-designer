// Module q: the presets inside a design (SPEC §15): copies of the person's
// presets it refers to, and only those, so that another computer has them. The
// design's own values stay the truth; opening a design installs nothing.

import type { StitchDocument } from "../../types";
import { isObj, type Data, type Preset } from "./types";

let person: () => readonly Preset[] = () => [];
let isBase: (id: string) => boolean = () => false;
/** Who has the person's presets says so (preset-creator); without, only the copies already in the design are kept. */
export function setPresetSource(list: () => readonly Preset[], base: (id: string) => boolean): () => void {
  [person, isBase] = [list, base];
  return () => void ([person, isBase] = [() => [], () => false]);
}

/** Every reference to a preset in the design: id → the revisions named (none: a hoop chosen before hoops were presets). */
export function presetRefs(doc: StitchDocument): Map<string, Set<number>> {
  const out = new Map<string, Set<number>>();
  const add = (r: unknown) => {
    if (!isObj(r) || typeof r.id !== "string") return;
    const revs = out.get(r.id) ?? new Set<number>();
    if (typeof r.rev === "number") revs.add(r.rev);
    out.set(r.id, revs);
  };
  const nova = (doc.nova ?? {}) as Data;
  add(nova.hoopRef);
  add(nova.fabricPreset);
  if (isObj(nova.optimizer)) add(nova.optimizer.preset);
  for (const o of Array.isArray(nova.optimizations) ? nova.optimizations : []) if (isObj(o) && isObj(o.fabric)) add(o.fabric.preset);
  for (const o of doc.objects ?? []) {
    const n = (o.nova ?? {}) as Data;
    add(n.stitchPreset);
    add(n.varietyPreset);
  }
  return out;
}

/**
 * The design with the copies it needs; the same object when its list is right
 * already. Only the revision the design names is copied, never another one
 * (module 0, B2): without it there is no copy, and the values in the design are
 * the truth all the same. Ids are unique, so one copy when two are named.
 */
export function withPresetCopies(doc: StitchDocument): StitchDocument {
  const old = (doc as { presets?: unknown }).presets;
  const inside = Array.isArray(old) ? (old as Preset[]) : [];
  const next: Preset[] = [];
  for (const [id, revs] of presetRefs(doc)) {
    if (isBase(id)) continue;
    // the design's own first; with no revision named, only that
    const p = [...inside, ...(revs.size ? person() : [])].find((x) => isObj(x) && x.id === id && (!revs.size || revs.has(x.rev)));
    if (p) next.push(p);
  }
  if (old === undefined ? !next.length : Array.isArray(old) && next.length > 0 && next.length === old.length && next.every((p, i) => p === old[i])) return doc;
  const { presets: _old, ...rest } = doc as StitchDocument & { presets?: unknown };
  return (next.length ? { ...rest, presets: next } : rest) as StitchDocument;
}
