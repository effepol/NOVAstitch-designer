// NOVAstitch (module r, board B151): the joints of a letter, found faster on a filling's grid (letterMap.ts jointsOf), are the
// ones found before: same joints, same order, same numbers. The search as it was is kept here, only to compare.

import { check, done } from "../core/testkit";
import type { DesignObject, Vec2 } from "../../types";
import { run, satin } from "./fontkit";
import { letterMap, TOUCH, type GraphPiece, type Joint } from "./letterMap";

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const len = (a: Vec2) => Math.hypot(a[0], a[1]);
const lengthOf = (pl: Vec2[]) => pl.slice(1).reduce((s, q, i) => s + len(sub(q, pl[i])), 0);

/** The nearest point of a polyline to q: the point, its distance and how far along (mm). */
function nearestOn(pl: Vec2[], q: Vec2): { p: Vec2; d: number; s: number } {
  let best = { p: pl[0], d: len(sub(q, pl[0])), s: 0 };
  let run = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1], e = sub(pl[i], a);
    const l2 = e[0] * e[0] + e[1] * e[1];
    const t = l2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * e[0] + (q[1] - a[1]) * e[1]) / l2)) : 0;
    const p: Vec2 = [a[0] + e[0] * t, a[1] + e[1] * t];
    const d = len(sub(q, p));
    if (d < best.d) best = { p, d, s: run + Math.sqrt(l2) * t };
    run += Math.sqrt(l2);
  }
  return best;
}

function inside(q: Vec2, ring: Vec2[]): boolean {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < a[0] + ((q[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) c = !c;
  }
  return c;
}
const closedRing = (ring: Vec2[]): Vec2[] => (ring.length && len(sub(ring[0], ring[ring.length - 1])) > 1e-9 ? [...ring, ring[0]] : ring);
/** Within tol of a ring, or inside it. */
const onOrIn = (q: Vec2, ring: Vec2[], tol: number) => inside(q, ring) || nearestOn(closedRing(ring), q).d <= tol;

/** The region a piece covers, for an end of another piece landing on it: a satin's outline, a fill's outer ring. */
const regionOf = (p: GraphPiece): Vec2[] | null => (p.rails ? [...p.rails[0], ...[...p.rails[1]].reverse()] : p.outline ?? null);

/** Where two segments cross (strictly inside both); null: they do not. */
function crossing(a: Vec2, b: Vec2, c: Vec2, d: Vec2): { p: Vec2; t: number; u: number } | null {
  const r = sub(b, a), s = sub(d, c);
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return null;
  const w = sub(c, a);
  const t = (w[0] * s[1] - w[1] * s[0]) / den;
  const u = (w[0] * r[1] - w[1] * r[0]) / den;
  return t > 0 && t < 1 && u > 0 && u < 1 ? { p: [a[0] + r[0] * t, a[1] + r[1] * t], t, u } : null;
}

function oldJointsOf(pieces: GraphPiece[], tol: number): Joint[] {
  const out: Joint[] = [];
  const seen = new Set<string>();
  const add = (j: Joint) => {
    // an end-end is found from both pieces: the same two ends
    const key = j.kind === "end-end" ? [`${j.a}@${j.atA.toFixed(3)}`, `${j.b}@${j.atB.toFixed(3)}`].sort().join("|") : `${j.a}|${j.b}|${j.kind}|${j.atA.toFixed(3)}`;
    if (!seen.has(key)) (seen.add(key), out.push(j));
  };
  // each piece's box (its region and middle), to skip pieces far away
  const boxes = new Map<string, [number, number, number, number]>();
  for (const p of pieces) {
    const pts = [...(regionOf(p) ?? []), ...(p.middle ?? [])];
    if (pts.length) boxes.set(p.id, [Math.min(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))]);
  }
  // a piece's ends: each end of a line (middle) landing on another piece
  for (const a of pieces) {
    if (!a.middle || a.middle.length < 2) continue;
    const ends: [Vec2, number][] = [[a.middle[0], 0], [a.middle[a.middle.length - 1], a.length ?? lengthOf(a.middle)]];
    for (const b of pieces) {
      if (b === a) continue;
      const region = regionOf(b);
      const box = boxes.get(b.id);
      for (const [q, atA] of ends) {
        if (!box || q[0] < box[0] - tol || q[0] > box[2] + tol || q[1] < box[1] - tol || q[1] > box[3] + tol) continue;
        const near = b.middle && b.middle.length >= 2 ? nearestOn(b.middle, q) : null;
        const touches = region ? onOrIn(q, region, tol) : !!near && near.d <= tol;
        if (!touches) continue;
        if (!near) {
          add({ a: a.id, b: b.id, at: q, atA, atB: 0, kind: "end-side" });
          continue;
        }
        // on b's head: within half b's width of one of its ends (or b is a line and q is at its end)
        const L = b.length ?? lengthOf(b.middle!);
        const half = b.heads ? Math.max(len(sub(b.heads[0][0], b.heads[0][1])), len(sub(b.heads[1][0], b.heads[1][1]))) / 2 : 0;
        const atEnd = near.s <= half + tol || near.s >= L - half - tol;
        add({ a: a.id, b: b.id, at: q, atA, atB: atEnd ? (near.s <= L / 2 ? 0 : L) : near.s, kind: atEnd ? "end-end" : "end-side" });
      }
    }
  }
  // middles crossing away from the ends
  for (let i = 0; i < pieces.length; i++) {
    for (let k = i + 1; k < pieces.length; k++) {
      const a = pieces[i], b = pieces[k];
      if (!a.middle || !b.middle || a.middle.length < 2 || b.middle.length < 2) continue;
      const [ba, bb] = [boxes.get(a.id)!, boxes.get(b.id)!];
      if (ba[0] > bb[2] || bb[0] > ba[2] || ba[1] > bb[3] || bb[1] > ba[3]) continue;
      let sa = 0;
      for (let x = 1; x < a.middle.length; x++) {
        const la = len(sub(a.middle[x], a.middle[x - 1]));
        let sb = 0;
        for (let y = 1; y < b.middle.length; y++) {
          const lb = len(sub(b.middle[y], b.middle[y - 1]));
          const c = crossing(a.middle[x - 1], a.middle[x], b.middle[y - 1], b.middle[y]);
          if (c) {
            const atA = sa + la * c.t, atB = sb + lb * c.u;
            const nearEnd = (s: number, p: GraphPiece) => s <= tol || s >= (p.length ?? 0) - tol;
            if (!nearEnd(atA, a) && !nearEnd(atB, b) && !out.some((j) => [j.a, j.b].sort().join() === [a.id, b.id].sort().join() && len(sub(j.at, c.p)) <= 1))
              add({ a: a.id, b: b.id, at: c.p, atA, atB, kind: "cross" });
          }
          sb += lb;
        }
        sa += la;
      }
    }
  }
  return out;
}

const letter = (objs: DesignObject[]) => objs.map((o) => ({ ...o, text: { letter: 1, glyph: "L" } } as unknown as DesignObject));
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** A filling written as lines: rows going back and forth, turned by `deg`, over a square of side `w`. */
const rows = (id: string, w: number, step: number, deg: number): DesignObject => {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180), out: Vec2[] = [];
  for (let y = 0, k = 0; y <= w; y += step, k++) for (const x of k % 2 ? [w, 0] : [0, w]) out.push([w / 2 + (x - w / 2) * c - (y - w / 2) * s, w / 2 + (x - w / 2) * s + (y - w / 2) * c]);
  return run(id, out);
};
const cases: [string, DesignObject[]][] = [
  ["two crossed fillings and two columns", [rows("r1", 10, 0.5, 0), rows("r2", 10, 0.5, 90), satin("a", 0, 0, 0, 10, 1.6), satin("b", 0, 10, 10, 10, 1.6)]],
  ["three fillings, one slanted", [rows("r1", 8, 0.4, 0), rows("r2", 8, 0.7, 45), rows("r3", 6, 0.6, 100)]],
  ["crossings nearer than 1 mm", [run("z", Array.from({ length: 40 }, (_, i): Vec2 => [i * 0.2, i % 2 ? 1 : -1])), run("y", [[-1, 0], [9, 0.05]]), run("x", [[-1, 0.3], [9, 0.3]])]],
  ["segments on the same line, touching and flat", [run("p", [[0, 0], [5, 0], [10, 0]]), run("q", [[5, -3], [5, 0], [5, 3]]), run("s", [[2, 0], [8, 0]]), run("t", [[3, -2], [3, 2]])]],
];
for (let n = 0; n < 60; n++)
  cases.push([`drawn at random ${n}`, Array.from({ length: 6 }, (_, i) => (i < 2 ? satin(`c${i}`, rnd() * 10, rnd() * 10, rnd() * 10, rnd() * 10, 0.5 + rnd() * 2) : run(`l${i}`, Array.from({ length: 2 + Math.floor(rnd() * 25) }, (): Vec2 => [rnd() * 10, rnd() * 10]))))]);

let bad = 0, all = 0, crosses = 0;
for (const [name, objs] of cases) {
  const m = letterMap(letter(objs)), was = oldJointsOf(m.pieces, TOUCH);
  all += was.length; crosses += was.filter((j) => j.kind === "cross").length;
  if (JSON.stringify(was) !== JSON.stringify(m.joints)) bad++, console.log(`   not the same: ${name} (${was.length} and ${m.joints.length})`);
}
check(bad === 0, `B151 the same joints as before on ${cases.length} letters (${all} joints, ${crosses} crossings)`);
check(crosses > 500, "B151 the letters compared do cross");

// as «$», «>», «<» and «^» of barstitch_mandala: one line of hundreds of thousands of points
const long = letterMap(letter([run("many", Array.from({ length: 300000 }, (_, i): Vec2 => [i * 1e-4, i % 2 ? 0.1 : 0])), satin("a", 0, -2, 0, 2, 1)]));
check(long.pieces.length > 0, `B151 a line of 300,000 points has its map (${long.pieces.length} pieces)`);

done("a letter's joints found faster are the same (B151)");
