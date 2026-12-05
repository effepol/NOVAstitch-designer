// Module k (Font Creator): the guides of a font. Defaults from the table of
// the brief (cap height 15 mm, measured on Times New Roman). Changing the
// font height scales every guide in proportion, except those moved by hand
// and the two fixed limits (narrowest stem 1.0 mm, widest satin 7.0 mm):
// tests k.15, k.21, k.22. Values in mm; heights from the baseline, up.

import "./texts";
import { getLanguage, t } from "../core/i18n";

export type GuideId =
  | "capHeight"
  | "xHeight"
  | "ascender"
  | "descender"
  | "qTail"
  | "capOvershootTop"
  | "capOvershootBottom"
  | "lowerOvershootTop"
  | "lowerOvershootBottom"
  | "capStem"
  | "capDiagonalStem"
  | "lowerStem"
  | "thinMin"
  | "thinMax"
  | "sideBearing"
  | "sideBearingMax"
  | "stemMin"
  | "satinMax";

/** The font height the defaults are measured at (cap height, mm). */
export const BASE_HEIGHT = 15;

/** Default guides at a cap height of 15 mm. */
export const BASE_GUIDES: Readonly<Record<GuideId, number>> = {
  capHeight: 15.0,
  xHeight: 10.5,
  ascender: 15.9,
  descender: -4.9,
  qTail: -3.7,
  capOvershootTop: 0.17,
  capOvershootBottom: -0.22,
  lowerOvershootTop: 0.28,
  lowerOvershootBottom: -0.22,
  capStem: 2.2,
  capDiagonalStem: 2.5,
  lowerStem: 1.9,
  thinMin: 0.7,
  thinMax: 1.2,
  sideBearing: 0.66,
  sideBearingMax: 1.25,
  stemMin: 1.0,
  satinMax: 7.0,
};

export const GUIDE_IDS = Object.keys(BASE_GUIDES) as GuideId[];

/** Limits of the embroidery thread, not of the drawing: they don't scale. */
export const FIXED_GUIDES: ReadonlySet<GuideId> = new Set<GuideId>(["stemMin", "satinMax"]);

/** The font's guides: its height and the guides moved by hand. */
export interface GuideState {
  /** Cap height in mm (the font height the user chooses). */
  capHeight: number;
  /** Guides moved by hand (mm): they keep their value when the height changes. */
  manual: Partial<Record<GuideId, number>>;
}

export const defaultGuides = (): GuideState => ({ capHeight: BASE_HEIGHT, manual: {} });

/** A guide's value in mm. */
export function guideValue(g: GuideState, id: GuideId): number {
  if (id === "capHeight") return g.capHeight;
  if (FIXED_GUIDES.has(id)) return BASE_GUIDES[id];
  const m = g.manual[id];
  return m !== undefined ? m : (BASE_GUIDES[id] * g.capHeight) / BASE_HEIGHT;
}

/** Every guide's value in mm. */
export const guideValues = (g: GuideState): Record<GuideId, number> => Object.fromEntries(GUIDE_IDS.map((id) => [id, guideValue(g, id)])) as Record<GuideId, number>;

/** A new font height (cap height, mm); the guides not moved by hand follow it. */
export function setCapHeight(g: GuideState, mm: number): GuideState {
  if (!Number.isFinite(mm) || mm <= 0) return g;
  return { ...g, capHeight: mm };
}

/** A guide moved by hand (the cap height is the font height; fixed limits don't move). */
export function setGuide(g: GuideState, id: GuideId, mm: number): GuideState {
  if (!Number.isFinite(mm)) return g;
  if (id === "capHeight") return setCapHeight(g, mm);
  if (FIXED_GUIDES.has(id)) return g;
  return { ...g, manual: { ...g.manual, [id]: mm } };
}

/** A guide back to following the font height. */
export function resetGuide(g: GuideState, id: GuideId): GuideState {
  if (!(id in g.manual)) return g;
  const manual = { ...g.manual };
  delete manual[id];
  return { ...g, manual };
}

/** A guide's value as the interface shows it: mm without the unit (the field's label says mm), comma or point by language. */
export const guideText = (mm: number): string => {
  const digits = Math.abs(mm) < 1 && Math.round(mm * 100) % 10 !== 0 ? 2 : 1;
  const v = mm.toFixed(digits);
  return getLanguage() === "it" ? v.replace(".", ",") : v;
};

/** The guide's name in the interface. */
export const guideLabel = (id: GuideId): string => t(`k.guide.${id}`);
