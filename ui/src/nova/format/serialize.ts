// Writing a project (module a): the bytes of a .nsd. Readable JSON, indented,
// UTF-8, no compression and no encoding of any kind. The same document always
// gives the same bytes, and a .nsd read and written again is identical byte
// for byte. Unknown fields are written back as they were read.

import type { StitchDocument } from "../../types";
import { APP, NOVA_SCHEMA, novaDefaults } from "./nova";
import { tidyStringify } from "./numbers";
import { withPresetCopies } from "../preset-files/copies";
import { ABSENT_ON_OPEN, type AbsentField } from "../../lib/docCheck"; // NOVAstitch (module m, B14)

/**
 * The document as it is written: nova.app names the writer; a design without
 * a complete nova block (a new one) gets the defaults; patch groups with no
 * object left, and «Dividi e dirigi» groups with no piece left, are dropped.
 * An optimization with none of its objects left is dropped too (module r), and
 * order constraints naming objects or groups no longer there lose those entries.
 * A block from a newer version is left as it is. Version 1 and an empty threads
 * list are added when the design lacks them (SPEC §5 of the NSD standard).
 */
export function forSaving(doc: StitchDocument): StitchDocument {
  const own = doc.nova;
  const nova = own && own.schemaVersion > NOVA_SCHEMA ? own : { ...novaDefaults(), ...own };
  const out = { ...nova, app: { name: APP.name, version: APP.version } };
  if (Array.isArray(nova.patchGroups)) {
    // a register, not a link (contract, section 2): a group whose objects are all gone is removed on saving
    const ids = new Set(doc.objects.map((o) => o.id));
    const live = nova.patchGroups.filter((g) => !Array.isArray(g?.cells) || g.cells.some((c) => Array.isArray(c?.objectIds) && c.objectIds.some((id) => ids.has(id))));
    if (live.length !== nova.patchGroups.length) out.patchGroups = live;
  }
  if (Array.isArray(nova.splitGroups)) {
    // module m: a «Dividi e dirigi» group whose pieces are all gone is removed on saving
    const ids = new Set(doc.objects.map((o) => o.id));
    const live = nova.splitGroups.filter((g) => !Array.isArray(g?.pieceIds) || g.pieceIds.some((id) => ids.has(id)));
    if (live.length !== nova.splitGroups.length) out.splitGroups = live;
  }
  const optimizations = (nova as { optimizations?: { objectIds?: unknown }[] }).optimizations;
  if (Array.isArray(optimizations)) {
    // module r (contract rev 1911): an optimization none of whose objects is left is removed on saving
    const ids = new Set(doc.objects.map((o) => o.id));
    const live = optimizations.filter((o) => !Array.isArray(o?.objectIds) || o.objectIds.some((id) => ids.has(id)));
    if (live.length !== optimizations.length) Object.assign(out, { optimizations: live });
  }
  // SPEC §5: version (1), threads, objects and nova always there; present ones keep their place and value
  const version = doc.version === undefined ? { version: 1 } : {};
  const objects = withoutEmptyNames(withLiveOrder(doc.objects));
  return { ...version, ...doc, threads: Array.isArray(doc.threads) ? doc.threads : [], ...(objects === doc.objects ? {} : { objects }), nova: out };
}

// NOVAstitch (module m, B11): an object with no name in the file has an empty one in the design (lib/docCheck.ts);
// it is written without, as it came (SPEC: name is «may»). NOVAstitch (module m, B14, rev 2385): the same for
// visible and locked absent in the file, while they keep the value they were read with (visible, not locked);
// changed by the person, they are written. Objects with nothing to leave out are the same objects.
const DEFAULT: Record<AbsentField, unknown> = { visible: true, locked: false };
const leftOut = (o: object): string[] => {
  const absent = (o as { [ABSENT_ON_OPEN]?: AbsentField[] })[ABSENT_ON_OPEN] ?? [];
  const r = o as Record<string, unknown>;
  return [...(r.name === "" ? ["name"] : []), ...absent.filter((k) => r[k] === DEFAULT[k])];
};
function withoutEmptyNames<T>(objects: T[]): T[] {
  if (!Array.isArray(objects) || !objects.some((o) => leftOut(o as object).length)) return objects;
  return objects.map((o) => {
    const out = leftOut(o as object);
    if (!out.length) return o;
    const rest = { ...(o as Record<string, unknown>) };
    for (const k of out) delete rest[k];
    return rest as T;
  });
}

type Order = { before?: unknown; after?: unknown; [k: string]: unknown };

/**
 * The user's order constraints (contract rev 1904), an object's nova.order: entries (an object's id,
 * or «group:<value>», a group or a lettering's text.group) no longer in the design are removed, a list left empty goes, and an order left
 * with nothing goes. Objects with nothing to remove are the same objects, so the bytes do not change.
 */
function withLiveOrder<T extends { id: string }>(objects: T[]): T[] {
  if (!Array.isArray(objects)) return objects;
  const ids = new Set(objects.map((o) => o.id));
  // a group is an object's group, or the text.group of a lettering's letters (kept when it is made again)
  const groups = new Set(objects.flatMap((o) => [(o as { group?: unknown }).group, (o as { text?: { group?: unknown } }).text?.group]).filter((g): g is string => typeof g === "string"));
  const live = (e: unknown) => typeof e !== "string" || (e.startsWith("group:") ? groups.has(e.slice(6)) : ids.has(e));
  let changed = false;
  const out = objects.map((o) => {
    const nova = (o as { nova?: { order?: Order } }).nova;
    const order = nova?.order;
    if (!order || typeof order !== "object") return o;
    const next: Order = { ...order };
    let touched = false;
    for (const key of ["before", "after"] as const) {
      const list = order[key];
      if (!Array.isArray(list)) continue;
      const kept = list.filter(live);
      if (kept.length === list.length) continue;
      touched = true;
      if (kept.length) next[key] = kept;
      else delete next[key];
    }
    if (!touched) return o;
    changed = true;
    const { order: _gone, ...rest } = nova;
    return { ...o, nova: Object.keys(next).length ? { ...nova, order: next } : rest };
  });
  return changed ? out : objects;
}

/** The text of the .nsd. */
export function nsdText(doc: StitchDocument): string {
  // numbers with at most 6 decimals (a.22)
  // NOVAstitch (module q, data, Architect): copies of the person's presets the design refers to (SPEC §15); a newer version's block is left as it is
  const newer = (doc.nova?.schemaVersion ?? 0) > NOVA_SCHEMA;
  return `${tidyStringify(forSaving(newer ? doc : withPresetCopies(doc)), 2)}\n`;
}

/** The bytes of the .nsd (UTF-8, no byte order mark). */
export function nsdBytes(doc: StitchDocument): Uint8Array {
  return new TextEncoder().encode(nsdText(doc));
}
