// Module r (optimizer): the pieces of a design from the graphs of modules m and k (one format,
// satin-tools/pieceGraph.ts, agreed on 07/12 under contract rev 1888).
//
// - m: a «Dividi e dirigi» group (groupGraph): its satins, and the contour underlay sewn first, which
//   stays first and as drawn (a fixed run: the route starts where it ends).
// - k: the letters of a lettering (lettersMaps): satins, fills and the letter's own runs. The font's
//   travel runs are not pieces (r puts its own passages instead, -rpN).
// - Pieces of kind "other" have no shape the optimizer can use: they are left out, and listed, so that
//   whoever applies the route leaves them where they are.
//
// todayOf turns the way a group is sewn today (m's steps) into the optimizer's steps, so the same
// measure gives the numbers before and after; bestRoute keeps today's sewing when it measures better
// (or the same: then nothing changes).

import type { Vec2 } from "../../types";
import type {
  GraphPiece,
  GroupGraph,
  PieceGraph,
} from "../satin-tools/pieceGraph";
import { dist } from "./cover";
import {
  middleLine,
  thresholdsOf,
  type Machine,
  type Model,
  type Piece,
} from "./graph";
import { measure } from "./measure";
import { compare, optimizeModel, type Cost, type Step } from "./order";
import { withDefaults, type OptimizerParams } from "./params";
import { append } from "./lists";
import { tooFar } from "../core/trattoScoperto";

/** The id of the fixed run standing for a group's contour underlay. */
export const UNDERLAY = (group: string) => `${group}-r-underlay`;

export interface Pieces {
  pieces: Piece[];
  /** Pieces of the graph the optimizer cannot use (kind "other", or no shape): left where they are. */
  left: string[];
}

/** One piece of the graph as a piece of the optimizer, or null if it has no usable shape. */
export function pieceOf(g: GraphPiece, spool: string): Piece | null {
  if (
    g.kind === "satin" &&
    g.rails &&
    g.rails[0].length >= 2 &&
    g.rails[1].length >= 2
  )
    return { id: g.id, kind: "satin", spool, rails: g.rails };
  if (g.kind === "running" && g.middle && g.middle.length >= 2)
    return { id: g.id, kind: "run", spool, line: g.middle };
  if (g.kind === "fill" && g.rings && g.rings.length && g.rings[0].length >= 3)
    return { id: g.id, kind: "fill", spool, rings: g.rings };
  return null;
}

/** The pieces of a graph, all of one thread. */
export function piecesOf(g: PieceGraph, spool: string): Pieces {
  const pieces: Piece[] = [];
  const left: string[] = [];
  for (const x of g.pieces) {
    const p = pieceOf(x, spool);
    if (p) pieces.push(p);
    else left.push(x.id);
  }
  return { pieces, left };
}

/** The model of a «Dividi e dirigi» group: its underlay first and fixed, then its satins. */
export function groupModel(
  groupId: string,
  g: GroupGraph,
  spool: string,
  params: Partial<OptimizerParams> = {},
  machine: Machine = {},
): Model & { left: string[] } {
  const { pieces, left } = piecesOf(g, spool);
  const under: Piece[] =
    g.underlay && g.underlay.path.length >= 2
      ? [
          {
            id: UNDERLAY(groupId),
            kind: "run",
            spool,
            line: g.underlay.path,
            fixed: true,
          },
        ]
      : [];
  return {
    pieces: [...under, ...pieces],
    ...thresholdsOf(machine),
    params: withDefaults(params),
    left,
  };
}

/** The model of a lettering: the pieces of every letter, in the letters' order. */
export function lettersModel(
  maps: PieceGraph[],
  spool: string,
  params: Partial<OptimizerParams> = {},
  machine: Machine = {},
): Model & { left: string[] } {
  const pieces: Piece[] = [];
  const left: string[] = [];
  for (const m of maps) {
    const x = piecesOf(m, spool);
    append(pieces, x.pieces);
    append(left, x.left);
  }
  return {
    pieces,
    ...thresholdsOf(machine),
    params: withDefaults(params),
    left,
  };
}

/** How a group is sewn today (m's steps), as the optimizer's steps on the group's model. */
export function todayOf(groupId: string, g: GroupGraph, model: Model): Step[] {
  const byId = new Map(model.pieces.map((p) => [p.id, p]));
  const out: Step[] = [];
  let at: Vec2 | null = null;
  let underlayDone = false;
  for (const s of g.steps) {
    if (s.kind === "satin") {
      const p = byId.get(s.id);
      if (!p) continue;
      const mid = middleLine(p);
      const start = s.reverse ? mid[mid.length - 1] : mid[0];
      const end = s.reverse ? mid[0] : mid[mid.length - 1];
      // a gap between two satins: the engine sews it straight up to «Sew straight up to», else trims
      if (at && dist(at, start) > 1e-6 && out[out.length - 1]?.kind !== "jump")
        out.push(
          !tooFar(at, start, model.sewThrough)
            ? { kind: "run", path: [at, start], sight: 0 }
            : {
                kind: "jump",
                from: at,
                to: start,
                trim: tooFar(at, start, p.minJump ?? model.sewThrough),
              },
        );
      out.push({ kind: "sew", piece: p.id, reverse: s.reverse, start, end });
      at = end;
    } else if (s.kind === "run") {
      if (s.path.length < 2) continue;
      if (!underlayDone && g.underlay && byId.has(UNDERLAY(groupId))) {
        // the first run is the contour underlay: the fixed piece
        underlayDone = true;
        out.push({
          kind: "sew",
          piece: UNDERLAY(groupId),
          reverse: false,
          start: s.path[0],
          end: s.path[s.path.length - 1],
        });
      } else out.push({ kind: "run", path: s.path, sight: 0 });
      at = s.path[s.path.length - 1];
    } else {
      const from = at ?? s.to;
      out.push({
        kind: "jump",
        from,
        to: s.to,
        trim: tooFar(from, s.to, model.sewThrough),
      });
      at = s.to;
    }
  }
  return out;
}

/**
 * The optimizer's route, or the way the pieces are sewn today when that measures better (by the same
 * criterion): r never makes a design worse. `kept`: today's sewing was kept (nothing to apply).
 */
export function bestRoute(
  model: Model,
  today: Step[] | null,
): { steps: Step[]; cost: Cost; kept: boolean } {
  const route = optimizeModel(model);
  const found = measure(model, route.steps);
  if (today) {
    const before = measure(model, today);
    // fewer colour changes first (they differ only with «colour order: may»), then the criterion
    if (before.colors < found.colors || (before.colors === found.colors && compare(before, found) <= 0))
      return { steps: today, cost: before, kept: true };
  }
  return { steps: route.steps, cost: found, kept: false };
}
