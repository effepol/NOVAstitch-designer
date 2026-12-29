// Module q (rev 2791): the variety of a lettering. It is given to all its letters at once, and it is the letters that hold it,
// each marked as the person's choice (nova.edited): when the lettering is laid out again (another text, font or height) it is
// read from the letters there were and given to the new ones, the added ones too.

import type { DesignObject } from "../../types";
import { isSet } from "./absent";
import { allowed, kindOf, patchObject, type Patch, type VarietyKind } from "./varieties";

const KINDS: VarietyKind[] = ["satin", "tatami"];

/** The pieces of a lettering that take a variety of this kind. */
export const piecesOfKind = (objects: readonly DesignObject[], kind: VarietyKind): DesignObject[] => objects.filter((o) => kindOf(o.stitch) === kind);

/** What the person chose for the lettering: the values most of its pieces have as their choice; a single piece changed alone does not count. */
function chosen(before: readonly DesignObject[], kind: VarietyKind): Patch {
  const pieces = piecesOfKind(before, kind);
  const out: Patch = {};
  for (const k of allowed(kind)) {
    const votes = new Map<string, { value: unknown; n: number }>();
    for (const o of pieces) {
      if (!o.nova?.edited?.includes(`stitch.${k}`)) continue;
      const v = (o.stitch as unknown as Patch)[k];
      const value = isSet(v) ? v : undefined;
      const key = JSON.stringify(value) ?? "";
      const vote = votes.get(key) ?? { value, n: 0 };
      vote.n++;
      votes.set(key, vote);
    }
    for (const { value, n } of votes.values()) if (n * 2 > pieces.length) out[k] = value;
  }
  return out;
}

/** The letters laid out again with the variety the ones before had; the same list when they had none. */
export function keepVariety(before: readonly DesignObject[] | undefined, objects: DesignObject[]): DesignObject[] {
  if (!before?.length) return objects;
  const patches = new Map(KINDS.map((kind) => [kind, chosen(before, kind)] as const).filter(([, p]) => Object.keys(p).length));
  if (!patches.size) return objects;
  return objects.map((o) => {
    const kind = kindOf(o.stitch);
    const patch = kind && patches.get(kind);
    if (!patch) return o;
    const n = patchObject(o, patch);
    // the choice stays marked also where the font already has the same value
    const had = n.nova?.edited ?? [];
    const add = Object.keys(patch).map((k) => `stitch.${k}`).filter((name) => !had.includes(name));
    return add.length ? { ...n, nova: { ...n.nova, edited: [...had, ...add] } } : n;
  });
}
