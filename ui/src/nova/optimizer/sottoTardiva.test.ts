// Rev 2197, defect 2 (module r): a late move priced W.over only if the judge found it over the sewing beyond 1 mm.
// A move late only «under» (the column that should cover it sewn before it) lay on nothing sewn: it is in sight.
// Before, both went into LATE under the same key and any late move longer than OVER was «overNo» at W.over (1e7).
// - st.1 a move of 3 mm late only under: before overNo at W.over, now in sight, every mm at W.sight (rev 2457; W.sight once before);
// - st.2 a move of 3 mm over the sewing beyond 1 mm (l:): overNo at W.over, as before;
// - st.3 not late: covered at its length; late under and 0.8 mm (within OVER): in sight, as before.
import { check, done } from "../core/testkit";
import { priceMove } from "./stradaA";

const OVER = 1, mv = { key: "m", w: 3, cov: [[1]] };
// the old rule (6f1e324): one set for both, W.over for any late move longer than OVER
const old = (b: typeof mv, LATE: Set<string>) => (LATE.has(b.key) && b.w > OVER ? "overNo" : LATE.has(b.key) || !b.cov ? "sight" : "covered");
const under = new Set(["m"]), long = new Set(["m", "l:m"]);
const a = priceMove(mv, under, OVER);
check(old(mv, under) === "overNo" && a.kind === "sight" && Math.abs(a.cost - (100 * 3 + 3)) < 1e-9, `st.1 late only under, 3 mm: before ${old(mv, under)}, now ${a.kind} at ${a.cost}`);
const b = priceMove(mv, long, OVER);
check(b.kind === "overNo" && b.cost > 1e6, `st.2 over the sewing beyond 1 mm: ${b.kind} at ${b.cost}`);
const c = priceMove(mv, new Set(), OVER), d = priceMove({ ...mv, w: 0.8 }, under, OVER);
check(c.kind === "covered" && Math.abs(c.cost - 3) < 1e-9 && d.kind === "sight", `st.3 not late: ${c.kind} ${c.cost}; under 0.8 mm: ${d.kind}`);

done("sottoTardiva");
