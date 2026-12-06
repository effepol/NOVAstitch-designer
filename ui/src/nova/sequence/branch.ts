// Module b — «Branching invisibile all'utente» (contract, 03/12; «m parte 3» point 4): a
// «Dividi e dirigi» group or a Mitred/Capped corner is one object for the user. Its pieces
// and links (module m's ordinary objects, listed in nova.splitGroups) make one row of the
// sequence and one start (S) and one end (E) on the design; the order inside is module m's
// and is never changed here.

import { inLetter } from "./letters";
import type { SplitGroup, StitchDocument } from "../../types";
import { useStore } from "../../store";

/** The objects of each group present in the design, in sewing order, by group id. */
export interface Branch {
  g: SplitGroup;
  /** Its pieces and links in the design, in sewing order. */
  ids: string[];
}

const memo = new WeakMap<StitchDocument, { byGroup: Map<string, Branch>; byObject: Map<string, Branch> }>();

function index(doc: StitchDocument) {
  let m = memo.get(doc);
  if (m) return m;
  const byGroup = new Map<string, Branch>();
  const byObject = new Map<string, Branch>();
  const groups = doc.nova?.splitGroups ?? [];
  if (groups.length) {
    const owner = new Map<string, SplitGroup>();
    for (const g of groups) for (const id of [...g.pieceIds, ...g.linkIds]) owner.set(id, g);
    for (const o of doc.objects) {
      const g = owner.get(o.id);
      if (!g) continue;
      let b = byGroup.get(g.id);
      if (!b) byGroup.set(g.id, (b = { g, ids: [] }));
      b.ids.push(o.id);
      byObject.set(o.id, b);
    }
  }
  m = { byGroup, byObject };
  memo.set(doc, m);
  return m;
}

/** The group an object is a piece or a link of. */
export const branchOf = (doc: StitchDocument, objectId: string): Branch | undefined => index(doc).byObject.get(objectId);

/** Every group present in the design. */
export const branches = (doc: StitchDocument): Branch[] => [...index(doc).byGroup.values()];

/** Whether two objects are inside the same group (a connection between them is the group's own). */
export function sameBranch(doc: StitchDocument, a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  const x = branchOf(doc, a);
  return !!x && x === branchOf(doc, b);
}

/** Whether an object of the open design is a piece or a link of a group (its own S and E are not shown). */
export const inBranch = (objectId: string): boolean => {
  const doc = useStore.getState().doc;
  // a lettering «a rami» is a group too: one S and one E per letter (module k), none of its objects' own
  return !!branchOf(doc, objectId) || inLetter(doc, doc.objects.find((o) => o.id === objectId));
};

/**
 * The document module b's panel and layers show: while the design is dragged on the canvas (a
 * move, a rotation, a scale: the store's `live`) the one before the drag, so the list and the
 * marks are not worked out again at every movement of the pointer (the plan is not computed
 * during the drag either); at the release they follow (correction «Sequenza lenta», 0.3.0-3).
 */
let still: StitchDocument | null = null;
export const stillOf = (s: { doc: StitchDocument; live: unknown }): StitchDocument => (s.live && still ? still : (still = s.doc));
export const stillDoc = (): StitchDocument => stillOf(useStore.getState());
