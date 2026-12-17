// Module r: «Dividi e dirigi» groups in «Ottimizza disegno», strada R (contract rev 2251, Signor Poletti).
// - In the design a group made by the «fratello minore» has its passes (visits «-vN» with visitOf, passages «-rpN»), not
//   its columns: read as they are, strada A took the visits for columns (the tribal: 21 instead of 18) and left parts
//   unsewn. So strada A gets, for every intact group (its record there, every piece and link present) made by the
//   brother, the columns made again from its recipe (shape, cuts, direction lines, overlap, underlay: m's groupPlan),
//   as when the group was made. A group the brother did not touch is already its columns; a group no longer linked
//   (no record) is plain objects: both as they are.
// - The columns are ordinary pieces: strada A works free (no block, no tie to the brother's route; the brother does not
//   run inside Ottimizza). The net compares with the design as it is (the brother's route).
// - The check of the sewing reads the group's columns (the recipe's), not the ids of the passes; after Ottimizza every
//   group's record (pieceIds, linkIds, contour underlays) names the objects it has in the result, so the group is not
//   lost on saving and m's tools find it.
// TODO(m's columnsOf): when m's columnsOf (the same ids as at «Invio») is in r-motore, it takes groupPlan's place here.

import type { DesignObject, SplitGroup, StitchDocument } from "../../types";
import { groupPlan, splitGroupState } from "../satin-tools/group";
import { isPassage } from "./doc";

const visitOf = (o: DesignObject) => (o as { visitOf?: string }).visitOf;
const groupsOf = (doc: StitchDocument): SplitGroup[] => doc.nova?.splitGroups ?? [];

/** The group's objects are the brother's passes (visits or passages), not its columns. */
export const passesOf = (doc: StitchDocument, g: SplitGroup): boolean => doc.objects.some((o) => o.group === g.id && (!!visitOf(o) || isPassage(o)));

/** `doc` with every intact group made by the brother made again from its recipe (its columns, in its place); the
 *  design itself when there is none. A recipe that no longer makes columns (`blocked`): the group as it is. */
export function fromRecipe(doc: StitchDocument): StitchDocument {
  let d = doc;
  for (const { id } of groupsOf(doc)) {
    const g = groupsOf(d).find((x) => x.id === id);
    if (!g || !passesOf(d, g) || splitGroupState(d, g).state !== "ok") continue;
    const plan = groupPlan(d, g);
    if (!plan || plan.blocked.length) continue;
    d = plan.doc;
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
    const ids = new Set(mine.map((o) => o.id));
    const under = (g.contourUnderlayIds ?? []).filter((x) => ids.has(x));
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
