// Module k (Font Creator), part k-6: spacing.
// k.14 kerning AV = −2 mm, saved and opened again: the same value; the text «AV» applies it
// k.28 the cell's margins → horiz_adv_x; the slider on the pair AV → hkern, applied by the text «AV»
// q.181 a folder changed elsewhere: the width written in font.json wins over the margins (module q, B104, rev 2615)

import { check, done } from "../core/testkit";
import { memStore, satin, wasmEngine } from "./fontkit";
import { emptyGlyph, newFont, type FontProject } from "./model";
import { inkBounds, PX, setText } from "./glyphs";
import { readFont, saveFont } from "./folder";
import { pairDistance, pairsOf, setLines, setPairDistance, shapesOf } from "./spacing";
import type { DesignObject } from "../../types";

const glyph = (f: FontProject, ch: string, objects: DesignObject[], margins: { left: number; right: number } | null = null): FontProject => ({
  ...f,
  glyphs: { ...f.glyphs, [ch]: { ...emptyGlyph(), status: "done", objects, margins } },
});
const AV = (f: FontProject) => {
  const objs = setText(f, "AV");
  const a = inkBounds(objs.filter((o) => o.id.endsWith("-0")))!;
  const v = inkBounds(objs.filter((o) => o.id.endsWith("-1")))!;
  return v.x - (a.x + a.w); // the gap between A's ink and V's
};

(async () => {
  let f = newFont();
  f.info = { ...f.info, name: "Spazi", font_license: "OFL" };
  f = glyph(f, "A", [satin("l", 0, 0, 5, -15, 2), satin("r", 5, -15, 10, 0, 2)], { left: 1, right: 1 });
  f = glyph(f, "V", [satin("l", 0, -15, 5, 0, 2), satin("r", 5, 0, 10, -15, 2)], { left: 1, right: 1 });

  // --- k.28 margins → advance
  const st0 = memStore();
  await saveFont(f, st0, wasmEngine);
  const j0 = JSON.parse(new TextDecoder().decode(st0.files.get("FONT/Spazi/font.json")!));
  const inkA = inkBounds(f.glyphs.A.objects)!.w;
  check(Math.abs(j0.horiz_adv_x.A * PX - (1 + inkA + 1)) < 0.01, `k.28 the cell's margins make horiz_adv_x (A: ${(j0.horiz_adv_x.A * PX).toFixed(2)} mm)`);
  const g0 = AV(f);
  check(Math.abs(g0 - 2) < 0.01, `«AV» with no kerning: A's right margin + V's left one (${g0.toFixed(2)} mm)`);

  // --- k.14 / k.28 the pair closer by 2 mm
  check(pairsOf("AV AVA").map((p) => p.join("")).join() === "AV,VA", "the text's pairs, once each");
  f = setPairDistance(f, "A", "V", -2);
  check(pairDistance(f, "A", "V") === -2 && (f.info.kerning_pairs as Record<string, number>)["A V"] > 0, "k.28 the slider on AV → kerning (closer: positive hkern)");
  check(Math.abs(AV(f) - (g0 - 2)) < 0.01, `k.14 k.28 the text «AV» applies it: 2 mm closer (${AV(f).toFixed(2)} mm)`);
  const st = memStore();
  await saveFont(f, st, wasmEngine);
  const back = await readFont(st, "FONT/Spazi", wasmEngine);
  check(pairDistance(back, "A", "V") === -2, `k.14 saved and opened again: AV still −2 mm (${pairDistance(back, "A", "V")})`);
  check(Math.abs(AV(back) - (g0 - 2)) < 0.01, "k.14 …and «AV» still applies it");
  check(pairDistance(setPairDistance(back, "A", "V", 0), "A", "V") === 0 && !("A V" in (setPairDistance(back, "A", "V", 0).info.kerning_pairs as object)), "the normal distance takes the pair away");

  // --- q.181
  const from = async (wide: number, work: boolean) => {
    const s = memStore();
    await saveFont(f, s, wasmEngine);
    const at = "FONT/Spazi/font.json", j = JSON.parse(new TextDecoder().decode(s.files.get(at)!));
    j.horiz_adv_x.A += wide / PX;
    s.files.set(at, new TextEncoder().encode(JSON.stringify(j)));
    if (!work) for (const k of [...s.files.keys()]) if (k.endsWith("font-work.nsd")) s.files.delete(k);
    const read = await readFont(s, "FONT/Spazi", wasmEngine);
    await saveFont(read, s, wasmEngine);
    const again = JSON.parse(new TextDecoder().decode(s.files.get(at)!));
    return { want: j.horiz_adv_x, got: again.horiz_adv_x, A: read.glyphs.A.margins!, V: read.glyphs.V.margins! };
  };
  for (const work of [false, true]) {
    const r = await from(-0.6, work);
    check(["A", "V"].every((c) => Math.abs(r.want[c] - r.got[c]) < 0.01), `q.181 the file's widths kept after saving again${work ? ", the work file older than it" : ""} (${JSON.stringify(r.want)} → ${JSON.stringify(r.got)})`);
    check(Math.abs(r.A.left - 1) < 0.01 && Math.abs(r.A.right - 0.4) < 0.01, `q.181 …the drawing where it was, the margins follow (${JSON.stringify(r.A)})`);
    check(r.V.left === 1 && r.V.right === 1, `q.181 …a letter that agrees keeps its margins (${JSON.stringify(r.V)})`);
  }
  const same = await from(0, false);
  check(same.A.left === 1 && same.A.right === 1, "q.181 nothing changed: the margins as written");

  // «Prova»: lines, shapes
  const two = setLines(back, "AV\nVA");
  const b = inkBounds(two)!;
  check(two.length === 8 && b.h > 30, "«Prova»: two lines, one under the other");
  check(shapesOf(two).every((s) => s.fill && /^M.*Z$/.test(s.d)), "satins drawn as their columns");

  done("spacing (k-6)");
})();
