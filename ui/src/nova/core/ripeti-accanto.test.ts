// NOVAstitch (module m for module 0, B68 point 3, B71): Ripeti ▸ Specchio with «Accanto alla selezione». Found by w:
// with Specchio ↔ the copy fell on the original. The centre went below the selection only, so the mirror's vertical
// line passed through its middle.
//
// ra.1 for each mirror (↔, ↕, 4×) the centre beside the selection: no copy's box overlaps the original's, and each
//      copy is beside it (to the right, below, or both), the gap the same as below for ↕ (twice a fifth of the radius).
// ra.2 the wreath and kaleidoscope, and «Centro del telaio», keep their centre as before.

import { check, done } from "./testkit";
import { repeatCenter, repeatTransforms, type RepeatMode } from "../../lib/arrange";
import type { Vec2 } from "../../types";

const box = { x: 10, y: 20, w: 30, h: 12 };
const hoop = { width: 100, height: 100 };
const radius = 25;
const apply = (m: number[], p: Vec2): Vec2 => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
/** The box of the original's corners moved by m. */
function moved(m: number[]) {
  const ps = [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]].map((p) => apply(m, p as Vec2));
  const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}
const overlaps = (b: ReturnType<typeof moved>) => b.x0 < box.x + box.w - 1e-9 && b.x1 > box.x + 1e-9 && b.y0 < box.y + box.h - 1e-9 && b.y1 > box.y + 1e-9;
const gap = (2 * radius) / 5;

for (const [mode, name] of [["mirrorH", "↔"], ["mirrorV", "↕"], ["mirrorHV", "4×"]] as [RepeatMode, string][]) {
  const center = repeatCenter({ mode, around: "radius", box, hoop, radius });
  const copies = repeatTransforms({ mode, copies: 2, center }).map((t) => moved(t.m as unknown as number[]));
  check(copies.length > 0 && copies.every((b) => !overlaps(b)), `ra.1 Specchio ${name} accanto: no copy on the original (${JSON.stringify(copies.map((b) => [+b.x0.toFixed(2), +b.y0.toFixed(2)]))})`);
  const right = copies.filter((b) => Math.abs(b.x0 - (box.x + box.w + gap)) < 1e-6);
  const below = copies.filter((b) => Math.abs(b.y0 - (box.y + box.h + gap)) < 1e-6);
  if (mode === "mirrorH") check(right.length === 1 && Math.abs(right[0].y0 - box.y) < 1e-6, `ra.1 Specchio ${name}: the copy to the right, at the same height, ${gap} mm away`);
  if (mode === "mirrorV") check(below.length === 1 && Math.abs(below[0].x0 - box.x) < 1e-6, `ra.1 Specchio ${name}: the copy below, ${gap} mm away (as before)`);
  if (mode === "mirrorHV") check(copies.length === 3 && right.length === 2 && below.length === 2, `ra.1 Specchio ${name}: right, below and both, ${gap} mm away`);
}
// ra.2 the others as before
const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
const same = (a: Vec2, b: Vec2) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
for (const mode of ["wreath", "kaleidoscope"] as RepeatMode[]) check(same(repeatCenter({ mode, around: "radius", box, hoop, radius }), [cx, cy + radius]), `ra.2 ${mode}: the centre below the selection by the radius, as before`);
for (const mode of ["wreath", "mirrorH", "mirrorV", "mirrorHV"] as RepeatMode[]) check(same(repeatCenter({ mode, around: "hoop", box, hoop, radius }), [50, 50]), `ra.2 ${mode}, Centro del telaio: the hoop's centre`);
check(same(repeatCenter({ mode: "mirrorH", around: "radius", box: null, hoop, radius }), [50, 50]), "ra.2 nothing selected: the hoop's centre");

done("Ripeti ▸ Specchio accanto alla selezione (B68)");
