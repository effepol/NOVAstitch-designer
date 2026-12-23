// Module q, installing presets by opening their file: what each preset of the
// files is beside those the program has, what can be done with it, and what is
// written once the person has said yes. No window here.

import { t } from "../core/i18n";
import { DamagedFileError } from "../format/read";
import type { Change, PresetFolder } from "../preset-files/folder";
import type { CheckOptions } from "../preset-files/check";
import { compare, contentKey, copyOf, sameName } from "../preset-files/identity";
import { contentOf } from "../preset-files/notice";
import { parseDoc, presetsOf } from "../preset-files/read";
import { findingText } from "../preset-files/texts";
import type { Data, Preset } from "../preset-files/types";
import "./texts";

export interface OpenedBytes {
  name: string;
  bytes: Uint8Array;
}

/** The types something in the program uses, and what to say of one: its size, its stitch, its colours. */
const DETAIL: Record<string, (d: Data) => string> = {
  hoop: (d) => `${size(d.width)} × ${size(d.height)} mm`,
  variety: (d) => t(`q.i.variety.${d.type === "satin" ? "satin" : "fill"}`),
  threadChart: (d) => t("q.i.threadChart", { n: (d.threads as unknown[]).length }),
};
const size = (v: unknown) => String(Math.round((v as number) * 100) / 100).replace(".", t("q.decimal"));
export const detailOf = (p: Preset): string => DETAIL[p.type]?.(p.data) ?? "";

export type Kind =
  /** Not there: it is put in. */
  | "new"
  /** There already, the same: nothing to do. */
  | "same"
  /** One of the person's in another version: update, or keep one's own. */
  | "version"
  /** The same values as one there under another name. */
  | "copy"
  /** A base preset with other values: only as one's own, with another name. */
  | "base"
  /** It cannot be used; `why` says it. */
  | "no";

export interface Row {
  key: number;
  file: string;
  kind: Kind;
  preset: Preset;
  /** The one of the program it was compared with. */
  found?: Preset;
  why?: string;
  /** What the person chose: put it in, the name, and to take the place of the one of theirs with that name. */
  on: boolean;
  name: string;
  replace: boolean;
}

export interface Plan {
  rows: Row[];
  /** Files damaged, presets damaged: said, the rest goes on. */
  problems: string[];
}

export interface Has {
  base: readonly Preset[];
  own: readonly Preset[];
}

const NOT_SEEN = /"content"\s*:\s*"presets"/;
/** A file of presets, whole or damaged: a design never says that of itself. Designs are not parsed twice for it. */
export function isPresetBytes(f: OpenedBytes): boolean {
  if (!/\.nsd$/i.test(f.name)) return false;
  const text = new TextDecoder().decode(f.bytes);
  if (!NOT_SEEN.test(text)) return false;
  try {
    return contentOf(JSON.parse(text)) === "presets";
  } catch {
    // damaged: what it says before anything else
    return NOT_SEEN.test(text.slice(0, 2000));
  }
}

export function planInstall(files: readonly OpenedBytes[], has: Has, opts: CheckOptions = {}): Plan {
  const rows: Row[] = [];
  const problems: string[] = [];
  for (const f of files) {
    let read;
    try {
      read = presetsOf(f.name, parseDoc(f.name, f.bytes), opts);
    } catch (e) {
      problems.push((e as Error).message);
      if (!(e instanceof DamagedFileError)) console.error("nova: preset file", e);
      continue;
    }
    problems.push(...read.problems.map((p) => `${f.name}: ${p}`));
    for (const e of read.entries) {
      const p = e.preset;
      // the same one in two files opened together: once
      const twin = rows.find((r) => r.preset.id === p.id);
      if (twin && e.usable && twin.kind !== "no" && contentKey(twin.preset) === contentKey(p)) continue;
      rows.push({ key: rows.length, file: f.name, preset: p, name: p.name, replace: false, ...(twin ? { kind: "no" as const, on: false, why: t("q.i.twice") } : kindOf(p, e.usable, e.findings.filter((x) => x.level === "error").map(findingText), has)) });
    }
  }
  return { rows, problems };
}

function kindOf(p: Preset, usable: boolean, errors: string[], { base, own }: Has): Pick<Row, "kind" | "found" | "why" | "on"> & { name?: string } {
  if (!usable) return { kind: "no", on: false, why: errors.join(" · ") };
  if (!DETAIL[p.type]) return { kind: "no", on: false, why: t("q.i.unused") };
  const m = compare(p, base, own);
  if (m.kind === "same" || (m.kind === "copy" && sameName(m.found, p))) return { kind: "same", on: false, found: m.found };
  if (m.kind === "copy") return { kind: "copy", on: false, found: m.found, name: freeName(p, base, own) };
  if (m.kind === "version") return { kind: "version", on: p.rev >= m.found.rev, found: m.found };
  if (m.kind === "base") {
    const mine = own.find((x) => contentKey(x) === contentKey(p));
    return mine ? { kind: "same", on: false, found: mine } : { kind: "base", on: true, found: m.found, name: freeName(p, base, own) };
  }
  return { kind: "new", on: true, name: freeName(p, base, own) };
}

/** The preset under a name; another name takes away the names in the other languages, which are the old one. */
function named(p: Preset, name: string): Preset {
  if (name === p.name) return p;
  const { names: _old, ...rest } = p;
  return { ...rest, name, data: p.type === "hoop" ? { ...p.data, name } : p.data } as Preset;
}

/** Its own name, or the first «(copy)» nobody has. */
function freeName(p: Preset, ...taken: (readonly Preset[])[]): string {
  const free = (name: string) => !taken.flat().some((x) => sameName(x, named(p, name)));
  if (free(p.name)) return p.name;
  const copy = t("q.c.copyName", { name: p.name });
  for (let i = 1; ; i++) {
    const name = i === 1 ? copy : `${copy} ${i}`;
    if (free(name)) return name;
  }
}

/** What a row would write. */
export function resultOf(r: Row): Preset {
  const name = r.name.trim();
  if (r.replace) return r.preset;
  return r.kind === "base" ? copyOf(r.preset, name, r.preset.id) : named(r.preset, name);
}

/** The person's own preset whose name this one has as it comes from the file: it can take its place. */
export const replaceable = (r: Row, { base, own }: Has): Preset | undefined =>
  (r.kind === "new" || r.kind === "copy") && !base.some((b) => sameName(b, r.preset)) ? own.find((x) => x.id !== r.preset.id && sameName(x, r.preset)) : undefined;

/** Why a chosen row cannot be put in as it is, a text; null: it can. */
export function wrongName(r: Row, rows: readonly Row[], { base, own }: Has): string | null {
  if (!r.on) return null;
  if (!r.name.trim()) return t("q.i.name.none");
  const p = resultOf(r);
  if (base.some((b) => sameName(b, p))) return t("q.save.baseName", { name: p.name });
  // those another row takes the place of are gone by then
  const gone = new Set(rows.filter((x) => x.on).map((x) => (x.replace ? replaceable(x, { base, own })?.id : x.preset.id)));
  if (own.some((x) => !gone.has(x.id) && sameName(x, p))) return t("q.save.name", { name: p.name });
  if (rows.some((x) => x.on && x !== r && sameName(resultOf(x), p))) return t("q.i.name.two", { name: p.name });
  return null;
}

/** What the folder has to do for the rows chosen. A base preset's copy gets an id of its own. */
export function changesOf(rows: readonly Row[], has: Has): Change[] {
  return rows
    .filter((r) => r.on)
    .map((r) => {
      const over = r.replace ? replaceable(r, has) : undefined;
      const preset = r.kind === "base" ? copyOf(r.preset, r.name.trim()) : resultOf(r);
      return over ? { preset, instead: over.id } : { preset };
    });
}

export const install = (folder: PresetFolder, rows: readonly Row[], has: Has) => folder.installAll(changesOf(rows, has));
