// Module r (rev 2506, human decision-maker): a column sewn whole between two trims may begin at either corner of its
// head too. With an underlay down the middle the engine begins by itself in the middle of the head, and only that point
// was tried: the case v1-01 of the bench with that underlay kept 119,63 mm of cut travel, 68,38 from the corners.
// The engine's answers are given here by hand, so the check does not depend on where the engine begins:
// - ps.1 it begins exactly at the S it is given: the corners are chosen, the trims shorter;
// - ps.2 it begins in the middle of the head whatever S it is given: no S is written, the trims as they were.

import { check, done } from "../core/testkit";
import type { DesignObject, Vec2 } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { stradaA, type VisitStarts } from "./stradaA";

const col = (id: string, x: number): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("satin"),
     paths: [x, x + 4].map((v) => ({ closed: false, nodes: [{ p: [v, 0] }, { p: [v, 30] }] })) }) as unknown as DesignObject;
const X: Record<string, number> = { A: 0, B: 20, C: 40 };
const cols = Object.entries(X).map(([id, x]) => col(id, x));
const middle = (id: string, y: number): Vec2 => [X[id] + 2, y < 15 ? 0 : 30];
const visitStarts = (_id: string, a: Vec2, b: Vec2): VisitStarts => ({ asIs: a, turned: a, canTurn: true, lastAsIs: b, lastTurned: b, entryTurn: 0 });
const run = (first: (id: string, from: Vec2) => Vec2) => {
  const r = stradaA(cols, { visitStarts, objectEnds: (id, from) => ({ first: first(id, from), last: middle(id, 30 - from[1]) }) })!;
  const whole = r.route.route.flatMap((e) => ((e as { whole?: Vec2 }).whole ? [(e as { whole: Vec2 }).whole] : []));
  const trims = r.route.route.filter((e) => e.kind === "trim");
  return { whole, n: trims.length, cut: trims.reduce((s, e) => s + e.w!, 0) };
};
const exact = run((_id, from) => from), mid = run((id, from) => middle(id, from[1]));
const corner = (q: Vec2) => Object.values(X).some((x) => (q[0] === x || q[0] === x + 4) && (q[1] === 0 || q[1] === 30));
check(exact.whole.length === 2 && exact.whole.every(corner) && exact.n === 2 && Math.abs(exact.cut - 36) < 0.01, `ps.1 the engine begins at its S: from the corners ${exact.whole.map((q) => q.join(", ")).join(" · ")}, trims ${exact.n}, ${exact.cut.toFixed(2)} mm`);
check(mid.whole.length === 0 && mid.n === 2 && Math.abs(mid.cut - 40) < 0.01, `ps.2 the engine begins in the middle: no S written (${mid.whole.length}), trims ${mid.n}, ${mid.cut.toFixed(2)} mm`);

done("partenzaSpigoli");
