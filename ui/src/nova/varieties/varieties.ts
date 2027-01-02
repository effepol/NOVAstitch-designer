// Module n (varieties): the library of stitch varieties and the changes they
// make to an object. A variety is a pattern of the tatami rows or of the split
// satin stitches (contract, module n): lengths used in turn and shifts from
// row to row. Those in the program are base presets (module q,
// nova/base-presets/varieta.nsd); the user's own are a folder, one JSON file per
// variety («varieta/» in the app's data, desktop only). A file that is not
// valid is skipped, no error.
// «Normale» takes the fields away; «Casuale» and «Bisatin» are switches.
// Density, compensation and underlay are the preset's, never touched here.

import { listVarieties } from "../base-presets/base";
import { canonical } from "../preset-files/identity";
import { isSet } from "./absent";
import type { DesignObject, StitchDocument, StitchParams } from "../../types";

export type VarietyKind = "tatami" | "satin";

export interface Variety {
  id: string;
  name: { it: string; en: string };
  type: VarietyKind;
  /** The fields the variety writes (lengths in mm, shifts as shares 0..1; tatami: maxStitchLength, one length). */
  values: Record<string, number[] | number>;
  user?: boolean;
  // NOVAstitch (module q, data, Architect): as in the standard's presets; outside the values
  /** The family the file says, known here or not. */
  family?: string;
}

// ---- provisional values: to check at the first stitch-out (the human decision-maker, 26/11)

/** Casuale: lengths 2.5–4.5 mm, shifts 0–1. PROVISIONAL. */
export const RANDOM_LENGTHS: [number, number] = [2.5, 4.5];
export const RANDOM_OFFSETS: [number, number] = [0, 1];

/** The fields of each kind (as in crates/core/src/model.rs). */
export const PATTERN_KEYS: Record<VarietyKind, [string, string]> = {
  tatami: ["lengthPattern", "offsetPattern"],
  satin: ["splitLengthPattern", "splitOffsetPattern"],
};
export const RANGE_KEYS: Record<VarietyKind, [string, string]> = {
  tatami: ["lengthRange", "offsetRange"],
  satin: ["splitLengthRange", "splitOffsetRange"],
};
export const SEED_KEY: Record<VarietyKind, string> = { tatami: "seed", satin: "randomSeed" };
export const BISATIN_KEY = "bisatin";
/** Tatami: a variety with one length writes it in Filum's own field, so the length stays editable (the human decision-maker, 01/12). */
export const LENGTH_KEY = "maxStitchLength";

// ---- carving (the human decision-maker, 05/12): Filum's tatami field `carve` / `carveSize` shown as entries of
// the tatami's «Varietà» list. While a carving is on it decides the needle points (fill.rs), so carving
// and variety are one choice: a carving takes the variety (sequences and «Casuale») away, a variety
// or «Normale» takes the carving away.

/** Filum's five carvings (CarvePattern in crates/core/src/model.rs), in the order of its panel. */
export const CARVINGS = ["diamonds", "waves", "chevrons", "bricks", "circles"] as const;
export type Carving = (typeof CARVINGS)[number];
export const CARVE_KEY = "carve";
export const CARVE_SIZE_KEY = "carveSize";
/** The carving's size: Filum's default and range (mm, Dock.tsx). */
export const CARVE_SIZE = { default: 6, min: 1, max: 40, step: 0.5 } as const;
/** The list id of a carving. */
export const carveId = (c: Carving): string => `carve:${c}`;

/** The carving the stitch has, or null. */
export function carvingOf(st: StitchParams): Carving | null {
  const c = (st as unknown as Record<string, unknown>)[CARVE_KEY];
  return typeof c === "string" && (CARVINGS as readonly string[]).includes(c) ? (c as Carving) : null;
}

/** A carving chosen: the variety and «Casuale» go; the size the object has stays (6 mm when it has none). */
export function carvePatch(c: Carving, st?: StitchParams): Patch {
  const out: Patch = { [CARVE_KEY]: c };
  for (const k of [...PATTERN_KEYS.tatami, ...RANGE_KEYS.tatami]) out[k] = undefined;
  const size = st ? (st as unknown as Record<string, unknown>)[CARVE_SIZE_KEY] : undefined;
  if (typeof size !== "number") out[CARVE_SIZE_KEY] = CARVE_SIZE.default;
  return out;
}

/** «Normale»: no variety (Filum's own stitches). */
export const NORMAL_ID = "normale";

/** The kind of variety a stitch takes: a tatami, a satin; none on a satin over foam (n.11) or other stitches. */
export function kindOf(st: StitchParams): VarietyKind | null {
  if (st.type === "fill") return (st.method ?? "tatami") === "tatami" && !st.gradient && !st.tartan ? "tatami" : null;
  if (st.type === "satin") return st.foam ? null : "satin";
  return null;
}

// ---- the library

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const text = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** A variety file, or null when it is not valid (skipped). */
export function parseVariety(json: string): Variety | null {
  let v: unknown;
  try {
    v = JSON.parse(json);
  } catch {
    return null;
  }
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const name = o.name as Record<string, unknown> | undefined;
  if (typeof o.id !== "string" || !ID.test(o.id) || o.id === NORMAL_ID) return null;
  if (!name || typeof name !== "object" || !text(name.it) || !text(name.en)) return null;
  if (o.type !== "tatami" && o.type !== "satin") return null;
  const values = o.values as Record<string, unknown> | undefined;
  if (!values || typeof values !== "object" || Array.isArray(values)) return null;
  const [lengths, offsets] = PATTERN_KEYS[o.type];
  const keys = Object.keys(values);
  const single = o.type === "tatami" ? LENGTH_KEY : null;
  if (!keys.some((k) => k === lengths || k === offsets) || keys.some((k) => k !== lengths && k !== offsets && k !== single)) return null;
  if (single && single in values) {
    const l = values[single];
    if (typeof l !== "number" || !Number.isFinite(l) || l < 0.1 || l > 50 || lengths in values) return null;
  }
  const nums = (x: unknown): x is number[] => Array.isArray(x) && x.length > 0 && x.length <= 64 && x.every((n) => typeof n === "number" && Number.isFinite(n));
  if (lengths in values && !(nums(values[lengths]) && values[lengths].every((n) => n >= 0.1 && n <= 50))) return null;
  if (offsets in values && !(nums(values[offsets]) && values[offsets].every((n) => n >= 0 && n <= 1))) return null;
  // NOVAstitch (module q, data, Architect): a family that is not a text is no family; the variety is still good
  return { id: o.id, name: { it: name.it as string, en: name.en as string }, type: o.type, values: values as Record<string, number[] | number>, ...(text(o.family) ? { family: o.family as string } : {}) };
}

// NOVAstitch (module q, data, Architect): the program's own come from the base presets; the values are only there
type BaseList = typeof listVarieties;
/** The preset's stitch → this module's kind. Another stitch is not taken for a tatami: the preset is skipped, as a file that is not valid. */
const KIND_OF_DATA: Record<string, VarietyKind> = { fill: "tatami", satin: "satin" };
const ofKnownKind = (from: BaseList): BaseList =>
  from.filter(({ preset }) => {
    const { type } = preset.data;
    const known = typeof type === "string" && Object.hasOwn(KIND_OF_DATA, type) && (preset.data[CARVE_KEY] === undefined || type === "fill");
    if (!known) console.warn(`nova: variety preset skipped (stitch type not known: ${String(type)}): ${preset.id}`);
    return known;
  });

/** The program's varieties (the carvings, base presets too, are entries of their own: Panel.tsx). */
export const baseVarieties = (from: BaseList = listVarieties): Variety[] =>
  ofKnownKind(from)
    .filter(({ preset }) => preset.data[CARVE_KEY] === undefined)
    .map(({ end, preset }) => {
      const { type, ...values } = structuredClone(preset.data) as { type: string } & Variety["values"];
      return { id: end, name: { it: preset.name, en: preset.names?.en ?? preset.name }, type: KIND_OF_DATA[type], values };
    });

/** The carvings of the base presets, in the list's order. */
export const baseCarvings = (from: BaseList = listVarieties): Carving[] => ofKnownKind(from).map(({ preset }) => preset.data[CARVE_KEY]).filter((c): c is Carving => (CARVINGS as readonly unknown[]).includes(c));

/** File name → the id its variety has in the list. */
export type FileIds = Record<string, string>;
/** The ids a variety whose file says `own` can have here: its own, or one made when that was taken. */
const isFor = (id: string, own: string): boolean => id === own || (id.startsWith(`mia-${own}`) && /^(-\d+)?$/.test(id.slice(own.length + 4)));

/** The program's varieties, then the user's files (file name → text); invalid files are skipped, and one that is the same as another.
 *  `given`: the ids the files already had, which they keep whatever other files come and go: favourites are kept by id. */
export function placeVarieties(shipped: readonly Variety[], user: Record<string, string> = {}, given: FileIds = {}): { list: Variety[]; ids: FileIds } {
  const out: Variety[] = [...shipped];
  const files = Object.keys(user).sort().filter((name) => name.toLowerCase().endsWith(".json")).flatMap((name) => {
    const v = parseVariety(user[name]);
    if (!v) console.warn(`nova: variety file skipped (not valid): ${name}`);
    return v ? [{ name, v }] : [];
  });
  const had = (name: string, own: string): string | null => (Object.hasOwn(given, name) && isFor(given[name], own) && !shipped.some((x) => x.id === given[name]) ? given[name] : null);
  const kept = new Set(files.map(({ name, v }) => had(name, v.id)));
  const ids: FileIds = {};
  for (const { name, v } of files) {
    const taken = (id: string) => out.some((x) => x.id === id);
    // NOVAstitch (module q, data, Architect): an id already taken is no reason to hide the person's variety (rev 2490): only the very same one is
    const twin = out.find((x) => isFor(x.id, v.id) && x.type === v.type && same(x.name, v.name) && canonical(x.values) === canonical(v.values));
    if (twin) {
      if (twin.user) ids[name] = twin.id;
      continue;
    }
    let id = had(name, v.id);
    if (!id || taken(id)) {
      id = v.id;
      for (let i = 1; taken(id) || kept.has(id); i++) id = `mia-${v.id}${i > 1 ? `-${i}` : ""}`;
    }
    ids[name] = id;
    out.push({ ...v, id, user: true });
  }
  return { list: out, ids };
}
export const loadVarieties = (shipped: readonly Variety[], user: Record<string, string> = {}, given: FileIds = {}): Variety[] => placeVarieties(shipped, user, given).list;

/** The program's varieties before the hundred (rev 2490): a person's file with one of these ids was not in the list. */
const BEFORE = new Set(["lungo-corto-tatami", "lungo-corto-satin", "mattoni", "multicolonna", "piatto", "rotante", "zigzag"]);

/** The person's varieties whose id the program has taken since: old id → new id, for the favourites to follow them.
 *  `given` null: the ids of the files were not kept yet, so the first file with an id is the one that had it. */
export function movedIds(shipped: readonly Variety[], user: Record<string, string>, given: FileIds | null, ids: FileIds): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of Object.keys(ids).sort()) {
    const own = given ? given[name] : parseVariety(user[name])?.id;
    if (!own || own === ids[name] || Object.hasOwn(out, own) || (!given && BEFORE.has(own))) continue;
    if (shipped.some((v) => v.id === own)) out[own] = ids[name];
  }
  return out;
}

let list: Variety[] = [];
const listeners = new Set<() => void>();
let version = 0;

export function setVarietyList(v: Variety[]): void {
  list = [...v];
  version++;
  for (const fn of [...listeners]) fn();
}
export const varietyList = (kind?: VarietyKind): Variety[] => (kind ? list.filter((v) => v.type === kind) : list);
export const varietyById = (id: string): Variety | undefined => list.find((v) => v.id === id);
export const varietyVersion = (): number => version;
export function onVarietyList(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** A folder of the app's data: its file names and their text (null: no such folder). */
export interface FolderReader {
  list(dir: string): Promise<{ name: string; isDirectory: boolean }[] | null>;
  read(file: string): Promise<string>;
}

/** The user's folder in the app's data. */
export const USER_DIR = "varieta";

/** The user's variety files (file name → text); an unreadable folder or file is skipped. */
export async function userVarietyFiles(reader: FolderReader): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const entries = await reader.list(USER_DIR).catch(() => null);
  for (const e of entries ?? []) {
    if (e.isDirectory || !e.name.toLowerCase().endsWith(".json")) continue;
    try {
      out[e.name] = await reader.read(`${USER_DIR}/${e.name}`);
    } catch {
      // skipped
    }
  }
  return out;
}

// ---- what a choice changes

/** Fields to set (undefined: taken away). */
export type Patch = Record<string, unknown>;

/** The fields a variety writes: its own values, the rest of its kind's sequences taken away, and «Casuale» with them, which
 *  would win in the engine and hide the choice (SPEC §15). «Normale»: all of them taken away. The seed stays. */
export function varietyPatch(kind: VarietyKind, v: Variety | null): Patch {
  const out: Patch = {};
  for (const k of PATTERN_KEYS[kind]) out[k] = v && v.type === kind && k in v.values ? [...(v.values[k] as number[])] : undefined;
  // one length: Filum's field (never taken away: «Normale» keeps the length the object has)
  if (kind === "tatami" && v && v.type === kind && typeof v.values[LENGTH_KEY] === "number") out[LENGTH_KEY] = v.values[LENGTH_KEY];
  // NOVAstitch (module q, data, Architect): and «Casuale» (decisions of rev 2348, B6), as a carving and the person's varieties do
  for (const k of RANGE_KEYS[kind]) out[k] = undefined;
  // a variety (and «Normale») takes the carving away: carving and variety are one choice
  if (kind === "tatami") out[CARVE_KEY] = undefined;
  return out;
}

/** «Casuale» on (with its ranges and seed) or off. */
export function randomPatch(kind: VarietyKind, on: boolean, lengths: [number, number] = RANDOM_LENGTHS, offsets: [number, number] = RANDOM_OFFSETS, seed?: number): Patch {
  const [lk, ok] = RANGE_KEYS[kind];
  const out: Patch = on ? { [lk]: [...lengths], [ok]: [...offsets] } : { [lk]: undefined, [ok]: undefined };
  if (on && seed !== undefined) out[SEED_KEY[kind]] = seed;
  return out;
}

export const bisatinPatch = (on: boolean): Patch => ({ [BISATIN_KEY]: on ? true : undefined });

/** The fields of module n a patch may touch on a stitch of this kind. */
export function allowed(kind: VarietyKind): Set<string> {
  return new Set([...PATTERN_KEYS[kind], ...RANGE_KEYS[kind], SEED_KEY[kind], ...(kind === "satin" ? [BISATIN_KEY] : [LENGTH_KEY, CARVE_KEY, CARVE_SIZE_KEY])]);
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The object with the patch applied and the fields recorded in nova.edited (so a fabric preset keeps them); the same object if nothing changes or it takes no variety. */
export function patchObject(o: DesignObject, patch: Patch): DesignObject {
  const kind = kindOf(o.stitch);
  if (!kind) return o;
  const ok = allowed(kind);
  const keys = Object.keys(patch).filter((k) => ok.has(k));
  const st = { ...(o.stitch as unknown as Record<string, unknown>) };
  const changed: string[] = [];
  for (const k of keys) {
    const v = patch[k];
    // NOVAstitch (module q, data, Architect): a field written null is already away (B53)
    if (same(st[k], v) || (v === undefined && !isSet(st[k]))) continue;
    if (v === undefined) delete st[k];
    else st[k] = v;
    changed.push(k);
  }
  if (!changed.length) return o;
  const had = o.nova?.edited ?? [];
  const add = changed.map((k) => `stitch.${k}`).filter((n) => !had.includes(n));
  // NOVAstitch (module q, data, Architect): another choice of variety takes the record of the preset away (SPEC §15)
  const { varietyPreset: _preset, ...nova } = (o.nova ?? {}) as NonNullable<DesignObject["nova"]> & { varietyPreset?: unknown };
  return { ...o, stitch: st as unknown as StitchParams, nova: { ...nova, edited: [...had, ...add] } };
}

export interface SetParams {
  ids: string[];
  patch: Patch;
}

/** The command's change: every listed object that takes a variety gets the patch (one undo step through runCommand). */
export function applyVariety(doc: StitchDocument, { ids, patch }: SetParams): StitchDocument {
  const want = new Set(ids);
  let touched = false;
  const objects = doc.objects.map((o) => {
    if (!want.has(o.id)) return o;
    const n = patchObject(o, patch);
    if (n !== o) touched = true;
    return n;
  });
  return touched ? { ...doc, objects } : doc;
}

/** The variety the stitch sews: «Normale», a library id, or null: values of its own, not in the library, or «Casuale», which
 *  wins in the engine over the variety the object may still hold (m's note on #504, B11). */
export function varietyInUse(st: StitchParams, kind: VarietyKind, all: Variety[] = varietyList(kind)): string | null {
  const s = st as unknown as Record<string, unknown>;
  const [lk, ok] = PATTERN_KEYS[kind];
  // a carving decides the needle points: it is the choice in use (files with `carve` open with it chosen)
  const carving = kind === "tatami" ? carvingOf(st) : null;
  if (carving) return carveId(carving);
  // NOVAstitch (module q, data, Architect): what is sewn is chance, not an entry of the list
  if (randomOn(st, kind)) return null;
  // NOVAstitch (module q, data, Architect): written null, or as an empty list, is not there (B53)
  const [lengths, offsets] = [lk, ok].map((k) => (isSet(s[k]) ? s[k] : undefined));
  if (lengths === undefined && offsets === undefined) return NORMAL_ID;
  const hit = all.find((v) => v.type === kind && same(v.values[lk], lengths) && same(v.values[ok], offsets) && (!(LENGTH_KEY in v.values) || same(v.values[LENGTH_KEY], s[LENGTH_KEY])));
  return hit ? hit.id : null;
}

/** «Casuale» is on: both ranges set, or either. */
export const randomOn = (st: StitchParams, kind: VarietyKind): boolean => RANGE_KEYS[kind].some((k) => isSet((st as unknown as Record<string, unknown>)[k]));

/** A new seed, different from the old one (1..9973, as Filum's «new seed»). */
export const nextSeed = (old: number | undefined): number => ((old ?? 1) % 9973) + 1;
