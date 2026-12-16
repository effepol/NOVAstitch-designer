// The graph of the pieces of a shape sewn as one (contract rev 1888, «Piano del modulo r:
// decisioni»): one format for modules m, k and r. Module m gives it for a «Dividi e dirigi»
// group (satin-tools/sequence.ts pieceGraph, satin-tools/group.ts groupGraph), module k for
// its letters, module r reads it to optimise the path. Types only. Units: mm, the design's
// coordinates.

import type { Vec2 } from "../../types";
import type { Step } from "./sequence";

export type { Step };

/** A piece of the shape. Module m's are always satins, with every field. */
export interface GraphPiece {
  /** The object's id. */
  id: string;
  kind: "satin" | "fill" | "running" | "other";
  /** A satin's two rails, node by node (each pair a rung), from end 0 to end 1. */
  rails?: [Vec2[], Vec2[]];
  /** A satin's middle line (the rungs' middles, no point twice), from end 0 to end 1. */
  middle?: Vec2[];
  /** The middle line's length. */
  length?: number;
  /** A satin's outline: rail 0, then rail 1 backwards. */
  outline?: Vec2[];
  /** A fill's outlines (module k). */
  rings?: Vec2[][];
}

/** Where two pieces meet. */
export interface Joint {
  /** The two pieces' ids. */
  a: string;
  b: string;
  /** The point where they meet, inside both. */
  at: Vec2;
  /** Where `at` falls on a's and on b's middle line, mm from end 0. */
  atA: number;
  atB: number;
  /**
   * "end-end": at an end of both; "end-side": an end of one on the side of the other;
   * "cross": the two meet with no end of either inside the other (their outlines overlap
   * across a cut); "corner": the two outlines meet at one point only (a contact no longer
   * than 0.3 mm, no end there). sequence() goes through a corner only where it did before 08/12;
   * module r uses it as a way through only where its measure gives the passage covered on the
   * real plan (08/12).
   */
  kind: "end-end" | "end-side" | "cross" | "corner";
}

export interface PieceGraph {
  /** In the order given. */
  pieces: GraphPiece[];
  /** In module m: the joints sequence() goes by, in its order (a pair can meet more than once). */
  joints: Joint[];
  /** The parts standing apart (the dot of an «i»): the pieces joined through joints, each in the pieces' order, the parts in the order of their first piece. */
  parts: string[][];
  /** How near counts as touching, mm. */
  tol: number;
}

/** A «Dividi e dirigi» group as it is in the design: its graph, and how it is sewn today. */
export interface GroupGraph extends PieceGraph {
  /** Where the group's sewing starts and ends (the user's, or the program's). */
  start: Vec2;
  end: Vec2;
  /** The contour underlay of the whole shape, sewn first, from start, and its object (missing: none). */
  underlay?: { path: Vec2[]; id: string };
  /**
   * The contour underlays of the parts standing apart (the dot of an «i», rev 2187-2188): each fixed, its path as it
   * is, sewn just before the first piece of its part (`part`: index in `parts`), the route coming to its first point.
   * Missing: none.
   */
  partUnderlays?: { id: string; path: Vec2[]; part: number }[];
  /** How the group is sewn today, object by object in the design's order: the underlay, satins, links, jumps. */
  steps: Step[];
}
