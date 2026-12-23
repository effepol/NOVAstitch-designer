// Module q: the families of the varieties (eleven, approved on 23/12). A preset
// says its own in the optional field `family`, beside its name and outside its
// data, so it does not count in telling two presets apart. Proposed for the
// standard: until it is there, those of the program's varieties are here.

export const FAMILIES = ["plain", "weave", "lines", "geometric", "animal", "stone", "plant", "elements", "metal", "edge", "figure"] as const;
export type Family = (typeof FAMILIES)[number];

/** A family this program knows, or none: the variety is then only among all of them. */
export const familyOf = (v: unknown): Family | null => ((FAMILIES as readonly unknown[]).includes(v) ? (v as Family) : null);

/** By the id in the list (module n's: a carving is «carve:…»). */
export const BASE_FAMILY: Readonly<Record<string, Family>> = {
  normale: "plain",
  piatto: "plain",
  "lungo-corto-tatami": "plain",
  "lungo-corto-satin": "plain",
  multicolonna: "weave",
  rotante: "lines",
  zigzag: "lines",
  mattoni: "geometric",
  "carve:diamonds": "geometric",
  "carve:waves": "lines",
  "carve:chevrons": "lines",
  "carve:bricks": "geometric",
  "carve:circles": "geometric",
};
