// Module r: «Dividi e dirigi» groups in «Ottimizza disegno», strada R (contract rev 2251, the human decision-maker).
// Since rev 3038 only for the groups that do not go in as one piece (gruppoIntero.ts): of more threads, or with another
// colour between their pieces.
// - In the design a group made by the «fratello minore» has its passes (visits «-vN» with visitOf, passages «-rpN»), not
//   its columns: read as they are, strada A took the visits for columns (the tribal: 21 instead of 18) and left parts
//   unsewn. So strada A gets, for every whole group made by the brother, the group made again from its recipe as
//   «Invio» makes it (m's recipeDoc, rev 2310: columns with the ids they had at «Invio», links «<group>-lN», contour
//   underlays with the record's ids). A group the brother did not touch is already its columns; a group no longer
//   whole (unlinked) or one its recipe no longer makes (recipeDoc null) is plain objects: both as they are.
// - The columns are ordinary pieces: strada A works free (no block, no tie to the brother's route; the brother does not
//   run inside Ottimizza). The net compares with the design as it is (the brother's route).
// - The check of the sewing reads the group's columns (the recipe's), not the ids of the passes; after Ottimizza every
//   group's record (pieceIds, linkIds, contour underlays) names the objects it has in the result, so the group is not
//   lost on saving and m's tools find it.

import type { DesignObject, SplitGroup, StitchDocument } from "../../types";
import { recipeDoc } from "../satin-tools/group";
import { isPassage } from "./doc";

const visitOf = (o: DesignObject) => (o as { visitOf?: string }).visitOf;
const groupsOf = (doc: StitchDocument): SplitGroup[] => doc.nova?.splitGroups ?? [];

/** The group's objects are the brother's passes (visits or passages), not its columns. */
export const passesOf = (doc: StitchDocument, g: SplitGroup): boolean => doc.objects.some((o) => o.group === g.id && (!!visitOf(o) || isPassage(o)));

/** `doc` with every whole group made by the brother made again from its recipe (m's recipeDoc: columns, links and
 *  contour underlays, in its place, with stable ids); the design itself when there is none. A group recipeDoc cannot
 *  make again (null): as it is. */
export function fromRecipe(doc: StitchDocument): StitchDocument {
  let d = doc;
  for (const { id } of groupsOf(doc)) {
    const g = groupsOf(d).find((x) => x.id === id);
    if (!g || !passesOf(d, g)) continue;
    const d2 = recipeDoc(d, id);
    if (d2) d = d2;
  }
  return d;
}

/** `doc` (Ottimizza's result) with every group's record naming the objects the group has in it: its satins (visits
 *  included) as pieces, the rest as links; contour underlays still there kept. */
export function withGroupRecords(doc: StitchDocument): StitchDocument {
  const groups = groupsOf(doc);
  if (!groups.length) return doc;
  const splitGroups = groups.map((g) => {
    const mine = doc.objects.filter((o) => o.group === g.id);
    if (!mine.length) return g;
    // in sewing order (board B241: the route puts them where it suits), the first the group's first object
    const named = new Set(g.contourUnderlayIds ?? []), under = mine.map((o) => o.id).filter((x) => named.has(x));
    const pieceIds = mine.filter((o) => o.stitch.type === "satin").map((o) => o.id);
    const linkIds = mine.filter((o) => o.stitch.type !== "satin").map((o) => o.id);
    return {
      ...g,
      pieceIds,
      linkIds,
      ...(g.contourUnderlayIds ? { contourUnderlayIds: under } : {}),
      ...(g.contourUnderlayId !== undefined ? { contourUnderlayId: under[0] } : {}),
    };
  });
  return { ...doc, nova: { ...doc.nova!, splitGroups } };
}
