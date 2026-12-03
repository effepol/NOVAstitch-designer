// Module c, the screen's calibration (not the fabric's, which is Filum's
// lib/calibration.ts): a line of known pixels is measured with a real ruler on
// the screen where the design is. One calibration only, also with two screens.

import { emit } from "../core/events";
import { t } from "../core/i18n";
import type { ViewAids } from "./settings";
import "./texts";

declare module "../core/events" {
  interface NovaEvents {
    /** The screen was calibrated: CSS px per mm at 1×. */
    "screen.calibrated": { pxPerMm: number };
  }
}

/** Plausible screens: from about 25 to about 1000 dots per inch. */
const MIN = 1;
const MAX = 40;

/** What is wrong with a measure: not greater than zero, or a screen that cannot be (outside 1–40 px/mm). */
export function calibrationProblem(linePx: number, measuredMm: number): "notPositive" | "implausible" | null {
  if (!(Number.isFinite(linePx) && linePx > 0 && Number.isFinite(measuredMm) && measuredMm > 0)) return "notPositive";
  const v = linePx / measuredMm;
  return v < MIN || v > MAX ? "implausible" : null;
}

/** CSS px per mm from a line of `linePx` CSS px measured `measuredMm` mm; throws on a value that cannot be. */
export function pxPerMmFrom(linePx: number, measuredMm: number): number {
  const problem = calibrationProblem(linePx, measuredMm);
  if (problem === "notPositive") throw new Error("module c: the line and the measure must be greater than zero");
  const v = linePx / measuredMm;
  if (problem === "implausible") throw new Error(`module c: ${v.toFixed(3)} px/mm is not a screen`);
  return v;
}

/** The window's line under the measure typed as `text` (not empty): the result, or what is wrong. */
export function calibrationMessage(linePx: number, text: string): string {
  const mm = Number(text.trim().replace(",", "."));
  const problem = calibrationProblem(linePx, mm);
  if (problem === "notPositive") return t("c.calibrate.invalid");
  if (problem === "implausible") return t("c.calibrate.implausible");
  return t("c.calibrate.result", { px: (linePx / mm).toFixed(3) });
}

/** Saves the calibration (screen.pxPerMm) and says so (screen.calibrated). */
export async function calibrateScreen(aids: Pick<ViewAids, "set">, linePx: number, measuredMm: number): Promise<number> {
  const pxPerMm = pxPerMmFrom(linePx, measuredMm);
  await aids.set("screen.pxPerMm", pxPerMm);
  emit("screen.calibrated", { pxPerMm });
  return pxPerMm;
}
