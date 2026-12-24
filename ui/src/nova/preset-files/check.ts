// Module q (preset files): is a preset right, and can this program use it?
// The rules are those of the standard's schema (Preset, HoopPresetData,
// VarietyPresetData), written here because the schema is not in the program;
// check.test.ts holds the two together. On top, this program's own limits
// (code "limit"), narrower than the standard's.

import type { MachineSettingEntry } from "../core/machineSettings";
import { CARVE_SIZE, CARVINGS } from "../varieties/varieties";
import { isKnownType, isObj, type Data, type Preset } from "./types";

export type Code =
  // the preset cannot be used
  | "missing" | "wrong" | "aboveZero" | "limit" | "together" | "empty" | "type"
  // it can, and the person should know
  | "leftOut" | "radius" | "outer";

export interface Finding {
  level: "error" | "warning";
  code: Code;
  /** The field it is about, as in the file ("data." left out). */
  field: string;
  /** Numbers for the text: the limits, the radius used. */
  min?: number;
  max?: number;
  /** "together": the other field. */
  other?: string;
}

/** What a variety may hold here (the lengths in mm, the shifts as a share of the length). */
export const VARIETY_LIMITS = { length: [0.1, 50], offset: [0, 1], rows: 64 } as const;

/** The optimizer's fields as the program registers them (machineSettings()): never copied here. */
export type OptimizerField = Pick<MachineSettingEntry, "key" | "kind"> & { min?: number; max?: number; options?: { value: string }[] };

export interface CheckOptions {
  /** Needed for the "optimizer" presets: machineSettings(), read at the moment of the check. */
  optimizer?: readonly OptimizerField[];
}

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const text = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const err = (code: Code, field: string, more: Partial<Finding> = {}): Finding => ({ level: "error", code, field, ...more });
const warn = (code: Code, field: string, more: Partial<Finding> = {}): Finding => ({ level: "warning", code, field, ...more });
const between = (field: string, v: number, [min, max]: readonly [number, number]): Finding[] => (v < min || v > max ? [err("limit", field, { min, max })] : []);

const NAMESPACED = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;
/** The standard's types this module does not read. */
const OTHER_TYPES = ["stitch", "fabric"];

function checkEnvelope(p: Data): Finding[] {
  const out: Finding[] = [];
  const need = (k: string, ok: (v: unknown) => boolean) => {
    if (p[k] === undefined || p[k] === "") out.push(err("missing", k));
    else if (!ok(p[k])) out.push(err("wrong", k));
  };
  const may = (k: string, ok: (v: unknown) => boolean) => {
    if (p[k] !== undefined && !ok(p[k])) out.push(err("wrong", k));
  };
  need("type", (v) => isKnownType(v) || OTHER_TYPES.includes(v as string) || (typeof v === "string" && NAMESPACED.test(v)));
  need("id", text);
  need("rev", (v) => Number.isInteger(v) && (v as number) >= 0);
  need("name", text);
  need("data", isObj);
  // a family not known is no family, never an error; what is not a text is wrong
  may("family", text);
  may("names", (v) => isObj(v) && Object.values(v).every(text));
  may("description", (v) => typeof v === "string");
  may("origin", (v) => typeof v === "string");
  may("author", text);
  may("year", (v) => Number.isInteger(v) && (v as number) >= 1000 && (v as number) <= 9999);
  may("license", (v) => isObj(v) && ["spdx", "text", "url"].every((k) => v[k] === undefined || text(v[k])) && (v.spdx !== undefined || v.text !== undefined));
  return out;
}

// ---- hoops

const HOOP_FIELDS = ["name", "width", "height", "shape", "cornerRadius", "outer", "kind", "brand", "code"];

/** The largest radius a hoop can have: half its shorter side. */
export const maxRadius = (d: Data): number => Math.min(d.width as number, d.height as number) / 2;

function checkHoop(d: Data): Finding[] {
  const out: Finding[] = [];
  const size = (field: string, v: unknown) => {
    if (v === undefined) out.push(err("missing", field));
    else if (!num(v)) out.push(err("wrong", field));
    else if (v <= 0) out.push(err("aboveZero", field));
    else return true;
    return false;
  };
  if (d.name === undefined) out.push(err("missing", "name"));
  else if (typeof d.name !== "string") out.push(err("wrong", "name"));
  const [w, h] = [size("width", d.width), size("height", d.height)];
  if (d.shape !== undefined && d.shape !== "rect" && d.shape !== "oval") out.push(err("wrong", "shape"));
  if (d.kind !== undefined && d.kind !== "flat" && d.kind !== "cap") out.push(err("wrong", "kind"));
  for (const k of ["brand", "code"]) if (d[k] !== undefined && !text(d[k])) out.push(err("wrong", k));
  const r = d.cornerRadius;
  if (r !== undefined && (!num(r) || r < 0)) out.push(err("wrong", "cornerRadius"));
  else if (r !== undefined && w && h && d.shape !== "oval" && (r as number) > maxRadius(d)) out.push(warn("radius", "cornerRadius", { max: maxRadius(d) }));
  const o = d.outer;
  if (o !== undefined) {
    if (!isObj(o)) out.push(err("wrong", "outer"));
    else {
      const [ow, oh] = [size("outer.width", o.width), size("outer.height", o.height)];
      if (w && h && ow && oh && ((o.width as number) < (d.width as number) || (o.height as number) < (d.height as number))) out.push(warn("outer", "outer"));
    }
  }
  return out;
}

// ---- varieties

interface Group {
  lengths: string;
  offsets: string;
  lengthRange: string;
  offsetRange: string;
}
/** The fields of the needle points' pattern, by the stitch they are of (SPEC §15, «Varieties»). */
export const VARIETY_FIELDS: Record<"fill" | "satin", Group> = {
  fill: { lengths: "lengthPattern", offsets: "offsetPattern", lengthRange: "lengthRange", offsetRange: "offsetRange" },
  satin: { lengths: "splitLengthPattern", offsets: "splitOffsetPattern", lengthRange: "splitLengthRange", offsetRange: "splitOffsetRange" },
};

const varietyFields = (type: "fill" | "satin") => ["type", ...Object.values(VARIETY_FIELDS[type]), ...(type === "fill" ? ["maxStitchLength", "carve", "carveSize"] : [])];

function checkVariety(d: Data): Finding[] {
  if (d.type === undefined) return [err("missing", "type")];
  if (d.type !== "fill" && d.type !== "satin") return [err("wrong", "type")];
  const out: Finding[] = [];
  const g = VARIETY_FIELDS[d.type];
  const has = (k: string) => d[k] !== undefined;
  const list = (field: string, limits: readonly [number, number]) => {
    const v = d[field];
    if (v === undefined) return;
    if (!Array.isArray(v) || !v.every(num)) out.push(err("wrong", field));
    else if (!v.length) out.push(err("empty", field));
    else if (v.length > VARIETY_LIMITS.rows) out.push(err("limit", field, { min: 1, max: VARIETY_LIMITS.rows }));
    else out.push(...v.flatMap((n) => between(field, n, limits)).slice(0, 1));
  };
  const range = (field: string, limits: readonly [number, number]) => {
    const v = d[field];
    if (v === undefined) return;
    if (!Array.isArray(v) || v.length !== 2 || !v.every(num)) out.push(err("wrong", field));
    else if (v[0] > v[1]) out.push(err("limit", field, { min: v[1], max: limits[1] }));
    else out.push(...[...between(field, v[0], limits), ...between(field, v[1], limits)].slice(0, 1));
  };
  list(g.lengths, VARIETY_LIMITS.length);
  list(g.offsets, VARIETY_LIMITS.offset);
  range(g.lengthRange, VARIETY_LIMITS.length);
  range(g.offsetRange, VARIETY_LIMITS.offset);
  const pair = (a: string, b: string) => {
    if (has(a) && has(b)) out.push(err("together", a, { other: b }));
  };
  pair(g.lengths, g.lengthRange);
  pair(g.offsets, g.offsetRange);
  if (d.type === "fill") {
    if (has("maxStitchLength")) out.push(...(num(d.maxStitchLength) ? between("maxStitchLength", d.maxStitchLength, VARIETY_LIMITS.length) : [err("wrong", "maxStitchLength")]));
    pair("maxStitchLength", g.lengths);
    pair("maxStitchLength", g.lengthRange);
    if (has("carve")) {
      if (!(CARVINGS as readonly unknown[]).includes(d.carve)) out.push(err("wrong", "carve"));
      for (const k of Object.values(g)) pair("carve", k);
    }
    if (has("carveSize")) {
      if (!num(d.carveSize)) out.push(err("wrong", "carveSize"));
      else if (!has("carve")) out.push(err("missing", "carve"));
      else out.push(...between("carveSize", d.carveSize, [CARVE_SIZE.min, CARVE_SIZE.max]));
    }
  }
  if (!Object.values(g).some(has) && !(d.type === "fill" && has("carve")) && !out.length) out.push(err("empty", "data"));
  return out;
}

// ---- thread charts

const CHART_FIELDS = ["brand", "series", "threads"];
const COLOUR = /^#[0-9a-f]{6}$/i;
const lab = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every(num);

function checkChart(d: Data): Finding[] {
  const out: Finding[] = [];
  if (d.brand === undefined) out.push(err("missing", "brand"));
  else if (!text(d.brand)) out.push(err("wrong", "brand"));
  if (d.series !== undefined && !text(d.series)) out.push(err("wrong", "series"));
  const list = d.threads;
  if (list === undefined) out.push(err("missing", "threads"));
  else if (!Array.isArray(list)) out.push(err("wrong", "threads"));
  else if (!list.length) out.push(err("empty", "threads"));
  else if (!list.every((x) => isObj(x) && text(x.name) && typeof x.color === "string" && COLOUR.test(x.color) && (x.code === undefined || text(x.code)) && (x.lab === undefined || lab(x.lab)))) out.push(err("wrong", "threads"));
  return out;
}

// ---- the optimizer

/** The value of a field of nova.optimizer, "thresholds.<name>" included. */
const optimizerValue = (d: Data, key: string): unknown => {
  if (!key.startsWith("thresholds.")) return Object.hasOwn(d, key) ? d[key] : undefined;
  const th = d.thresholds;
  return isObj(th) && Object.hasOwn(th, key.slice(11)) ? th[key.slice(11)] : undefined;
};

function checkOptimizer(d: Data, fields: readonly OptimizerField[]): Finding[] {
  const out: Finding[] = [];
  if (d.thresholds !== undefined && !isObj(d.thresholds)) out.push(err("wrong", "thresholds"));
  let known = 0;
  for (const f of fields) {
    const v = optimizerValue(d, f.key);
    if (v === undefined) continue;
    known++;
    if (f.kind === "boolean" ? typeof v !== "boolean" : f.kind === "number" ? !num(v) : !f.options?.some((o) => o.value === v)) out.push(err("wrong", f.key));
    else if (f.kind === "number") out.push(...between(f.key, v as number, [f.min ?? -Infinity, f.max ?? Infinity]));
  }
  if (!known && !out.length) out.push(err("empty", "data"));
  return out;
}

// ---- the fields this program does not know

/** The preset's data with only what this program knows, and the names of what is left out (SPEC §15). */
export function knownData(p: Preset, opts: CheckOptions = {}): { data: Data; leftOut: string[] } {
  if (p.type === "optimizer") {
    const data: Data = {};
    const keys = new Set((opts.optimizer ?? []).map((f) => f.key as string));
    const leftOut: string[] = [];
    for (const [k, v] of Object.entries(p.data)) {
      if (k === "thresholds" && isObj(v)) {
        const th = Object.entries(v).filter(([n]) => keys.has(`thresholds.${n}`));
        leftOut.push(...Object.keys(v).filter((n) => !keys.has(`thresholds.${n}`)).map((n) => `thresholds.${n}`));
        if (th.length) data.thresholds = Object.fromEntries(th);
      } else if (keys.has(k)) data[k] = v;
      else leftOut.push(k);
    }
    return { data, leftOut };
  }
  const fields = p.type === "hoop" ? HOOP_FIELDS : p.type === "threadChart" ? CHART_FIELDS : p.type === "variety" ? varietyFields(p.data.type === "satin" ? "satin" : "fill") : [];
  const entries = Object.entries(p.data);
  const data = Object.fromEntries(entries.filter(([k]) => fields.includes(k)));
  if (p.type === "hoop") {
    // a larger radius is read as the largest (SPEC §15); an oval has none
    if (data.shape === "oval") delete data.cornerRadius;
    else if (num(data.cornerRadius) && data.cornerRadius > maxRadius(data)) data.cornerRadius = maxRadius(data);
  }
  return { data, leftOut: entries.map(([k]) => k).filter((k) => !fields.includes(k)) };
}

/** Everything to say about a preset; no error: this program can use it. A type it does not read is one error, "type". */
export function checkPreset(p: unknown, opts: CheckOptions = {}): Finding[] {
  if (!isObj(p)) return [err("wrong", "preset")];
  const out = checkEnvelope(p);
  if (out.length) return out;
  const preset = p as Preset;
  if (!isKnownType(preset.type)) return [err("type", "type")];
  if (preset.type === "hoop") out.push(...checkHoop(preset.data));
  else if (preset.type === "variety") out.push(...checkVariety(preset.data));
  else if (preset.type === "threadChart") out.push(...checkChart(preset.data));
  else out.push(...checkOptimizer(preset.data, opts.optimizer ?? []));
  if (preset.type === "variety" && out.some((f) => f.field === "type")) return out;
  return [...out, ...knownData(preset, opts).leftOut.map((k) => warn("leftOut", k))];
}

export const usable = (findings: readonly Finding[]): boolean => !findings.some((f) => f.level === "error");
