// Module 0 (boards B228, B232 and B249, human decision-maker, rev 2859, 2893 and 2896): in a lettering, the straight thread to a
// dot or an accent and back from it is sewn up to what the machine sews straight (core/trattoScoperto.ts), and cut beyond it. No
// letter keeps a longer thread in sight between two of its pieces.
//
// - The letters with a dot or an accent, and «?» and «!», by the glyph's name.
// - A sign: a part of the letter that touches no other, small beside the biggest and above or below it.
// - What a stretch in sight is, how long, and whether it is over: core/trattoScoperto.ts, as for «Optimise design».

import { insideRings } from "../optimizer/cover";
import { drawnLines, overMaxOf } from "../optimizer/doc";
import { measurePlan } from "../optimizer/planMeasure";
import { stretchesOf } from "../optimizer/tratti";
import { limitOf, tooFar } from "../core/trattoScoperto";
import { asSaved } from "../optimizer/comeSalvato";
import { heldByOptimize } from "../core/noOptimize";
import { satinRails } from "../../lib/multicolorSatin";
import { endsOf } from "./rtl";
import { outlineOf, type Outline } from "../core/letterGap";
import { FLAG, type DesignObject, type PlanData, type StitchDocument, type Vec2 } from "../../types";
import { isLetterLink, linked } from "./lettering";
import type { Planner } from "./recipe/measured";

/** Two pieces nearer than this touch (mm). */
const TOUCH = 0.5;
/** How finely an outline is looked at (mm). */
const STEP = 0.4;
/** A sign is at most this much of the biggest part, and this much of its height may lie beside it. */
const SMALL = 0.7;
const BESIDE = 0.5;
/** A cut that shortens the thread in sight by less than this is of no use: the eye does not see it (mm, rev 2761). */
const SEEN = 0.1;

/** «i», «à.fine», «?»: letters with a dot or an accent, by the glyph's name or the character. */
export function hasSign(name: string): boolean {
  const c = name.split(".")[0] || name;
  return /^[ij?!¿¡]$/.test(c) || ([...c.normalize("NFC")].length === 1 && /\p{M}/u.test(c.normalize("NFD")));
}

type Box = [number, number, number, number];
interface Shape {
  lines: Outline[];
  dots: Vec2[];
  box: Box;
}
function shapeOf(o: DesignObject): Shape {
  const lines = outlineOf(o).filter((l) => l.pts.length);
  const dots = lines.flatMap(({ pts }) =>
    pts.flatMap((p, i) => {
      if (!i) return [p];
      const q = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / STEP));
      return Array.from({ length: n }, (_, k): Vec2 => [q[0] + ((p[0] - q[0]) * (k + 1)) / n, q[1] + ((p[1] - q[1]) * (k + 1)) / n]);
    }),
  );
  return { lines, dots, box: boxOf(dots) };
}
const boxOf = (pts: Vec2[]): Box =>
  pts.reduce<Box>((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [Infinity, Infinity, -Infinity, -Infinity]);
function touches(a: Shape, b: Shape, touch = TOUCH): boolean {
  const reach = touch + Math.max(0, ...a.lines.map((l) => l.past)) + Math.max(0, ...b.lines.map((l) => l.past));
  if (a.box[0] > b.box[2] + reach || b.box[0] > a.box[2] + reach || a.box[1] > b.box[3] + reach || b.box[1] > a.box[3] + reach) return false;
  if (a.dots.some((p) => b.dots.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= reach))) return true;
  const inside = (p: Vec2, s: Shape) => insideRings(s.lines.map((l) => l.pts), p);
  return a.dots.some((p) => inside(p, b)) || b.dots.some((p) => inside(p, a));
}

/** Module q (B213): whether two letters' pieces touch, as in a joined script: within the needle's rounding. */
export function meet(a: readonly DesignObject[], b: readonly DesignObject[]): boolean {
  const [x, y] = [a, b].map((l) => l.map(shapeOf));
  return x.some((p) => y.some((q) => p.dots.length > 0 && q.dots.length > 0 && touches(p, q, ON_WAY)));
}

/** For each piece of a letter, the sign it is of (its number, from 1), or 0: the letter's body. `every`: every part that touches no
 *  other counts, whatever its size and place («:», «=», «%»: module q, B204). */
export function signsOf(objs: DesignObject[], every = false): number[] {
  const links = objs.map((o) => isLetterLink(o)), all = objs.map(shapeOf);
  const shapes = all.map((s, i) => (links[i] ? null : s));
  const part = objs.map((_, i) => i);
  const root = (i: number): number => (part[i] === i ? i : (part[i] = root(part[i])));
  shapes.forEach((a, i) => shapes.forEach((b, k) => k > i && a?.dots.length && b?.dots.length && root(i) !== root(k) && touches(a, b) && (part[root(k)] = root(i))));
  const boxes = new Map<number, Box>();
  shapes.forEach((s, i) => {
    if (!s?.dots.length) return;
    const b = boxes.get(root(i));
    boxes.set(root(i), b ? boxOf([[b[0], b[1]], [b[2], b[3]], [s.box[0], s.box[1]], [s.box[2], s.box[3]]]) : s.box);
  });
  if (every) {
    const roots = [...boxes.keys()];
    return objs.map((_, i) => {
      const k = links[i] ? shapes.findIndex((s) => s?.dots.length && touches(all[i], s)) : i;
      return k < 0 ? 0 : roots.indexOf(root(k)) + 1;
    });
  }
  const size = (b: Box) => Math.hypot(b[2] - b[0], b[3] - b[1]);
  const body = [...boxes].sort((a, b) => size(b[1]) - size(a[1]))[0];
  const signs = [...boxes].filter(([, b]) => size(b) <= SMALL * size(body[1]) && Math.min(b[3], body[1][3]) - Math.max(b[1], body[1][1]) <= BESIDE * (b[3] - b[1])).map(([r]) => r);
  // a link of the letter is of the sign it runs in; under the body, of the body
  return objs.map((_, i) => {
    const near = links[i] ? shapes.findIndex((s, k) => s?.dots.length && signs.includes(root(k)) && touches(all[i], s)) : i;
    return near < 0 ? 0 : signs.indexOf(root(near)) + 1;
  });
}

/** A point is on the straight way between two pieces within this (mm): the needle's rounding. */
const ON_WAY = 0.1;
/** A part of a stitch lies on its stitch: within the plan's rounding (mm). */
const ON_PART = 0.005;
const offLine = (q: Vec2, a: Vec2, b: Vec2): number => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)) : 0;
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
};

/** The stretches in sight over the limit inside a letter or on the way to it (core/trattoScoperto.ts says which), and the engine's ways between
 *  the pieces. `long`: those within a single piece too, where there is nothing to cut between. `bare`: all the thread in sight (mm). */
async function within(objs: DesignObject[], doc: StitchDocument, plan: Planner, free: (letter: number) => boolean, across = true) {
  const sewn = { version: doc.version, name: "", threads: doc.threads, hoop: doc.hoop, fabric: doc.fabric, machine: doc.machine, options: doc.options, objects: asSaved(objs) } as StitchDocument; // module q: with the file's decimals, as it is sewn (rev 2808)
  const p = await plan(sewn);
  /** Whether there is a place to cut: not within a single piece. */
  const between = ({ from, to }: { from: number; to: number }) => from !== to;
  /** The letter a way is of: the one it comes to. */
  const one = (from: number, to: number): number | undefined => {
    const l = objs[to]?.text?.letter;
    const before = objs[from]?.text?.letter;
    return l !== undefined && before !== undefined && (across || before === l) && free(l) ? l : undefined;
  };
  const ways = (p.links ?? []).filter((w) => between(w) && one(w.from, w.to) !== undefined);
  // the thread sewn on to the next piece is written as the piece's it comes from: a stretch all on that way goes to the next
  const onto = (from: number, points: Vec2[]): number | undefined =>
    ways.find((w) => w.from === from && w.kind !== "trim" && points.every((q) => offLine(q, w.start, w.end) < ON_WAY))?.to;
  /** The next piece: a run between two is no piece, a stretch along it goes from one to the other. */
  const after = (i: number): number => {
    let k = i;
    while (k < objs.length - 1 && isLetterLink(objs[k])) k++;
    return k;
  };
  const all = stretchesOf(sewn, p);
  const far = all.flatMap((s) => {
    const from = p.objects[s.from], at = p.objects[s.to], to = from !== at ? at : isLetterLink(objs[from]) ? after(from) : (onto(from, s.points) ?? at);
    const letter = s.over ? one(from, to) : undefined;
    return letter === undefined ? [] : [{ letter, from, to, mm: s.length }];
  });
  return { far: far.filter(between), ways, long: far, bare: all.reduce((n, s) => n + s.length, 0), plan: p };
}

/** How many times the plan cuts the thread. */
const trimsOf = (p: PlanData): number => p.flags.reduce((n: number, f, i) => (f & FLAG.TRIM && !(i && p.flags[i - 1] & FLAG.TRIM) ? n + 1 : n), 0);

/** The pieces over the sewing longer than the design allows (optimizer/planMeasure.ts): the object whose stitch it is, how long (mm);
 *  and the ties over a column already sewn (mm). */
function overSewn(asLaid: DesignObject[], doc: StitchDocument, p: PlanData): { pieces: { object: number; mm: number }[]; ties: number } {
  const objs = asSaved(asLaid);
  const max = overMaxOf(doc);
  const at = (i: number): Vec2 => [p.coords[2 * i], p.coords[2 * i + 1]];
  const m = measurePlan(objs, p, { overMax: max, sewThrough: limitOf(doc), drawn: drawnLines({ ...doc, objects: objs }) });
  const pieces = m.pieces.flatMap((piece) => {
    if (piece.length <= max) return [];
    const [a, b] = piece.parts[0];
    for (let i = 1; i < p.flags.length; i++)
      if (!(p.flags[i] & FLAG.COMMANDS) && offLine(a, at(i - 1), at(i)) <= ON_PART && offLine(b, at(i - 1), at(i)) <= ON_PART) return [{ object: p.objects[i], mm: piece.length }];
    return [];
  });
  return { pieces, ties: m.tiesOver };
}

/** A column, ending where the thread to `next` lies less over it: at the point of its last stitch nearest there,
 *  or at its nearest point of all. */
function endsToward(o: DesignObject, next: DesignObject): DesignObject[] {
  const rails = o.stitch.type === "satin" && !heldByOptimize(o) ? satinRails(o) : null, to = endsOf(next)?.[0], at = endsOf(o)?.[1];
  if (!rails || !to || !at) return [];
  const n = Math.min(rails[0].length, rails[1].length), d = (p: Vec2, q: Vec2) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const on = (k: number, q: Vec2): Vec2 => {
    const [a, b] = [rails[0][k], rails[1][k]], l = d(a, b) ** 2, t = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / l)) : 0;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const cap = d(on(0, at), at) <= d(on(n - 1, at), at) ? 0 : n - 1;
  const all = Array.from({ length: n }, (_, k) => on(k, to));
  return [on(cap, to), all.reduce((p, q) => (d(q, to) < d(p, to) ? q : p))].map((end) => ({ ...o, end }));
}

/** The letters with a thread in sight between two of their pieces longer than the design sews straight. */
export async function lettersTooFar(objs: DesignObject[], doc: StitchDocument, plan: Planner): Promise<Set<number>> {
  return new Set((await within(objs, doc, plan, () => true)).far.filter((w) => objs[w.from].text!.letter === w.letter).map((w) => w.letter));
}

/** Boards B249–B252 (human decision-maker, rev 2893 and 2896): in a letter, the thread to a dot or an accent and back is sewn up
 *  to what the design sews straight, also where the font cuts it; and no thread in sight between two pieces is longer: there
 *  it is cut, whoever left it (the font, or the program: rtl.ts joins the pieces at any distance). None: `objs` itself.
 *  `across`: from a letter to the next too; false where the user chose how the letters are linked. `endFree`: the letters whose
 *  end nobody chose, the font or the user. `whole`: false while one writes, where the thread over the sewing waits for the better
 *  lettering that follows (core/meeting.ts): it would hold up the keys. */
export async function withinReach(objs: DesignObject[], doc: StitchDocument, plan: Planner, free: (letter: number) => boolean, across = true, endFree: (letter: number) => boolean = () => false, whole = true): Promise<DesignObject[]> {
  const letters = new Map<number, number[]>();
  objs.forEach((o, i) => {
    const l = o.text?.letter;
    if (l !== undefined && free(l)) letters.set(l, [...(letters.get(l) ?? []), i]);
  });
  if (!letters.size) return objs;
  // by id: a piece cut or sewn on is a new object
  const sign = new Map<string, number>();
  for (const [, at] of letters) {
    // module q (B202-B204, rev 2908, 2931): not the dots and accents alone: up to the limit the thread is sewn to every part that
    // touches no other («:», «;», «=», «%»). Only where the font jumps or cuts inside the letter: elsewhere it is sewn already
    const named = hasSign(objs[at[0]].text!.glyph ?? "");
    if (at.length < 2 || (!named && !at.slice(0, -1).some((i) => objs[i].trimAfter || objs[i].link === "jump"))) continue;
    const signs = signsOf(at.map((i) => objs[i]), !named);
    if (named ? signs.some(Boolean) : new Set(signs).size > 1) at.forEach((i, k) => sign.set(objs[i].id, signs[k]));
  }
  // module q (B201, rev 2923): never a thread that jumps to a sign or back: sewn as below, or cut
  if (sign.size)
    objs = objs.map((o, i) => {
      const next = objs[i + 1];
      return o.link === "jump" && next?.text?.letter === o.text?.letter && sign.has(o.id) && sign.get(o.id) !== sign.get(next.id) ? linked([o], "trim")[0] : o;
    });
  let out = objs, seen = await within(out, doc, plan, (l) => letters.has(l), across);
  // sewn on first, all of them: where that lies on the cloth for more than the limit, it is cut again below
  const sew = new Set(seen.ways.filter((w) => w.kind === "trim" && out[w.from].text!.letter === out[w.to].text!.letter && sign.has(out[w.from].id) && sign.get(out[w.from].id) !== sign.get(out[w.to].id) && !out[w.from].stopAfter && out[w.from].thread === out[w.to].thread).map((w) => w.from));
  if (sew.size) {
    // but the font's cut stays where the way to a sign would lie over the sewing for more than the design allows (1 mm: human
    // decision-maker, rev 1978, 2908), or in sight through a piece already sewn: all the cuts of a letter tried together,
    // then one by one
    const bad = () => {
      const over = overSewn(out, doc, seen.plan).pieces, of = out;
      return (l: number) => ({ over: over.filter((x) => of[x.object]?.text?.letter === l).length, long: seen.long.reduce((n, w) => (w.letter === l && w.from === w.to ? n + w.mm : n), 0) });
    };
    // how many pieces, not how long all together: one as long as with the font's cut, or a little longer, is no reason for a trim (rev 2988)
    const worse = (a: { over: number; long: number }, b: typeof a) => a.over > b.over || a.long > b.long + SEEN;
    const was = bad(), of = new Map<number, number[]>();
    for (const i of sew) of.set(objs[i].text!.letter!, [...(of.get(objs[i].text!.letter!) ?? []), i]);
    const had = new Map([...of.keys()].map((l) => [l, was(l)]));
    const good = new Set<number>();
    const sewOn = async (which: Set<number>) => {
      out = objs.map((o, i) => (which.has(i) ? linked([o], "join")[0] : o));
      seen = await within(out, doc, plan, (l) => letters.has(l), across);
      return bad();
    };
    const all = await sewOn(sew);
    const left = [...of].filter(([l, at]) => worse(all(l), had.get(l)!) || (at.forEach((i) => good.add(i)), false));
    if (left.length) {
      for (let k = 0; k < Math.max(...left.map(([, at]) => at.length)); k++) {
        const now = left.flatMap(([l, at]) => (at.length > 1 && k < at.length ? [[l, at[k]]] : []));
        if (!now.length) break;
        const one = await sewOn(new Set([...good, ...now.map(([, i]) => i)]));
        for (const [l, i] of now) if (!worse(one(l), had.get(l)!)) good.add(i);
      }
      await sewOn(good);
      // module q (B203, rev 2908): and where it would lie over the sewing, the column before it ends on the other side: a trim less («%»)
      for (const [l, at] of whole ? left : [])
        for (const i of at) {
          if (good.has(i)) continue;
          const was = objs, now = { out, seen };
          let best: { objs: DesignObject[]; out: DesignObject[]; seen: typeof seen } | null = null;
          for (const end of endsToward(was[i], was[i + 1])) {
            objs = was.map((o, k) => (k === i ? end : o));
            const its = await sewOn(new Set([...good, i]));
            if (!worse(its(l), had.get(l)!) && seen.far.length <= now.seen.far.length && trimsOf(seen.plan) < trimsOf(now.seen.plan) && (!best || seen.bare < best.seen.bare)) best = { objs, out, seen };
          }
          if (best) good.add(i);
          ({ out, seen } = best ?? now);
          objs = best?.objs ?? was;
        }
    }
  }
  // module q (B201–B203, rev 1978, 2908, 2923, 2931): no way between two pieces, of a letter or of two in a row, is left over the
  // sewing for more than the design allows. The column before it first ends on the side of the piece that follows (a letter's
  // last one, when nobody chose where the letter ends): no trim more. Where that does not do, it is cut where that takes it away
  // (a long way is sewn in more stitches, the first of them of the piece it leaves: looked for before that piece and after it)
  const been = new Set<string>();
  for (let { pieces: over, ties } = whole ? overSewn(out, doc, seen.plan) : { pieces: [], ties: 0 }; over.length; ) {
    const all = over.reduce((n, x) => n + x.mm, 0), last = out;
    // for every piece the ways with no trim first, from the two pieces before it too; the cuts after them
    for (const cutting of [false, true])
      for (const { object, mm } of out === last ? over : []) {
        const at: number[] = [];
        for (let k = object; k >= 0 && at.length < 3; k--) if (!isLetterLink(out[k])) at.push(k);
        for (const a of at) {
          if (out[a].trimAfter || out[a].stopAfter) continue;
          let b = a + 1;
          while (b < out.length && isLetterLink(out[b])) b++;
          const from = out[a].text?.letter, to = out[b]?.text?.letter, way = `${cutting} ${out[a].id} ${out[b]?.id}`;
          if (been.has(way) || from === undefined || !letters.has(from) || to === undefined || !letters.has(to) || (from !== to && !across)) continue;
          been.add(way);
          const cut = out.flatMap((o, i) => (i === a ? linked([o], "trim") : from === to && i > a && i < b ? [] : [o]));
          const sides = from === to || endFree(from) ? endsToward(out[a], out[a + 1]).map((o) => out.map((x, i) => (i === a ? o : x))) : [];
          let best: { objs: DesignObject[]; seen: typeof seen; over: typeof over; ties: number } | null = null;
          for (const objs of cutting ? [...sides, cut] : sides) {
            const now = await within(objs, doc, plan, (k) => letters.has(k), across), { pieces: its, ties: tied } = overSewn(objs, doc, now.plan), left = its.reduce((n, x) => n + x.mm, 0);
            // a cut takes a piece away: a little shorter is a trim more for a piece still there (rev 2988)
            if (objs === cut ? its.length >= over.length : left > all - mm + SEEN || now.far.length > seen.far.length) continue;
            // nor a cut whose tie falls on the column already sewn: a trim more, and the thread is still there (human
            // decision-maker, rev 2980). Beyond the limit in sight it is cut all the same, below
            if (objs === cut && tied > ties + SEEN) continue;
            // a side the engine cuts for is worth a cut, no better; of two ways the one with fewer trims, then less thread in sight (rev 2908)
            if (!cutting && trimsOf(now.plan) > trimsOf(seen.plan)) continue;
            const fewer = best ? trimsOf(now.plan) - trimsOf(best.seen.plan) : -1;
            if (!best || fewer < 0 || (!fewer && now.bare < best.seen.bare)) best = { objs, seen: now, over: its, ties: tied };
          }
          if (best) {
            (out = best.objs), (seen = best.seen), (over = best.over), (ties = best.ties);
            break;
          }
        }
        if (out !== last) break;
      }
    if (out === last) break;
  }
  // module q (B203, rev 2908): before a thread too long is cut, the column it leaves ends on the side of the piece that follows, as
  // above: where that brings it within the limit it is sewn, a trim less («%»)
  for (let on = whole, had = new Set<string>(); on; ) {
    on = false;
    for (const { letter, from } of seen.far) {
      let b = from + 1;
      while (b < out.length && isLetterLink(out[b])) b++;
      const l = out[from].text?.letter, way = `${out[from].id} ${out[b]?.id}`;
      if (had.has(way) || isLetterLink(out[from]) || out[from].trimAfter || out[from].stopAfter || (l !== letter && !endFree(l!))) continue;
      had.add(way);
      const mm = seen.far.reduce((n, w) => n + w.mm, 0), many = (p: PlanData, objs: DesignObject[]) => overSewn(objs, doc, p).pieces.length, over = many(seen.plan, out);
      let best: { objs: DesignObject[]; seen: typeof seen } | null = null;
      for (const end of endsToward(out[from], out[from + 1])) {
        const objs = out.map((x, i) => (i === from ? end : x)), now = await within(objs, doc, plan, (k) => letters.has(k), across);
        if (now.far.length >= seen.far.length || now.far.reduce((n, w) => n + w.mm, 0) > mm - SEEN || trimsOf(now.plan) > trimsOf(seen.plan) || many(now.plan, objs) > over) continue;
        if (!best || now.bare < best.seen.bare) best = { objs, seen: now };
      }
      if (best) {
        (out = best.objs), (seen = best.seen), (on = true);
        break;
      }
    }
  }
  // each cut may turn the pieces around it (the engine ends them towards what comes next): looked at again until none is left.
  // A cut that leaves as much thread too far as before is not kept, and the next place is tried (as optimizer/tratti.ts does)
  const total = (l: number) => seen.long.reduce((n, w) => (w.letter === l ? n + w.mm : n), 0);
  const tried = new Set<string>();
  for (;;) {
    const cuts = new Map<number, { a: number; b: number }>();
    for (const { letter, from, to } of seen.far) {
      if (cuts.has(letter)) continue;
      // between two pieces, with the runs that go from one to the other: where the thread goes farthest
      let far = -1, a = from, end = to;
      while (a >= 0 && isLetterLink(out[a])) a--;
      while (end < out.length - 1 && isLetterLink(out[end])) end++;
      for (let b = a + 1; b <= end; b++) {
        if (isLetterLink(out[b])) continue;
        const [first, last] = [seen.ways.find((w) => w.from === a), seen.ways.find((w) => w.to === b)];
        // the letter begins with a run: it goes, and the thread is cut where the letter before ends
        const enters = b > a + 1 && out[a]?.text?.letter !== letter;
        // but not where it goes through the body to the dot: a dot is sewn from its body (human decision-maker, rev 2798),
        // so the run stays and the thread is cut right where it goes too far
        if (enters && sign.get(out[b].id)) {
          const on = isLetterLink(out[from]) ? b : to, way = seen.ways.find((w) => w.from === from);
          if (way && !tried.has(`${out[from].id} ${out[on].id}`)) (far = Infinity), cuts.set(letter, { a: from, b: on });
          a = b;
          continue;
        }
        // only where thread lies in sight between them: a way under the sewing, or two pieces that touch, shorten nothing
        const open = b > a + 1 || !!first?.visible || (!!first && tooFar(first.start, first.end, limitOf(doc)));
        // already cut there, with a run left in sight on one side of the cut: the run goes
        const whole = first?.kind !== "trim" && last?.kind !== "trim";
        const start = enters ? seen.ways.find((w) => w.from === a + 1)?.start : first?.start;
        if (open && start && last && (whole || b > a + 1) && !tried.has(`${out[a]?.id} ${out[b].id}`)) {
          const mm = Math.hypot(last.end[0] - start[0], last.end[1] - start[1]);
          if (mm > far) (far = mm), cuts.set(letter, { a, b });
        }
        a = b;
      }
    }
    if (!cuts.size) return out;
    const was = out, had = new Map([...cuts.keys()].map((l) => [l, total(l)]));
    const cutIn = (only: (l: number) => boolean) => {
      const at = new Set<number>(), gone = new Set<number>();
      for (const [l, { a, b }] of cuts) {
        if (!only(l)) continue;
        at.add(a);
        for (let k = a + 1; k < b; k++) gone.add(k);
      }
      return was.map((o, i) => (at.has(i) ? linked([o], "trim")[0] : o)).filter((_, i) => !gone.has(i));
    };
    for (const { a, b } of cuts.values()) tried.add(`${out[a]?.id} ${out[b].id}`);
    out = cutIn(() => true);
    seen = await within(out, doc, plan, (l) => letters.has(l), across);
    const worth = new Set([...had].filter(([l, mm]) => total(l) < mm - SEEN).map(([l]) => l));
    if (worth.size === cuts.size) continue;
    out = cutIn((l) => worth.has(l));
    seen = await within(out, doc, plan, (l) => letters.has(l), across);
  }
}
