// Module k (Font Creator): «Foglio di prova» (brief, step 11, k.34). Every
// letter done so far, in grid order, in lines inside the sewable area of the
// hoop the user picks. When they don't fit, the sheet is split into parts
// («parte 1 di 3»), each one inside the area, no letter ever split; each part
// is a design of its own, sewn alone and exported to the program's formats.

import { emptyDoc } from "../../store";
import type { DesignObject, Hoop, StitchDocument } from "../../types";
import { CHARS } from "./charset";
import { doneChars, inkBounds, moved, placedGlyph } from "./glyphs";
import { guideValue } from "./guides";
import type { FontProject } from "./model";
import { protectGlyph } from "./protect";

/** Room kept from the edge of the sewable area (mm). */
export const SHEET_MARGIN = 2;
/** Between lines, over the font's own ascender-to-descender height (mm). */
export const SHEET_LINE_GAP = 3;

/** The rectangle letters may use, centred on the hoop (an oval's inscribed rectangle). */
export function sheetArea(h: Hoop): { w: number; h: number } {
  const k = h.shape === "oval" ? Math.SQRT1_2 : 1;
  return { w: Math.max(0, h.width * k - 2 * SHEET_MARGIN), h: Math.max(0, h.height * k - 2 * SHEET_MARGIN) };
}

export interface SheetPart {
  chars: string[];
  doc: StitchDocument;
}

/**
 * The sheet's parts for a hoop. `tooBig`: letters wider or taller than the
 * area on their own (they are left out, and said).
 */
export function testSheet(f: FontProject, hoop: Hoop): { parts: SheetPart[]; tooBig: string[] } {
  const area = sheetArea(hoop);
  const top = Math.max(guideValue(f.guides, "ascender"), guideValue(f.guides, "capHeight"));
  const bottom = -guideValue(f.guides, "descender");
  const tooBig: string[] = [];
  type Placed = { ch: string; objects: DesignObject[] };
  const lines: { items: Placed[]; top: number; bottom: number }[] = [];
  let line: Placed[] = [];
  let x = 0;
  let hi = top;
  let lo = bottom;
  const close = () => {
    if (line.length) lines.push({ items: line, top: hi, bottom: lo });
    line = [];
    x = 0;
    hi = top;
    lo = bottom;
  };
  for (const ch of doneChars(f, CHARS)) {
    const g = placedGlyph(f, ch);
    if (!g) continue;
    const b = inkBounds(g.objects)!;
    if (b.w > area.w + 1e-9 || b.h > area.h + 1e-9) {
      tooBig.push(ch);
      continue;
    }
    // the letter's own ink must fit in the line; its advance only spaces the next one
    if (line.length && x + g.ink.x + b.w > area.w + 1e-9) close();
    line.push({ ch, objects: moved(g.objects, x, 0) });
    hi = Math.max(hi, -b.y);
    lo = Math.max(lo, b.y + b.h);
    x += g.advance;
  }
  close();

  // lines into parts, a part as tall as the area
  const groups: (typeof lines)[] = [];
  let cur: typeof lines = [];
  let used = 0;
  for (const l of lines) {
    const h = l.top + l.bottom;
    const add = cur.length ? SHEET_LINE_GAP + h : h;
    if (cur.length && used + add > area.h + 1e-9) {
      groups.push(cur);
      cur = [];
      used = 0;
    }
    used += cur.length ? SHEET_LINE_GAP + h : h;
    cur.push(l);
  }
  if (cur.length) groups.push(cur);

  const name = String(f.info.name || "Font");
  const parts = groups.map((ls, pi) => {
    const objects: DesignObject[] = [];
    let y = 0;
    ls.forEach((l, li) => {
      if (li) y += SHEET_LINE_GAP;
      y += l.top;
      for (const it of l.items) {
        // a letter sewn on its own: a trim after it (but the part's last one)
        const objs = protectGlyph(moved(it.objects, 0, y)).map((o, i) => ({ ...o, id: `${it.ch}-${i + 1}`, name: `${it.ch} · ${o.name}` }));
        objs[objs.length - 1] = { ...objs[objs.length - 1], trimAfter: true };
        objects.push(...objs);
      }
      y += l.bottom;
    });
    if (objects.length) objects[objects.length - 1] = { ...objects[objects.length - 1], trimAfter: false };
    // centred on the hoop (its centre is the design's origin)
    const b = inkBounds(objects)!;
    const centred = moved(objects, -(b.x + b.w / 2), -(b.y + b.h / 2));
    const doc: StitchDocument = {
      ...emptyDoc(),
      name: `${name} · ${pi + 1}/${groups.length}`,
      hoop: { ...hoop },
      threads: f.threads.map((t) => ({ ...t })),
      objects: centred,
    };
    return { chars: ls.flatMap((l) => l.items.map((i) => i.ch)), doc };
  });
  return { parts, tooBig };
}

/** The file name of a part ("Poletti Serif - prova 1 di 3.dst"). */
export const partFileName = (f: FontProject, i: number, n: number, ext: string, word: string, of: string) =>
  `${String(f.info.name || "Font").replace(/[\\/:*?"<>|]/g, "_")} - ${word}${n > 1 ? ` ${i + 1} ${of} ${n}` : ""}.${ext}`;
