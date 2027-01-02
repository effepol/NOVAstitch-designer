// Module q's texts: t("q.<key>"), from it.json and en.json in this folder; and
// what the check found, in words.

import { addCatalog, t } from "../core/i18n";
import it from "./it.json";
import en from "./en.json";
import type { Finding } from "./check";

addCatalog(it, en);

/** A field's name for people; one with no name of its own as it is in the file. */
export function fieldName(field: string): string {
  const k = `q.field.${field}`;
  const s = t(k);
  return s === k ? field : s;
}

const n = (v: number | undefined) => (v === undefined || !Number.isFinite(v) ? "" : String(Math.round(v * 1000) / 1000).replace(".", t("q.decimal")));

export function findingText(f: Finding): string {
  return t(`q.check.${f.code}`, { field: fieldName(f.field), other: f.other ? fieldName(f.other) : "", min: n(f.min), max: n(f.max) });
}
