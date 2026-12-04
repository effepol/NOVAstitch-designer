// Module k (Font Creator): the guide, a short text step by step in the panel
// (Architect, 03/12: no lesson in nova/lessons/builtin). Each step says what
// to do and is ticked when the font shows it was done (k.13: «digitalizza la
// A» is done when the A has an object and its start and end are set).

import { GROUPS, MASTER_LETTERS } from "./charset";
import { fontIssues } from "./checks";
import { glyphOf, type FontProject } from "./model";

export type StepId = "info" | "outlines" | "A" | "masters" | "all" | "spacing" | "check" | "save";
export const STEP_IDS: StepId[] = ["info", "outlines", "A", "masters", "all", "spacing", "check", "save"];
/** Steps one may skip (no outline to load, no pair to move). */
export const OPTIONAL_STEPS = new Set<StepId>(["outlines", "spacing"]);

/** A glyph digitized: at least one object, its start and its end set (module b's S and E). */
export function glyphDigitized(f: FontProject, ch: string): boolean {
  const objs = glyphOf(f, ch).objects;
  return objs.length > 0 && objs.some((o) => !!o.start) && objs.some((o) => !!o.end);
}

/** Which steps are done, for a font and whether it is saved as it is. */
export function stepsDone(f: FontProject, saved: boolean): Record<StepId, boolean> {
  const required = GROUPS.filter((g) => !g.optional).flatMap((g) => g.chars);
  return {
    info: !!String(f.info.name ?? "").trim() && !!String(f.info.font_license ?? "").trim(),
    outlines: Object.values(f.glyphs).some((g) => g.reference.length > 0),
    A: glyphDigitized(f, "A"),
    masters: MASTER_LETTERS.every((ch) => glyphDigitized(f, ch)),
    all: required.every((ch) => glyphOf(f, ch).objects.length > 0),
    spacing: Object.keys((f.info.kerning_pairs ?? {}) as object).length > 0 || Object.values(f.glyphs).some((g) => g.margins !== null),
    check: Object.values(f.glyphs).some((g) => g.objects.length) && !fontIssues(f).some((i) => i.kind !== "empty"),
    save: saved,
  };
}
