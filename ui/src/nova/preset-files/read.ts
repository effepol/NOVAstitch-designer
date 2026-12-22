// Module q (preset files): the bytes of a .nsd become its presets. What the
// file is, is said by `content` and nothing else, looked at before anything
// else in it, nova.schemaVersion included (SPEC §15). A file that is not of
// presets, or damaged, is refused with a text for the person; a preset that is
// wrong does not take the others with it. Reading never writes.

import { t } from "../core/i18n";
import { NOVA_SCHEMA } from "../format/nova";
import { DamagedFileError } from "../format/read";
import { checkPreset, usable, type CheckOptions, type Finding } from "./check";
import { contentOf } from "./notice";
import { isObj, type Data, type Preset } from "./types";
import "./texts";

export interface Entry {
  /** The preset as in the file, with the document's author, year and licence where it has none (SPEC §14). */
  preset: Preset;
  findings: Finding[];
  /** This program can use it. The others stay in the file. */
  usable: boolean;
}

export interface PresetFile {
  /** The file's name, for the texts. */
  file: string;
  /** The document as read, unknown fields included: what a change is written into. */
  doc: Data;
  /** In the file's order; an id met again is not here (the first wins). */
  entries: Entry[];
  /** Presets so wrong they have no name or id to show, and ids met again. */
  problems: string[];
  /** false: written by a newer version, or with objects in it; never written over. */
  writable: boolean;
}

/** The file is a design, or holds something this program does not know. */
export class NotPresetsError extends Error {
  constructor(
    readonly fileName: string,
    readonly content: string,
  ) {
    super(t(content === "design" ? "q.read.design" : "q.read.content", { name: fileName, content }));
    this.name = "NotPresetsError";
  }
}

/** The document of the bytes: UTF-8 and JSON, an object. */
export function parseDoc(file: string, bytes: Uint8Array): Data {
  let doc: unknown;
  try {
    doc = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (e) {
    throw new DamagedFileError(file, (e as Error).message);
  }
  if (!isObj(doc)) throw new DamagedFileError(file, "not an object");
  return doc;
}

/** The preset with the document's credits where it has none of its own (SPEC §14: a preset's replace the document's). */
export function withCredits(doc: Data, p: Preset): Preset {
  const out = { ...p };
  for (const k of ["author", "year", "license"] as const) if (out[k] === undefined && doc[k] !== undefined) Object.assign(out, { [k]: doc[k] });
  return out;
}

export function readPresets(file: string, bytes: Uint8Array, opts: CheckOptions = {}): PresetFile {
  return presetsOf(file, parseDoc(file, bytes), opts);
}

export function presetsOf(file: string, doc: Data, opts: CheckOptions = {}): PresetFile {
  const content = contentOf(doc);
  if (content !== "presets") throw new NotPresetsError(file, content);
  if (!Array.isArray(doc.presets) || !doc.presets.length) throw new DamagedFileError(file, "content is \"presets\" and there are none");
  const entries: Entry[] = [];
  const problems: string[] = [];
  doc.presets.forEach((raw: unknown, i) => {
    if (!isObj(raw) || typeof raw.id !== "string" || !raw.id || typeof raw.name !== "string" || !raw.name || typeof raw.type !== "string" || !isObj(raw.data)) {
      problems.push(t("q.read.broken", { n: i + 1 }));
      return;
    }
    if (entries.some((e) => e.preset.id === raw.id)) {
      problems.push(t("q.read.twice", { name: raw.name }));
      return;
    }
    const preset = withCredits(doc, raw as Preset);
    const findings = checkPreset(preset, opts);
    entries.push({ preset, findings, usable: usable(findings) });
  });
  const schema = isObj(doc.nova) ? doc.nova.schemaVersion : undefined;
  const newer = typeof schema === "number" && schema > NOVA_SCHEMA;
  if (newer) problems.push(t("q.read.newer"));
  const drawn = ["objects", "threads"].some((k) => Array.isArray(doc[k]) && (doc[k] as unknown[]).length > 0);
  if (drawn) problems.push(t("q.read.objects"));
  return { file, doc, entries, problems, writable: !newer && !drawn };
}
