// Rev 2197, defect 2 (module r): a late move priced W.over only if the judge found it over the sewing beyond 1 mm.
// A move late only «under» (the column that should cover it sewn before it) lay on nothing sewn: it is in sight.
// Rev 2305, 2307 (human decision-maker): every item per mm, as the metro counts it: thread in sight 100 per mm for every
// move (before: 100 once per move in sight), over not allowed 1e7 per mm, sparse 50 per mm; the travel 1 per mm.
// - st.1 a move of 3 mm late only under: in sight, 100 × 3 + 3;
// - st.2 a move of 3 mm over the sewing beyond 1 mm (l:): overNo, 1e7 per mm of it (the judge's mm when known), its
//   over in sight too (the rest covered);
// - st.3 not late: covered at its length; late under and 0.8 mm (within OVER): in sight;
// - st.4 one rule for a move in sight whole and one covered but for a stretch: 1 mm in sight costs the same in both
//   (before: the move in sight whole paid 100 once, so 3 mm in sight cost as 1 mm of a covered move);
// - st.5 sewn sparse: 50 per mm of sparse, the rest of the move in sight.
import { check, done } from "../core/testkit";
import { priceMove } from "./stradaA";

const OVER = 1, mv = { key: "m", w: 3, cov: [[1]] };
const under = new Set(["m"]), long = new Set(["m", "l:m"]);
const a = priceMove(mv, under, OVER);
check(a.kind === "sight" && Math.abs(a.cost - (100 * 3 + 3)) < 1e-9, `st.1 late only under, 3 mm: ${a.kind} at ${a.cost}`);
const b = priceMove(mv, long, OVER), b2 = priceMove(mv, long, OVER, new Map([["l:m", 1.5]]));
check(b.kind === "overNo" && Math.abs(b.cost - (1e7 * 3 + 100 * 3 + 3)) < 1e-6 && Math.abs(b2.cost - (1e7 * 1.5 + 100 * 1.5 + 3)) < 1e-6, `st.2 over the sewing beyond 1 mm: ${b.kind} at ${b.cost}; 1.5 mm of it not allowed: ${b2.cost}`);
const c = priceMove(mv, new Set(), OVER), d = priceMove({ ...mv, w: 0.8 }, under, OVER);
check(c.kind === "covered" && Math.abs(c.cost - 3) < 1e-9 && d.kind === "sight", `st.3 not late: ${c.kind} ${c.cost}; under 0.8 mm: ${d.kind}`);
const whole = priceMove({ key: "s", w: 3, cov: null }, new Set(), OVER), part = priceMove({ key: "p", w: 5, cov: [[1]], vis: 3 }, new Set(), OVER);
check(Math.abs(whole.cost - (300 + 3)) < 1e-9 && Math.abs(part.cost - (300 + 5)) < 1e-9, `st.4 3 mm in sight: whole ${whole.cost}, in a covered move of 5 mm ${part.cost}`);
const sp = priceMove(mv, new Set(["r:m"]), OVER, new Map([["r:m", 2]]));
check(sp.kind === "sparse" && Math.abs(sp.cost - (50 * 2 + 100 * 1 + 3)) < 1e-9, `st.5 2 mm sparse of 3: ${sp.kind} at ${sp.cost}`);

done("sottoTardiva");
