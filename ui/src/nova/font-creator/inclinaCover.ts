// NOVAstitch (module p, P30): after «Inclina», each letter sewn by the engine: how much of its shape is left without
// thread (module u's coperte.py, with module v's shape of controllo.py). Over 1 in 100 the letter is to be looked at.
// Measured on a grid of 0.05 mm, not with shapely: the share can differ by a few thousandths.

import { emptyDoc } from "./recipe/emptyDoc";
import { FLAG, type DesignObject, type StitchDocument, type Vec2 } from "../../types";
import type { FontEngine } from "./engine";
import { glyphOf, type FontProject } from "./model";
import type { InclinaReport, LookAt } from "./inclina";

/** Over this share of the shape without thread, the letter is to be looked at (coperte.py). */
export const BARE = 0.01;
const PX = 20; // grid points per mm
const R = 0.3; // mm: the thread as coperte.py draws it

type P = Vec2;
const inPoly = (x: number, y: number, poly: P[]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const segDist = (x: number, y: number, a: P, b: P) => {
  const sx = b[0] - a[0], sy = b[1] - a[1], ss = sx * sx + sy * sy;
  const t = ss ? Math.min(1, Math.max(0, ((x - a[0]) * sx + (y - a[1]) * sy) / ss)) : 0;
  return Math.hypot(x - a[0] - sx * t, y - a[1] - sy * t);
};

/** controllo.py's forma, as polygons to fill: each object's are taken together even-odd, and the objects are joined. */
function shapePolys(objs: DesignObject[]): P[][][] {
  return objs
    .filter((o) => o.stitch.type !== "running")
    .flatMap((o) => {
      const P = o.paths.map((s) => s.nodes.map((n) => n.p)).filter((p) => p.length > 1);
      if (o.stitch.type === "satin" && P.length >= 2) {
        const [a, b] = P;
        if (a.length === b.length) return a.slice(0, -1).map((_, i) => [[a[i], a[i + 1], b[i + 1], b[i]]]);
        return [[[...a, ...[...b].reverse()]]];
      }
      return [P.filter((p, i) => i === 0 || p.length > 2)];
    });
}

/** The share of the letter's shape left without thread, sewn by the engine; null: nothing to measure. */
export async function bareShare(objects: DesignObject[], engine: FontEngine): Promise<number | null> {
  const shapes = shapePolys(objects);
  if (!shapes.length) return null;
  const O = objects.map((o) => ({ ...o, thread: "filo" }));
  const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "filo", name: "filo", color: "#000000", brand: "", code: "" }], hoop: { name: "p", width: 400, height: 400 }, objects: O };
  const plan = await engine.plan(doc);
  // coperte.py's tratti: from one stitch to the next, with the needle down
  const segs: [P, P][] = [];
  let prev: P | null = null, flying = false;
  for (let i = 0; i < plan.flags.length; i++) {
    const f = plan.flags[i];
    if (f & (FLAG.JUMP | FLAG.TRIM)) flying = true;
    else if (!(f & (FLAG.COLOR_CHANGE | FLAG.STOP | FLAG.END))) {
      const q: P = [plan.coords[2 * i], plan.coords[2 * i + 1]];
      if (prev && !flying && (prev[0] !== q[0] || prev[1] !== q[1])) segs.push([prev, q]);
      (prev = q), (flying = false);
    }
  }
  // the shape's box, from the nodes
  const pts = O.filter((o) => o.stitch.type !== "running").flatMap((o) => o.paths.flatMap((s) => s.nodes.map((n) => n.p)));
  const sx0 = Math.min(...pts.map((p) => p[0])), sx1 = Math.max(...pts.map((p) => p[0]));
  const sy0 = Math.min(...pts.map((p) => p[1])), sy1 = Math.max(...pts.map((p) => p[1]));
  if (!segs.length) return 1;
  // the engine moves the design: put back by the boxes (coperte.py)
  const sp = segs.flat();
  const tx0 = Math.min(...sp.map((p) => p[0])) - R, tx1 = Math.max(...sp.map((p) => p[0])) + R;
  const ty0 = Math.min(...sp.map((p) => p[1])) - R, ty1 = Math.max(...sp.map((p) => p[1])) + R;
  const dx = (sx0 + sx1 - tx0 - tx1) / 2, dy = (sy0 + sy1 - ty0 - ty1) / 2;
  const W = Math.ceil((sx1 - sx0) * PX) + 1, H = Math.ceil((sy1 - sy0) * PX) + 1;
  const sewn = new Uint8Array(W * H);
  for (const [a0, b0] of segs) {
    const a: P = [a0[0] + dx, a0[1] + dy], b: P = [b0[0] + dx, b0[1] + dy];
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R - sx0) * PX)), i1 = Math.min(W - 1, Math.ceil((Math.max(a[0], b[0]) + R - sx0) * PX));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R - sy0) * PX)), j1 = Math.min(H - 1, Math.ceil((Math.max(a[1], b[1]) + R - sy0) * PX));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (!sewn[j * W + i] && segDist(sx0 + (i + 0.5) / PX, sy0 + (j + 0.5) / PX, a, b) <= R) sewn[j * W + i] = 1;
  }
  const shape = new Uint8Array(W * H);
  for (const polys of shapes) {
    const all = polys.flat();
    const i0 = Math.max(0, Math.floor((Math.min(...all.map((p) => p[0])) - sx0) * PX)), i1 = Math.min(W - 1, Math.ceil((Math.max(...all.map((p) => p[0])) - sx0) * PX));
    const j0 = Math.max(0, Math.floor((Math.min(...all.map((p) => p[1])) - sy0) * PX)), j1 = Math.min(H - 1, Math.ceil((Math.max(...all.map((p) => p[1])) - sy0) * PX));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        if (shape[j * W + i]) continue;
        const x = sx0 + (i + 0.5) / PX, y = sy0 + (j + 0.5) / PX;
        if (polys.reduce((c, p) => (inPoly(x, y, p) ? !c : c), false)) shape[j * W + i] = 1;
      }
  }
  let inside = 0, bare = 0;
  for (let k = 0; k < W * H; k++)
    if (shape[k]) {
      inside++;
      if (!sewn[k]) bare++;
    }
  return inside ? bare / inside : null;
}

/**
 * Each letter of the font sewn by the engine: those with more than 1 in 100 of their shape without thread go in the
 * report's list, and those the engine could not sew, «not checked» (they never disappear from it). Only the
 * left-to-right letters: the right-to-left ones are not sewn here.
 */
export async function sewnCheck(font: FontProject, engine: FontEngine, report: InclinaReport): Promise<void> {
  for (const ch of Object.keys(font.glyphs)) {
    const objs = glyphOf(font, ch).objects;
    if (!objs.length) continue;
    const v = await bareShare(objs, engine).catch(() => undefined);
    const w: LookAt | null = v === undefined ? { kind: "unchecked" } : v !== null && v > BARE ? { kind: "bare", share: v } : null;
    if (!w) continue;
    const row = report.look.find((r) => r.ch === ch);
    if (row) row.what.push(w);
    else report.look.push({ ch, what: [w] });
  }
}
