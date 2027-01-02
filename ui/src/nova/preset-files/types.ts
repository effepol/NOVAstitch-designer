// Module q (preset files): what a preset is, in a .nsd whose content is
// "presets" (NSD standard, SPEC §15; schema/nsd.schema.json, $defs/Preset).

/** The preset types this module reads the data of. The others are kept, never used. */
export const TYPES = ["hoop", "variety", "optimizer", "threadChart"] as const;
export type PresetType = (typeof TYPES)[number];
export const isKnownType = (t: unknown): t is PresetType => (TYPES as readonly unknown[]).includes(t);

export type Data = Record<string, unknown>;

export interface Licence {
  spdx?: string;
  text?: string;
  url?: string;
}

/** One preset. Fields this program does not know are kept (SPEC §9). */
export interface Preset {
  type: string;
  id: string;
  rev: number;
  name: string;
  /** The name in other languages: BCP 47 tag → name. */
  names?: Record<string, string>;
  description?: string;
  author?: string;
  year?: number;
  license?: Licence;
  /** Where it first came from, information only. */
  origin?: string;
  data: Data;
  [other: string]: unknown;
}

export const isObj = (v: unknown): v is Data => !!v && typeof v === "object" && !Array.isArray(v);

/** The name in a language of the program (the preset's own when that language has none). */
export function nameIn(p: Pick<Preset, "name" | "names">, lang: string): string {
  const names = p.names;
  return (names && Object.hasOwn(names, lang) && names[lang]) || p.name;
}
