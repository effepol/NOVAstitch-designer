// Module q: a hoop preset becomes the design's hoop: one Undo step. The design
// keeps the hoop itself, so it opens the same without the preset; nova.hoopRef
// says which of the person's hoops it is, as with module a's.

import type { StitchDocument } from "../../types";
import type { Data, Preset } from "../preset-files/types";
import { hoopOfData, kindOfData } from "./model";

export const APPLY_HOOP = "q.hoop.apply";

export interface HoopParams {
  data: Data;
  /** The saved preset; null: work not saved, or a base hoop. */
  ref: { id: string; name: string; rev: number } | null;
}

export const paramsOf = (p: Preset): HoopParams => ({ data: p.data, ref: { id: p.id, name: p.name, rev: p.rev } });

export function applyHoop(doc: StitchDocument, { data, ref }: HoopParams): StitchDocument {
  const next = { ...doc, hoop: hoopOfData(data), nova: { schemaVersion: 1, ...doc.nova, hoopRef: ref, hoopKind: kindOfData(data) } } as StitchDocument;
  const of = (d: StitchDocument) => JSON.stringify([d.hoop, d.nova?.hoopRef ?? null, d.nova?.hoopKind ?? "flat"]);
  return of(next) === of(doc) ? doc : next;
}
