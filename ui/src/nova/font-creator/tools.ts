// Module k (Font Creator): the tools that work on many glyphs at once, or make
// one from another (brief, steps 8, 9, 10, 11).
//
// - «Applica a tutte»: density, compensation, underlay and minimum stitch
//   length of the open glyph go to every other glyph, per stitch type, except
//   what was retouched by hand on a glyph (its `edited` list, k.32).
// - «Componi accento»: the base letter copied, the sign added as an object of
//   its own that the user moves (k.36).
// - «Crea la versione destra→sinistra»: each glyph sewn the other way round,
//   objects in reverse order, start and end swapped; the user retouches it (k.38).
// - «Rasafilo tra i pezzi»: none by default; a glyph of separate pieces gets
//   the proposal (a trim after each piece but the last).

import { defaultStitch, objectBoundsCached, type Box } from "../../lib/geometry";
import type { DesignObject, StitchParams } from "../../types";
import { guideValue } from "./guides";
import { inkBounds } from "./glyphs";
import { emptyGlyph, glyphOf, type FontProject } from "./model";

// --- «Applica a tutte» ------------------------------------------------------------

export type ApplyGroup = "density" | "compensation" | "underlay" | "minStitch";
export const APPLY_GROUPS: ApplyGroup[] = ["density", "compensation", "underlay", "minStitch"];

/** The stitch parameters of each group (keys of the stitch settings). */
const STITCH_KEYS: Record<Exclude<ApplyGroup, "minStitch">, RegExp> = {
  density: /^(spacing|rowSpacing|endRowSpacing)$/,
  compensation: /^(pullComp|pullCompPct|pushComp)$/,
  underlay: /nderlay|^centerWalk|^contourInset|^zigzagInset/,
};

type Params = Record<string, unknown>;

/** A group's values on an object (stitch settings, or the object's minimum stitch). */
function valuesOf(o: DesignObject, g: ApplyGroup): Params {
  if (g === "minStitch") return { minStitch: o.minStitch };
  const st = o.stitch as unknown as Params;
  return Object.fromEntries(Object.keys(st).filter((k) => STITCH_KEYS[g].test(k)).map((k) => [k, st[k]]));
}

function withValues(o: DesignObject, g: ApplyGroup, v: Params): DesignObject {
  if (g === "minStitch") return v.minStitch === undefined ? (({ minStitch: _, ...rest }) => rest as DesignObject)(o) : { ...o, minStitch: v.minStitch as number };
  // the keys of the group this object has, and those the source has
  const st = { ...(o.stitch as unknown as Params) };
  for (const k of Object.keys(st)) if (STITCH_KEYS[g].test(k) && !(k in v)) delete st[k];
  return { ...o, stitch: { ...st, ...v } as unknown as StitchParams };
}

const same = (a: Params, b: Params) => JSON.stringify(a, Object.keys(a).sort()) === JSON.stringify(b, Object.keys(b).sort());

/** The groups changed on objects that were there before (a retouch by hand; new objects aren't one). */
export function groupsChanged(before: DesignObject[], after: DesignObject[]): ApplyGroup[] {
  const was = new Map(before.map((o) => [o.id, o]));
  return APPLY_GROUPS.filter((g) =>
    after.some((o) => {
      const b = was.get(o.id);
      return b && b.stitch.type === o.stitch.type && !same(valuesOf(b, g), valuesOf(o, g));
    }),
  );
}

/**
 * The open glyph's settings to every other glyph, per stitch type (the first
 * object of each type is the model). A glyph keeps a group it had retouched.
 */
export function applyToAll(f: FontProject, from: string, groups: ApplyGroup[]): { font: FontProject; changed: string[]; kept: string[] } {
  const model = new Map<string, DesignObject>();
  for (const o of glyphOf(f, from).objects) if (!model.has(o.stitch.type)) model.set(o.stitch.type, o);
  const glyphs = { ...f.glyphs };
  const changed: string[] = [];
  const kept: string[] = [];
  for (const [ch, g] of Object.entries(f.glyphs)) {
    if (ch === from || !g.objects.length) continue;
    const mine = groups.filter((x) => !g.edited.includes(x));
    if (mine.length < groups.length) kept.push(ch);
    let touched = false;
    const objects = g.objects.map((o) => {
      const m = model.get(o.stitch.type);
      if (!m) return o;
      let n = o;
      for (const x of mine) n = withValues(n, x, valuesOf(m, x));
      if (n !== o && JSON.stringify(n) !== JSON.stringify(o)) touched = true;
      return n;
    });
    if (touched) {
      glyphs[ch] = { ...g, objects };
      changed.push(ch);
    }
  }
  return { font: { ...f, glyphs }, changed: changed.sort(), kept: kept.sort() };
}

// --- «Componi accento» --------------------------------------------------------------

/** The base letter and the sign of an accented character (à → a, grave). */
export function accentOf(ch: string): { base: string; sign: "grave" | "acute" } | null {
  const d = ch.normalize("NFD");
  if (d.length !== 2) return null;
  const sign = d[1] === "̀" ? "grave" : d[1] === "́" ? "acute" : null;
  return sign ? { base: d[0], sign } : null;
}

/** A sign over the base letter: a short satin column, slanted, between the x-height and the ascender. */
function signObject(f: FontProject, ink: Box, sign: "grave" | "acute", id: string): DesignObject {
  const x = guideValue(f.guides, "xHeight");
  const asc = guideValue(f.guides, "ascender");
  const w = Math.max(guideValue(f.guides, "stemMin"), guideValue(f.guides, "lowerStem") * 0.8);
  const y0 = -x - (asc - x) * 0.25;
  const y1 = -asc;
  const cx = ink.x + ink.w / 2;
  const dx = (asc - x) * 0.3;
  const [p0, p1]: [number, number][] = sign === "grave" ? [[cx - dx, y1], [cx + dx, y0]] : [[cx - dx, y0], [cx + dx, y1]];
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const nx = (-(p1[1] - p0[1]) / len) * (w / 2);
  const ny = ((p1[0] - p0[0]) / len) * (w / 2);
  return {
    id,
    name: sign === "grave" ? "accento grave" : "accento acuto",
    thread: f.threads[0]?.id ?? "k1",
    visible: true,
    locked: false,
    trimAfter: false,
    stopAfter: false,
    paths: [
      { closed: false, nodes: [{ p: [p0[0] + nx, p0[1] + ny] }, { p: [p1[0] + nx, p1[1] + ny] }] },
      { closed: false, nodes: [{ p: [p0[0] - nx, p0[1] - ny] }, { p: [p1[0] - nx, p1[1] - ny] }] },
    ],
    stitch: defaultStitch("satin") as DesignObject["stitch"],
  } as DesignObject;
}

/**
 * The accented glyph made from its base letter: the letter copied (an i
 * without its dot), the sign added as its own object, to move by hand.
 * Null: no base letter digitized yet.
 */
export function composeAccent(f: FontProject, ch: string): FontProject | null {
  const a = accentOf(ch);
  if (!a) return null;
  const base = glyphOf(f, a.base);
  if (!base.objects.length) return null;
  let objs = base.objects;
  // the dot of the i: what sits wholly over the x-height
  if (a.base === "i") {
    const x = guideValue(f.guides, "xHeight");
    const body = objs.filter((o) => {
      const b = objectBoundsCached(o);
      return !b || b.y + b.h > -x + 0.01;
    });
    if (body.length) objs = body;
  }
  const copy = objs.map((o, i) => ({ ...structuredClone(o), id: `acc${i + 1}` }));
  const ink = inkBounds(copy)!;
  const sign = signObject(f, ink, a.sign, `acc${copy.length + 1}`);
  return { ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), ...glyphOf(f, ch), objects: [...copy, sign], margins: base.margins, status: "doing" } } };
}

// --- destra → sinistra ----------------------------------------------------------------

/** A glyph sewn the other way round: the objects in reverse order, each one's start and end swapped. */
export function reversedGlyph(objs: DesignObject[]): DesignObject[] {
  return [...objs].reverse().map((o) => {
    const { start, end, ...rest } = o;
    return { ...rest, ...(end ? { start: end } : {}), ...(start ? { end: start } : {}) } as DesignObject;
  });
}

/** «Crea la versione destra→sinistra»: every digitized glyph gets its right-to-left version. */
export function makeRtl(f: FontProject): FontProject {
  const glyphs = { ...f.glyphs };
  for (const [ch, g] of Object.entries(f.glyphs)) if (g.objects.length) glyphs[ch] = { ...g, rtlObjects: reversedGlyph(g.objects) };
  return { ...f, glyphs, rtl: true };
}

// --- rasafili ------------------------------------------------------------------------------

/** The glyph's pieces, in sewing order: the indices where a piece ends (but the last). */
export function pieceEnds(objs: DesignObject[], gap = 0.5): number[] {
  const ends: number[] = [];
  let piece: Box | null = null;
  objs.forEach((o, i) => {
    const b = objectBoundsCached(o);
    if (!b) return;
    const touches = piece && b.x <= piece.x + piece.w + gap && b.x + b.w >= piece.x - gap && b.y <= piece.y + piece.h + gap && b.y + b.h >= piece.y - gap;
    if (piece && !touches) {
      ends.push(i - 1);
      piece = b;
    } else
      piece = piece
        ? { x: Math.min(piece.x, b.x), y: Math.min(piece.y, b.y), w: Math.max(piece.x + piece.w, b.x + b.w) - Math.min(piece.x, b.x), h: Math.max(piece.y + piece.h, b.y + b.h) - Math.min(piece.y, b.y) }
        : b;
  });
  return ends;
}

/** «Rasafilo tra i pezzi»: a trim after each piece but the last. */
export const trimPieces = (objs: DesignObject[]): DesignObject[] => {
  const ends = new Set(pieceEnds(objs));
  return objs.map((o, i) => (ends.has(i) && !o.trimAfter ? { ...o, trimAfter: true } : o));
};
