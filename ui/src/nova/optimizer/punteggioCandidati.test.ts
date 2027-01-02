// Rev 2197, defect 4 (module r): the candidates of strada A are chosen on the real plan with the net's numbers
// (maiPeggio NET_KEYS): pieces over the limit and their length, fill pieces and their length, trims, jumps, in sight,
// sparse, over the sewing allowed. Before: [pieces, fill pieces, trims, in sight, all over the sewing].
// - pc.1 two jumps against none, in sight equal within 0.1 mm: before a tie (the first stays), now the one with no jumps;
// - pc.2 one piece beyond 1 mm each: 2.0 mm not allowed and nothing else, against 1.1 mm not allowed and 3 mm allowed:
//   before the first (less over the sewing in all, 2.0 against 4.1), now the second (less not allowed, as the net);
// - pc.3 sparse: equal up to in sight, 4 mm sparse against none: before a tie, now the one with none.
import { check, done } from "../core/testkit";
import type { PlanMeasure } from "./planMeasure";
import { candidateLess, candidateScore } from "./stradaA";

const M = (o: Partial<{ pieces: number[]; jumps: number[]; sight: number; sparse: number; over: number; overAllowed: number; overNotAllowed: number; trims: number }>): PlanMeasure =>
  ({ overMax: 1, pieces: (o.pieces ?? []).map((length) => ({ length, parts: [] })), overNotAllowed: o.overNotAllowed ?? 0, fillPieces: [], fillMax: 3, fillNotAllowed: 0,
     trims: o.trims ?? 1, jumps: o.jumps ?? [], sight: o.sight ?? 0, sparse: o.sparse ?? 0, over: o.over ?? 0, overAllowed: o.overAllowed ?? 0 }) as unknown as PlanMeasure;
// the old score and comparison (6f1e324)
const oldScore = (m: PlanMeasure) => [m.pieces.filter((x) => x.length > 1 + 1e-9).length, m.fillPieces.filter((x) => x.length > m.fillMax + 1e-9).length, m.trims, m.sight, m.over];
const oldLess = (a: number[], b: number[]) => { const LEN = [false, false, false, true, true]; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > (LEN[i] ? 0.1 : 0) + 1e-9) return a[i] < b[i]; return false; };
const pick = (ms: PlanMeasure[], sc: (m: PlanMeasure) => number[], less: (a: number[], b: number[]) => boolean) => { let bi = 0; for (let i = 1; i < ms.length; i++) if (less(sc(ms[i]), sc(ms[bi]))) bi = i; return bi; };
const run = (ms: PlanMeasure[]) => [pick(ms, oldScore, oldLess), pick(ms, candidateScore, candidateLess)];

const [o1, n1] = run([M({ jumps: [2, 2], sight: 5 }), M({ sight: 5.05 })]);
check(o1 === 0 && n1 === 1, `pc.1 two jumps against none: before candidate ${o1}, now ${n1}`);
const [o2, n2] = run([M({ pieces: [2.0], overNotAllowed: 2.0, over: 2.0 }), M({ pieces: [1.1, 0.8, 0.8], overNotAllowed: 1.1, overAllowed: 3, over: 4.1 })]);
check(o2 === 0 && n2 === 1, `pc.2 one piece beyond 1 mm each: before candidate ${o2} (over in all 2.0 < 4.1), now ${n2} (not allowed 1.1 < 2.0)`);
const [o3, n3] = run([M({ sight: 2, sparse: 4 }), M({ sight: 2 })]);
check(o3 === 0 && n3 === 1, `pc.3 sparse 4 mm against none: before candidate ${o3}, now ${n3}`);

done("punteggioCandidati");
