// Module m: a satin's outline (its two sides, or its centre line's two sides
// with mitres at the corners), for the corners and for a «Dividi e dirigi»
// group made from a satin.

import type { DesignObject, SatinParams, StitchParams, SubPath, Vec2 } from "../../types";
import { flatten } from "../../lib/geometry";

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const add = (a: Vec2, b: Vec2): Vec2 => [a[0] + b[0], a[1] + b[1]];
const mul = (a: Vec2, k: number): Vec2 => [a[0] * k, a[1] * k];
const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
const cross = (a: Vec2, b: Vec2) => a[0] * b[1] - a[1] * b[0];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const unit = (a: Vec2): Vec2 => {
  const l = len(a);
  return l < 1e-12 ? [0, 0] : [a[0] / l, a[1] / l];
};
const isSatin = (o: DesignObject | undefined): o is DesignObject & { stitch: StitchParams & SatinParams } => o?.stitch.type === "satin";

const clean = (p: Vec2[]): Vec2[] => p.filter((q, i) => i === 0 || len(sub(q, p[i - 1])) > 1e-6);

/** A centre line's two sides, width/2 away, joined with mitres at its corners. */
function offsetSides(c: Vec2[], width: number): [Vec2[], Vec2[]] {
  const h = width / 2;
  const side = (s: number): Vec2[] =>
    c.map((p, i) => {
      const tin = i > 0 ? unit(sub(p, c[i - 1])) : null;
      const tout = i < c.length - 1 ? unit(sub(c[i + 1], p)) : null;
      const nrm = (t: Vec2): Vec2 => [-t[1], t[0]];
      if (!tin) return add(p, mul(nrm(tout!), s * h));
      if (!tout) return add(p, mul(nrm(tin), s * h));
      const m = unit(add(nrm(tin), nrm(tout)));
      const cos = Math.max(0.05, dot(m, nrm(tin)));
      return add(p, mul(m, (s * h) / cos));
    });
  return [side(1), side(-1)];
}

/** The satin's two sides as polylines, running the same way. */
export function satinSides(o: DesignObject): [Vec2[], Vec2[]] | null {
  if (!isSatin(o)) return null;
  const usable = o.paths.filter((sp: SubPath) => sp.nodes.length >= 2);
  // a ring of satin (closed sides): its outlines are the sides themselves
  if (usable.some((sp) => sp.closed)) return null;
  if (usable.length === 1) {
    const c = clean(flatten(usable[0], 16));
    return c.length >= 2 ? offsetSides(c, o.stitch.width) : null;
  }
  if (usable.length < 2) return null;
  const a = clean(flatten(usable[0], 16));
  let b = clean(flatten(usable[1], 16));
  if (a.length < 2 || b.length < 2) return null;
  if (len(sub(a[0], b[0])) + len(sub(a[a.length - 1], b[b.length - 1])) > len(sub(a[0], b[b.length - 1])) + len(sub(a[a.length - 1], b[0]))) b = [...b].reverse();
  return [a, b];
}

/** The satin's outline, counter-clockwise: one side, then the other backwards. */
export function satinOutline(o: DesignObject): Vec2[] | null {
  const s = satinSides(o);
  if (!s) return null;
  const ring = clean([...s[0], ...[...s[1]].reverse()]);
  if (ring.length > 2 && len(sub(ring[0], ring[ring.length - 1])) < 1e-6) ring.pop();
  let area = 0;
  for (let i = 0; i < ring.length; i++) area += cross(ring[i], ring[(i + 1) % ring.length]);
  return area >= 0 ? ring : [...ring].reverse();
}

