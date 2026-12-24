// Module q: the program's base presets (NSD standard, SPEC §15): their names
// are locked and they are only copied, never changed. The files are the .nsd
// beside this one; base.json is made from them (make.mjs) and is not edited.
// Nothing of the program is needed here: the lists of lib/ are made from it.

import type { HoopShape } from "../../types";
import type { Preset } from "../preset-files/types";
import json from "./base.json";

/** What every base preset's id begins with. */
export const BASE_ID = "app.novastitch.designer.";

const files = json as unknown as Record<"telai" | "telai-macchine" | "varieta", Preset[]>;

/** Every base preset. The program gets the objects themselves: whoever changes one, copies it first. */
export const BASE: readonly Preset[] = Object.values(files).flat();
export const baseOf = (type: string): Preset[] => BASE.filter((p) => p.type === type);

export interface BaseHoop {
  name: string;
  width: number;
  height: number;
  shape?: HoopShape;
  /** Missing: flat. */
  kind?: "flat" | "cap";
  /** The group in the hoop list, or the machine's maker. */
  brand: string;
}

const hoop = (p: Preset) => p.data as unknown as BaseHoop;

/** The hoops of the hoop list, in its order. */
export const listHoops: readonly BaseHoop[] = files.telai.map(hoop);

const byId = new Map([...files.telai, ...files["telai-macchine"]].map((p) => [p.id, hoop(p)]));

/** A base hoop by the end of its id, after "app.novastitch.designer.hoop.". */
export function baseHoop(end: string): BaseHoop {
  const h = byId.get(`${BASE_ID}hoop.${end}`);
  if (!h) throw new Error(`no base hoop "${end}"`);
  return h;
}

/** The cap frames, by full name (the maker's name first). */
export const capHoops: readonly string[] = [...byId.values()].filter((h) => h.kind === "cap").map((h) => h.name);

/** Varieties of the program no longer offered (almost the same as another): designs that have one keep it, with its name. */
export const RETIRED: ReadonlySet<string> = new Set(["multicolonna"]); // like Lungo-corto, with more stitches

/** The base varieties and carvings, in the list's order, each with the end of its id. */
export const listVarieties: readonly { end: string; preset: Preset }[] = files.varieta.map((preset) => ({ end: preset.id.slice(`${BASE_ID}variety.`.length), preset }));
