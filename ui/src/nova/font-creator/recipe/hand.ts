// Module q (B55, PR 3): the start and the end of a letter set by hand. A point set on the letter's first or last object
// is the digitizer's, and the recipe keeps it, unless the letter says the program may choose (GlyphEntry.free). On a run
// that joins two pieces it can't be kept: the clean letter has no runs. That is said (recipeIssues), never passed over.

import type { DesignObject, Vec2 } from "../../../types";
import { refOf } from "../lettering";
import { LETTER_SIDES, type GlyphEntry, type LetterSide } from "../model";
import { endsOf } from "../rtl";
import type { FontPoint } from "./types";

const sewnOf = (objects: readonly DesignObject[]) => objects.filter((o) => o.visible !== false && endsOf(o));

/** The letter's pieces, without the runs that join them; a letter of runs only is all pieces. */
export function piecesOf(objects: readonly DesignObject[]): DesignObject[] {
  const sewn = sewnOf(objects);
  const pieces = sewn.filter((o) => o.stitch.type !== "running");
  return pieces.length ? pieces : sewn;
}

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

/** The sides still the program's to choose after the letter changed: a point moved there since is the digitizer's. */
export function freeAfter(g: Pick<GlyphEntry, "objects" | "free">, objects: readonly DesignObject[]): LetterSide[] | undefined {
  const same = (side: LetterSide) => {
    const [a, b] = [pointSet(g.objects, side), pointSet(objects, side)];
    return !b || (!!a && Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) < 1e-6);
  };
  const free = g.free?.filter(same);
  return free?.length ? free : undefined;
}
