// Module q (preset files): presets become the text of a .nsd (SPEC §15):
// content "presets", threads and objects empty, a name that says it holds
// presets (all an older program shows).

import { t } from "../core/i18n";
import { APP, NOVA_SCHEMA } from "../format/nova";
import { tidyStringify } from "../format/numbers";
import { isObj, type Data, type Preset } from "./types";
import "./texts";

/** A new document that holds these presets. */
export function presetDoc(presets: Preset[]): Data {
  return {
    version: 1,
    content: "presets",
    name: t("q.write.name", { names: presets.map((p) => p.name).join(", ") }),
    threads: [],
    objects: [],
    presets,
    nova: { schemaVersion: NOVA_SCHEMA, app: { ...APP } },
  };
}

/** A document read before with other presets in it: all the rest stays, nova.app says who wrote it last. */
export function withPresets(doc: Data, presets: unknown[]): Data {
  return { ...doc, presets, nova: { ...(isObj(doc.nova) ? doc.nova : {}), schemaVersion: NOVA_SCHEMA, app: { ...APP } } };
}

/** The bytes of the .nsd: numbers with at most 6 decimals, as every .nsd (a.22). */
export const docBytes = (doc: Data): Uint8Array => new TextEncoder().encode(`${tidyStringify(doc, 2)}\n`);
