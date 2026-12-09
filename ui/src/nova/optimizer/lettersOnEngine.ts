// Module r: a lettering sewn «a ritroso» toward the target of the bench's text 01 (contract rev 1906):
// one trim (the last), nothing over columns already sewn, jumps without trim between the letters.
//
// - The letters (text.group + text.letter) in rows by height; a row after another the other way
//   (serpentine), so a row ends near where the next one starts.
// - Each letter sewn as a group of module m (module k's sewGlyph, on module m's sequence()): its
//   order of pieces, the way each satin goes and the links under the pieces still to be sewn. For
//   every pair of piece ends as the letter's S and E the letter is planned alone by the engine and
//   measured with the bench's measure; the pairs with the least stitch over sewn columns are kept.
// - Among those, the chain of the letters with the shortest jumps between one letter's E and the
//   next one's S (dynamic programming over the rows' order); a jump between letters is the engine's
//   link "jump" (locked, no trim).
// - Option `along`: stitch running along the last stitches of the satin just finished (module m's
//   rule of 04/12: «links into and out of a piece go along the last stitch of the satin just sewn»)
//   does not count as over; without it, every stitch over a sewn column counts (the bench's measure).
// - Option `shortOver` (Signor Poletti's decision on A/B): a line of straight stitch over sewn columns
//   up to that length (mm) is allowed, a longer one is not (overLines: as the bench's PNG draws them).
//   Among a letter's S/E pairs, those with no longer line; if none, the least length in longer lines.
// Nothing here fixes a threshold: the jumps it needs are read from its result.

import type { DesignObject, PlanData, StitchDocument, Vec2 } from "../../types";
import { satinRails } from "../../lib/multicolorSatin";
import { sewGlyph } from "../font-creator/rtl";
import { measurePlan, type PlanMeasure } from "./planMeasure";
import type { Planner } from "./engineLoop";
import { append, maxOf, minOf } from "./lists";

const d = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function segD(q: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = dx * dx + dy * dy;
  const t = L
    ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L))
    : 0;
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
}

function inPoly(q: Vec2, poly: Vec2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (
      yi > q[1] !== yj > q[1] &&
      q[0] < ((xj - xi) * (q[1] - yi)) / (yj - yi) + xi
    )
      c = !c;
  }
  return c;
}

/**
 * Straight stitch in sight, split: along the last 3 stitches of a satin already finished (within 0.1 mm,
 * on it or just past its rails), over a sewn column across it, or on the bare fabric.
 */
export function overSplit(
  objects: readonly DesignObject[],
  plan: PlanData,
): { along: number; across: number; bare: number } {
  const n = plan.flags.length;
  const P = (i: number): Vec2 => [plan.coords[2 * i], plan.coords[2 * i + 1]];
  const shapes: { k: number; test: (q: Vec2) => boolean }[] = [];
  objects.forEach((o, k) => {
    if (o.stitch.type !== "satin") return;
    const r = [...o.paths]
      .sort((a, b) => b.nodes.length - a.nodes.length)
      .slice(0, 2)
      .map((p) => p.nodes.map((x) => x.p));
    if (r.length < 2) return;
    let [a, b] = r;
    if (
      d(a[0], b[0]) + d(a[a.length - 1], b[b.length - 1]) >
      d(a[0], b[b.length - 1]) + d(a[a.length - 1], b[0])
    )
      b = [...b].reverse();
    const poly = [...a, ...[...b].reverse()];
    shapes.push({
      k,
      test: (q) =>
        inPoly(q, poly) ||
        poly.some((x, i) => segD(q, x, poly[(i + 1) % poly.length]) <= 0.05),
    });
  });
  const last = new Map<number, number>();
  for (let i = 0; i < n; i++)
    if (!(plan.flags[i] & (31 | 64 | 128))) last.set(plan.objects[i], i);
  const tails = new Map<number, [Vec2, Vec2][]>();
  for (const [k, i] of last) {
    if (objects[k].stitch.type !== "satin") continue;
    const t: [Vec2, Vec2][] = [];
    for (let j = i; j > 0 && t.length < 3; j--) {
      if (plan.flags[j] & 31 || plan.flags[j - 1] & 31) break;
      t.push([P(j - 1), P(j)]);
    }
    tails.set(k, t);
  }
  const travel = (i: number) => {
    const o = objects[plan.objects[i]];
    return (
      !!(plan.flags[i] & 128) ||
      (o.stitch.type === "running" &&
        !!(o.group || o.text || /-rp\d+$/.test(o.id)))
    );
  };
  let along = 0;
  let across = 0;
  let bare = 0;
  let lastI: number | null = null;
  let pend = false;
  for (let i = 0; i < n; i++) {
    if (plan.flags[i] & 31) {
      pend = true;
      continue;
    }
    if (lastI !== null && !pend && travel(i)) {
      const a = P(lastI);
      const p = P(i);
      const L = d(a, p);
      for (let t = 0.1; t < 1; t += 0.2) {
        const q: Vec2 = [a[0] + (p[0] - a[0]) * t, a[1] + (p[1] - a[1]) * t];
        const hit = shapes.filter((s) => s.test(q));
        if (hit.some((s) => (last.get(s.k) ?? -1) > i)) continue;
        const sewn = hit.filter((s) => (last.get(s.k) ?? Infinity) < i);
        const onTail = [...tails.entries()].some(
          ([k, t]) =>
            (last.get(k) ?? Infinity) < i &&
            t.some(([u, v]) => segD(q, u, v) <= 0.1),
        );
        if (onTail) along += L / 5;
        else if (sewn.length) across += L / 5;
        else bare += L / 5;
      }
    }
    pend = false;
    lastI = i;
  }
  return { along, across, bare };
}

/**
 * The lines of straight stitch in sight over columns already sewn, as the bench's PNG draws them: every
 * stretch the measure marks «over», with the ones whose ends are within `join` mm of each other merged
 * into one line. A line's length is the farthest two of its ends (mm).
 */
export function overLines(
  m: PlanMeasure,
  join = 0.3,
): { length: number; at: Vec2 }[] {
  // rev 1928: the continuous pieces over what is already sewn, each on its own (the bench's metro 3c3ad03); `join` is the
  // grouping of before (stretches with ends within 0.3 mm), kept only for a measure without pieces
  if (m.pieces) return m.pieces.map((x) => ({ length: x.length, at: x.parts[0]?.[0] ?? [0, 0] }));
  const segs = m.segments.filter((s) => s.over);
  const up = segs.map((_, i) => i);
  const root = (i: number): number => (up[i] === i ? i : (up[i] = root(up[i])));
  for (let i = 0; i < segs.length; i++)
    for (let j = 0; j < i; j++) {
      const [a, b] = [segs[i], segs[j]];
      if (Math.min(d(a.a, b.a), d(a.a, b.b), d(a.b, b.a), d(a.b, b.b)) <= join)
        up[root(i)] = root(j);
    }
  const groups = new Map<number, Vec2[]>();
  segs.forEach((s, i) => {
    const g = groups.get(root(i)) ?? [];
    g.push(s.a, s.b);
    groups.set(root(i), g);
  });
  return [...groups.values()].map((pts) => {
    let length = 0;
    for (const p of pts)
      for (const q of pts) length = Math.max(length, d(p, q));
    return { length, at: pts[0] };
  });
}

interface Letter {
  objs: DesignObject[];
  sat: DesignObject[];
  ends: Vec2[];
  box: [number, number, number, number];
}

export interface LettersOutcome {
  doc: StitchDocument;
  /** The jumps between letters, S to E (mm), in sewing order. */
  jumps: { from: number; to: number; length: number }[];
  /** Plans the engine made. */
  tries: number;
}

/** The lettering's letters sewn again as above; null when the design is not one lettering of satin letters. */
export function lettersOnEngine(
  doc: StitchDocument,
  plan: Planner,
  opts: { along?: boolean; serpentine?: boolean; shortOver?: number } = {},
): LettersOutcome | null {
  const letters: Letter[] = [];
  let lastKey = "";
  for (const o of doc.objects) {
    const t = o.text as { group?: string; letter?: number } | undefined;
    if (!t?.group || t.letter === undefined) return null;
    const key = `${t.group}/${t.letter}`;
    if (key !== lastKey)
      letters.push({ objs: [], sat: [], ends: [], box: [0, 0, 0, 0] });
    lastKey = key;
    letters[letters.length - 1].objs.push(o);
  }
  for (const l of letters) {
    l.sat = l.objs.filter((o) => o.stitch.type === "satin" && satinRails(o));
    if (!l.sat.length) return null;
    const pts: Vec2[] = [];
    for (const o of l.sat) {
      const r = satinRails(o)!;
      const n = Math.min(r[0].length, r[1].length) - 1;
      for (const i of [0, n])
        l.ends.push([
          (r[0][i][0] + r[1][i][0]) / 2,
          (r[0][i][1] + r[1][i][1]) / 2,
        ]);
      append(append(pts, r[0]), r[1]);
    }
    l.box = [
      minOf(pts.map((p) => p[0])),
      minOf(pts.map((p) => p[1])),
      maxOf(pts.map((p) => p[0])),
      maxOf(pts.map((p) => p[1])),
    ];
  }
  // rows by height (centres within half a letter's height), the serpentine
  const cy = (l: Letter) => (l.box[1] + l.box[3]) / 2;
  const h = minOf(letters.map((l) => l.box[3] - l.box[1]));
  const rows: Letter[][] = [];
  for (const l of [...letters].sort((a, b) => cy(a) - cy(b))) {
    const r = rows.find((r) => Math.abs(cy(r[0]) - cy(l)) < h / 2);
    if (r) r.push(l);
    else rows.push([l]);
  }
  const order = rows.flatMap((r, i) => {
    const ls = [...r].sort((a, b) => a.box[0] - b.box[0]);
    return opts.serpentine !== false && i % 2 ? ls.reverse() : ls;
  });
  // each letter: every S/E pair, planned alone and measured; the pairs with the least over kept
  let tries = 0;
  type Cand = { S: Vec2; E: Vec2; over: number; sewn: DesignObject[] };
  const cands: Cand[][] = order.map((l) => {
    const uniq = l.ends.filter(
      (p, i) => l.ends.findIndex((q) => d(p, q) < 0.2) === i,
    );
    const all: Cand[] = [];
    for (const S of uniq)
      for (const E of uniq) {
        if (d(S, E) < 0.5 && uniq.length > 1) continue;
        let sewn: DesignObject[];
        try {
          sewn = sewGlyph(l.sat, S, E, "rp");
        } catch {
          continue;
        }
        tries++;
        const p = plan({ ...doc, objects: sewn });
        const m = measurePlan(sewn, p);
        if (m.trims > 1 || m.jumps.length) continue;
        all.push({
          S,
          E,
          over:
            opts.shortOver !== undefined
              ? overLines(m)
                  .filter((l) => l.length > opts.shortOver! + 1e-9)
                  .reduce((s, l) => s + l.length, 0)
              : opts.along
                ? overSplit(sewn, p).across
                : m.over,
          sewn,
        });
      }
    const min = minOf(all.map((c) => c.over));
    return all.filter((c) => c.over <= min + 0.05);
  });
  if (cands.some((c) => !c.length)) return null;
  // the chain with the shortest jumps
  const cost = cands.map((c) => c.map(() => Infinity));
  const back = cands.map((c) => c.map(() => -1));
  cands[0].forEach((_, j) => (cost[0][j] = 0));
  for (let k = 1; k < cands.length; k++)
    cands[k].forEach((c, j) =>
      cands[k - 1].forEach((p, i) => {
        const v = cost[k - 1][i] + d(p.E, c.S);
        if (v < cost[k][j]) {
          cost[k][j] = v;
          back[k][j] = i;
        }
      }),
    );
  const lastCost = cost[cands.length - 1];
  let j = lastCost.indexOf(minOf(lastCost));
  const pick: Cand[] = [];
  for (let k = cands.length - 1; k >= 0; k--) {
    pick.unshift(cands[k][j]);
    j = back[k][j];
  }
  const objects: DesignObject[] = [];
  const jumps: LettersOutcome["jumps"] = [];
  pick.forEach((c, k) => {
    if (k)
      jumps.push({
        from: letters.indexOf(order[k - 1]),
        to: letters.indexOf(order[k]),
        length: d(pick[k - 1].E, c.S),
      });
    c.sewn.forEach((o, i) =>
      objects.push(
        i === c.sewn.length - 1 && k < pick.length - 1
          ? ({ ...o, link: "jump" } as DesignObject)
          : o,
      ),
    );
  });
  return { doc: { ...doc, objects }, jumps, tries };
}
