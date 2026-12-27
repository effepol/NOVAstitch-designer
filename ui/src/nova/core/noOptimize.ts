// NOVAstitch (module m, B96 and B100, the human decision-maker, rev 2779–2781): «Non ottimizzare», the third state of the Sequence's lock.
// The standard's field (nsd-format #48, SPEC §8): objects[].nova.noOptimize, written only when true. A program that
// looks for a better sewing order leaves the object as it is, stitch for stitch, as a locked one; unlike a locked one,
// it is picked, moved and changed. A lettering made with a font marked font.noOptimize (SPEC §16) is born so; the
// person can take it off, and what they chose stays when the lettering is made again with another font.
import type { DesignObject } from "../../types";
import type { LoadedFont } from "../../lib/fonts";
import { stitchKept } from "../optimizer/tipiRiempimento";

/** Libero, Bloccato, Non ottimizzare; «mixed»: objects of a row or a group in different states. */
export type OptimizeState = "free" | "locked" | "noOptimize";
/**
 * What the lock shows: a state, «fixed» (B103: a stitch type Ottimizza leaves as it is, so «Non ottimizzare» by
 * itself, nothing written; two states only, Bloccato and Non ottimizzare), or «mixed».
 */
export type ShownState = OptimizeState | "fixed" | "mixed";

/** The three, in the order of the click and of the menu. */
export const OPTIMIZE_STATES: readonly OptimizeState[] = ["free", "locked", "noOptimize"];

/** The name in `nova.edited` of a state chosen by hand on a lettering's object (a new font leaves it alone). */
export const NO_OPTIMIZE_EDITED = "noOptimize";

/** Whether Ottimizza leaves the object as it is: locked or «Non ottimizzare». */
export const heldByOptimize = (o: DesignObject): boolean => !!o.locked || o.nova?.noOptimize === true;

const stateOf = (o: DesignObject): OptimizeState | "fixed" =>
  o.locked ? "locked" : stitchKept(o) !== null ? "fixed" : o.nova?.noOptimize === true ? "noOptimize" : "free";

/** Every object of a stitch type Ottimizza leaves as it is (B103): the lock has two states. */
export const allKept = (objects: readonly DesignObject[]): boolean => objects.length > 0 && objects.every((o) => stitchKept(o) !== null);

/**
 * The state of a row or a group: its objects' when they all agree, else «mixed». Fixed by type and chosen «Non
 * ottimizzare» together: «Non ottimizzare».
 */
export function optimizeState(objects: readonly DesignObject[]): ShownState {
  const s = new Set(objects.map(stateOf));
  if (s.size === 1) return [...s][0];
  return [...s].every((x) => x === "fixed" || x === "noOptimize") ? "noOptimize" : "mixed";
}

/**
 * The click on the lock: Libero → Bloccato → Non ottimizzare → Libero; a mixed group: Bloccato. Of a stitch type
 * Ottimizza leaves as it is (`kept`, B103): Non ottimizzare → Bloccato → Non ottimizzare.
 */
export function nextOptimize(s: ShownState, kept = false): OptimizeState {
  if (s === "fixed") return "locked";
  return s === "free" || s === "mixed" ? "locked" : s === "locked" ? "noOptimize" : kept ? "locked" : "free";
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
  // a stitch type Ottimizza leaves as it is: «Non ottimizzare» by itself, nothing written (B103); a choice made by hand
  // before stays as it was
  // on a lettering the choice is marked as made by hand only when it touches «Non ottimizzare» (to it or from it):
  // Libero ↔ Bloccato leaves the mark as it was, so a font marked noOptimize still decides (b's review of #656)
  const touches = s === "noOptimize" || o.nova?.noOptimize === true;
  const hand = !!o.text && (touches || !!o.nova?.edited?.includes(NO_OPTIMIZE_EDITED));
  const nova = s === "noOptimize" && stitchKept(o) !== null ? (o.nova ?? undefined) : novaWith(o, s === "noOptimize", hand);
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
