// Module r (optimizer): the numbers of a route, counted again from its steps alone, so that the route
// the search found is checked by a second, simpler reading (the tests use it). The same numbers for
// the plan of the engine come in phase 2 (prima/dopo in the summary).
//
// - trims: the trims of the route, plus every jump longer than the trim threshold left without a trim
//   (the human decision-maker, 07/12: a long jump without a trim is a missing trim, and counts as one);
// - jumps: the jumps without a trim;
// - sight: mm of the optimizer's runs not covered by a piece sewn after them (stretches up to
//   VISIBLE_STRETCH do not count);
// - travel: mm of runs and jumps;
// - colors: the colour changes (the same for every order with «colour order: keep»; with «may» the
//   final choice counts them first, bestRoute).

import type { Vec2 } from "../../types";
import { coverage, dist, sightOf, type Cover } from "./cover";
import { coverOf, type Model } from "./graph";
import type { Cost, Step } from "./order";

export interface Measure extends Cost {
  /** Colour changes. */
  colors: number;
  /** Jumps longer than the threshold without a trim (already counted in trims). */
  longJumps: number;
  /** The runs that show, with their mm in sight. */
  shown: { path: Vec2[]; sight: number }[];
}

export function measure(model: Model, steps: Step[]): Measure {
  const covers: Cover[] = [];
  const coverOfPiece = new Map<string, number>();
  for (const p of model.pieces) {
    const c = coverOf(p, model.params);
    if (c) {
      coverOfPiece.set(p.id, covers.length);
      covers.push(c);
    }
  }
  const pieceById = new Map(model.pieces.map((p) => [p.id, p]));
  const out: Measure = { trims: 0, jumps: 0, sight: 0, travel: 0, colors: 0, longJumps: 0, shown: [] };
  let lastPiece: string | null = null;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.kind === "sew") lastPiece = s.piece;
    else if (s.kind === "color") out.colors++;
    else if (s.kind === "jump") {
      out.travel += dist(s.from, s.to);
      const threshold = (lastPiece ? pieceById.get(lastPiece)?.minJump : undefined) ?? model.trimDistance;
      if (s.trim) out.trims++;
      else if (dist(s.from, s.to) > threshold + 1e-9) {
        out.trims++;
        out.longJumps++;
      } else out.jumps++;
    } else if (s.kind === "run") {
      const later = new Set<number>();
      for (const t of steps.slice(i + 1)) if (t.kind === "sew" && coverOfPiece.has(t.piece)) later.add(coverOfPiece.get(t.piece)!);
      const c = coverage(s.path, covers);
      out.travel += c.length;
      const sight = model.params.hiddenRuns ? sightOf(c, (k) => later.has(k)) : c.length;
      out.sight += sight;
      if (sight > 0) out.shown.push({ path: s.path, sight });
    }
  }
  return out;
}
