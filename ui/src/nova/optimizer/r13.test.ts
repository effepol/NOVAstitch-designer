// Contract test r.13 (module r; Signor Poletti, 07/12): the criterion, in this order: trims, jumps,
// straight stitch in sight, travel. Never one more trim to save jumps, never one more jump to save
// stitches in sight. On the model: (1) the comparison; (2) three columns 2.5 mm apart in a row: with
// «Sew straight up to» 3 mm (the machine's, contract rev 1896) the gaps are sewn straight, in sight;
// with 1 mm they are trims (a stretch in sight over the first threshold is trimmed, rev 1891); with
// 1 mm and the objects' «Minimum jump» at 5 mm, jumps without a trim; (3) on small designs, the route
// found is at least as good as every order tried by hand.

import { check, done } from "../core/testkit";
import { column, model } from "./fixtures";
import type { Piece } from "./graph";
import { measure } from "./measure";
import { compare, optimizeModel, type Cost, type Step } from "./order";

const c = (
  trims: number,
  jumps: number,
  sight: number,
  travel: number,
): Cost => ({ trims, jumps, sight, travel });
check(
  compare(c(0, 9, 99, 999), c(1, 0, 0, 0)) < 0,
  "r.13: fewer trims first, whatever the jumps",
);
check(
  compare(c(0, 0, 99, 999), c(0, 1, 0, 0)) < 0,
  "r.13: then fewer jumps, whatever the stitches in sight",
);
check(
  compare(c(0, 0, 0, 999), c(0, 0, 0.5, 0)) < 0,
  "r.13: then fewer stitches in sight, whatever the travel",
);

// columns drawn out of order: C, A, B along a row
const row = () => [
  column("C", [25, 0], [35, 0], 2),
  column("A", [0, 0], [10, 0], 2),
  column("B", [12.5, 0], [22.5, 0], 2),
];
{
  const m = model(row());
  const r = optimizeModel(m);
  const k = measure(m, r.steps);
  check(
    k.trims === 0 && k.jumps === 0,
    `r.13: gaps of 2.5 mm, sewn straight up to 3 mm: no trim, no jump (${k.trims}, ${k.jumps})`,
  );
  check(
    Math.abs(k.sight - 5) < 0.3,
    `r.13: … sewn as two connections in sight (${k.sight.toFixed(2)} mm)`,
  );
}
{
  const m = model(row(), {}, { sewThrough: 1 });
  const r = optimizeModel(m);
  const k = measure(m, r.steps);
  check(
    k.trims === 2 && k.jumps === 0,
    `r.13: sewn straight only up to 1 mm: two trims (${k.trims}, ${k.jumps})`,
  );
}
{
  const m = model(
    row().map((p) => ({ ...p, minJump: 5 })),
    {},
    { sewThrough: 1 },
  );
  const r = optimizeModel(m);
  const k = measure(m, r.steps);
  check(
    k.trims === 0 && k.jumps === 2,
    `r.13: … with the objects' «Minimum jump» at 5 mm: two jumps, no trim (${k.trims}, ${k.jumps})`,
  );
}

// (3) every order of the pieces by hand, each piece in both directions, joined by a straight run up to
// «Sew straight up to» or where nothing of it shows, else by a trim: the optimizer's route is never worse
function againstEveryOrder(name: string, pieces: Piece[]): void {
  const m = model(pieces);
  const got = optimizeModel(m).cost;
  const mid = (id: string) => {
    const p = pieces.find((x) => x.id === id)!;
    return p.rails![0].map((a, j): [number, number] => [
      (a[0] + p.rails![1][j][0]) / 2,
      (a[1] + p.rails![1][j][1]) / 2,
    ]);
  };
  const ids = pieces.map((p) => p.id);
  const perms = (xs: string[]): string[][] =>
    xs.length <= 1
      ? [xs]
      : xs.flatMap((x) =>
          perms(xs.filter((y) => y !== x)).map((p) => [x, ...p]),
        );
  let worse = 0;
  let tried = 0;
  for (const order of perms(ids))
    for (let mask = 0; mask < 1 << ids.length; mask++) {
      const sews: Step[] = order.map((id, i) => {
        const ml = mid(id);
        const rev = ((mask >> i) & 1) === 1;
        return {
          kind: "sew",
          piece: id,
          reverse: rev,
          start: rev ? ml[ml.length - 1] : ml[0],
          end: rev ? ml[0] : ml[ml.length - 1],
        };
      });
      const steps: Step[] = [];
      sews.forEach((s, i) => {
        if (i && s.kind === "sew") {
          const prev = sews[i - 1];
          if (prev.kind === "sew") {
            const run: Step = {
              kind: "run",
              path: [prev.end, s.start],
              sight: 0,
            };
            const shows = measure(m, [run, ...sews.slice(i)]).sight;
            const d = Math.hypot(
              s.start[0] - prev.end[0],
              s.start[1] - prev.end[1],
            );
            if (d < 1e-9) {
              /* touching */
            } else if (d <= m.sewThrough + 1e-9 || shows <= 1e-9)
              steps.push(run);
            else
              steps.push({
                kind: "jump",
                from: prev.end,
                to: s.start,
                trim: true,
              });
          }
        }
        steps.push(s);
      });
      tried++;
      const hand = measure(m, steps);
      if (compare(got, hand) > 0) {
        worse++;
      }
    }
  check(
    worse === 0,
    `r.13: ${name}: no order by hand (${tried}) beats the optimizer's route (${worse} did)`,
  );
}

againstEveryOrder("four columns", [
  column("P", [0, 0], [6, 0], 2),
  column("Q", [8, 3], [8, 12], 2),
  column("R", [0, 6], [6, 9], 2),
  column("S", [20, 0], [26, 0], 2),
]);
// random columns (a fixed-seed generator), 4 or 5 per design
let seed = 2026;
const rnd = () =>
  (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let t = 0; t < 6; t++) {
  const n = 4 + (t % 2);
  const pieces: Piece[] = [];
  for (let i = 0; i < n; i++) {
    const a: [number, number] = [rnd() * 25, rnd() * 25];
    const ang = rnd() * Math.PI * 2;
    const len = 3 + rnd() * 8;
    pieces.push(
      column(
        `c${i}`,
        a,
        [a[0] + Math.cos(ang) * len, a[1] + Math.sin(ang) * len],
        1.6 + rnd() * 2,
      ),
    );
  }
  againstEveryOrder(`random design ${t + 1}`, pieces);
}

done("r.13");
