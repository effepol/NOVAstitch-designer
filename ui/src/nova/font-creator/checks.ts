// Module k (Font Creator): the font's checks (brief, steps 6, 10, 12, 14 and
// «Controlla il font»). Every warning lets the user go on: none of them stops a
// save. They are the Font Creator's own: outside it (a normal design) nothing
// here is said (k.20); in an open cell the cell's glyph is checked in the
// Issues list, with the click that goes to the object.
//
// - satin columns from 1.0 to 7.0 mm (decision 6, k.10, k.18, k.19, k.29, k.37):
//   a column's width is its median width (a tapered end is not a narrow column),
//   its widest point for the upper limit (long stitches);
// - the scale the lettering may use: min_scale and max_scale keep every column
//   inside 1.0–7.0 mm (step 14, k.29);
// - a font under 5 mm (k.9), an underlay unlike the other letters' (k.11),
//   foam (k.12: Ink/Stitch can't read it), the closing lock on a satin's tip,
//   a glyph equal to another, empty cells.

import "./texts";
import { t } from "../core/i18n";
import { satinRails } from "../../lib/multicolorSatin";
import { isFoam } from "../3d/foam";
import type { DesignObject, SatinParams, Vec2 } from "../../types";
import { CHARS, GROUPS } from "./charset";
import { guideText, guideValue } from "./guides";
import { glyphOf, type FontProject } from "./model";
import { r3 } from "./glyphs";

export const SATIN_MIN = 1.0;
export const SATIN_MAX = 7.0;
/** Under this font height (mm) embroidered letters don't read (k.9). */
export const SMALL_FONT = 5;
/** Measuring is not exact to the micron: 7.0 is 7.0. */
const EPS = 0.005;

export interface FontIssue {
  /** "<kind>:<char>[:<object id>]" */
  id: string;
  kind: "small" | "narrow" | "wide" | "underlay" | "foam" | "lockTip" | "duplicate" | "empty";
  ch: string | null;
  objId: string | null;
  /** Where it is, in the glyph's coordinates (mm, baseline at 0). */
  at: Vec2 | null;
  text: string;
}

/** A satin column's widths along it (null: not a satin, or no rails). */
function widths(o: DesignObject): { w: number[]; mid: Vec2[] } | null {
  const rails = satinRails(o);
  if (!rails) return null;
  const [a, b] = rails;
  return {
    w: a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])),
    mid: a.map((p, i) => [(p[0] + b[i][0]) / 2, (p[1] + b[i][1]) / 2] as Vec2),
  };
}

/** A column's width (median, k.19) and its widest point. */
export function columnWidth(o: DesignObject): { width: number; at: Vec2; widest: number; widestAt: Vec2 } | null {
  const m = widths(o);
  if (!m || !m.w.length) return null;
  const order = m.w.map((_, i) => i).sort((i, j) => m.w[i] - m.w[j]);
  const med = order[Math.floor(order.length / 2)];
  const top = order[order.length - 1];
  return { width: m.w[med], at: m.mid[med], widest: m.w[top], widestAt: m.mid[top] };
}

const sewn = (o: DesignObject) => o.visible !== false && o.stitch.type !== "none";

/** The narrowest and widest satin column of the glyphs (null: no satin). */
export function columnRange(f: FontProject): { narrowest: number; widest: number } | null {
  let lo = Infinity;
  let hi = -Infinity;
  for (const ch of Object.keys(f.glyphs))
    for (const o of glyphOf(f, ch).objects.filter(sewn)) {
      const c = columnWidth(o);
      if (!c) continue;
      lo = Math.min(lo, c.width);
      hi = Math.max(hi, c.widest);
    }
  return isFinite(lo) ? { narrowest: lo, widest: hi } : null;
}

/**
 * min_scale and max_scale for font.json: the lettering may scale the font as
 * long as every column stays inside 1.0–7.0 mm. 1 is always allowed (the font
 * as it was made: a column out of the limits is a warning, not a refusal).
 */
export function scaleLimits(f: FontProject): { min_scale: number; max_scale: number } {
  const r = columnRange(f);
  if (!r) return { min_scale: Number(f.info.min_scale ?? 1) || 1, max_scale: Number(f.info.max_scale ?? 1) || 1 };
  const min = Math.ceil((SATIN_MIN / r.narrowest) * 100 - 1e-6) / 100;
  const max = Math.floor((SATIN_MAX / r.widest) * 100 + 1e-6) / 100;
  return { min_scale: r3(Math.min(1, min)), max_scale: r3(Math.max(1, max)) };
}

/** A satin's underlay as the user set it, in words. */
export function underlayOf(o: DesignObject): string | null {
  if (o.stitch.type !== "satin") return null;
  const st = o.stitch as SatinParams;
  if (st.underlayAuto) return t("k.underlay.auto");
  const parts = [st.centerWalk && t("k.underlay.centre"), st.contourUnderlay && t("k.underlay.contour"), st.zigzagUnderlay && t("k.underlay.zigzag")].filter(Boolean);
  return parts.length ? parts.join(" + ") : t("k.underlay.none");
}

/** The width of a satin where it ends (its end point, or its rails' end). */
function endWidth(o: DesignObject): { w: number; at: Vec2 } | null {
  const m = widths(o);
  if (!m || !m.w.length) return null;
  let i = m.w.length - 1;
  if (o.end) {
    const d = (p: Vec2) => Math.hypot(p[0] - o.end![0], p[1] - o.end![1]);
    i = m.mid.reduce((best, p, j) => (d(p) < d(m.mid[best]) ? j : best), i);
  }
  return { w: m.w[i], at: m.mid[i] };
}

const shape = (objs: DesignObject[]) => JSON.stringify(objs.map((o) => [o.stitch.type, o.paths]));

/** One glyph's own issues (what its cell shows). */
export function glyphIssues(f: FontProject, ch: string, objects = glyphOf(f, ch).objects): FontIssue[] {
  const out: FontIssue[] = [];
  const objs = objects.filter(sewn);
  for (const o of objs) {
    const c = columnWidth(o);
    if (c && c.width < SATIN_MIN - EPS)
      out.push({ id: `narrow:${ch}:${o.id}`, kind: "narrow", ch, objId: o.id, at: c.at, text: t("k.check.narrow", { ch, w: guideText(c.width) }) });
    else if (c && c.widest > SATIN_MAX + EPS)
      out.push({ id: `wide:${ch}:${o.id}`, kind: "wide", ch, objId: o.id, at: c.widestAt, text: t("k.check.wide", { ch, w: guideText(c.widest) }) });
    if (isFoam(o.stitch)) out.push({ id: `foam:${ch}:${o.id}`, kind: "foam", ch, objId: o.id, at: c?.at ?? null, text: t("k.check.foam", { ch }) });
  }
  // the closing lock (forced on the last object when saved): not on a satin's tip
  const last = objs[objs.length - 1];
  const e = last ? endWidth(last) : null;
  if (last && e && e.w < guideValue(f.guides, "stemMin") - EPS)
    out.push({ id: `lockTip:${ch}:${last.id}`, kind: "lockTip", ch, objId: last.id, at: e.at, text: t("k.check.lockTip", { ch }) });
  return out;
}

/** «Controlla il font»: every warning of the font, the font's own first. */
export function fontIssues(f: FontProject): FontIssue[] {
  const out: FontIssue[] = [];
  const cap = f.guides.capHeight;
  if (cap < SMALL_FONT) out.push({ id: "small", kind: "small", ch: null, objId: null, at: null, text: t("k.check.small", { h: guideText(cap) }) });
  const chars = [...CHARS.filter((c) => glyphOf(f, c).objects.length), ...Object.keys(f.glyphs).filter((c) => !CHARS.includes(c) && glyphOf(f, c).objects.length).sort()];
  for (const ch of chars) out.push(...glyphIssues(f, ch));

  // underlay: the most used one (the first glyph's on a tie) is the font's
  const usual = new Map<string, number>();
  for (const ch of chars)
    for (const o of glyphOf(f, ch).objects.filter(sewn)) {
      const u = underlayOf(o);
      if (u === null) continue;
      usual.set(u, (usual.get(u) ?? 0) + 1);
    }
  if (usual.size > 1) {
    const best = [...usual].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    for (const ch of chars)
      for (const o of glyphOf(f, ch).objects.filter(sewn)) {
        const u = underlayOf(o);
        if (u === null || u === best) continue;
        out.push({ id: `underlay:${ch}:${o.id}`, kind: "underlay", ch, objId: o.id, at: columnWidth(o)?.at ?? null, text: t("k.check.underlay", { ch, this: u, usual: best }) });
        break;
      }
  }

  // a glyph equal to another one: copied into the wrong cell?
  const seen = new Map<string, string>();
  for (const ch of chars) {
    const k = shape(glyphOf(f, ch).objects);
    const other = seen.get(k);
    if (other) out.push({ id: `duplicate:${ch}`, kind: "duplicate", ch, objId: null, at: null, text: t("k.check.duplicate", { ch, other }) });
    else seen.set(k, ch);
  }

  // empty cells (the signs are optional)
  const empty = GROUPS.filter((g) => !g.optional)
    .flatMap((g) => g.chars)
    .filter((c) => !glyphOf(f, c).objects.length);
  if (empty.length) out.push({ id: "empty", kind: "empty", ch: null, objId: null, at: null, text: t("k.check.empty", { n: empty.length, chars: empty.join(" ") }) });
  return out;
}
