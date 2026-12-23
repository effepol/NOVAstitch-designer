// Module r, cause 1 of the judge-metro test re-measured on 23/12 («eccesso»: the judge counts in sight what the metro
// does not see). An «overOk» move read on the cover tests with no try in sight has no `vis` (bandVis): it is covered
// whole. priceMove priced it 0 in sight, but the judge's total (partVis) and its moves as the test reads them (visOf)
// counted it whole in sight. Now the three read one definition, overOkVis.
// r.ecc.1 overOkVis: covered whole (cov, no vis) 0; no cover tests, whole; some tries in sight, those, never over w
// r.ecc.2 priceMove prices an overOk move as overOkVis reads it: cost = W.sight·vis + w (nothing late)

import { check, done } from "../core/testkit";
import { overOkVis, priceMove } from "./stradaA";

const cov = [[1], [1], [1], [1], [1]];
check(overOkVis({ w: 2, cov }) === 0, "r.ecc.1 covered whole: 0 in sight");
check(overOkVis({ w: 2 }) === 2, "r.ecc.1 no cover tests: whole in sight");
check(Math.abs(overOkVis({ w: 2, cov, vis: 0.8 }) - 0.8) < 1e-12, "r.ecc.1 some tries in sight: those");
check(overOkVis({ w: 2, cov, vis: 3 }) === 2, "r.ecc.1 never over the move");

const none = new Set<string>();
const base = priceMove({ key: "k", w: 2, cov }, none, 1).cost;
const part = priceMove({ key: "k", w: 2, cov, vis: 0.8 }, none, 1).cost;
const bare = priceMove({ key: "k", w: 2, cov: null }, none, 1).cost;
// the same unit per mm in sight in the three: (cost − w) / vis equal where vis > 0, and the covered one is w alone
check(Math.abs(base - 2) < 1e-9, "r.ecc.2 priceMove: covered whole costs the thread alone");
check(Math.abs((part - 2) / overOkVis({ w: 2, cov, vis: 0.8 }) - (bare - 2) / overOkVis({ w: 2 })) < 1e-9, "r.ecc.2 priceMove: in sight as overOkVis reads it");

done("eccessoGiudice");
