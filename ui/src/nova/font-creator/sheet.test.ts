// Module k (Font Creator), part k-8: the test sheet.
// k.34 a test sheet with a small hoop → several parts, no letter split, each
//      part inside the sewable area, exported to DST and PES

import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import type { DesignObject, Hoop } from "../../types";
import { satin, wasmEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { inkBounds } from "./glyphs";
import { partFileName, sheetArea, testSheet } from "./sheet";

const glyph = (f: FontProject, ch: string, objects: DesignObject[]): FontProject => ({ ...f, glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status: "done", objects } } });

(async () => {
  setLanguage("it");
  let f = newFont();
  f.info = { ...f.info, name: "Foglio" };
  const letters = "ABCDEFGHIJKLMNOPQRST".split("");
  for (const ch of letters) f = glyph(f, ch, [satin(`${ch}l`, 1, 0, 1, -15, 2), satin(`${ch}b`, 1, -7.5, 9, -7.5, 1.2), satin(`${ch}r`, 9, 0, 9, -15, 2)]);

  const small: Hoop = { name: "Mini 70 × 70 mm", width: 70, height: 70 };
  const { parts, tooBig } = testSheet(f, small);
  check(parts.length > 1 && !tooBig.length, `k.34 a small hoop: several parts (${parts.length})`);
  check(parts.flatMap((p) => p.chars).join("") === letters.join(""), "every letter done, once, in grid order");
  const split = letters.filter((ch) => {
    const where = parts.map((p, i) => (p.doc.objects.some((o) => o.id.startsWith(`${ch}-`)) ? i : -1)).filter((i) => i >= 0);
    return where.length !== 1 || parts[where[0]].doc.objects.filter((o) => o.id.startsWith(`${ch}-`)).length !== 3;
  });
  check(split.length === 0, `k.34 no letter split (${split})`);
  const area = sheetArea(small);
  const out = parts.filter((p) => {
    const b = inkBounds(p.doc.objects)!;
    return b.x < -area.w / 2 - 1e-6 || b.x + b.w > area.w / 2 + 1e-6 || b.y < -area.h / 2 - 1e-6 || b.y + b.h > area.h / 2 + 1e-6;
  });
  check(out.length === 0, "k.34 each part inside the hoop's sewable area");
  check(parts.every((p) => p.doc.hoop.width === 70 && p.doc.objects.at(-1)!.trimAfter === false), "each part is a design of its own, in the hoop chosen");

  // the stitches of each part inside the area too (as the engine sews them)
  let inside = true;
  for (const p of parts) {
    const plan = await wasmEngine.plan(p.doc);
    for (let i = 0; i < plan.coords.length; i += 2) if (Math.abs(plan.coords[i]) > small.width / 2 || Math.abs(plan.coords[i + 1]) > small.height / 2) inside = false;
  }
  check(inside, "k.34 every stitch of every part inside the hoop");

  // DST and PES
  for (const fmt of ["dst", "pes"]) {
    const bytes = await wasmEngine.export(parts[0].doc, fmt);
    const back = await wasmEngine.importEmbroidery(bytes, `prova.${fmt}`);
    check(bytes.length > 100 && back.objects.length > 0, `k.34 a part exported to ${fmt.toUpperCase()} (${bytes.length} bytes) and read back`);
  }
  check(partFileName(f, 0, 3, "dst", "prova", "di") === "Foglio - prova 1 di 3.dst" && partFileName(f, 0, 1, "pes", "prova", "di") === "Foglio - prova.pes", "the parts' file names");

  // a big hoop: one part; an oval: its inscribed rectangle
  check(testSheet(f, { name: "360 × 200", width: 360, height: 200 }).parts.length === 1, "a big hoop: one part");
  const oval = sheetArea({ name: "o", width: 100, height: 100, shape: "oval" });
  check(oval.w < 100 / Math.SQRT2 && oval.w > 60, "an oval hoop: the rectangle inside its ellipse");
  const tiny = testSheet(f, { name: "t", width: 12, height: 12 });
  check(tiny.parts.length === 0 && tiny.tooBig.length === letters.length, "letters bigger than the area: left out, and said");

  done("test sheet (k-8)");
})();
