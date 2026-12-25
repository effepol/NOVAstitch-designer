// Module q (B55, PR 3): the start and the end of a letter set by hand. A point set on the letter's first or last object
// is the digitizer's, and the recipe keeps it, unless the letter says the program may choose (GlyphEntry.free). On a run
// that joins two pieces it can't be kept: the clean letter has no runs. That is said (recipeIssues), never passed over.

import type { DesignObject, Vec2 } from "../../../types";
import { refOf, withoutTravel } from "../lettering";
import { LETTER_SIDES, type GlyphEntry, type LetterSide } from "../model";
import { endsOf } from "../rtl";
import type { FontPoint } from "./types";

const sewnOf = (objects: readonly DesignObject[]) => objects.filter((o) => o.visible !== false && endsOf(o));

/** The letter's pieces, without the font's runs under its columns; a line of the letter's own is a piece. */
export const piecesOf = (objects: readonly DesignObject[]): DesignObject[] => withoutTravel(sewnOf(objects));

/** The point set on the letter at that side, by hand or not; null: none. */
export function pointSet(objects: readonly DesignObject[], side: LetterSide): { object: DesignObject; at: Vec2 } | null {
  const sewn = sewnOf(objects);
  const object = side === "start" ? sewn[0] : sewn[sewn.length - 1];
  const at = object?.[side];
  return at ? { object, at } : null;
}

export interface HandEnds {
  start?: FontPoint;
  end?: FontPoint;
  /** Points that can't be kept: they are on a run between two pieces. */
  lost: { side: LetterSide; object: string; at: Vec2 }[];
}

/** The start and the end the recipe must keep. */
export function handEnds(g: Pick<GlyphEntry, "objects" | "free">): HandEnds {
  const out: HandEnds = { lost: [] };
  const pieces = piecesOf(g.objects);
  for (const side of LETTER_SIDES) {
    const p = g.free?.includes(side) ? null : pointSet(g.objects, side);
    if (!p) continue;
    const ref = pieces.includes(p.object) ? refOf([p.object], p.at) : null;
    if (ref) out[side] = { object: p.object.id, t: ref.t };
    else out.lost.push({ side, object: p.object.id, at: p.at });
  }
  return out;
}

const numbers = (o: DesignObject) => o.paths.flatMap((sp) => sp.nodes.flatMap((n) => [...n.p, ...(n.i ?? []), ...(n.o ?? [])]));
const close = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-6);
/** How far along its piece a point may slip when the piece is reshaped (a part of its length). */
const SLIP = 0.05;

/**
 * The sides still the program's to choose after the letter changed. A point moved on its piece is the digitizer's; one
 * that went along with its piece (moved, scaled, turned, reshaped) or that was there already is not.
 */
export function freeAfter(g: Pick<GlyphEntry, "objects" | "free">, objects: readonly DesignObject[]): LetterSide[] | undefined {
  const same = (side: LetterSide) => {
    const [a, b] = [pointSet(g.objects, side), pointSet(objects, side)];
    if (!b || (a && close(a.at, b.at))) return true;
    const old = g.objects.find((o) => o.id === b.object.id);
    const was = old?.[side];
    if (!old || !was) return false;
    if (close(was, b.at)) return true;
    if (close(numbers(old), numbers(b.object))) return false;
    const [from, to] = [refOf([old], was), refOf([b.object], b.at)];
    return !!from && !!to && Math.abs(from.t - to.t) < SLIP;
  };
  const free = g.free?.filter(same);
  return free?.length ? free : undefined;
}
