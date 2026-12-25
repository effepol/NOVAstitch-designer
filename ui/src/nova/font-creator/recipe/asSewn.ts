// Module q (B81, PR 7): why a letter has no recipe. Most need none: they sew cleanly as they are, or are made of parts
// that stand apart, between which the thread has to be cut. Only the others are worth a look.

import type { DesignObject, PlanData, StitchDocument } from "../../../types";
import { drawnLines, machineOf, overMaxOf } from "../../optimizer/doc";
import { groupParts } from "../../optimizer/gruppo";
import { netSide } from "../../optimizer/maiPeggio";
import { measurePlan } from "../../optimizer/planMeasure";
import { sewLetter } from "../lettering";
import { glyphEnds } from "../rtl";
import { emptyDoc } from "./emptyDoc";
import { sewnByRecipe } from "./share";
import type { RouteStep } from "./types";

/** Thread in sight a letter that sews cleanly may leave, mm: where two columns meet (0.15 to 0.33 in NOVA Base's M V v). */
const CLEAN_SIGHT = 0.5;

/** `fine`: no cut, no jump, no thread over the sewing; `apart`: parts that do not touch; `look`: the rest. */
export type AsSewn = "fine" | "apart" | "look";

/** How the lettering sews the letter, on the engine's plan: by `steps`, not without defects (FontRecipes.others), or by its own way. */
export async function asSewn(objects: readonly DesignObject[], plan: (doc: StitchDocument) => Promise<PlanData>, steps?: readonly RouteStep[]): Promise<AsSewn> {
  const seen = objects.filter((o) => o.visible !== false);
  if (new Set(groupParts(seen).values()).size > 1) return "apart";
  const ends = glyphEnds(seen);
  if (!ends) return "look";
  const sewn = ((steps && sewnByRecipe(seen, steps)) ?? sewLetter(seen, ends.start, ends.end)).map((o) => ({ ...o, text: { group: "letter", letter: 0, glyph: "" } }) as unknown as DesignObject);
  const threads = [...new Set(sewn.map((o) => o.thread))].map((id) => ({ id, name: "", color: "#000000", brand: "", code: "" }));
  const doc: StitchDocument = { ...emptyDoc(), threads, objects: sewn };
  const n = netSide(measurePlan(sewn, await plan(doc), { overMax: overMaxOf(doc), sewThrough: machineOf(doc).sewThrough, drawn: drawnLines(doc) }));
  return n.trims <= 1 && !n.jumps && !n.pieces && !n.piecesLen && (n.sight ?? 0) <= CLEAN_SIGHT ? "fine" : "look";
}
