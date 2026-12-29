// NOVAstitch (module m, B114, B158–B160): the join guides of a joined script. Two marks in the cell of every lowercase
// letter, the same for the whole font: on the left where the stroke of the letter before arrives, on the right where the
// stroke to the next one leaves; a third, optional, where the letters that end high (highExit) leave. Each mark has a
// height and a width (parts of the x-height, from the baseline) and an angle (degrees, positive: rising to the right).
// They are a help to draw and to check, never a change to a stitch (B159 point 3).
//
// Where they are: font.ext["app.novastitch.designer.font"].joinGuides, beside highExit and highSuffix (B160: a thing of the
// font, kept in the font as installed; the key is module q's). Without it the font stays as it is: no mark, nothing said.
// One that can't be read (a number out of range, a mark without its height) counts as missing.
//
// The measure of a letter (what «Controlla il font» compares and the elbow shows): the piece that reaches furthest to
// the left (or right), where two letters of a joined script touch: the middle of its stroke there, its thickness and
// its direction (sideStroke).

import { HIGH_KEY } from "../../lib/fonts";
import { flatten, satinRailIndices } from "../../lib/geometry";
import type { DesignObject, Vec2 } from "../../types";
import type { FontInfo } from "./model";

export interface JoinMark {
  /** The middle of the stroke from the baseline, in parts of the x-height. */
  height: number;
  /** The stroke's thickness, in parts of the x-height. */
  width: number;
  /** Degrees; positive: rising to the right. */
  angle: number;
}

export interface Joins {
  arrive: JoinMark;
  leave: JoinMark;
  high?: JoinMark;
  /** A brush script: the arriving stroke changes with the letter, its mark is only an indication; the check looks at the leaving one only. */
  arriveIsHint?: boolean;
}

export type JoinSide = "arrive" | "leave" | "high";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, lo: number, hi: number, loOpen = false): number | null =>
  typeof v === "number" && Number.isFinite(v) && (loOpen ? v > lo : v >= lo) && v <= hi ? v : null;

function markOf(v: unknown): JoinMark | null {
  if (!isObj(v)) return null;
  const height = num(v.height, 0, 2);
  const width = num(v.width, 0, 1, true);
  const angle = num(v.angle, -90, 90);
  return height === null || width === null || angle === null ? null : { height, width, angle };
}

/** The font's join guides as it says them; null: it says nothing, or nothing that can be used. */
export function readJoins(v: unknown): Joins | null {
  if (!isObj(v) || !isObj(v.joinGuides)) return null;
  const j = v.joinGuides;
  const arrive = markOf(j.arrive);
  const leave = markOf(j.leave);
  if (!arrive || !leave) return null;
  const high = j.high === undefined ? undefined : markOf(j.high);
  if (high === null) return null;
  if (j.arriveIsHint !== undefined && typeof j.arriveIsHint !== "boolean") return null;
  return { arrive, leave, ...(high ? { high } : {}), ...(j.arriveIsHint ? { arriveIsHint: true } : {}) };
}

/** Whether the font's key has a joinGuides field that can't be read (the panel says so). */
export const unreadableJoins = (v: unknown): boolean => isObj(v) && v.joinGuides !== undefined && readJoins(v) === null;

/** The join guides of a font being made (font.json's key). */
export const joinsOf = (info: FontInfo): Joins | null => readJoins(info[HIGH_KEY]);

/** The letters that end high, as the font's key says (empty: none). */
export function highExitOf(info: FontInfo): { letters: Set<string>; suffix: string } {
  const v = info[HIGH_KEY];
  if (!isObj(v) || !Array.isArray(v.highExit)) return { letters: new Set(), suffix: "" };
  const suffix = typeof v.highSuffix === "string" && v.highSuffix.startsWith(".") && v.highSuffix.length > 1 ? v.highSuffix : "";
  return { letters: new Set(v.highExit.filter((c): c is string => typeof c === "string" && !!c).map((c) => c.normalize("NFC"))), suffix };
}

/** Numbers as the standard writes them: at most 6 decimals. */
const r6 = (v: number) => {
  const r = Math.round(v * 1e6) / 1e6;
  return Object.is(r, -0) ? 0 : r;
};
const tidy = (m: JoinMark): JoinMark => ({ height: r6(m.height), width: r6(m.width), angle: r6(m.angle) });

/** font.json's info with these join guides; null: without them (the key keeps the rest, or goes when nothing is left). */
export function withJoins(info: FontInfo, joins: Joins | null): FontInfo {
  const own = isObj(info[HIGH_KEY]) ? { ...(info[HIGH_KEY] as Record<string, unknown>) } : {};
  if (joins) own.joinGuides = { arrive: tidy(joins.arrive), leave: tidy(joins.leave), ...(joins.high ? { high: tidy(joins.high) } : {}), ...(joins.arriveIsHint ? { arriveIsHint: true } : {}) };
  else delete own.joinGuides;
  const out = { ...info } as FontInfo;
  if (Object.keys(own).length) (out as Record<string, unknown>)[HIGH_KEY] = own;
  else delete (out as Record<string, unknown>)[HIGH_KEY];
  return out;
}

/**
 * The guides a font starts with when the person turns them on: arriving and leaving at 0.32 (module u's proposal, B158,
 * the middle of the school scripts measured), then moved by hand. Not written into the font until turned on.
 */
export const START_JOINS: Joins = {
  arrive: { height: 0.32, width: 0.12, angle: 40 },
  leave: { height: 0.32, width: 0.12, angle: 40 },
  high: { height: 0.86, width: 0.12, angle: 10 },
};

// ---------------------------------------------------------------------------
// The letter's stroke at its sides

/** The outlines of the sewn objects: a satin's two rails, the closed paths of the others. */
function outlines(objs: DesignObject[]): Vec2[][] {
  const out: Vec2[][] = [];
  for (const o of objs) {
    if (o.visible === false || o.stitch.type === "none") continue;
    if (o.stitch.type === "satin") {
      const r = satinRailIndices(o.paths);
      if (r) for (const i of r) out.push(flatten(o.paths[i], 16));
      continue;
    }
    for (const sp of o.paths) if (sp.closed && sp.nodes.length >= 3) {
      const p = flatten(sp, 16);
      out.push([...p, p[0]]);
    }
  }
  return out;
}

/** The shapes of the sewn objects to fill (a neighbour shown in transparency): a satin's rails as one outline, closed paths as they are. */
export function fillShapes(objs: DesignObject[]): Vec2[][] {
  const out: Vec2[][] = [];
  for (const o of objs) {
    if (o.visible === false || o.stitch.type === "none") continue;
    if (o.stitch.type === "satin") {
      const r = satinRailIndices(o.paths);
      if (r) out.push([...flatten(o.paths[r[0]], 16), ...flatten(o.paths[r[1]], 16).reverse()]);
      continue;
    }
    for (const sp of o.paths) if (sp.closed && sp.nodes.length >= 3) out.push(flatten(sp, 16));
  }
  return out;
}

/** Where the outlines cross the vertical line at x: the stroke there, from its top to its bottom (glyph y, down). */
function sliceAt(lines: Vec2[][], x: number): { top: number; bottom: number } | null {
  let top = Infinity;
  let bottom = -Infinity;
  for (const l of lines)
    for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]];
      if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
      const y = a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  return Number.isFinite(top) ? { top, bottom } : null;
}

export interface SideStroke {
  /** The middle of the stroke and its thickness, in parts of the x-height (height from the baseline, up). */
  height: number;
  width: number;
  /** Its direction, degrees, positive: rising to the right. */
  angle: number;
  /** Where it was measured, glyph coordinates (mm, baseline at 0, y down). */
  at: Vec2;
}

/** How far inside the ink's edge a filled shape is measured, and the step for its direction (mm). */
const INSIDE = 0.2;
const STEP = 0.6;

const mid = (a: Vec2, b: Vec2): Vec2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const minX = (l: Vec2[][]) => Math.min(...l.flatMap((p) => p.map((q) => q[0])));
const maxX = (l: Vec2[][]) => Math.max(...l.flatMap((p) => p.map((q) => q[0])));

/**
 * The stroke at the letter's left (arrive) or right (leave) side; null: no ink, or nothing to measure there. It is the
 * piece that reaches furthest to that side. A satin column: its middle line where it ends there, its width across, the
 * direction of its first stretch. A filled shape: the vertical slice a little inside its edge.
 */
export function sideStroke(objs: DesignObject[], side: "arrive" | "leave", xHeight: number, baseline = 0): SideStroke | null {
  if (!(xHeight > 0)) return null;
  const pieces = objs.filter((o) => o.visible !== false && o.stitch.type !== "none").map((o) => ({ o, l: outlines([o]) })).filter((p) => p.l.length);
  if (!pieces.length) return null;
  const edge = (l: Vec2[][]) => (side === "arrive" ? minX(l) : -maxX(l));
  const { o, l } = pieces.reduce((a, b) => (edge(b.l) < edge(a.l) ? b : a));
  const r = o.stitch.type === "satin" ? satinRailIndices(o.paths) : null;
  let at: Vec2 | null = null;
  let toward: Vec2 = [0, 0];
  let width = 0;
  if (r) {
    const [a, b] = [flatten(o.paths[r[0]], 16), flatten(o.paths[r[1]], 16)];
    // the rails' end on this side (the same end of both, as the column is sewn)
    const first = mid(a[0], b[0]);
    const last = mid(a[a.length - 1], b[b.length - 1]);
    const atFirst = side === "arrive" ? first[0] <= last[0] : first[0] >= last[0];
    const k = Math.min(8, a.length - 1, b.length - 1);
    if (k < 1) return null;
    const end = atFirst ? first : last;
    const w = atFirst ? Math.hypot(a[0][0] - b[0][0], a[0][1] - b[0][1]) : Math.hypot(a[a.length - 1][0] - b[b.length - 1][0], a[a.length - 1][1] - b[b.length - 1][1]);
    // only when that end is the column's edge on this side (within its own width): a round column («c», «o») has its
    // edge in the middle of its length, and is measured by the slice there
    const rim = side === "arrive" ? minX(l) : maxX(l);
    if (Math.abs(end[0] - rim) <= w + INSIDE) {
      at = end;
      toward = atFirst ? mid(a[k], b[k]) : mid(a[a.length - 1 - k], b[b.length - 1 - k]);
      width = w;
    }
  }
  if (!at) {
    const x0 = minX(l);
    const x1 = maxX(l);
    if (!(x1 - x0 > INSIDE + STEP)) return null;
    const xa = side === "arrive" ? x0 + INSIDE : x1 - INSIDE;
    const xb = side === "arrive" ? xa + STEP : xa - STEP;
    const sa = sliceAt(l, xa);
    const sb = sliceAt(l, xb);
    if (!sa || !sb) return null;
    at = [xa, (sa.top + sa.bottom) / 2];
    toward = [xb, (sb.top + sb.bottom) / 2];
    width = sa.bottom - sa.top;
  }
  // left to right, in y up
  const [p, q] = side === "arrive" ? [at, toward] : [toward, at];
  if (q[0] === p[0] && q[1] === p[1]) return null;
  const angle = (Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180) / Math.PI;
  return { height: (baseline - at[1]) / xHeight, width: width / xHeight, angle, at };
}

/** An elbow: the stroke 5° or more off its mark's angle (B161: shown in orange; only a help on screen, never checked). */
export const ELBOW_DEG = 5;
export const isElbow = (measured: number, mark: number): boolean => Math.abs(measured - mark) >= ELBOW_DEG - 1e-9;

/** Whether the stroke's middle is inside the mark's band (its height, within half its width). */
export const insideMark = (s: SideStroke, m: JoinMark): boolean => Math.abs(s.height - m.height) <= m.width / 2 + 1e-9;

/** The mark a letter leaves by: the high one for the letters that end high, when the font has it. */
export const leaveMark = (j: Joins, ch: string, high: Set<string>): { side: JoinSide; mark: JoinMark } =>
  j.high && high.has(ch) ? { side: "high", mark: j.high } : { side: "leave", mark: j.leave };

/** The mark a letter arrives by: the high one for a letter's «.alto» form (it follows one that ends high), when the font has it. */
export const arriveMark = (j: Joins, ch: string, suffix: string): { side: JoinSide; mark: JoinMark } =>
  j.high && suffix && ch.endsWith(suffix) && ch.length > suffix.length ? { side: "high", mark: j.high } : { side: "arrive", mark: j.arrive };

/** The lowercase letters the guides are for: one letter, lowercase, not the same in capitals (the «.alto» forms too). */
export const isLowercase = (ch: string, suffix: string): boolean => {
  const base = suffix && ch.endsWith(suffix) ? ch.slice(0, -suffix.length) : ch;
  return [...base].length === 1 && base !== base.toUpperCase() && base === base.toLowerCase();
};
