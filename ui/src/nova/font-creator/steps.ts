// Module k (Font Creator), k-10: the steps of interface 3B «Banco + Percorso»
// (approved 04/12), in the side panel. Step 0 opens a font (it is not in the
// row of steps); steps 1–5 are the work, in order, each with its part of
// today's panel. The steps are a track, not a duty: a click opens any.
// They replace the textual «Guida passo passo» (the human decision-maker, 04/12).

import { GROUPS } from "./charset";
import { glyphOf, type FontProject } from "./model";

export type Tappa = "open" | "setup" | "outlines" | "letters" | "spacing" | "save";
/** Step 0 and steps 1–5, in order. */
export const TAPPE: Tappa[] = ["open", "setup", "outlines", "letters", "spacing", "save"];
/** The steps in the row: 1–5 (step 0 is where one starts without a font). */
export const ROW: Tappa[] = TAPPE.slice(1);
/** Steps one may skip (no outline to load, no pair to move). */
export const OPTIONAL_TAPPE = new Set<Tappa>(["outlines", "spacing"]);

export const isTappa = (x: unknown): x is Tappa => typeof x === "string" && (TAPPE as string[]).includes(x);
export const tappaNumber = (x: Tappa): number => TAPPE.indexOf(x);
export const nextTappa = (x: Tappa): Tappa | null => TAPPE[tappaNumber(x) + 1] ?? null;
export const prevTappa = (x: Tappa): Tappa | null => TAPPE[tappaNumber(x) - 1] ?? null;

/** A glyph digitized: at least one object, its start and its end set (module b's S and E). */
export function glyphDigitized(f: FontProject, ch: string): boolean {
  const objs = glyphOf(f, ch).objects;
  return objs.length > 0 && objs.some((o) => !!o.start) && objs.some((o) => !!o.end);
}

/** Which of steps 1–5 the font shows done (a tick in the row), for a font and whether it is saved as it is. */
export function tappeDone(f: FontProject, saved: boolean): Record<Exclude<Tappa, "open">, boolean> {
  const required = GROUPS.filter((g) => !g.optional).flatMap((g) => g.chars);
  return {
    setup: !!String(f.info.name ?? "").trim() && !!String(f.info.font_license ?? "").trim(),
    outlines: Object.values(f.glyphs).some((g) => g.reference.length > 0),
    letters: required.every((ch) => glyphOf(f, ch).objects.length > 0),
    spacing: Object.keys((f.info.kerning_pairs ?? {}) as object).length > 0 || Object.values(f.glyphs).some((g) => g.margins !== null),
    save: saved,
  };
}
