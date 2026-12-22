// The Varietà Creator's texts: t("q.v.<key>").

import { addCatalog, t } from "../core/i18n";
import type { Finding } from "../preset-files/check";
import { findingText } from "../preset-files/texts";
import type { Warning } from "./model";
import it from "./it.json";
import en from "./en.json";

addCatalog(it, en);

export const warningText = (w: Warning): string =>
  w.code === "groove"
    ? w.rows === Infinity
      ? t("q.v.warn.grooveAll")
      : t("q.v.warn.groove", { rows: w.rows })
    : t(`q.v.warn.${w.code}`, { mm: String(w.mm).replace(".", t("q.decimal")) });

/** «Values: empty» here has a clearer name: neither lengths nor shifts of its own. */
export const varietyFinding = (f: Finding): string => (f.code === "empty" && f.field === "data" ? t("q.v.nothing") : findingText(f));
