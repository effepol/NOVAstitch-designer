// NOVAstitch (correzioni della build 0.3.0-3, 04/12): numbers in the interface with the language's
// decimal separator — «3,00 mm» in Italian, «3.00 mm» in English as in Filum 0.2.1 (toFixed).
import { getLanguage } from "./i18n";

/** `v` with `digits` decimals and the current language's separator (no grouping, as toFixed). */
export function decimal(v: number, digits = 2): string {
  return v.toLocaleString(getLanguage(), { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false });
}

/**
 * A point in millimetres as Filum writes it («12.5, 3.0 mm»); where the decimal separator is the
 * comma, the two numbers are parted by «;» («12,5; 3,0 mm»).
 */
export function pointText(p: readonly [number, number], digits = 1): string {
  const [x, y] = [decimal(p[0], digits), decimal(p[1], digits)];
  return `${x}${decimal(0.5, 1).includes(",") ? ";" : ","} ${y} mm`;
}
