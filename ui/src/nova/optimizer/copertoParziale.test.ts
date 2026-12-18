// Rev 2327, cause 1 (module r): a move covered in part. Before, the judge read a move all or nothing: one of its 5
// samples under nothing and the whole move was in sight, though the pieces sewn after it covered the rest (the metro
// counts stretch by stretch: monocolore-01 rp36, 4.15 mm in sight for the judge, 2.2 for the metro). Now the samples
// nothing covers (`bare`) are in sight, W.sight per mm, the rest covered.
// - cp.1 a move of 4 mm, 2 of them under nothing: covered, never more than in sight (W.sight + 4); 0.5 mm of 4 under
//   nothing: W.sight · 0.5 + 3.5, less than in sight;
// - cp.2 every sample covered (no bare): covered at its length, as before;
// - cp.3 a way along the thread's own line with its stretches off the line (on.vis) and bare samples: both in sight,
//   never more than the move in sight;
// - cp.4 late (under, l:, r:): as before, the bare part changes nothing.
import { check, done } from "../core/testkit";
import { priceMove } from "./stradaA";

const OVER = 1, mv = { key: "m", w: 4, cov: [[1]] };
const a = priceMove({ ...mv, bare: 2 }, new Set(), OVER), a2 = priceMove({ ...mv, bare: 0.5 }, new Set(), OVER);
check(a.kind === "covered" && Math.abs(a.cost - 104) < 1e-9 && Math.abs(a2.cost - (50 + 3.5)) < 1e-9, `cp.1 4 mm, 2 under nothing: ${a.kind} at ${a.cost}; 0.5 under nothing: ${a2.cost} (in sight: ${100 + 4})`);
const b = priceMove(mv, new Set(), OVER);
check(b.kind === "covered" && Math.abs(b.cost - 4) < 1e-9, `cp.2 every sample covered: ${b.kind} at ${b.cost}`);
const c = priceMove({ ...mv, bare: 3, on: { vis: 2 } }, new Set(), OVER), c2 = priceMove({ ...mv, bare: 1, on: { vis: 1 } }, new Set(), OVER);
check(Math.abs(c.cost - 104) < 1e-9 && Math.abs(c2.cost - 104) < 1e-9, `cp.3 along a line and bare: ${c.cost} (all 4 mm in sight), ${c2.cost}`);
const u = priceMove({ ...mv, bare: 2 }, new Set(["m"]), OVER), l = priceMove({ ...mv, bare: 2 }, new Set(["m", "l:m"]), OVER), r = priceMove({ ...mv, bare: 2 }, new Set(["r:m"]), OVER);
check(u.kind === "sight" && Math.abs(u.cost - 104) < 1e-9 && l.kind === "overNo" && r.kind === "sparse", `cp.4 late: under ${u.kind} ${u.cost}, l: ${l.kind}, r: ${r.kind}`);

done("copertoParziale");
