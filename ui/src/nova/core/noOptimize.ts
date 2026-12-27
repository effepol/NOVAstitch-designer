// NOVAstitch (module m, B96 and B100, Signor Poletti, 27/12): «Non ottimizzare», the third state of the Sequence's lock.
// The standard's field (nsd-format #48, SPEC §8): objects[].nova.noOptimize, written only when true. A program that
// looks for a better sewing order leaves the object as it is, stitch for stitch, as a locked one; unlike a locked one,
// it is picked, moved and changed. A lettering made with a font marked font.noOptimize (SPEC §16) is born so; the
// person can take it off, and what they chose stays when the lettering is made again with another font.
import type { DesignObject } from "../../types";
import type { LoadedFont } from "../../lib/fonts";

/** Libero, Bloccato, Non ottimizzare; «mixed»: objects of a row or a group in different states. */
export type OptimizeState = "free" | "locked" | "noOptimize";
/** The three, in the order of the click and of the menu. */
export const OPTIMIZE_STATES: readonly OptimizeState[] = ["free", "locked", "noOptimize"];

/** The name in `nova.edited` of a state chosen by hand on a lettering's object (a new font leaves it alone). */
export const NO_OPTIMIZE_EDITED = "noOptimize";

/** Whether Ottimizza leaves the object as it is: locked or «Non ottimizzare». */
export const heldByOptimize = (o: DesignObject): boolean => !!o.locked || o.nova?.noOptimize === true;

const stateOf = (o: DesignObject): OptimizeState => (o.locked ? "locked" : o.nova?.noOptimize === true ? "noOptimize" : "free");

/** The state of a row or a group: its objects' when they all agree, else «mixed». */
export function optimizeState(objects: readonly DesignObject[]): OptimizeState | "mixed" {
  const s = new Set(objects.map(stateOf));
  return s.size === 1 ? [...s][0] : "mixed";
}

/** The click on the lock: Libero → Bloccato → Non ottimizzare → Libero; a mixed group: Bloccato. */
export function nextOptimize(s: OptimizeState | "mixed"): OptimizeState {
  return s === "free" || s === "mixed" ? "locked" : s === "locked" ? "noOptimize" : "free";
}

/** The object's `nova` with `noOptimize` set or taken away (never false); null for no nova left. */
function novaWith(o: DesignObject, on: boolean, edited: boolean): DesignObject["nova"] | undefined {
  const { noOptimize: _n, ...rest } = o.nova ?? {};
  void _n;
  const list = (rest.edited ?? []).filter((k) => k !== NO_OPTIMIZE_EDITED);
  const nova = { ...rest, ...(list.length || edited ? { edited: edited ? [...list, NO_OPTIMIZE_EDITED] : list } : {}), ...(on ? { noOptimize: true as const } : {}) };
  if (!nova.edited?.length) delete nova.edited;
  return Object.keys(nova).length ? nova : undefined;
}

/** An object in a state; on a lettering's object the choice is marked as made by hand. */
export function withOptimize(o: DesignObject, s: OptimizeState): DesignObject {
  const { locked: _l, nova: _v, ...rest } = o;
  void _l, void _v;
  const nova = novaWith(o, s === "noOptimize", !!o.text);
  return { ...rest, ...("locked" in o || s === "locked" ? { locked: s === "locked" } : {}), ...(nova ? { nova } : {}) } as DesignObject;
}

/**
 * A lettering just laid out: «Non ottimizzare» as its font says (font.noOptimize), unless the person chose the state
 * by hand on the lettering it was made again from (`before`): then as they chose.
 */
export function letteringNoOptimize(objects: DesignObject[], font: LoadedFont, before?: readonly DesignObject[]): DesignObject[] {
  const hand = before?.find((o) => o.nova?.edited?.includes(NO_OPTIMIZE_EDITED));
  const on = hand ? hand.nova?.noOptimize === true : font.kind === "embroidery" && font.noOptimize === true;
  return objects.map((o) => {
    const nova = novaWith(o, on, !!hand);
    if (JSON.stringify(nova ?? null) === JSON.stringify(o.nova ?? null)) return o;
    const { nova: _v, ...rest } = o;
    void _v;
    return { ...rest, ...(nova ? { nova } : {}) } as DesignObject;
  });
}
