// Module q (preset files): when two presets are the same one, and what a
// preset read from a file is beside those the program already has (SPEC §15,
// «Identity»). The standard compares the SHA-256 of the canonical data; here
// the canonical text itself, which gives the same answer.

import { tidyNumber } from "../format/numbers";
import { isObj, type Data, type Preset } from "./types";

/** Canonical JSON: keys in order, numbers as the program writes them. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (isObj(v))
    return `{${Object.keys(v)
      .filter((k) => v[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`)
      .join(",")}}`;
  return JSON.stringify(typeof v === "number" ? tidyNumber(v) : v);
}

const HOOP_DEFAULTS: Data = { shape: "rect", cornerRadius: 0, kind: "flat" };

/** What a preset does, as text: equal for two presets that do the same thing. A hoop's name and defaults do not count. */
export function contentKey(p: Pick<Preset, "type" | "data">): string {
  const data = p.type === "hoop" ? Object.fromEntries(Object.entries(p.data).filter(([k, v]) => k !== "name" && HOOP_DEFAULTS[k] !== v)) : p.data;
  return `${p.type}:${canonical(data)}`;
}

const plain = (s: string) => s.normalize("NFC").trim().toLocaleLowerCase("en");
const namesOf = (p: Preset) => [p.name, ...Object.values(p.names ?? {})].map(plain);

/** The same list in the program: the same type, and for varieties the same stitch (a tatami's and a satin's are two lists). */
const sameList = (a: Preset, b: Preset) => a.type === b.type && (a.type !== "variety" || a.data.type === b.data.type);

/** A name in common, in any language, capitals and outer spaces apart, in the same list. */
export const sameName = (a: Preset, b: Preset): boolean => sameList(a, b) && namesOf(a).some((n) => namesOf(b).includes(n));

export type Match =
  /** Nothing like it: it can be added. */
  | { kind: "new" }
  /** The very same preset is there. */
  | { kind: "same"; found: Preset }
  /** One of the person's in another version: update or keep. */
  | { kind: "version"; found: Preset }
  /** It does the same as one there, under another name. */
  | { kind: "copy"; found: Preset }
  /** The id of a base preset with other values: only as one's own, with a new id and name. */
  | { kind: "base"; found: Preset }
  /** The name of a base preset: only under another name. */
  | { kind: "baseName"; found: Preset }
  /** The name of one of the person's: another name, or overwrite. */
  | { kind: "name"; found: Preset };

/** What `p` is beside the program's base presets and the person's. */
export function compare(p: Preset, base: readonly Preset[], own: readonly Preset[]): Match {
  const key = contentKey(p);
  const byId = (xs: readonly Preset[]) => xs.find((x) => x.id === p.id);
  const b = byId(base);
  if (b) return { kind: contentKey(b) === key ? "same" : "base", found: b };
  const o = byId(own);
  if (o) return { kind: contentKey(o) === key ? "same" : "version", found: o };
  const same = [...base, ...own].find((x) => contentKey(x) === key);
  if (same) return { kind: "copy", found: same };
  const bn = base.find((x) => sameName(x, p));
  if (bn) return { kind: "baseName", found: bn };
  const on = own.find((x) => sameName(x, p));
  return on ? { kind: "name", found: on } : { kind: "new" };
}

/** A new id for a person's preset (a UUID, version 4). */
export function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** A copy that is the person's own: a new id and name, `origin` the preset it came from. The other languages' names go: they are the old name. */
export function copyOf(p: Preset, name: string, id = newId()): Preset {
  const { names: _names, ...rest } = structuredClone(p);
  const data = p.type === "hoop" ? { ...rest.data, name } : rest.data;
  return { ...rest, id, rev: 1, name, origin: p.id, data };
}
