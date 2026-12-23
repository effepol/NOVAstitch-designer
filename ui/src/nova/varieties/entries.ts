// Module n: the entries of the «Varietà» list (from Panel.tsx, 23/12): «Normale»,
// the library's, the carvings. The window that shows them is module q's
// (nova/variety-window).

import type { StitchParams } from "../../types";
import { t } from "../core/i18n";
import { baseCarvings, carveId, carvePatch, NORMAL_ID, varietyList, varietyPatch, type Patch, type VarietyKind } from "./varieties";
import "./texts";

export const SET_COMMAND = "n.variety.set";

export interface Entry {
  id: string;
  name: string;
  patch: Patch;
}

/** The tatami's carvings as entries (Filum's names, in this module's catalogue). */
export function carvingEntries(st?: StitchParams): Entry[] {
  // NOVAstitch (module q, data, Architect): which ones, from the base presets
  return baseCarvings().map((c) => ({ id: carveId(c), name: t(`n.carve.${c}`), patch: carvePatch(c, st) }));
}

// NOVAstitch (module q, data, Architect): the program's names are texts of the catalogue, as the carvings'; the person's are in their file (rev 2365)
/** The list's entries: «Normale» first, then the library's. */
export function entriesFor(kind: VarietyKind, lang: "it" | "en"): Entry[] {
  return [{ id: NORMAL_ID, name: t("n.normal"), patch: varietyPatch(kind, null) }, ...varietyList(kind).map((v) => ({ id: v.id, name: v.user ? v.name[lang] : t(`n.variety.${v.id}`), patch: varietyPatch(kind, v) }))];
}
