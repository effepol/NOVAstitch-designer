// Module r (rev 2651): «De-ottimizza» leaves the design where it is now. The design before comes back moved, turned,
// scaled or mirrored as its pieces have been since «Ottimizza disegno»: read from the pieces themselves, whose points
// are those of the objects they come from, so nothing more is saved in the file.

import { normAngle, satinRailIndices, transformObject, type Mat } from "../../lib/geometry";
import type { DesignObject, Vec2 } from "../../types";

type Pair = [Vec2, Vec2];
/** A piece that has only been moved is this near its place, mm (the file keeps four decimals). */
const NEAR = 0.01;

const at = (m: Mat, [x, y]: Vec2): Vec2 => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const fits = (m: Mat, pairs: readonly Pair[]) => pairs.every(([a, b]) => { const p = at(m, a); return Math.hypot(p[0] - b[0], p[1] - b[1]) < NEAR; });

/**
 * The points of `was` with those of `now`, in every way they can go together; none: not the same points (nodes added or
 * taken out). More than one way only for a line: the optimizer sews it from its other end, a closed one from any point.
 */
function pairings(was: DesignObject, now: DesignObject): Pair[][] {
  if (was.paths.length !== now.paths.length || was.paths.some((p, i) => p.nodes.length !== now.paths[i].nodes.length)) return [];
  const plain = was.paths.flatMap((p, i) => p.nodes.map((n, k): Pair => [n.p, now.paths[i].nodes[k].p]));
  if (was.stitch.type !== "running" || was.paths.length !== 1) return [plain];
  const n = plain.length, out = [plain];
  for (const way of [1, -1])
    for (let from = 0; from < n; from++)
      if (was.paths[0].closed ? way < 0 || from : way < 0 && from === n - 1) out.push(plain.map(([p], k) => [p, plain[(((from + way * k) % n) + n) % n][1]]));
  return out;
}

/** What takes the first points to the second: a move, else a turn with its scale, else any (a mirror, a stretch); `odd`: how far from a move. */
function moveOf(pairs: readonly Pair[]): { m: Mat; odd: number } | null {
  const n = pairs.length;
  if (!n) return null;
  const mean = (k: 0 | 1): Vec2 => [pairs.reduce((s, p) => s + p[k][0], 0) / n, pairs.reduce((s, p) => s + p[k][1], 0) / n];
  const [c, d] = [mean(0), mean(1)];
  const to = (a: number, b: number, e: number, f: number): Mat => [a, b, e, f, d[0] - a * c[0] - e * c[1], d[1] - b * c[0] - f * c[1]];
  let [xx, xy, yy, xu, yu, xv, yv] = [0, 0, 0, 0, 0, 0, 0];
  for (const [p, q] of pairs) {
    const [x, y, u, v] = [p[0] - c[0], p[1] - c[1], q[0] - d[0], q[1] - d[1]];
    xx += x * x; xy += x * y; yy += y * y; xu += x * u; yu += y * u; xv += x * v; yv += y * v;
  }
  const r = xx + yy, flat = xx * yy - xy * xy;
  const tries = [to(1, 0, 0, 1)];
  if (r > 1e-9) tries.push(to((xu + yv) / r, (xv - yu) / r, -(xv - yu) / r, (xu + yv) / r));
  // (points all on one line do not say on which side the rest goes)
  if (flat > 1e-6 * r * r) tries.push(to((xu * yy - yu * xy) / flat, (xv * yy - yv * xy) / flat, (yu * xx - xu * xy) / flat, (yv * xx - xv * xy) / flat));
  const k = tries.findIndex((m) => fits(m, pairs));
  return k < 0 ? null : { m: tries[k], odd: k + (k ? 1 - tries[k][0] / Math.hypot(tries[k][0], tries[k][1], 1e-9) : 0) / 4 };
}

/** `o` moved by `m` as the window does it (lib/arrange): a mirror turns the other way the angle of a fill and the rail a column starts from. */
function moved(o: DesignObject, m: Mat): DesignObject {
  if (Math.hypot(m[0] - 1, m[1], m[2], m[3] - 1) < 1e-6 && Math.hypot(m[4], m[5]) < NEAR / 2) return o;
  const deg = (x: number, y: number) => (Math.atan2(y, x) * 180) / Math.PI;
  if (m[0] * m[3] - m[1] * m[2] > 0) return transformObject(o, m, m[1] || m[2] ? deg(m[0], m[1]) : 0);
  const out = transformObject(o, m), axis = 90 - deg(-m[0], -m[1]) / 2;
  const { stitch } = out;
  if (stitch.type === "fill") out.stitch = { ...stitch, angle: normAngle(-stitch.angle - 2 * axis) };
  if (stitch.type === "satin" && !stitch.multi && satinRailIndices(out.paths)) out.stitch = { ...stitch, swapRails: !stitch.swapRails };
  delete out.text;
  return out;
}

/**
 * The objects `before`, each where its piece is now (`pieceOf`). One without a piece, or whose piece has been redrawn,
 * goes with the others of its letter, else of its lettering, else of the design: as most of them have moved.
 */
export function whereTheyAre(before: readonly DesignObject[], pieceOf: ReadonlyMap<string, DesignObject>): DesignObject[] {
  const ways = before.map((o) => { const now = pieceOf.get(o.id); return now ? pairings(o, now) : []; });
  // the columns and the fills first: they say how the design has moved, a line alone may say it in more than one way
  const sure = ways.flatMap((w) => (w.length === 1 ? w[0] : []));
  const moves: Mat[] = [];
  const whole = moveOf(sure);
  if (whole) moves.push(whole.m);
  const which = before.map(() => -1);
  const read = (i: number) => {
    const known = moves.findIndex((m) => ways[i].some((p) => fits(m, p)));
    const own = known < 0 ? ways[i].flatMap((p) => moveOf(p) ?? []).sort((a, b) => a.odd - b.odd)[0] : undefined;
    which[i] = own ? moves.push(own.m) - 1 : known;
  };
  before.forEach((_, i) => { if (ways[i].length === 1) read(i); });
  before.forEach((_, i) => { if (ways[i].length > 1) read(i); });
  const most = (of: (o: DesignObject) => boolean) => {
    const n = moves.map(() => 0);
    before.forEach((o, i) => { if (which[i] >= 0 && of(o)) n[which[i]]++; });
    const top = Math.max(0, ...n);
    return top ? n.indexOf(top) : -1;
  };
  return before.map((o, i) => {
    let k = which[i];
    const { group, letter } = o.text ?? {};
    if (k < 0 && group !== undefined) k = most((x) => x.text?.group === group && x.text?.letter === letter);
    if (k < 0 && group !== undefined) k = most((x) => x.text?.group === group);
    if (k < 0) k = most(() => true);
    return k < 0 ? o : moved(o, moves[k]);
  });
}
