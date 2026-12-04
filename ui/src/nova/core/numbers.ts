// NOVAstitch (correzioni della build 0.3.0-3, 04/12): numbers in the interface with the language's
// decimal separator — «3,00 mm» in Italian, «3.00 mm» in English as in Filum 0.2.1 (toFixed).
import { getLanguage } from "./i18n";

/** `v` with `digits` decimals and the current language's separator (no grouping, as toFixed). */
export function decimal(v: number, digits = 2): string {
  return v.toLocaleString(getLanguage(), { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });
}
