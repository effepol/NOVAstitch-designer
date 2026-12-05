// Module k (Font Creator): a glyph's geometry as the lettering sees it.
// A glyph's objects are in mm, baseline at y = 0, y down. When saved its ink
// starts at its left margin (Ink/Stitch's min_x, the glyph's left side bearing)
// and its advance is left margin + ink width + right margin (horiz_adv_x), as
// lib/fonts.ts reads it back (loadEmbroidery: the glyph's left edge and the
// baseline; the lettering adds min_x before a glyph and advance − min_x after).

import { emptyDoc } from "../../store";
import { flatten, type Box } from "../../lib/geometry";
import { mapGeometry, markerPaths } from "../../lib/textLayout";
import type { DesignObject, StitchDocument, SubPath } from "../../types";
import { guideValue } from "./guides";
import { glyphOf, type FontProject } from "./model";

/** mm per px (Ink/Stitch's font.json lengths are px at 96 dpi). */
export const PX = 25.4 / 96;
export const mmToPx = (mm: number) => mm / PX;

/** Rounding for what is written (stable files: test k.35). */
export const r3 = (v: number) => {
  const r = Math.round(v * 1000) / 1000;
  return Object.is(r, -0) ? 0 : r;
};

/** The ink of a glyph: every path, guide and pattern lines too (as the lettering measures it). */
export const inkBounds = (objs: DesignObject[]): Box | null =>
  pathsBounds(objs.flatMap((o) => [...o.paths, ...markerPaths(o)]));

/** The bounds of sub-paths (curves flattened). */
export function pathsBounds(paths: SubPath[]): Box | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const sp of paths)
    for (const [x, y] of flatten(sp, 12)) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  return isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** Objects moved by (dx, dy), with everything that belongs to them. */
export const moved = (
  objs: DesignObject[],
  dx: number,
  dy: number,
): DesignObject[] =>
  dx || dy
    ? objs.map((o) => mapGeometry(o, ([x, y]) => [x + dx, y + dy], null))
    : objs;

/** A glyph's side margins in mm (its own, or the font's side margin guide). */
export function marginsOf(
  f: FontProject,
  ch: string,
): { left: number; right: number } {
  const m = glyphOf(f, ch).margins;
  if (m) return m;
  const s = guideValue(f.guides, "sideBearing");
  return { left: s, right: s };
}

/** A glyph as saved: its ink moved to its left margin; its advance in mm. Null: nothing digitized. */
export function placedGlyph(
  f: FontProject,
  ch: string,
): { objects: DesignObject[]; advance: number; ink: Box } | null {
  const objs = glyphOf(f, ch).objects;
  const b = inkBounds(objs);
  if (!b || !objs.length) return null;
  const m = marginsOf(f, ch);
  return {
    objects: moved(objs, m.left - b.x, 0),
    advance: m.left + b.w + m.right,
    ink: { ...b, x: m.left },
  };
}

/** The characters that have a glyph, in grid order (then any other). */
export function doneChars(f: FontProject, order: readonly string[]): string[] {
  const has = (c: string) => glyphOf(f, c).objects.length > 0;
  return [
    ...order.filter(has),
    ...Object.keys(f.glyphs)
      .filter((c) => !order.includes(c) && has(c))
      .sort(),
  ];
}

/** A design holding objects in the font's threads. */
export function designOf(
  f: FontProject,
  objects: DesignObject[],
  name = f.info.name || "font",
): StitchDocument {
  return {
    ...emptyDoc(),
    name,
    threads: f.threads.map((t) => ({ ...t })),
    objects,
  };
}

/**
 * A text set with the font as the lettering sets it (mm at the font's own
 * height, first line only): each glyph at its place, kerning between pairs.
 * The Font Creator's «AB» (test k.7), the preview and the test sheet use it.
 */
export function setText(f: FontProject, text: string): DesignObject[] {
  const out: DesignObject[] = [];
  const kern = (f.info.kerning_pairs ?? {}) as Record<string, number>;
  const space = (Number(f.info.horiz_adv_x_space) || 20) * PX;
  let x = 0;
  let last: string | null = null;
  let n = 0;
  for (const ch of Array.from(text.split("\n")[0] ?? "")) {
    const g = ch === " " ? null : placedGlyph(f, ch);
    if (!g) {
      x += space;
      last = null;
      continue;
    }
    const k =
      last !== null ? (kern[`${last} ${ch}`] ?? kern[last + ch] ?? 0) * PX : 0;
    // the lettering: x += min_x − kerning, the glyph from its left edge, then x += advance − min_x
    x -= k;
    for (const o of moved(g.objects, x, 0))
      out.push({ ...o, id: `${o.id}-${n}` });
    x += g.advance;
    last = ch;
    n++;
  }
  return out;
}

/** SVG path data of sub-paths (handles are absolute points), rounded. */
export const pathD = (sps: SubPath[]): string =>
  sps
    .map((sp) => {
      const n = sp.nodes;
      if (!n.length) return "";
      const p = (v: [number, number]) => `${r3(v[0])} ${r3(v[1])}`;
      let d = `M${p(n[0].p)}`;
      const segs = sp.closed ? n.length : n.length - 1;
      for (let i = 0; i < segs; i++) {
        const a = n[i];
        const b = n[(i + 1) % n.length];
        d +=
          a.o || b.i
            ? `C${p(a.o ?? a.p)} ${p(b.i ?? b.p)} ${p(b.p)}`
            : `L${p(b.p)}`;
      }
      return sp.closed ? d + "Z" : d;
    })
    .join("");
