// Module q (B55): a letter of a font and its recipe, as the NSD standard names them (SPEC §16).

import type { DesignObject, Vec2 } from "../../../types";

/** A place on a letter: one of its objects and how far along it (0–1). */
export interface FontPoint {
  object: string;
  t: number;
}

/** A piece of the letter sewn whole: where from, where to, and the running line that brings the needle there. */
export interface RouteStep {
  object: string;
  start: Vec2;
  end: Vec2;
  via?: Vec2[];
  /** Before the piece, when it does not touch the one before (the dot of an i). This program writes none yet. */
  link?: "jump" | "trim";
  /** Reserved by the standard: a recipe that has it is not applied. */
  span?: unknown;
}

export interface FontLetter {
  /** The character. */
  name: string;
  /** How far the next letter starts, mm. */
  advance: number;
  /** The clean letter: its pieces, without the runs that join them (mm, baseline at y = 0, y down). */
  objects: DesignObject[];
  /** The letter as the font sews it today, its runs too: the recipe is never worse than this. Absent: `objects`. */
  drawn?: DesignObject[];
  /** Start and end set by hand. */
  start?: FontPoint;
  end?: FontPoint;
}
