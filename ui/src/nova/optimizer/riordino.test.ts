// Module r: the repair of a walk on the same edges (riordino.ts; rev 2000, the spur of GRAND's D).
// r.2000.1 the D's shape: the route reaches the joint v (a hidden pass), sews the spur up, goes to the bar, round, sews
//          the D down to v and leaves v for the bar with a move that lies over the spur: the loop from v to v is moved
//          after the move, into the bar node it passes again; the same items, joined end to end, the spur after the move
// r.2000.2 a dead end (the loop's nodes not met again after the move), no budget, an order never better: the route as
//          it was
import { check, done } from "../core/testkit";
import { repairWalk, type WalkItem } from "./riordino";

type It = WalkItem & { name: string };
const it = (name: string, from: number, to: number, key?: string): It => ({ name, from, to, kind: key ? "move" : "satin", key });
// nodes: 9 start, 1 the joint v, 2 the spur's tip, 3 the bar where the tip meets it, 4 the bar's end, 5 the D's end,
// 0 the bar where the move from v arrives, 8 the end
const D01 = [
  it("D nascosta", 9, 1),
  it("sperone", 1, 2), it("punta-barra", 2, 3, "pb"), it("barra destra", 3, 4), it("giro", 4, 5, "giro"), it("D", 5, 1),
  it("v-barra", 1, 0, "m"),
  it("barra sinistra", 0, 3), it("uscita", 3, 8, "out"),
];
// the move m is too long over the sewing when the spur is sewn before it
const judge = (route: It[]) => ({ route, long: new Set(route.findIndex((e) => e.name === "sperone") < route.findIndex((e) => e.key === "m") ? ["m"] : []) });
const better = (cand: It[], best: { long: Set<string> }) => { const w = judge(cand); return w.long.size < best.long.size ? w : null; };
const names = (r: It[]) => r.map((e) => e.name).join(", ");
const joined = (r: It[]) => r.every((e, i) => !i || r[i - 1].to === e.from);
const same = (a: It[], b: It[]) => [...a].map((e) => e.name).sort().join() === [...b].map((e) => e.name).sort().join();

// r.2000.1
{
  const out = repairWalk(judge(D01), 400, better);
  const r = out.walk.route;
  check(out.walk.long.size === 0 && out.kept === 1, `r.2000.1 the move over the spur is gone (kept ${out.kept}, judged ${out.judged})`);
  check(joined(r) && same(r, D01) && r[0].from === 9 && r[r.length - 1].to === 8, `r.2000.1 the same items joined end to end, start and end kept: ${names(r)}`);
  check(names(r) === "D nascosta, v-barra, barra sinistra, barra destra, giro, D, sperone, punta-barra, uscita", `r.2000.1 the loop after the move, from the bar node: ${names(r)}`);
  check(names(repairWalk(judge(D01), 400, better).walk.route) === names(r), "r.2000.1 the same route twice: the same result");
}

// r.2000.2
{
  const dead = [...D01.slice(0, 7), it("barra sinistra", 0, 7), it("uscita", 7, 8, "out")];
  const a = repairWalk(judge(dead), 400, better);
  check(a.walk.route === dead && a.judged === 0 && a.walk.long.size === 1, `r.2000.2 a dead end: no place for the loop, the route as it was (judged ${a.judged})`);
  const b = repairWalk(judge(D01), 0, better);
  check(b.walk.route === D01 && b.judged === 0, "r.2000.2 no budget: the route as it was");
  const c = repairWalk(judge(D01), 400, () => null);
  check(c.walk.route === D01 && c.kept === 0 && c.judged > 0, `r.2000.2 no order better: the route as it was (judged ${c.judged})`);
  const d = repairWalk(judge(D01), 1, () => null);
  check(d.judged === 1, `r.2000.2 the budget is a number of orders judged (${d.judged})`);
}

done("r riordino (rev 2000)");
