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
import type { DesignObject, SatinParams, SubPath, Vec2 } from "../../types";
import { flattenSubPath } from "../../lib/bezier";
import { satinRailIndices } from "../../lib/geometry";
import { CHARS, GROUPS } from "./charset";
import { guideText, guideValue } from "./guides";
import { glyphOf, type FontProject } from "./model";
import { r3 } from "./glyphs";
import { handEnds } from "./recipe/hand";
import { decimal } from "../core/numbers";
import { arriveMark, highExitOf, insideMark, isLowercase, joinsOf, leaveMark, sideStroke } from "./joinGuides";

export const SATIN_MIN = 1.0;
export const SATIN_MAX = 7.0;
/** Under this font height (mm) embroidered letters don't read (k.9). */
export const SMALL_FONT = 5;
/** Measuring is not exact to the micron: 7.0 is 7.0. */
const EPS = 0.005;

export interface FontIssue {
  /** "<kind>:<char>[:<object id>]" */
  id: string;
  kind: "small" | "narrow" | "wide" | "underlay" | "foam" | "lockTip" | "duplicate" | "empty" | "handStart" | "handEnd" | "joinArrive" | "joinLeave";
  ch: string | null;
  objId: string | null;
  /** Where it is, in the glyph's coordinates (mm, baseline at 0). */
  at: Vec2 | null;
  text: string;
}

/** A satin column's widths along it (null: not a satin, or no rails). */
function widths(o: DesignObject): { w: number[]; mid: Vec2[] } | null {
  // NOVAstitch (module m, B22): two rails are paired as the engine sews them (sections), not whole rail to whole rail
  const sewn = sectionPairs(o);
  if (sewn) return sewn;
  const rails = satinRails(o);
  if (!rails) return null;
  const [a, b] = rails;
  return {
    w: a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])),
    mid: a.map((p, i) => [(p[0] + b[i][0]) / 2, (p[1] + b[i][1]) / 2] as Vec2),
  };
}

// ---- NOVAstitch (module m, B21–B22): the column's pairs as the engine makes them (crates/core/src/stitches/satin.rs,
// satin_geometry and plot_pairs). The engine cuts the rails into sections, at the rungs, at the direction guides, or at
// the nodes when both rails have as many (Ink/Stitch's rule), and pairs the two rails by length inside each section.
// Paired whole rail to whole rail (satinRails), an «s» was measured on a slant: 7.2 / 7.5 mm for stitches of 2.9 / 2.3.
// Only measuring: satinRails, which the multicolour satin sews with, does not change.

const dist2 = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A rail flattened segment by segment (as the engine, 0.05 mm), with the point index of every node. */
function railWithNodes(sp: SubPath): { pts: Vec2[]; nodes: number[] } {
  const n = sp.nodes.length;
  const pts: Vec2[] = [sp.nodes[0].p];
  const nodes = [0];
  const segs = sp.closed ? n : n - 1;
  for (let s = 0; s < segs; s++) {
    const f = flattenSubPath({ closed: false, nodes: [sp.nodes[s], sp.nodes[(s + 1) % n]] }, 0.05);
    pts.push(...f.slice(1));
    nodes.push(pts.length - 1);
  }
  return { pts, nodes };
}

function cumulative(pts: Vec2[]): number[] {
  const c = [0];
  for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + dist2(pts[i - 1], pts[i]));
  return c;
}

function pointAt(pts: Vec2[], cum: number[], d: number): Vec2 {
  if (d <= 0) return pts[0];
  for (let i = 1; i < pts.length; i++)
    if (cum[i] >= d) {
      const t = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    }
  return pts[pts.length - 1];
}

/** Where segment a–b crosses c–d (null: it doesn't). */
function crossing(a: Vec2, b: Vec2, c: Vec2, d: Vec2): Vec2 | null {
  const r: Vec2 = [b[0] - a[0], b[1] - a[1]];
  const s: Vec2 = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
}

/** The engine's rails_should_reverse: the second rail runs the other way. */
function shouldReverse(r0: Vec2[], r1: Vec2[]): boolean {
  const [c0, c1] = [cumulative(r0), cumulative(r1)];
  const [l0, l1] = [c0[c0.length - 1], c1[c1.length - 1]];
  let same = 0;
  let rev = 0;
  for (let i = 0; i < 10; i++) {
    const p0 = pointAt(r0, c0, (i / 10) * l0);
    same += dist2(p0, pointAt(r1, c1, (i / 10) * l1));
    rev += dist2(p0, pointAt(r1, c1, (1 - i / 10) * l1));
  }
  return same > rev;
}

/** The pairs of a two-rail column, section by section, one every 0.1 mm of the longer rail (null: not two rails). */
function sectionPairs(o: DesignObject): { w: number[]; mid: Vec2[] } | null {
  if (o.stitch.type !== "satin") return null;
  const st = o.stitch as SatinParams;
  const usable = o.paths.filter((sp) => sp.nodes.length >= 2);
  if (usable.length < 2) return null;
  const ri = satinRailIndices(o.paths);
  if (!ri) return null;
  let [A, B] = [railWithNodes(o.paths[ri[0]]), railWithNodes(o.paths[ri[1]])];
  if (st.swapRails) [A, B] = [B, A];
  const mode = st.reverseRails ?? "automatic";
  const flip = (x: { pts: Vec2[]; nodes: number[] }) => {
    const last = x.pts.length - 1;
    return { pts: [...x.pts].reverse(), nodes: x.nodes.map((i) => last - i).reverse() };
  };
  if (mode === "first" || mode === "both") A = flip(A);
  if (mode === "second" || mode === "both" || (mode === "automatic" && shouldReverse(A.pts, B.pts))) B = flip(B);
  const [r0, r1] = [A.pts, B.pts];
  const [c0, c1] = [cumulative(r0), cumulative(r1)];
  const [l0, l1] = [c0[c0.length - 1], c1[c1.length - 1]];
  const along = (rail: Vec2[], cum: number[], i: number, q: Vec2) => cum[i - 1] + dist2(rail[i - 1], q);
  const cuts: [number, number][] = [];
  // rungs: the other paths, a little longer so they reliably cross (0.5 mm each end)
  o.paths.forEach((sp, k) => {
    if (k === ri[0] || k === ri[1] || sp.nodes.length < 2) return;
    const rung = flattenSubPath(sp, 0.1);
    const hit = (rail: Vec2[], cum: number[]): number | null => {
      for (let j = 1; j < rung.length; j++) {
        const [p, q] = [rung[j - 1], rung[j]];
        const d = dist2(p, q) || 1;
        const u: Vec2 = [((q[0] - p[0]) / d) * 0.5, ((q[1] - p[1]) / d) * 0.5];
        const [a, b]: [Vec2, Vec2] = [[p[0] - u[0], p[1] - u[1]], [q[0] + u[0], q[1] + u[1]]];
        for (let i = 1; i < rail.length; i++) {
          const x = crossing(a, b, rail[i - 1], rail[i]);
          if (x) return along(rail, cum, i, x);
        }
      }
      return null;
    };
    const [d0, d1] = [hit(r0, c0), hit(r1, c1)];
    if (d0 !== null && d1 !== null) cuts.push([d0, d1]);
  });
  // direction guides: lines lengthened by 1.5 × the column's width, cut at the crossing nearest their middle
  let width = 0;
  for (let k = 0; k < 10; k++) width = Math.max(width, dist2(pointAt(r0, c0, (l0 * k) / 9), pointAt(r1, c1, (l1 * k) / 9)));
  const reach = Math.max(width, 1) * 1.5;
  for (const [g0, g1] of st.guides ?? []) {
    const d = dist2(g0, g1);
    if (d < 1e-6) continue;
    const u: Vec2 = [(g1[0] - g0[0]) / d, (g1[1] - g0[1]) / d];
    const [ea, eb]: [Vec2, Vec2] = [[g0[0] - u[0] * reach, g0[1] - u[1] * reach], [g1[0] + u[0] * reach, g1[1] + u[1] * reach]];
    const mid: Vec2 = [(g0[0] + g1[0]) / 2, (g0[1] + g1[1]) / 2];
    const hit = (rail: Vec2[], cum: number[]): number | null => {
      let best: [number, number] | null = null;
      for (let i = 1; i < rail.length; i++) {
        const x = crossing(ea, eb, rail[i - 1], rail[i]);
        if (x && (!best || dist2(x, mid) < best[0])) best = [dist2(x, mid), along(rail, cum, i, x)];
      }
      return best ? best[1] : null;
    };
    const [d0, d1] = [hit(r0, c0), hit(r1, c1)];
    if (d0 !== null && d1 !== null) cuts.push([d0, d1]);
  }
  // Ink/Stitch: as many nodes on both rails, and nothing else → the nodes are rungs
  if (!cuts.length && A.nodes.length === B.nodes.length && A.nodes.length > 2)
    for (let k = 1; k < A.nodes.length - 1; k++) cuts.push([c0[A.nodes[k]], c1[B.nodes[k]]]);
  cuts.sort((x, y) => x[0] - y[0]);
  const w: number[] = [];
  const mid: Vec2[] = [];
  let [s0, s1] = [0, 0];
  for (const [d0, d1raw] of [...cuts, [l0, l1] as [number, number]]) {
    if (d0 - s0 < 1e-6 && d1raw - s1 < 1e-6) continue;
    const d1 = Math.max(d1raw, s1);
    const n = Math.max(2, Math.ceil(Math.max(d0 - s0, d1 - s1) / 0.1));
    for (let k = w.length ? 1 : 0; k <= n; k++) {
      const p = pointAt(r0, c0, s0 + ((d0 - s0) * k) / n);
      const q = pointAt(r1, c1, s1 + ((d1 - s1) * k) / n);
      w.push(dist2(p, q));
      mid.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
    }
    [s0, s1] = [d0, d1];
  }
  return w.length ? { w, mid } : null;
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

// NOVAstitch (module q, data, Architect, B55, B93)
/** A start or an end set by hand on a run between two pieces: the letter's recipe can't keep it. */
export function handIssues(f: FontProject, ch: string): FontIssue[] {
  return handEnds(glyphOf(f, ch)).lost.map(({ side, object, at }) => {
    const kind = side === "start" ? "handStart" : "handEnd";
    return { id: `${kind}:${ch}:${object}`, kind, ch, objId: object, at, text: t(`k.check.${kind}`, { ch }) };
  });
}

// NOVAstitch (module m, B114, B159)
/**
 * The lowercase letters whose stroke arrives or leaves outside the font's join guides (joinGuides.ts): its middle outside
 * the mark's band, the mark's own height and width. A brush script (arriveIsHint) only for the leaving one: there the
 * arriving mark is an indication. Without guides nothing is said.
 */
export function joinIssues(f: FontProject, chars: readonly string[]): FontIssue[] {
  const j = joinsOf(f.info);
  if (!j) return [];
  const { letters: high, suffix } = highExitOf(f.info);
  const x = guideValue(f.guides, "xHeight");
  const out: FontIssue[] = [];
  for (const ch of chars) {
    if (!isLowercase(ch, suffix)) continue;
    const objs = glyphOf(f, ch).objects.filter(sewn);
    const sides: { kind: "joinArrive" | "joinLeave"; side: "arrive" | "leave"; mark: typeof j.arrive }[] = [];
    if (!j.arriveIsHint) sides.push({ kind: "joinArrive", side: "arrive", mark: arriveMark(j, ch, suffix).mark });
    sides.push({ kind: "joinLeave", side: "leave", mark: leaveMark(j, ch, high).mark });
    for (const { kind, side, mark } of sides) {
      const s = sideStroke(objs, side, x);
      if (!s || insideMark(s, mark)) continue;
      out.push({ id: `${kind}:${ch}`, kind, ch, objId: null, at: s.at, text: t(`k.check.${kind}`, { ch, h: decimal(s.height), m: decimal(mark.height), w: decimal(mark.width / 2) }) });
    }
  }
  return out;
}

/** «Controlla il font»: every warning of the font, the font's own first. */
export function fontIssues(f: FontProject): FontIssue[] {
  const out: FontIssue[] = [];
  const cap = f.guides.capHeight;
  if (cap < SMALL_FONT) out.push({ id: "small", kind: "small", ch: null, objId: null, at: null, text: t("k.check.small", { h: guideText(cap) }) });
  const chars = [...CHARS.filter((c) => glyphOf(f, c).objects.length), ...Object.keys(f.glyphs).filter((c) => !CHARS.includes(c) && glyphOf(f, c).objects.length).sort()];
  for (const ch of chars) out.push(...glyphIssues(f, ch), ...handIssues(f, ch));

  out.push(...joinIssues(f, chars));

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
