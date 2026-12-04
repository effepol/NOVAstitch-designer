// Module k (Font Creator): the glyph file of a variant (ltr.svg, rtl.svg) as
// Ink/Stitch keeps it: one Inkscape document in mm, one hidden layer
// "GlyphLayer-<character>" per glyph, a guide labelled "baseline". The user
// never sees layer names, the guide or their order (decision of the brief):
// saving writes them. Reading uses the extractor the lettering uses
// (inkFontPack.mjs extractGlyphs), so what the Font Creator reads back is
// what the lettering sews.

import { extractGlyphs } from "../../lib/inkFontPack.mjs";
import type { DesignObject, Thread } from "../../types";
import type { FontEngine } from "./engine";
import { designOf, inkBounds, moved, PX, r3 } from "./glyphs";
import type { FontProject } from "./model";
import { guideValue } from "./guides";

/** One glyph of a variant: its character and its objects as saved (mm, baseline at y = 0). */
export interface VariantGlyph {
  char: string;
  objects: DesignObject[];
  advance: number;
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** A character as part of an id: its code points ("A" → "u41"). */
const idOf = (ch: string) => "u" + Array.from(ch, (c) => c.codePointAt(0)!.toString(16)).join("-");

const HEAD_NS =
  'xmlns="http://www.w3.org/2000/svg" xmlns:svg="http://www.w3.org/2000/svg" xmlns:inkstitch="http://inkstitch.org/namespace" xmlns:filum="https://github.com/benkl/filum#namespace" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" xmlns:xlink="http://www.w3.org/1999/xlink"';

/** What the engine's SVG export holds: its metadata, its definitions (command symbols) and its drawing. */
function parts(svg: string): { metadata: string; defs: string; body: string } {
  const metadata = /<metadata>[\s\S]*?<\/metadata>/.exec(svg)?.[0] ?? "";
  const defs = /<defs>([\s\S]*?)<\/defs>/.exec(svg)?.[1] ?? "";
  const open = /<svg\b[^>]*>/.exec(svg);
  let body = open ? svg.slice(open.index + open[0].length, svg.lastIndexOf("</svg>")) : "";
  body = body.replace(/<metadata>[\s\S]*?<\/metadata>/, "").replace(/<defs>[\s\S]*?<\/defs>/, "");
  // the export's own layer becomes a plain group: one layer per glyph in the file
  body = body.replace(/(<g\b[^>]*?)\s+inkscape:groupmode="layer"/g, "$1");
  return { metadata, defs, body: body.trim() };
}

/** The symbols of a <defs> block, by id (each written once). */
const symbols = (defs: string) => [...defs.matchAll(/<symbol\b[\s\S]*?<\/symbol>/g)].map((m) => ({ id: /id="([^"]*)"/.exec(m[0])?.[1] ?? m[0], text: m[0] }));

/**
 * Every element of a glyph's body with an id of its own: Ink/Stitch asks each
 * element of a glyph for its id when it loads a font (lettering/glyph.py), and an
 * element without one stops the loading (tried with Ink/Stitch's code, 04/12).
 */
export function withIds(body: string, prefix: string): string {
  let n = 0;
  return body.replace(/<([A-Za-z][\w:.-]*)((?:\s[^>]*?)?)(\/?)>/g, (all, name: string, attrs: string, end: string) =>
    /\sid\s*=/.test(attrs) ? all : `<${name} id="${prefix}-e${++n}"${attrs}${end}>`,
  );
}

/**
 * A variant's glyph file. Glyphs are written in the order given; each
 * glyph's objects get ids of their own (the engine names elements after
 * their objects, and every glyph would start again from the same ids).
 */
export async function variantSvg(f: FontProject, glyphs: VariantGlyph[], engine: FontEngine): Promise<string> {
  // the page: the baseline below the tallest of the ascender guide and the glyphs, 2 mm around
  let top = Math.max(guideValue(f.guides, "ascender"), guideValue(f.guides, "capHeight"));
  let bottom = -guideValue(f.guides, "descender");
  let width = 10;
  for (const g of glyphs) {
    const b = inkBounds(g.objects);
    if (b) {
      top = Math.max(top, -b.y);
      bottom = Math.max(bottom, b.y + b.h);
    }
    width = Math.max(width, g.advance);
  }
  const base = r3(Math.ceil(top) + 2);
  const H = r3(base + Math.ceil(bottom) + 2);
  const W = r3(Math.ceil(width) + 2);
  let metadata = "";
  const defs = new Map<string, string>();
  const layers: string[] = [];
  for (const g of glyphs) {
    const tag = idOf(g.char);
    const objs = moved(g.objects, 0, base).map((o, i) => ({ ...o, id: `${tag}-${i + 1}` }));
    const p = parts(await engine.exportSvg(designOf(f, objs)));
    metadata ||= p.metadata;
    for (const s of symbols(p.defs)) if (!defs.has(s.id)) defs.set(s.id, s.text);
    layers.push(`  <g inkscape:groupmode="layer" id="GlyphLayer-${tag}" inkscape:label="GlyphLayer-${xml(g.char)}" style="display:none">\n${withIds(p.body, tag)}\n  </g>`);
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg ${HEAD_NS} width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">`,
    metadata ? `  ${metadata}` : "",
    `  <sodipodi:namedview id="namedview" inkscape:document-units="mm"><sodipodi:guide id="baseline" inkscape:label="baseline" position="0,${r3(H - base)}" orientation="0,1"/></sodipodi:namedview>`,
    `  <defs>${[...defs.values()].join("")}</defs>`,
    ...layers,
    "</svg>",
    "",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

// no size / viewBox: one user unit is one px, as the lettering imports a glyph (lib/fonts.ts)
const SVG_HEAD = `<svg ${HEAD_NS}>`;

/**
 * A variant's glyph file read back: every glyph's objects (mm, baseline at
 * y = 0) in the font's threads (a colour the font doesn't have is added).
 */
export async function readVariantSvg(text: string, threads: Thread[], engine: FontEngine): Promise<{ glyphs: Record<string, DesignObject[]>; threads: Thread[] }> {
  const { glyphs, baseline } = extractGlyphs(text) as { glyphs: Record<string, string>; baseline: number | null };
  const out: Record<string, DesignObject[]> = {};
  const all = threads.map((t) => ({ ...t }));
  for (const [ch, frag] of Object.entries(glyphs)) {
    const r = await engine.importSvg(`${SVG_HEAD}${frag}</svg>`);
    const colorOf = new Map(r.document.threads.map((t) => [t.id, t]));
    const objs = r.document.objects.map((o) => {
      const t = colorOf.get(o.thread);
      let mine = t ? all.find((x) => x.color.toLowerCase() === t.color.toLowerCase()) : all[0];
      if (!mine && t) all.push((mine = { ...t, id: `k${all.length + 1}` }));
      return mine ? { ...o, thread: mine.id } : o;
    });
    out[ch] = moved(objs, 0, -(baseline ?? 0) * PX);
  }
  return { glyphs: out, threads: all };
}
