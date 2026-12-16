// Module m — the corner chosen by its dot (angoli come campo, rev 2205): a click on a sharp corner's dot
// chooses it, and the corner buttons act on it alone; with none chosen they act on all the corners.
// Kept per satin or per «Dividi e dirigi» group (any of its pieces selected shows the same choice).

import { create } from "zustand";
import type { StitchDocument } from "../../types";
import { splitGroupOf } from "./group";

/** The satin or group a corner choice belongs to. */
export const cornerOwner = (doc: StitchDocument, id: string): string => splitGroupOf(doc, id)?.id ?? id;

interface CornerPick {
  owner: string | null;
  index: number | null;
  pick: (owner: string, index: number | null) => void;
}
export const useCornerPick = create<CornerPick>((set) => ({
  owner: null,
  index: null,
  pick: (owner, index) => set({ owner: index === null ? null : owner, index }),
}));

/** The corner chosen on this satin (or its group), null: none (the buttons act on all). */
export function pickedCorner(doc: StitchDocument, id: string): number | null {
  const p = useCornerPick.getState();
  return p.owner !== null && p.owner === cornerOwner(doc, id) ? p.index : null;
}
