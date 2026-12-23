// Module r, rev 2435: the engine sews every passage the way the route wrote it. The route's passage after a visit leaves
// out its first node (the visit ends on its last row, fromRow); without an S the engine started the open line that is
// left at its end nearest to the needle, which can be the last one: the passage was sewn backwards (the N of MILAN in 01:
// a thread of 5 mm in sight).
// - ip.1 every passage has its first node as S, and no E;
// - ip.2 in the plan every passage begins at its first node's side and ends at its last node's (the case: after column A
//   the line's first node is farther from the needle than its last one);
// - ip.3 the case does what it says: without the S the engine does sew that passage backwards.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { planOf } from "../font-creator/fontkit";
import { asStretches, type Translation } from "./postman";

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
done("inizioPassaggi");
