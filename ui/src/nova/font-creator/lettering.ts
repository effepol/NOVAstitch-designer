// Module k (Font Creator): the lettering «a rami» (release 1.0; the human decision-maker, 05/12 10:17–10:25 and
// 06/12 00:38, plan approved 06/12 01:21, contract «Scritte: ogni lettera come un gruppo a rami»).
//
// Each letter of a lettering is sewn as a group of module m: one start, one end, no jumps but for the
// parts standing apart (the dot of an i), the links hidden under the satins.
// - S and E of a letter: the Font Creator's (glyphEnds, its first object's start, its last's end); the
//   rule of the lettering may move them nearer to or farther from the letters before and after (module
//   m's autoEnds, as it is, for «nearer»); a start or end the user moved by hand wins.
// - A letter already sewn in one go from the font's S to the font's E keeps the font's order (05/12,
//   confirmed 06/12); otherwise it is sewn with module m's sequence() (sewGlyph, shared with the
//   right-to-left version). A tatami letter: only the order of its objects and S/E change.
// - Between letters: trim, jump or a joining stitch (the lettering's link), else as the font and Filum
//   decide today.
// - A start or end moved by hand is kept as a place on the letter (which column of the glyph, how far
//   along it), so it follows the letter through size, arc, spacing and path; when the text changes,
//   the old text is matched with the new one and each letter still there keeps its choice even if its
//   number changes; it is lost only when its letter is deleted or replaced (06/12, Architect). Only the
//   end moved is kept, the other follows the font or the rule; letters are numbered from 1 as the
//   layout's unit.letter (text.letter; spaces and characters the font lacks do not count).
// - Time: a letter is sewn again only when it changed (its shape or its S/E): the others come from the
//   cache, moved to their place.
//
// Pure functions; the edit pass and the panels call them.

import { limitOf, tooFar } from "../core/trattoScoperto";
import { placesMapped } from "../../lib/geometry";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import type { TextNova, TextSpec } from "../../lib/text";
import { flattenSubPath } from "../../lib/bezier";
import { satinRails } from "../../lib/multicolorSatin";
import { satinRailsOnce } from "../core/railsOnce";
import { todaysLetter } from "./recipe/todayWord";
import { autoEnds } from "../satin-tools/split";
import type { LetterPlace } from "../../lib/textLayout";
import { marked } from "./recipe/letters";
import { fontEnds } from "./recipe/letters";
import { endsOf, glyphEnds, sewGlyph, type EndsOf } from "./rtl";

/** The rule for a letter's start and end. */
export type EndsRule = "font" | "near" | "far";
/** How a letter is joined to the next one. */
export type LetterLink = "trim" | "jump" | "join";
/** A place on a letter: a column (or object) of the glyph, by its place among the sewn ones, and how far along it (0–1). */
export interface PieceRef {
  piece: number;
  // NOVAstitch (module q, data, Architect): its id in a font file (.nsd): it wins over `piece` when the font has it
  object?: string;
  t: number;
}
/** A letter's start and/or end moved by hand (only the one moved; the other follows the font or the rule). */
export interface ManualEnds {
  char: string;
  start?: PieceRef;
  end?: PieceRef;
}
/** The lettering's choices (TextSpec.nova in the .nsd, module 0's TextNova); manual by the letter's number (text.letter, from 1). */
export interface LetteringNova {
  ends?: EndsRule;
  link?: LetterLink;
  /** By the letter's number (text.letter: from 1, as the layout counts them; spaces and characters the font lacks do not count). */
  manual?: Record<string, ManualEnds>;
  split?: boolean;
}
/** A letter as placed: its number (text.letter, from 1), its character and the glyph's objects, in the font's order. */
export interface PlacedLetter {
  letter: number;
  char: string;
  objs: DesignObject[];
  // NOVAstitch (module q, data, Architect): from a font file (.nsd)
  /** Where the font starts and ends the letter, set by hand there; absent: its first object's start, its last's end. */
  font?: { start?: Vec2; end?: Vec2 };
  /** The objects' ids in the font, one for one with `objs`. */
  ids?: (string | undefined)[];
  // NOVAstitch (module q, data, Architect, B99)
  /** The font's link from letter to letter, and whether it goes to the letter that follows (LetterPlace). */
  link?: LetterLink;
  follows?: boolean;
  /** From a font file (.nsd), in more than one colour or with a stop (fabric to lay): only the font's order is right (B98, B100). */
  inOrder?: boolean;
  // NOVAstitch (module q, data, Architect, rev 2985)
  /** From a font file (.nsd), where the letter has a recipe: the letter as the font draws it, with the lines the file keeps apart. */
  drawn?: DesignObject[];
}

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const lerp = (a: Vec2, b: Vec2, k: number): Vec2 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const mid = (a: Vec2, b: Vec2): Vec2 => lerp(a, b, 0.5);
const same = (a: Vec2, b: Vec2, tol = 1e-6) => len(sub(a, b)) <= tol;

/** How far apart an object's end and the next one's start may be, in a letter sewn in one go (mm). */
export const CONTINUOUS = 0.5;

const sewnOf = (objs: DesignObject[]) => objs.filter((o) => o.visible !== false && o.paths.some((sp) => sp.nodes.length));

// --- places on a letter ------------------------------------------------------------------

/** The line along a piece, from its end 0 to its end 1: a satin's middle, else its first path. */
function lineOf(o: DesignObject): Vec2[] {
  const rails = satinRails(o);
  if (rails) return rails[0].map((p, i) => mid(p, rails[1][Math.min(i, rails[1].length - 1)]));
  const sp = o.paths.find((p) => p.nodes.length >= 1);
  return sp ? flattenSubPath(sp, 0.1) : [];
}
function along(line: Vec2[], t: number): Vec2 {
  const L = line.slice(1).reduce((s, q, i) => s + len(sub(q, line[i])), 0);
  let left = Math.max(0, Math.min(1, t)) * L;
  for (let i = 1; i < line.length; i++) {
    const d = len(sub(line[i], line[i - 1]));
    if (left <= d) return d < 1e-12 ? line[i] : lerp(line[i - 1], line[i], left / d);
    left -= d;
  }
  return line[line.length - 1];
}

/** The point of a place on the letter (null: the letter has no such piece). */
export function pointOf(objs: DesignObject[], ref: PieceRef): Vec2 | null {
  const o = sewnOf(objs)[ref.piece];
  const line = o ? lineOf(o) : [];
  return line.length ? along(line, ref.t) : null;
}

/** The place on the letter nearest a point (where the user let go of a marker). */
export function refOf(objs: DesignObject[], p: Vec2): PieceRef | null {
  let best: PieceRef | null = null;
  let bd = Infinity;
  sewnOf(objs).forEach((o, piece) => {
    const line = lineOf(o);
    const L = line.slice(1).reduce((s, q, i) => s + len(sub(q, line[i])), 0);
    let walked = 0;
    for (let i = 0; i < line.length; i++) {
      const a = line[i];
      const b = line[Math.min(i + 1, line.length - 1)];
      const e = sub(b, a);
      const l2 = e[0] * e[0] + e[1] * e[1];
      const k = l2 < 1e-18 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / l2));
      const d = len(sub(p, lerp(a, b, k)));
      if (d < bd) (bd = d), (best = { piece, t: L > 1e-12 ? (walked + k * Math.sqrt(l2)) / L : 0 });
      walked += Math.sqrt(l2);
    }
  });
  return best;
}

// --- the choices made by hand, through a change of the text -----------------------------

/**
 * The starts and ends moved by hand after the text changed: `before` and `after` are the letters'
 * characters in order (letter 1 first, as text.letter counts them). The two are matched letter by
 * letter (the longest common sequence); a letter still there keeps its choice under its new number; a
 * letter deleted or replaced loses it.
 */
export function carryManual(before: string[], after: string[], manual: Record<string, ManualEnds> | undefined): Record<string, ManualEnds> {
  const out: Record<string, ManualEnds> = {};
  if (!manual || !Object.keys(manual).length) return out;
  const [a, b] = [before, after];
  // the table of the longest common sequence, from the ends
  const L: number[][] = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const moved = new Map<number, number>();
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] === b[j]) moved.set(i++, j++);
    else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  for (const [k, m] of Object.entries(manual)) {
    const j = moved.get(Number(k) - 1);
    if (j !== undefined && b[j] === m.char) out[String(j + 1)] = m;
  }
  return out;
}

/** The choice by hand of letters[i], if it is still that character. */
const manualOf = (nova: LetteringNova, letters: PlacedLetter[], i: number): ManualEnds | null => {
  const m = nova.manual?.[letters[i].letter];
  return m && m.char === letters[i].char ? m : null;
};

/** A start or end moved by hand on letters[i] (the user let go of the marker at p): only that one is kept. */
export function setManual(nova: LetteringNova, letters: PlacedLetter[], i: number, which: "start" | "end", p: Vec2): LetteringNova {
  const l = letters[i];
  const at = refOf(l.objs, p);
  if (!at) return nova;
  const object = l.ids?.[l.objs.indexOf(sewnOf(l.objs)[at.piece])];
  const ref: PieceRef = object ? { piece: at.piece, object, t: at.t } : at;
  const was = manualOf(nova, letters, i) ?? { char: l.char };
  return { ...nova, manual: { ...nova.manual, [l.letter]: { ...was, char: l.char, [which]: ref } } };
}

/** Double click on a marker: only that end goes back to the font or the rule; none left by hand, the letter's entry goes. */
export function resetManual(nova: LetteringNova, letters: PlacedLetter[], i: number, which: "start" | "end"): LetteringNova {
  const m = manualOf(nova, letters, i);
  if (!m || !m[which]) return nova;
  const rest: ManualEnds = { ...m };
  delete rest[which];
  const manual = { ...nova.manual };
  if (rest.start || rest.end) manual[letters[i].letter] = rest;
  else delete manual[letters[i].letter];
  return { ...nova, manual };
}

// --- a letter's start and end ------------------------------------------------------------

/** The points where a letter can start or end: its columns' ends (testate), else its objects' ends. */
function endPoints(objs: DesignObject[]): Vec2[] {
  return sewnOf(objs).flatMap((o) => {
    const rails = satinRails(o);
    if (rails) {
      const n = Math.min(rails[0].length, rails[1].length) - 1;
      return [mid(rails[0][0], rails[1][0]), mid(rails[0][n], rails[1][n])];
    }
    return endsOf(o) ?? [];
  });
}
const nodes = (objs: DesignObject[]) => sewnOf(objs).flatMap((o) => o.paths.flatMap((sp) => sp.nodes.map((x) => x.p)));
const distTo = (q: Vec2, pts: Vec2[]) => pts.reduce((d, p) => Math.min(d, len(sub(p, q))), Infinity);

/** A letter of satin columns as one shape, for module m's autoEnds: the columns' outlines. */
function asShape(objs: DesignObject[], id: string): { o: DesignObject; pieces: { rails: [Vec2[], Vec2[]] }[] } | null {
  const pieces = sewnOf(objs).map((o) => satinRails(o));
  if (!pieces.length || pieces.some((r) => !r)) return null;
  const rails = pieces as [Vec2[], Vec2[]][];
  const first = sewnOf(objs)[0];
  const o = {
    ...first,
    id,
    paths: rails.map(([a, b]) => ({ closed: true, nodes: [...a, ...[...b].reverse()].map((p) => ({ p })) })),
    stitch: { ...first.stitch, type: "fill" },
  } as DesignObject;
  return { o, pieces: rails.map((r) => ({ rails: r })) };
}

/** The letters before and after letter i that have stitches (spaces have none). */
function neighbours(letters: PlacedLetter[], i: number): { prev: DesignObject[] | null; next: DesignObject[] | null } {
  const has = (k: number) => sewnOf(letters[k].objs).length > 0;
  let p = i - 1;
  while (p >= 0 && !has(p)) p--;
  let n = i + 1;
  while (n < letters.length && !has(n)) n++;
  return { prev: p >= 0 ? sewnOf(letters[p].objs) : null, next: n < letters.length ? sewnOf(letters[n].objs) : null };
}

/** Letter i's start and end by the lettering's rule (no choice by hand yet). */
export function ruleEnds(letters: PlacedLetter[], i: number, rule: EndsRule = "font", endsBy: EndsOf = endsOf): { start: Vec2; end: Vec2 } | null {
  const objs = letters[i].objs;
  const ends = glyphEnds(objs, endsBy);
  const base = ends && { start: letters[i].font?.start ?? ends.start, end: letters[i].font?.end ?? ends.end };
  if (!base || rule === "font") return base;
  const { prev, next } = neighbours(letters, i);
  if (rule === "near") {
    const shape = asShape(objs, `k.letter-${i}`);
    if (shape) {
      // module m's rule, as it is: the outline's point nearest the object sewn before, and after
      const doc = { objects: [...(prev ?? []), shape.o, ...(next ?? [])] } as StitchDocument;
      const e = autoEnds(doc, shape.o, shape.pieces);
      return { start: prev ? e.start : base.start, end: next ? e.end : base.end };
    }
    const pts = endPoints(objs);
    const near = (to: DesignObject[]) => pts.reduce((b, q) => (distTo(q, nodes(to)) < distTo(b, nodes(to)) ? q : b));
    return { start: prev ? near(prev) : base.start, end: next ? near(next) : base.end };
  }
  // farther: the end point farthest from the letter before (start), from the letter after (end)
  const pts = endPoints(objs);
  const far = (to: DesignObject[], not?: Vec2) => {
    const pool = pts.filter((q) => !not || !same(q, not, 0.05));
    return (pool.length ? pool : pts).reduce((b, q) => (distTo(q, nodes(to)) > distTo(b, nodes(to)) ? q : b));
  };
  const start = prev ? far(prev) : base.start;
  return { start, end: next ? far(next, start) : base.end };
}

/** A place set by hand on a letter: on the piece the font calls so, else on the one with that number. */
function handPoint(l: PlacedLetter, ref: PieceRef): Vec2 | null {
  const k = ref.object ? (l.ids?.indexOf(ref.object) ?? -1) : -1;
  return (k >= 0 && pointOf([l.objs[k]], { piece: 0, t: ref.t })) || pointOf(l.objs, ref);
}

/** Letter i's start and end: by the rule, or where the user moved them (that letter still the same character). */
export function letterEnds(letters: PlacedLetter[], i: number, nova: LetteringNova = {}, endsBy: EndsOf = endsOf): { start: Vec2; end: Vec2 } | null {
  const e = ruleEnds(letters, i, nova.ends ?? "font", endsBy);
  if (!e) return null;
  const m = manualOf(nova, letters, i);
  if (!m) return e;
  return { start: (m.start && handPoint(letters[i], m.start)) || e.start, end: (m.end && handPoint(letters[i], m.end)) || e.end };
}

// --- sewing a letter ---------------------------------------------------------------------

/** The letter is sewn in one go in the font's order: no jump, each object starting where the one before ended. */
export function continuous(objs: DesignObject[], endsBy: EndsOf = endsOf): boolean {
  const s = sewnOf(objs);
  for (let k = 0; k + 1 < s.length; k++) {
    if (s[k].link === "jump" || s[k].trimAfter) return false;
    const a = endsBy(s[k]);
    const b = endsBy(s[k + 1]);
    if (!a || !b || gap(s[k], a[1], s[k + 1], b[0]) > CONTINUOUS) return false;
  }
  return true;
}

/** A satin's first or last rung, from rail to rail. */
function rung(o: DesignObject, last: boolean): [Vec2, Vec2] | null {
  const r = satinRails(o);
  if (!r || !r[0].length || !r[1].length) return null;
  const atEnd = last !== !!(o.stitch as { reverse?: boolean }).reverse;
  return atEnd ? [r[0][r[0].length - 1], r[1][r[1].length - 1]] : [r[0][0], r[1][0]];
}
function toRung(p: Vec2, [a, b]: [Vec2, Vec2]): number {
  const e = sub(b, a);
  const l2 = e[0] * e[0] + e[1] * e[1];
  const t = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / l2)) : 0;
  return len(sub(p, [a[0] + e[0] * t, a[1] + e[1] * t]));
}
/** How far one piece's end is from the next one's start: a satin ends and starts on a whole rung, and
 *  the font's travel run beside it starts anywhere along that rung (AGS Garamond: up to 1 mm from the middle). */
function gap(o: DesignObject, end: Vec2, next: DesignObject, start: Vec2): number {
  let d = len(sub(end, start));
  const r0 = rung(o, true);
  if (r0) d = Math.min(d, toRung(start, r0));
  const r1 = rung(next, false);
  if (r1) d = Math.min(d, toRung(end, r1));
  return d;
}

// The letters already sewn: the same glyph with the same S/E, wherever it stands, is not sewn again
// (a letter added at the start moves the others: they come from here, moved to their place).
type Sewn = { from: number; id: string; name: string | null; o: DesignObject }[];
const sewnCache = new Map<string, Sewn>();
const CACHE_MAX = 2000;
let sewings = 0;
/** How many letters were sewn (not taken from the cache) so far: for the tests of time. */
export const sewCount = () => sewings;

const shift = (v: Vec2 | undefined, d: Vec2): Vec2 | undefined => (v ? [v[0] + d[0], v[1] + d[1]] : undefined);
export function moved(o: DesignObject, d: Vec2): DesignObject {
  const r = { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((x) => ({ ...x, p: shift(x.p, d)!, ...(x.i ? { i: shift(x.i, d) } : {}), ...(x.o ? { o: shift(x.o, d) } : {}) })) })) } as DesignObject;
  if (o.start) r.start = shift(o.start, d);
  if (o.end) r.end = shift(o.end, d);
  return placesMapped(r, o, (p) => shift(p, d)!);
}
const r4 = (v: number) => Math.round(v * 1e4) / 1e4;
function keyOf(objs: DesignObject[], S: Vec2, E: Vec2, origin: Vec2): string {
  const d: Vec2 = [-origin[0], -origin[1]];
  return JSON.stringify([
    objs.map((o) => {
      const { id: _i, name: _n, ...rest } = moved(o, d);
      void _i, void _n;
      return rest;
    }),
    [r4(S[0] - origin[0]), r4(S[1] - origin[1]), r4(E[0] - origin[0]), r4(E[1] - origin[1])],
  ], (_k, v) => (typeof v === "number" ? r4(v) : v));
}

/**
 * A letter sewn from S to E: the font's order when the letter is already sewn in one go from the
 * font's S to the font's E; otherwise as a group of module m (satin) or reordered (tatami).
 */
/** Near a satin's outline, for the font's travel runs: they run on its middle, now and then near a rail. */
const INSIDE = 0.3;
function insideSatin(p: Vec2, rails: [Vec2[], Vec2[]]): boolean {
  const ring = [...rails[0], ...[...rails[1]].reverse()];
  let inside = false;
  let near = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) inside = !inside;
    near = Math.min(near, toRung(p, [a, b]));
  }
  return inside || near <= INSIDE;
}
/** The letter without the font's own travel runs: running pieces lying wholly inside the letter's satins.
 *  The font laid them under the column sewn after them; once the letter is sewn in another order they
 *  would pass over columns already sewn, so they go, and the satins are sewn with links of their own
 *  (rtl.ts, sewnSatins: under a column still to be sewn). Only when every other piece is a satin. */
export function withoutTravel(objs: DesignObject[]): DesignObject[] {
  const travel = travelRuns(objs);
  if (!travel.length) return objs;
  const ids = new Set(travel.map((t) => t.id));
  return objs.filter((o) => !ids.has(o.id));
}

// NOVAstitch (module q, data, Architect, B109, B110)
/** A letter with this much line out of its satins, in times its own diagonal, is filled with lines, not joined by them.
 *  Measured on every letter with travel runs: the bundled fonts sewn right up to 0.87, those filled with lines from 2.9. */
const FILLED = 1.5;
/** How finely a line is looked at along its way (mm). */
const STEP = 0.5;

/** The font's own travel runs of a letter, each with the satins it lies in (their ids); none when a
 *  running piece of the letter leaves the satins (then it is the letter's own line, not a travel run),
 *  nor when the letter has a filling: an area, or lines with their ends under the borders and the rest in sight. */
export const travelRuns = (objs: DesignObject[]): { id: string; in: string[] }[] => linesInSatins(objs).travel;

/** Whether a letter (its objects, all of them) has a filling between its satin borders, an area or lines, as travelRuns
 *  says; false when one of its other pieces leaves the satins: that letter never had travel runs. */
export const isFilled = (objs: DesignObject[]): boolean => linesInSatins(objs).filled;

/** The lines with their ends in the letter's satins: its travel runs, or, all of them, its filling. */
function linesInSatins(objs: DesignObject[]): { travel: { id: string; in: string[] }[]; filled: boolean } {
  const none = { travel: [], filled: false };
  const sewn = sewnOf(objs);
  const satins = sewn
    .map((o) => ({ id: o.id, r: satinRailsOnce(o) }))
    .filter((x): x is { id: string; r: [Vec2[], Vec2[]] } => !!x.r)
    .map((x) => {
      const pts = [...x.r[0], ...x.r[1]];
      const box = [Math.min(...pts.map((q) => q[0])) - INSIDE, Math.min(...pts.map((q) => q[1])) - INSIDE, Math.max(...pts.map((q) => q[0])) + INSIDE, Math.max(...pts.map((q) => q[1])) + INSIDE];
      return { ...x, box, has: (p: Vec2) => p[0] >= box[0] && p[0] <= box[2] && p[1] >= box[1] && p[1] <= box[3] && insideSatin(p, x.r) };
    });
  if (!satins.length) return none;
  const out: { id: string; in: string[] }[] = [];
  const lines: Vec2[][] = [];
  let area = false;
  for (const o of sewn) {
    if (satinRailsOnce(o)) continue;
    const pts = lineOf(o);
    const where = pts.map((p) => satins.filter((x) => x.has(p)).map((x) => x.id));
    if (!pts.length || where.some((w) => !w.length)) return none;
    area ||= o.stitch.type === "fill";
    out.push({ id: o.id, in: satins.map((x) => x.id).filter((id) => where.some((w) => w.includes(id))) });
    lines.push(pts);
  }
  const side = (from: number, to: number) => Math.max(...satins.map((x) => x.box[to])) - Math.min(...satins.map((x) => x.box[from]));
  const most = FILLED * Math.hypot(side(0, 2), side(1, 3));
  const steps = lines.flatMap((pts) => pts.slice(1).map((q, i) => ({ a: pts[i], q, l: len(sub(q, pts[i])) })));
  // looked at only where the lines, all of them, are long enough
  let inSight = 0;
  if (!area && steps.reduce((sum, { l }) => sum + l, 0) > most)
    for (const { a, q, l } of steps) {
      const n = Math.ceil(l / STEP);
      for (let k = 0; k < n && inSight <= most; k++) if (!satins.some((x) => x.has(along([a, q], (k + 0.5) / n)))) inSight += l / n;
    }
  return area || inSight > most ? { travel: [], filled: true } : { travel: out, filled: false };
}

/** The letter's pieces, sewn in an order that is not the font's, with their ties left to the program (boards B179, B180): the
 *  font allows them only where its own order starts and ends the letter, and the thread could start or be cut elsewhere with
 *  none. Also where the font says «no ties» on the whole letter (human decision-maker, rev 2895). `own`: only where this order
 *  starts, ends or cuts the thread; elsewhere, as at a jump, what the font says. */
export function tiesFree(objs: readonly DesignObject[], own = false): DesignObject[] {
  return objs.map((o, k) => {
    if (!o.ties) return o;
    const start = !own || o.ties === "both" || o.ties === "start" || !k || !!objs[k - 1].trimAfter;
    const end = !own || o.ties === "both" || o.ties === "end" || k === objs.length - 1 || !!o.trimAfter;
    return { ...o, ties: start && end ? "both" : start ? "start" : end ? "end" : "none" };
  });
}

/**
 * A letter sewn anew (`out`) keeps the start and the end its font (`objs`) gives a column, where the line that comes to it, or
 * leaves it, is one the program made: that line comes to the font's point, or leaves from it (rev 2970). Where the font cuts the
 * thread from a column to the next, there is no line: it is cut (rev 2979). The end of a column and
 * the start of the next are one place in the font: they are kept where both columns are still one after the other and sewn the
 * same way, else the thread would go the length of the column to meet the other half. Only a point elsewhere than where the column begins or
 * ends by itself: said again, that one moves nothing, but the engine begins from the other side and the column ends on the
 * other corner.
 */
function fontPoints(out: DesignObject[], objs: DesignObject[]): DesignObject[] {
  if (!objs.some((o) => o.stitch.type === "satin" && (o.start || o.end || o.trimAfter))) return out;
  const drawn = (o: DesignObject) => endsOf({ ...o, start: undefined, end: undefined } as DesignObject);
  const columns = (l: DesignObject[]) => sewnOf(l).filter((o) => o.stitch.type === "satin");
  const list = out.map((o) => ({ ...o }));
  const [font, here] = [columns(objs), columns(list)];
  const asFont = (x: DesignObject | undefined, src: DesignObject | undefined): boolean => {
    if (!x || !src) return !x && !src;
    const [a, b] = [drawn(src), drawn(x)];
    return x.id === src.id && !!a && !!b && same(a[0], b[0], 0.05) && same(a[1], b[1], 0.05);
  };
  const made = (o: DesignObject | undefined) => (o && o.stitch.type === "running" && o.paths.length === 1 && o.paths[0].nodes.length > 1 && !objs.some((x) => x.id === o.id) ? o : null);
  /** The made line's first or last point, moved from `was` to `to`. */
  const move = (line: DesignObject | null, last: boolean, was: Vec2, to: Vec2): boolean => {
    if (!line) return false;
    const sp = line.paths[0], at = last ? sp.nodes.length - 1 : 0;
    if (same(was, to, 0.05) || !same(sp.nodes[at].p, was, 0.05)) return false;
    line.paths = [{ ...sp, nodes: sp.nodes.map((n, j) => (j === at ? { p: to } : n)) }];
    if (last ? line.end : line.start) line[last ? "end" : "start"] = to;
    return true;
  };
  here.forEach((o, n) => {
    const m = font.findIndex((x) => x.id === o.id), src = font[m], k = list.indexOf(o);
    if (!asFont(o, src)) return;
    const [from, to] = drawn(o)!;
    if (src.start && !o.start && asFont(here[n - 1], font[m - 1]) && move(made(list[k - 1]), true, from, src.start)) o.start = src.start;
    if (src.end && !o.end && asFont(here[n + 1], font[m + 1]) && move(made(list[k + 1]), false, to, src.end)) o.end = src.end;
  });
  here.forEach((o, n) => {
    const m = font.findIndex((x) => x.id === o.id), next = here[n + 1], line = list[list.indexOf(o) + 1];
    if (!font[m]?.trimAfter || !next || o.trimAfter || !asFont(o, font[m]) || !asFont(next, font[m + 1]) || !made(line) || list[list.indexOf(line) + 1] !== next) return;
    list.splice(list.indexOf(line), 1);
    delete o.link;
    o.trimAfter = true;
  });
  return list;
}

/** How far apart a column is looked at along its way for the lines under it (mm). */
const UNDER_STEP = 0.5;
/** Where a line crosses a column: this near a side it runs along that side (share of the width). */
const AT_SIDE = 0.35;

/** Lost under a column: for this much of its way (mm), or for more than half a shorter one. */
const LOST = 1;
const lost = (steps: number, all: number): boolean => steps * UNDER_STEP >= LOST || steps * 2 > all;

/**
 * A letter sewn anew (`out`) keeps the underlay its font (`objs`) draws under a column as lines (rev 2985). Those lines go with
 * the font's order (withoutTravel): where a column had them along both sides and has them no more, it
 * has its own contour underlay, as far from the sides and with the stitches of the font's; where it had a line and is left with
 * nothing under it, its own centre walk. Of the column itself: it stays under it in whatever order it is sewn afterwards.
 */
export function fontUnderlay(out: DesignObject[], objs: DesignObject[]): DesignObject[] {
  // the font's (from -ltr900 on: recipe/todayWord.ts), not a line the program made the time before
  const runs = new Set(travelRuns(objs.filter((o) => !isLetterLink(o) || /-ltr9\d\d$/.test(o.id))).map((t) => t.id));
  if (!runs.size) return out;
  const linesBefore = (l: DesignObject[], k: number) => sewnOf(l.slice(0, k)).filter((o) => o.stitch.type === "running").map((o) => ({ o, pts: lineOf(o) }));
  // the stretches of a divided column are one column: as its first
  const seen = new Map<string, DesignObject["stitch"]>();
  const under = (o: DesignObject, k: number): DesignObject => {
    const st = o.stitch;
    if (st.type !== "satin" || st.contourUnderlay || st.underlayAuto) return o;
    const m = objs.findIndex((x) => x.stitch.type === "satin" && (x.id === o.id || o.id.startsWith(`${x.id}-`)));
    const rails = m < 0 ? null : satinRailsOnce(o);
    if (!rails) return o;
    const [was, now] = [linesBefore(objs, m).filter((l) => runs.has(l.o.id)), linesBefore(out, k)];
    if (!was.length) return o;
    let [all, sides, bare] = [0, 0, 0];
    const insets: number[] = [], lengths: number[] = [];
    let left = UNDER_STEP / 2;
    for (let i = 1; i < Math.min(rails[0].length, rails[1].length); i++) {
      const [a0, b0, a1, b1] = [rails[0][i - 1], rails[1][i - 1], rails[0][i], rails[1][i]];
      const l = len(sub(along([a1, b1], 0.5), along([a0, b0], 0.5)));
      for (; left < l; left += UNDER_STEP) {
        const [a, b] = [along([a0, a1], left / l), along([b0, b1], left / l)], w = len(sub(b, a));
        const at = (lines: typeof was) => lines.flatMap((x) => crossings(a, b, x.pts).map((t) => ({ t, o: x.o })));
        const both = (c: { t: number }[]) => c.some((x) => x.t < AT_SIDE) && c.some((x) => x.t > 1 - AT_SIDE);
        const [f, h] = [at(was), at(now)];
        all++;
        if (both(f) && !both(h)) {
          sides++;
          insets.push(Math.max(0, Math.min(...f.map((x) => x.t))) * w, Math.max(0, 1 - Math.max(...f.map((x) => x.t))) * w);
          for (const x of f) if (x.o.stitch.type === "running") lengths.push(x.o.stitch.length);
        }
        if (f.length && !h.length) bare++;
      }
      left -= l;
    }
    const middle = (v: number[]) => r4([...v].sort((x, y) => x - y)[v.length >> 1]);
    if (lost(sides, all)) return { ...o, stitch: { ...st, contourUnderlay: true, contourInset: middle(insets), contourInsetPct: 0, contourUnderlayRepeats: 1, underlayStitchLength: middle(lengths) } } as DesignObject;
    return lost(bare, all) && !st.centerWalk && !st.zigzagUnderlay ? ({ ...o, stitch: { ...st, centerWalk: true } } as DesignObject) : o;
  };
  return out.map((o, k) => {
    const column = o.span ? (o.visitOf ?? o.id) : null, known = column && seen.get(column);
    if (known) return { ...o, stitch: known } as DesignObject;
    const now = under(o, k);
    if (column) seen.set(column, now.stitch);
    return now;
  });
}

/** Where a line crosses the stitch from `a` to `b`: 0 at `a`, 1 at `b`, as far as a tenth of it outside. */
function crossings(a: Vec2, b: Vec2, line: Vec2[]): number[] {
  const d = sub(b, a);
  return line.slice(1).flatMap((q, i) => {
    const [e, w] = [sub(q, line[i]), sub(line[i], a)], c = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(c) < 1e-9) return [];
    const [t, u] = [(w[0] * e[1] - w[1] * e[0]) / c, (w[0] * d[1] - w[1] * d[0]) / c];
    return u >= 0 && u < 1 && t > -0.1 && t < 1.1 ? [t] : [];
  });
}

/** `bodyFirst` (rtl.ts): the letter's sign, the dot of an i or an accent, is reached from its body, up to so far (mm). */
export function sewLetter(objs: DesignObject[], S: Vec2, E: Vec2, endsBy: EndsOf = endsOf, bodyFirst?: number): DesignObject[] {
  const base = glyphEnds(objs, endsBy);
  if (!base) return objs.map((o) => ({ ...o }));
  if (same(S, base.start, 1e-4) && same(E, base.end, 1e-4) && continuous(objs, endsBy)) return objs.map((o) => ({ ...o }));
  // NOVAstitch (module q, data, Architect, B109, B110): a letter with a filling keeps the order it is drawn in: any other puts
  // the filling over its borders, or its links in sight; the start and the end are its first piece's and its last's
  if (isFilled(objs)) {
    const [first, last] = [sewnOf(objs)[0], sewnOf(objs).at(-1)];
    const [s, e] = [!same(S, base.start, 1e-4), !same(E, base.end, 1e-4)];
    return objs.map((o) => ({ ...o, ...(s && o === first ? { start: S } : {}), ...(e && o === last ? { end: E } : {}) }));
  }
  const origin = sewnOf(objs)[0].paths.find((sp) => sp.nodes.length)!.nodes[0].p;
  const key = (endsBy === endsOf ? "" : "real ") + (bodyFirst === undefined ? "" : `body ${bodyFirst} `) + keyOf(objs, S, E, origin);
  let plan = sewnCache.get(key);
  if (!plan) {
    sewings++;
    const out = fontUnderlay(fontPoints(sewGlyph(withoutTravel(objs), S, E, "ltr", endsBy, bodyFirst), objs), objs);
    // each object kept with the glyph object it comes from (its id and name follow that one's)
    plan = out.map((o) => {
      const from = objs.findIndex((x) => o.id === x.id || o.id.startsWith(`${x.id}-`));
      const src = objs[from];
      return { from, id: src ? o.id.slice(src.id.length) : o.id, name: src && o.name.startsWith(src.name) ? o.name.slice(src.name.length) : null, o: moved(o, [-origin[0], -origin[1]]) };
    });
    if (sewnCache.size >= CACHE_MAX) sewnCache.delete(sewnCache.keys().next().value!);
    sewnCache.set(key, plan);
  }
  return plan.map(({ from, id, name, o }) => {
    const src = objs[from];
    return { ...moved(o, origin), id: src ? src.id + id : id, name: src && name !== null ? src.name + name : o.name } as DesignObject;
  });
}

/** Between this letter and the next: trim, jump or joining stitch, on the letter's last object; unset: as it was. */
export function linked(objs: DesignObject[], link: LetterLink | undefined): DesignObject[] {
  if (!link || !objs.length) return objs;
  const k = objs.map((o) => o.visible !== false).lastIndexOf(true);
  if (k < 0) return objs;
  const { link: _l, ...rest } = objs[k];
  void _l;
  const last = (link === "trim" ? { ...rest, trimAfter: true } : { ...rest, trimAfter: false, link }) as DesignObject;
  return [...objs.slice(0, k), last, ...objs.slice(k + 1)];
}

// NOVAstitch (module q, data, Architect, B99)
/** The font's own link after a letter: inside a word, where the letter does not say it itself. «join» only as far as the design
 *  sews straight (sewThrough): with the letters set apart, or an end moved, it would sew over nothing, and the program decides. */
export function fontLinked(objs: DesignObject[], { link, follows }: Pick<PlacedLetter, "link" | "follows">, next: DesignObject[] | undefined, doc: StitchDocument | undefined): DesignObject[] {
  if (link === "join") {
    const [a, b] = [glyphEnds(objs)?.end, next && glyphEnds(next)?.start];
    if (!a || !b || tooFar(a, b, limitOf(doc))) return objs;
  }
  const last = objs.filter((o) => o.visible !== false).at(-1);
  return link && follows && last && !last.trimAfter && !last.link ? linked(objs, link) : objs;
}

/** A letter of a joined script (font.link «join») is drawn to be sewn as it is, from where the one before ends to where the
 *  next begins: any other way leaves its line. So is one in several colours or with a stop: another order
 *  mixes them, and loses the stop. Null: sewn by the lettering's rules, or by the start or end
 *  set by the person or, in a joined script, by the font (glyph.start, glyph.end). */
const asDrawn = (letters: PlacedLetter[], i: number, nova: LetteringNova, at: LetterPlace | undefined): DesignObject[] | null =>
  ((letters[i].link === "join" && !letters[i].font) || letters[i].inOrder) && (nova.ends ?? "font") === "font" && !manualOf(nova, letters, i)
    ? // every piece has its start and its end: marked as by a recipe, for «Ottimizza» to have them free too (recipe/without.ts);
      // not where the order is the letter's own
      at && !letters[i].inOrder ? marked(letters[i].objs, letters[i], at) : letters[i].objs.map((o) => ({ ...o }))
    : null;

/** The whole lettering sewn letter by letter, by its choices: each letter's objects in their order. */
export function sewLettering(letters: PlacedLetter[], nova: LetteringNova = {}, recipes?: readonly (DesignObject[] | null)[], endsBy: EndsOf = endsOf): DesignObject[][] {
  const lastSewn = letters.map((l) => sewnOf(l.objs).length > 0).lastIndexOf(true);
  return letters.map((l, i) => {
    const e = letterEnds(letters, i, nova, endsBy);
    // NOVAstitch (module q, data, Architect): a letter with a recipe in its font (.nsd) is sewn by it
    const way = recipes?.[i] ?? (e ? sewLetter(l.objs, e.start, e.end, endsBy) : l.objs.map((o) => ({ ...o })));
    const objs = l.drawn ? fontUnderlay(way, l.drawn) : way;
    return tiesFree(i < lastSewn ? linked(objs, nova.link) : objs, true);
  });
}

// --- the lettering as the layout makes it --------------------------------------------------

/** The letters of a lettering's objects (embroidery fonts: text.letter), in order; null: none. */
export function lettersOf(objs: DesignObject[]): PlacedLetter[] | null {
  const out: PlacedLetter[] = [];
  // a letter is one also where its colours are sewn with those of the others (sameColours.ts, rev 2782)
  const known = new Map<number, PlacedLetter>();
  for (const o of objs) {
    const n = o.text?.letter;
    if (n === undefined) return null;
    const mine = known.get(n);
    if (mine) mine.objs.push(o);
    else {
      const l: PlacedLetter = { letter: n, char: o.text?.glyph ?? "", objs: [o] };
      known.set(n, l);
      out.push(l);
    }
  }
  return out.length ? out : null;
}

/** The characters of the letters, letter 1 first (text.letter), for carryManual. */
const charsOf = (letters: PlacedLetter[]): string[] => {
  const out: string[] = [];
  for (const l of letters) out[l.letter - 1] = l.char;
  return Array.from(out, (c) => c ?? "");
};

/**
 * The lettering «a rami» as the layout makes it (module 0's text pass, after layoutText): each
 * letter sewn by the lettering's choices. `before`: the lettering's objects before the edit; the
 * starts and ends by hand follow the letters still there (renumbered). Returns the objects and the
 * spec (changed only when the choices by hand were renumbered or lost). Not an embroidery font, or
 * nothing to change: the same objects.
 */
// --- module r's path optimizer: a lettering it optimizes is left to it (agreed with r, 07/12) -------
//
// When r has optimized a lettering (doc.nova.optimizations, by its group), r's own text pass
// (r.lettering, after k.rami) chooses the order and the starts and ends: k.rami then gives the letters
// as the layout makes them (the font's order, no links of k), and keeps the choices by hand in the spec
// for r to read. r says which letterings are its own through this hook; nothing registered: none.

type Owns = (spec: TextSpec, doc: StitchDocument | undefined) => boolean;
const owners = new Set<Owns>();
/** Module r: tell k which letterings r orders (true: k.rami leaves order and S/E to r), from the spec and
 *  the design the lettering goes into (the text pass's context; undefined where there is none). Returns the remover. */
export function registerLetteringOwner(owns: Owns): () => void {
  owners.add(owns);
  return () => void owners.delete(owns);
}
export const ownedElsewhere = (spec: TextSpec, doc: StitchDocument | undefined) => [...owners].some((owns) => owns(spec, doc));

/** The letter as the font draws it, for its underlay: where the file keeps its lines apart (nsdFont.ts, `today`). */
export const drawnOf = (l: PlacedLetter, at: LetterPlace | undefined): Pick<PlacedLetter, "drawn"> => {
  const drawn = todaysLetter(l, at);
  return drawn ? { drawn } : {};
};

export function letteringPass(spec: TextSpec, objs: DesignObject[], before?: DesignObject[], doc?: StitchDocument, places?: ReadonlyMap<number, LetterPlace>, recipes?: readonly (DesignObject[] | null)[], endsBy: EndsOf = endsOf): { objs: DesignObject[]; spec: TextSpec } {
  const letters = lettersOf(objs);
  if (!letters) return { objs, spec };
  if (places)
    for (const l of letters) {
      const at = places.get(l.letter);
      Object.assign(l, fontEnds(l, at), drawnOf(l, at), at?.glyph.fromFile ? { ids: l.objs.map((o) => at.ids.get(o.id)) } : {}, at?.link ? { link: at.link, follows: at.follows } : {}, at?.glyph.fromFile && (new Set(at.glyph.colors).size > 1 || at.glyph.objects.some((o) => o.stopAfter)) ? { inOrder: true } : {});
    }
  keepBase(spec.group, letters);
  const given = (spec.nova ?? {}) as LetteringNova;
  let nova = given;
  const old = before && lettersOf(before);
  if (old && nova.manual && Object.keys(nova.manual).length) {
    const manual = carryManual(charsOf(old), charsOf(letters), nova.manual);
    if (JSON.stringify(manual) !== JSON.stringify(nova.manual)) {
      nova = { ...nova, manual };
      if (!Object.keys(manual).length) delete nova.manual;
    }
  }
  const next: TextSpec = nova === given ? spec : { ...spec, nova: nova as TextNova };
  const ways = recipes;
  if (letters.some((l) => l.link || l.inOrder)) recipes = letters.map((l, i) => ways?.[i] ?? asDrawn(letters, i, nova, places?.get(l.letter)));
  const byFont = !nova.link && !ownedElsewhere(spec, doc);

  // r orders this lettering: the letters as laid out, the choices by hand carried in the spec for r
  const sewn = ownedElsewhere(spec, doc) ? letters.map((l) => l.objs.map((o) => ({ ...o }))) : sewLettering(letters, nova, recipes, endsBy);
  const out = sewn.flatMap((group, i) => {
    const text = letters[i].objs[0].text!;
    // the links added inside a letter belong to it (its spec, its number and glyph); every object gets
    // the one nova of the spec (letters from the cache carry an earlier, equal copy): module 0's
    // settleTexts compares it by identity, and a lettering whose members differ becomes plain shapes
    return (byFont ? fontLinked(group, letters[i], sewn[i + 1], doc) : group).map((o) => {
      const own = { ...(o.text ?? text) };
      if (next.nova) own.nova = next.nova;
      else delete own.nova;
      // the font's minimum jump (3 mm on every glyph) and its forced lock (on each glyph's last object,
      // protect.ts) stay in the font: the lettering follows the design's thresholds (the human decision-maker, 07/12)
      // and locks only where a trim is (rev 1988 point 6); the ones set on the lettering by hand are carried
      // by carryOver (module 0)
      const { minJump: _font, forceLock: _lock, ...rest } = o;
      return { ...rest, text: own } as DesignObject;
    });
  });
  return { objs: out, spec: next };
}

// --- the lettering in the document: the markers and commands of module b (06/12) ------------
//
// Module b draws each letter's S and E on the canvas and lets the user drag them (or double-click to
// put them back): it reads the objects in the document (sewn: parts and links included) through
// letterMarkers and snapToLetter, and changes the lettering only through the two commands below, by
// letter number (text.letter, from 1). A place by hand is kept on the letter as the layout makes it
// (the font's pieces, in the font's order), so the commands work on the letters of the last layout
// (baseLetters), not on the sewn objects.

/** A link added inside a letter when it was sewn (it has no S/E of its own): k's -ltrN/-rtlN, and the
 *  runs module r's path optimizer adds (-rpN, agreed with r on 07/12). */
export const isLetterLink = (o: DesignObject): boolean => o.stitch.type === "running" && /-(ltr|rtl|rp)\d+$/.test(o.id);

const lineOfLetter = (objs: DesignObject[]) => sewnOf(objs).filter((o) => !isLetterLink(o));

/** Each letter's S and E as sewn in the document, and which of them were set by hand; null: not a lettering «a rami». */
export function letterMarkers(objs: DesignObject[]): { letter: number; char: string; start: Vec2; end: Vec2; manual: { start: boolean; end: boolean } }[] | null {
  const letters = lettersOf(objs);
  if (!letters) return null;
  const nova = (objs[0].text?.nova ?? {}) as LetteringNova;
  return letters.flatMap((l, i) => {
    const s = sewnOf(l.objs);
    const a = s.length ? endsOf(s[0]) : null;
    const b = s.length ? endsOf(s[s.length - 1]) : null;
    if (!a || !b) return [];
    const m = manualOf(nova, letters, i);
    return [{ letter: l.letter, char: l.char, start: a[0], end: b[1], manual: { start: !!m?.start, end: !!m?.end } }];
  });
}

/** The point of letter `letter`'s shape nearest p (a marker dragged along it); null: no such letter. */
export function snapToLetter(objs: DesignObject[], letter: number, p: Vec2): Vec2 | null {
  const l = lettersOf(objs)?.find((x) => x.letter === letter);
  if (!l) return null;
  const pieces = lineOfLetter(l.objs);
  const ref = refOf(pieces, p);
  return ref && pointOf(pieces, ref);
}

// The letters of each lettering as the layout last made them (before sewing), by text.group.
const bases = new Map<string, PlacedLetter[]>();
const BASES_MAX = 200;
/** Keep a lettering's letters as the layout made them (the pass, and the opening of a design). */
export function keepBase(group: string, letters: PlacedLetter[]): void {
  bases.delete(group);
  if (bases.size >= BASES_MAX) bases.delete(bases.keys().next().value!);
  bases.set(group, letters);
}
/** The lettering's letters as the layout made them, if they still are the ones in the document. */
export function baseLetters(group: string, objs: DesignObject[]): PlacedLetter[] | null {
  const base = bases.get(group);
  // a word may be sewn from its last letter (recipe/joined.ts)
  const now = lettersOf(objs)?.sort((a, b) => a.letter - b.letter);
  if (!base || !now || base.length !== now.length) return null;
  return base.every((l, i) => l.letter === now[i].letter && l.char === now[i].char) ? base : null;
}

/** The same nova on every member (one object: the letters must keep sharing one spec). */
function withNova(doc: StitchDocument, group: string, nova: LetteringNova): StitchDocument {
  const shared = nova as TextNova;
  return { ...doc, objects: doc.objects.map((o) => (o.text?.group === group ? ({ ...o, text: { ...o.text, nova: shared } } as DesignObject) : o)) };
}
const membersOf = (doc: StitchDocument, group: string) => doc.objects.filter((o) => o.text?.group === group);

/** k.lettering.split: «Spezza in caratteri» (module b's menu): nova.split on the whole lettering; once true, it stays. */
export function splitLettering(doc: StitchDocument, p: { group: string }): StitchDocument {
  const objs = membersOf(doc, p.group);
  if (!objs.length || !lettersOf(objs)) return doc;
  const nova = (objs[0].text!.nova ?? {}) as LetteringNova;
  if (nova.split && objs.every((o) => (o.text!.nova as LetteringNova | undefined)?.split)) return doc;
  return withNova(doc, p.group, { ...nova, split: true });
}

export interface SetEndsParams {
  group: string;
  /** text.letter, from 1. */
  letter: number;
  /** A point in design mm (snapped to the letter here): kept by hand; null: back to the font or the rule; absent: unchanged. */
  start?: Vec2 | null;
  end?: Vec2 | null;
}

/** k.lettering.setEnds: a letter's S and/or E moved by hand (module b's markers), or put back (double click). */
export function setLetterEnds(doc: StitchDocument, p: SetEndsParams): StitchDocument {
  const objs = membersOf(doc, p.group);
  const letters = objs.length ? baseLetters(p.group, objs) : null;
  const i = letters ? letters.findIndex((l) => l.letter === p.letter) : -1;
  if (!letters || i < 0) return doc;
  const given = (objs[0].text!.nova ?? {}) as LetteringNova;
  let nova = given;
  for (const which of ["start", "end"] as const) {
    const v = p[which];
    if (v === undefined) continue;
    nova = v === null ? resetManual(nova, letters, i, which) : setManual(nova, letters, i, which, v);
  }
  if (nova === given) return doc;
  if (nova.manual && !Object.keys(nova.manual).length) {
    nova = { ...nova };
    delete nova.manual;
  }
  return withNova(doc, p.group, nova);
}
