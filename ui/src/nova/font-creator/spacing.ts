// Module k (Font Creator): spacing and «Prova» (brief, steps 7 and 8).
// A glyph's side margins (dragged in its cell) make its advance (horiz_adv_x);
// a pair's distance, moved closer or farther in «Spaziatura», is its kerning
// (font.json kerning_pairs, "A V": px at 96 dpi, positive = closer, as
// lib/textLayout.ts applies it: x += min_x − kerning). The texts are set as the
// lettering sets them (glyphs.ts setText) and drawn as their shapes.

import { satinRails } from "../../lib/multicolorSatin";
import type { DesignObject } from "../../types";
import { guideValue } from "./guides";
import { marginsOf, moved, pathD, placedGlyph, PX, r3, setText } from "./glyphs";
import { glyphOf, type FontProject } from "./model";
import { closeUp, pairKey } from "./avvicina";
import { CHARS } from "./charset";
import { notOptimized } from "./noOptimize";

/** The sample texts (letters, not words to translate). */
export const SPACING_SAMPLE = "AVATAR HOHO noon Tavola";
export const TRY_SAMPLE = "NOVAstitch\nAVATAR 2026";

export { pairKey };

const pairs = (f: FontProject) => (f.info.kerning_pairs ?? {}) as Record<string, number>;

/** How much a pair's distance was changed, in mm (negative: closer). */
export function pairDistance(f: FontProject, a: string, b: string): number {
  const k = pairs(f)[pairKey(a, b)] ?? pairs(f)[a + b] ?? 0;
  return k ? r3(-k * PX) : 0;
}

/** The pair moved closer (negative mm) or farther; 0 takes the pair away. A pair moved by hand is the user's («Avvicina» keeps it). */
export function setPairDistance(f: FontProject, a: string, b: string, mm: number): FontProject {
  const next = { ...pairs(f) };
  delete next[a + b];
  const px = r3(-mm / PX);
  if (px) next[pairKey(a, b)] = px;
  else delete next[pairKey(a, b)];
  const auto = autoPairs(f);
  const was = auto.has(pairKey(a, b)) || auto.has(a + b);
  return withAutoPairs({ ...f, info: { ...f.info, kerning_pairs: next } }, was ? [...auto].filter((k) => k !== pairKey(a, b) && k !== a + b) : null);
}

// --- «Avvicina le lettere» (module p, board P19/P20): the rule of avvicina.ts on the font being made ---------------------
// The pairs «Avvicina» wrote are listed under the program's key in the nova block (as the author, SPEC §9): the others
// are the user's and stay, their place kept when the width of their first letter changes (v, V104: new = new width −
// (old width − old value)), unless the user asks to work them out again.

export const AUTO_PAIRS_KEY = "app.novastitch.designer.autoPairs";

/** The pairs «Avvicina» wrote ("a b"). */
export function autoPairs(f: FontProject): Set<string> {
  const v = f.novaExtra?.[AUTO_PAIRS_KEY];
  return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
}
function withAutoPairs(f: FontProject, keys: string[] | null): FontProject {
  if (keys === null) return f;
  const extra = { ...f.novaExtra };
  if (keys.length) extra[AUTO_PAIRS_KEY] = [...keys].sort();
  else delete extra[AUTO_PAIRS_KEY];
  return { ...f, novaExtra: extra };
}

/** "a b" (or the old "ab") → [a, b]. */
const sides = (key: string): [string, string] | null => {
  if (key.includes(" ")) {
    const [a, b] = key.split(" ");
    return a && b ? [a, b] : null;
  }
  const c = Array.from(key);
  return c.length === 2 ? [c[0], c[1]] : null;
};

/** The pairs set by hand: in the font, not written by «Avvicina». */
export function handPairs(f: FontProject): string[] {
  const auto = autoPairs(f);
  return Object.keys(pairs(f)).filter((k) => !auto.has(k));
}

/** Why the font is left as it is, or null. v (V104): fixed pitch, medallions, letters from 75 mm up, «Don't optimize».
 *  `id`: the font's id in its saved file, when it has one (a medallion's, V110: it does not change with the name). */
export type CloseUpRefusal = "noLetters" | "medallion" | "noOptimize" | "large" | "fixedPitch";
export const MEDALLION_ID = "app.novastitch.font.nova-medaglione-";
export function closeUpRefusal(f: FontProject, id: string | null = null): CloseUpRefusal | null {
  const done = Object.keys(f.glyphs).filter((c) => glyphOf(f, c).objects.length > 0);
  if (!done.some((c) => c === "H" || c === "n")) return "noLetters";
  if (id?.startsWith(MEDALLION_ID)) return "medallion";
  if (notOptimized(f)) return "noOptimize";
  if (guideValue(f.guides, "capHeight") * (Number(f.info.min_scale) || 1) >= LARGE) return "large";
  const adv = done.filter((c) => c !== " ").map((c) => placedGlyph(f, c)?.advance ?? 0);
  if (adv.length >= 10 && Math.max(...adv) - Math.min(...adv) < 0.01) return "fixedPitch";
  return null;
}
/** mm: from here up the cut between letters is there anyway (controllo.py's GRANDE). */
export const LARGE = 75;

export interface CloseUpReport {
  /** Letters whose width changed. */
  widths: number;
  /** Pairs written by «Avvicina». */
  pairs: number;
  /** The user's pairs kept (their place kept). */
  kept: number;
  /** Pairs left wide on purpose. */
  wide: [string, string][];
  /** A joined script: only capitals and figures moved. */
  joined: boolean;
}

/** «Avvicina»: the widths (the right margin; the left one and the ink stay) and the pairs, for the whole font. */
export function closeUpFont(f: FontProject, redoHand = false): { font: FontProject; report: CloseUpReport } {
  const order = Object.keys(f.glyphs).sort((a, b) => order0(a) - order0(b) || (a < b ? -1 : 1));
  const letters = order.flatMap((name) => {
    const g = placedGlyph(f, name);
    return g ? [{ name, objects: g.objects, advance: g.advance }] : [];
  });
  const old: Record<string, number> = Object.fromEntries(letters.map((l) => [l.name, l.advance]));
  const kerning: Record<string, number> = {};
  for (const [k, v] of Object.entries(pairs(f))) {
    const s = sides(k);
    if (s) kerning[pairKey(s[0], s[1])] = (kerning[pairKey(s[0], s[1])] ?? 0) + v * PX;
  }
  const hand = new Set(redoHand ? [] : handPairs(f).map((k) => sides(k)).flatMap((s) => (s ? [pairKey(s[0], s[1])] : [])));
  const r = closeUp({ letters, capHeight: guideValue(f.guides, "capHeight"), minScale: Number(f.info.min_scale) || 1, kerning });
  const adv = (c: string) => r.advance[c] ?? old[c];
  // the pairs: the rule's, except the user's; every pair kept keeps its place (new = new width − (old width − old value))
  const next: Record<string, number> = {};
  const auto: string[] = [];
  let kept = 0;
  for (const [key, mm] of Object.entries(kerning)) {
    if (key in r.pairs && !hand.has(key)) continue;
    const [a] = key.split(" ");
    const v = old[a] === undefined ? mm : adv(a) - (old[a] - mm);
    if (hand.has(key)) kept++;
    const px = r3(v / PX);
    if (px) next[key] = px;
  }
  for (const [key, mm] of Object.entries(r.pairs)) {
    if (hand.has(key) || !mm) continue;
    const px = r3(mm / PX);
    if (px) (next[key] = px), auto.push(key);
  }
  let widths = 0;
  const glyphs = { ...f.glyphs };
  for (const l of letters) {
    const a = r.advance[l.name];
    if (a === undefined || !Number.isFinite(a) || Math.abs(a - l.advance) < 5e-4) continue;
    const m = marginsOf(f, l.name);
    glyphs[l.name] = { ...glyphs[l.name], margins: { left: m.left, right: r3(m.right + a - l.advance) } };
    widths++;
  }
  const font = withAutoPairs({ ...f, glyphs, info: { ...f.info, kerning_pairs: next } }, auto);
  return { font, report: { widths, pairs: auto.length, kept, wide: r.wide, joined: r.joined } };
}
const order0 = (c: string) => {
  const i = CHARS.indexOf(c);
  return i < 0 ? CHARS.length : i;
};

/** The pairs of a text (neighbours with a glyph each), once each, in order. */
export function pairsOf(text: string): [string, string][] {
  const out: [string, string][] = [];
  for (const line of text.split("\n")) {
    const cs = Array.from(line);
    for (let i = 0; i + 1 < cs.length; i++) {
      const [a, b] = [cs[i], cs[i + 1]];
      if (a.trim() && b.trim() && !out.some(([x, y]) => x === a && y === b)) out.push([a, b]);
    }
  }
  return out;
}

/** A text of several lines set with the font, a line under the other (its leading). */
export function setLines(f: FontProject, text: string): DesignObject[] {
  const lead = Number(f.info.leading) * PX || guideValue(f.guides, "capHeight") * 1.6;
  return text.split("\n").flatMap((line, i) => moved(setText(f, line), 0, i * lead).map((o) => ({ ...o, id: `${o.id}-l${i}` })));
}

/** What objects look like, to draw them: satins as their columns, fills filled, lines as lines. */
export function shapesOf(objs: DesignObject[]): { d: string; fill: boolean }[] {
  return objs
    .filter((o) => o.visible !== false && o.stitch.type !== "none")
    .map((o) => {
      const rails = o.stitch.type === "satin" ? satinRails(o) : null;
      if (rails) {
        const [a, b] = rails;
        const pts = [...a, ...[...b].reverse()];
        return { d: "M" + pts.map((p) => `${r3(p[0])} ${r3(p[1])}`).join("L") + "Z", fill: true };
      }
      return { d: pathD(o.paths), fill: o.stitch.type === "fill" || o.paths.every((p) => p.closed) };
    });
}
