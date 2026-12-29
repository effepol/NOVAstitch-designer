// Module q (B55): a letter of a font and its recipe, as the NSD standard names them (SPEC §16).

import type { DesignObject, Vec2 } from "../../../types";

/** A place on a letter: one of its objects and how far along it (0–1). */
export interface FontPoint {
  object: string;
  t: number;
}

/** The stretch of a divided column a step sews (SPEC §16): from one point of its middle line to another. */
export interface RouteSpan {
  from: Vec2;
  to: Vec2;
  /** Pairs of stitches sewn beyond `from` and beyond `to`: whole numbers from 0. Absent: 0. */
  fromPairs?: number;
  toPairs?: number;
  /** How far along the column the two points are, 0–1: only where one point is two places of it (an O, an 8). Both or none. */
  fromAt?: number;
  toAt?: number;
}

/** A piece of the letter: where from, where to, and the running line that brings the needle there. */
export interface RouteStep {
  object: string;
  start: Vec2;
  end: Vec2;
  via?: Vec2[];
  /** Before the piece, when it does not touch the one before (the dot of an i). This program writes none yet. */
  link?: "jump" | "trim";
  /** The stretch of the column this step sews, when others sew the rest (divided.ts). Absent: the piece whole. */
  span?: RouteSpan;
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
