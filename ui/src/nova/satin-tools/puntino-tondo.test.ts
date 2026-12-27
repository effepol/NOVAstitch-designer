// Module m, B97-B98 (Signor Poletti, 27/12): a round or oval piece of «Dividi e dirigi» with no cut is a column whose
// two rails are the two halves of its outline, parted by a line through its middle: no fan. Its stitches go the way of
// its direction line, always; with none, a round one's horizontally, an oval's (longer than 1.1 times its width) across
// its length, the short way, however it leans.
//
// pt.1 the dot of an «i» (a circle drawn with the Ellipse tool, 2 mm, over a 2×8 mm stem): rails of equal length
//      (one within 10% of the other) and stitches horizontal (within 10°).
// pt.2 the same with a direction line at 45° in the dot: stitches within 10° of it.
// pt.3
const ring = (n: number, r: number, c: Vec2): SubPath => poly(Array.from({ length: n }, (_, k) => [c[0] + r * Math.cos((2 * Math.PI * k) / n), c[1] + r * Math.sin((2 * Math.PI * k) / n)] as Vec2));
const leaning = (rx: number, ry: number, deg: number, c: Vec2): SubPath => {
  const t = (deg * Math.PI) / 180;
  return poly(Array.from({ length: 64 }, (_, k) => { const a = (2 * Math.PI * k) / 64, x = rx * Math.cos(a), y = ry * Math.sin(a); return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)] as Vec2; }));
};
for (const [name, p, ang] of [["tondo 6 mm", ellipsePath(1, 13, 3, 3), 0], ["tondo a 32 lati", ring(32, 1, [1, 11]), 0], ["ovale dritto", ellipsePath(1, 11, 1.2, 0.8), 90], ["ovale inclinato di 30°", leaning(1.2, 0.8, 30, [1, 11.2]), 120]] as const) {
  const s = dot([STEM, p]);
  check(even(s, 0.15) && near(s.ang, ang, 10), `pt.3 ${name}, sponde uguali, punti a ${ang}°: ` + show(s));
}

// pt.4 a dot alone: stitches horizontal.
// pt.5 shapes with corners stay as they were: the square dot, a 2×8 mm bar (rails unchanged to 0.001 mm).

import { check, done } from "../core/testkit";
import { useStore } from "../../store";
import type { DesignObject, StitchDocument, SubPath, Vec2 } from "../../types";
import { ellipsePath } from "../../lib/geometry";
import { emptyDoc } from "../../store";
import { applySplit, type Line } from "./split";
void useStore;

const poly = (p: Vec2[]): SubPath => ({ closed: true, nodes: p.map((q) => ({ p: q })) });
const shape = (paths: SubPath[]): DesignObject =>
  ({ id: "s", name: "s", thread: "T1", visible: true, locked: false, paths, stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true }, trimAfter: false, stopAfter: false }) as unknown as DesignObject;
const doc = (o: DesignObject): StitchDocument => ({ ...emptyDoc(), threads: [{ id: "T1", name: "", color: "#000000", brand: "", code: "" }], objects: [o] }) as StitchDocument;
const STEM = poly([[0, 0], [2, 0], [2, 8], [0, 8]]);

const L = (p: Vec2[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
const at = (p: Vec2[], f: number): Vec2 => {
  const T = L(p) * f;
  let s = 0;
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (s + d >= T) { const u = d ? (T - s) / d : 0; return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u]; }
    s += d;
  }
  return p[p.length - 1];
};
/** The satins of a split, each with its rails, their lengths and its stitches' mean direction (degrees, 0-180). */
function satins(paths: SubPath[], directions: Line[] = []) {
  const out = applySplit(doc(shape(paths)), { id: "s", cuts: [], directions } as never);
  return out.objects
    .filter((o) => o.stitch.type === "satin")
    .map((o) => {
      const [a, b] = o.paths.slice(0, 2).map((p) => p.nodes.map((n) => n.p));
      // the stitches at a quarter, half and three quarters of each rail
      const angs = [0.25, 0.5, 0.75].map((f) => { const p = at(a, f), q = at(b, f); return ((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI + 360) % 180; });
      const ang = angs.reduce((s, x) => s + x, 0) / angs.length;
      const ys = [...a, ...b].map((q) => q[1]);
      return { a, b, la: L(a), lb: L(b), ang, top: Math.min(...ys) };
    });
}
const dot = (paths: SubPath[], directions: Line[] = []) => satins(paths, directions).sort((x, y) => y.top - x.top)[0];
const near = (x: number, y: number, tol: number) => Math.min(Math.abs(x - y), 180 - Math.abs(x - y)) <= tol;
const even = (s: { la: number; lb: number }, tol: number) => Math.min(s.la, s.lb) >= (1 - tol) * Math.max(s.la, s.lb);
const show = (s: { la: number; lb: number; ang: number }) => `sponde ${s.la.toFixed(2)} / ${s.lb.toFixed(2)} mm, punti a ${s.ang.toFixed(0)}°`;

// pt.1
const i1 = dot([STEM, ellipsePath(1, 11, 1, 1)]);
check(even(i1, 0.1), "pt.1 puntino della «i», sponde uguali" + ": " + show(i1));
check(near(i1.ang, 0, 10), "pt.1 puntino della «i», punti come l'asta (orizzontali)" + ": " + show(i1));

// pt.2
const i2 = dot([STEM, ellipsePath(1, 11, 1, 1)], [[[0.2, 10.2], [1.8, 11.8]]]);
check(near(i2.ang, 45, 10) && even(i2, 0.15), "pt.2 con la linea a 45°, punti a 45°" + ": " + show(i2));

// pt.3
const ring = (n: number, r: number, c: Vec2): SubPath => poly(Array.from({ length: n }, (_, k) => [c[0] + r * Math.cos((2 * Math.PI * k) / n), c[1] + r * Math.sin((2 * Math.PI * k) / n)] as Vec2));
const drop: SubPath = poly(Array.from({ length: 40 }, (_, k) => { const t = (2 * Math.PI * k) / 40; return [1 + Math.sin(t) * Math.sin(t / 2) ** 1.2, 11 - Math.cos(t) * 1.2] as Vec2; }));
for (const [name, p] of [["tondo 6 mm", ellipsePath(1, 13, 3, 3)], ["ovale", ellipsePath(1, 11, 1.2, 0.8)], ["goccia", drop], ["tondo a 32 lati", ring(32, 1, [1, 11])]] as const) {
  const s = dot([STEM, p]);
  check(even(s, 0.15), `pt.3 ${name}, sponde uguali` + ": " + show(s));
}

// pt.4
const alone = satins([ellipsePath(5, 5, 1, 1)])[0];
check(!!alone && near(alone.ang, 0, 10) && even(alone, 0.1), "pt.4 puntino da solo, punti orizzontali: " + (alone ? show(alone) : "nessun satin"));

// pt.5 the rails of shapes with corners: as the program made them before B97 (written down from r-motore 537c7b3)
const sq = dot([STEM, poly([[0, 10], [2, 10], [2, 12], [0, 12]])]);
check(Math.abs(sq.la - 2) < 0.001 && Math.abs(sq.lb - 2) < 0.001, "pt.5 quadrato come prima" + ": " + show(sq));
const bar = satins([STEM])[0];
check(Math.abs(bar.la - 8) < 0.001 && Math.abs(bar.lb - 8) < 0.001, "pt.5 asta come prima" + ": " + show(bar));
done();
