// Module r, rev 2435: the engine sews every passage the way the route wrote it. The route's passage after a visit leaves
// out its first node (the visit ends on its last row, fromRow); without an S the engine started the open line that is
// left at its end nearest to the needle, which can be the last one: the passage was sewn backwards (the N of MILAN in 01:
// a thread of 5 mm in sight).
// Rev 2439: not on a passage shorter than the design's shortest stitch (machine.minStitch): the engine sews one point of it.
// - ip.1 every passage has its first node as S, and no E;
// - ip.2 in the plan every passage begins at its first node's side and ends at its last node's (the case: after column A
//   the line's first node is farther from the needle than its last one);
// - ip.3 the case does what it says: without the S the engine does sew that passage backwards;
// - ip.4 a passage shorter than machine.minStitch has no S, one just as long or longer has it;
// - ip.5 the passage after one of no length that went (rev 2278) keeps its S, however short;
// - ip.6 (rev 2539) a hidden passage of two nodes after a visit, longer than one stitch, is sewn on its line from its first
//   stitch on (before, straight from the column's edge to its last node); one of a stitch or less, or in sight, is its last
//   node, as before.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { planOf } from "../font-creator/fontkit";
import { asStretches, passageLength, type Translation } from "./postman";

const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const column = (id: string, x: number, y: number): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, stitch: defaultStitch("satin"),
     paths: [y, y + 3].map((v) => ({ closed: false, nodes: [{ p: [x, v] as Vec2 }, { p: [x + 20, v] as Vec2 }] })) }) as DesignObject;
const d0: StitchDocument = { ...emptyDoc(), threads: [K], objects: [column("A", 0, 0), column("B", 22, 7)] };
const exit: Vec2 = [20, 1.5];
const t = { steps: [
  { type: "visit", k: 0, id: "A", from: 0, to: 1, items: [0], exit },
  { type: "passage", line: [exit, [26, 1.5], [22, 5]], why: "sight", items: [1] },
  { type: "visit", k: 1, id: "B", from: 0, to: 1, items: [2] },
] } as unknown as Translation;
const objects = asStretches(d0, t) as DesignObject[];
const near = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const passages = (objs: DesignObject[]) => {
  const pl = planOf({ ...d0, objects: objs });
  return objs.flatMap((o, k) => {
    if (!/-rp\d+$/.test(o.id)) return [];
    const ix = Array.from(pl.objects).flatMap((x, i) => (x === k ? [i] : []));
    const at = (i: number): Vec2 => [pl.coords[2 * i], pl.coords[2 * i + 1]];
    const ns = o.paths[0].nodes, first = ns[0].p, last = ns[ns.length - 1].p, a = at(ix[0]), b = at(ix[ix.length - 1]);
    return [{ id: o.id, forward: near(a, first) + near(b, last) < near(a, last) + near(b, first), a, b }];
  });
};
const rp = objects.filter((o) => /-rp\d+$/.test(o.id));
check(rp.length === 1 && rp.every((o) => !!o.start && near(o.start, o.paths[0].nodes[0].p) < 1e-9 && !o.end),
  `ip.1 every passage has its first node as S (${rp.map((o) => `${o.id} S ${o.start?.join(";")} first ${o.paths[0].nodes[0].p.join(";")}`).join(", ")})`);
const sewn = passages(objects);
check(sewn.length === 1 && sewn.every((x) => x.forward), `ip.2 the engine sews every passage as written (${JSON.stringify(sewn)})`);
const without = passages(objects.map((o) => (/-rp\d+$/.test(o.id) ? { ...o, start: undefined } : o)));
check(without.length === 1 && !without[0].forward, `ip.3 without the S the engine sews it backwards (${JSON.stringify(without)})`);
// a passage after another one keeps its nodes as they are: only the second one's length changes
const MIN = d0.machine.minStitch;
const second = (l: number, first: Vec2[]) => {
  const q = first[first.length - 1];
  const steps = [t.steps[0], { type: "passage", line: first, why: "sight", items: [1] }, { type: "passage", line: [q, [q[0], q[1] + l]], why: "sight", items: [2] }, t.steps[2]];
  const all = (asStretches(d0, { steps } as unknown as Translation) as DesignObject[]).filter((o) => /-rp\d+$/.test(o.id));
  return { n: all.length, o: all[all.length - 1] };
};
const long: Vec2[] = [exit, [26, 1.5], [22, 5]];
const short = second(MIN - 0.01, long), enough = second(MIN + 0.01, long);
check(short.n === 2 && !short.o.start && enough.n === 2 && !!enough.o.start && near(enough.o.start, enough.o.paths[0].nodes[0].p) < 1e-9,
  `ip.4 no S under ${MIN} mm (${MIN - 0.01}: ${short.o.start ?? "none"}; ${MIN + 0.01}: ${enough.o.start?.join(";")})`);
const kept = second(MIN / 2, [exit, [22, 2.5]]); // under one stitch: of no length once written
check(kept.n === 1 && !!kept.o.start && near(kept.o.start, kept.o.paths[0].nodes[0].p) < 1e-9, `ip.5 S kept after a passage of no length that went (${kept.n} passage, S ${kept.o.start?.join(";")})`);
const STEP = passageLength(d0.objects);
const away: StitchDocument = { ...d0, objects: [column("A", 0, 0), column("B", exit[0] + 8 * STEP, 0)] };
const straight = (l: number, why = "hidden") => {
  const steps = [t.steps[0], { type: "passage", line: [exit, [exit[0] + l, exit[1]]], why, items: [1] }, t.steps[2]];
  const objs = asStretches(away, { steps } as unknown as Translation) as DesignObject[], k = objs.findIndex((o) => /-rp\d+$/.test(o.id));
  const pl = planOf({ ...away, objects: objs }), ns = objs[k].paths[0].nodes;
  // the needles between the two columns: past the first stitch, before the end
  const off = Array.from(pl.objects).flatMap((_, i) => {
    const x = pl.coords[2 * i];
    return x > exit[0] + STEP * 0.99 && x < exit[0] + l - 0.01 && pl.objects[i] <= k ? [Math.abs(pl.coords[2 * i + 1] - exit[1])] : [];
  });
  return { off: Math.max(...off), n: off.length, len: near(ns[0].p, ns[1].p) };
};
const far = straight(8 * STEP), one = straight(STEP), seen = straight(8 * STEP, "sight");
check(far.n >= 6 && far.off < 0.05 && one.len === 0 && seen.len === 0, `ip.6 on its line from the first stitch on (${far.n} points, farthest ${far.off.toFixed(2)} mm; of one stitch: length ${one.len}; in sight: ${seen.len})`);
done("inizioPassaggi");
