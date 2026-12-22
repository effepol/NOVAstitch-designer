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

/** Every reference to a preset in the design: id → revision, when it says one. */
export function presetRefs(doc: StitchDocument): Map<string, number | undefined> {
  const out = new Map<string, number | undefined>();
  const add = (r: unknown) => {
    if (isObj(r) && typeof r.id === "string" && !out.has(r.id)) out.set(r.id, typeof r.rev === "number" ? r.rev : undefined);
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

/** The design with the copies it needs; the same object when its list is right already. */
export function withPresetCopies(doc: StitchDocument): StitchDocument {
  const old = (doc as { presets?: unknown }).presets;
  const inside = Array.isArray(old) ? (old as Preset[]) : [];
  const next: Preset[] = [];
  for (const [id, rev] of presetRefs(doc)) {
    if (isBase(id)) continue;
    // the design's own first; the person's when that is the revision the design says
    const found = [...inside, ...person()].filter((p) => isObj(p) && p.id === id);
    const p = found.find((x) => x.rev === rev) ?? found[0];
    if (p) next.push(p);
  }
  if (old === undefined ? !next.length : Array.isArray(old) && next.length > 0 && next.length === old.length && next.every((p, i) => p === old[i])) return doc;
  const { presets: _old, ...rest } = doc as StitchDocument & { presets?: unknown };
  return (next.length ? { ...rest, presets: next } : rest) as StitchDocument;
}
