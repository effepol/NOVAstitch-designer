// Writing a project (module a): the bytes of a .nsd. Readable JSON, indented,
// UTF-8, no compression and no encoding of any kind. The same document always
// gives the same bytes, and a .nsd read and written again is identical byte
// for byte. Unknown fields are written back as they were read.

import type { StitchDocument } from "../../types";
import { APP, NOVA_SCHEMA, novaDefaults } from "./nova";
import { tidyStringify } from "./numbers";

/**
 * The document as it is written: nova.app names the writer; a design without
 * a complete nova block (a new one) gets the defaults; patch groups with no
 * object left, and «Dividi e dirigi» groups with no piece left, are dropped.
 * An optimization with none of its objects left is dropped too (module r).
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
  return { ...version, ...doc, threads: Array.isArray(doc.threads) ? doc.threads : [], nova: out };
}

/** The text of the .nsd. */
export function nsdText(doc: StitchDocument): string {
  // numbers with at most 6 decimals (a.22)
  return `${tidyStringify(forSaving(doc), 2)}\n`;
}

/** The bytes of the .nsd (UTF-8, no byte order mark). */
export function nsdBytes(doc: StitchDocument): Uint8Array {
  return new TextEncoder().encode(nsdText(doc));
}
