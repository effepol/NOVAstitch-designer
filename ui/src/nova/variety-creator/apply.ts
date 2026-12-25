// Module q: a variety preset put on objects, as the standard says (SPEC §15,
// «Varieties»): the whole group of fields is taken away, the variety's are
// written, the fields changed go in nova.edited, the rest stays. Only on its
// own kind of stitch, never on a locked object.

import { VARIETY_FIELDS } from "../preset-files/check";
import { isSet } from "../varieties/absent";
import { canonical } from "../preset-files/identity";
import type { Data } from "../preset-files/types";
import type { DesignObject, NovaObject, StitchDocument, StitchParams } from "../../types";
import { kindOfData, kindOfStitch } from "./model";

export const APPLY_COMMAND = "q.variety.apply";

export interface ApplyParams {
  ids: string[];
  data: Data;
  /** The saved preset it is; without it (work not saved), the object says no variety. */
  ref?: { id: string; rev: number };
}

export const takes = (o: DesignObject, data: Data): boolean => !o.locked && kindOfStitch(o.stitch) === kindOfData(data);

export function withVariety(o: DesignObject, data: Data, ref?: ApplyParams["ref"]): DesignObject {
  if (!takes(o, data)) return o;
  const old = o.stitch as unknown as Data;
  const st = { ...old };
  const kind = kindOfData(data);
  for (const k of [...Object.values(VARIETY_FIELDS[kind]), ...(kind === "fill" ? ["carve"] : [])]) delete st[k];
  for (const [k, v] of Object.entries(data)) if (k !== "type") st[k] = Array.isArray(v) ? [...v] : v;
  // «no carving» written or absent is the same
  if (old.carve === "none" && st.carve === undefined) st.carve = "none";
  const changed = [...new Set([...Object.keys(old), ...Object.keys(st)])].filter((k) => (isSet(old[k]) || isSet(st[k])) && canonical(old[k] ?? null) !== canonical(st[k] ?? null));
  const { varietyPreset: was, ...nova } = (o.nova ?? {}) as NovaObject & { varietyPreset?: unknown };
  if (!changed.length && canonical(was ?? null) === canonical(ref ?? null)) return o;
  const had = nova.edited ?? [];
  const edited = [...had, ...changed.map((k) => `stitch.${k}`).filter((k) => !had.includes(k))];
  return { ...o, stitch: st as unknown as StitchParams, nova: { ...nova, ...(edited.length ? { edited } : {}), ...(ref ? { varietyPreset: { id: ref.id, rev: ref.rev } } : {}) } as NovaObject };
}

export function applyVarietyPreset(doc: StitchDocument, { ids, data, ref }: ApplyParams): StitchDocument {
  const want = new Set(ids);
  const objects = doc.objects.map((o) => (want.has(o.id) ? withVariety(o, data, ref) : o));
  return objects.some((o, i) => o !== doc.objects[i]) ? { ...doc, objects } : doc;
}
