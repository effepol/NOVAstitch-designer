// Module q: the families of the varieties (eleven, approved on 23/12). A preset
// says its own in the optional field `family` (NSD standard, SPEC §15), beside
// its name and outside its data, so it does not count in telling two presets
// apart.

import { listVarieties } from "../base-presets/base";

export const FAMILIES = ["plain", "weave", "lines", "geometric", "animal", "stone", "plant", "elements", "metal", "edge", "figure"] as const;
export type Family = (typeof FAMILIES)[number];

/** A family this program knows, or none: the variety is then only among all of them. */
export const familyOf = (v: unknown): Family | null => ((FAMILIES as readonly unknown[]).includes(v) ? (v as Family) : null);

/** Of the program's own, by the id in the list (module n's: a carving is «carve:…»). «Normale» is no variety, so no preset says it. */
const base = new Map(listVarieties.map((v) => [v.end.replace(/^carve-/, "carve:"), v.preset.family]));
export const baseFamily = (id: string): Family | null => (id === "normale" ? "plain" : familyOf(base.get(id)));
