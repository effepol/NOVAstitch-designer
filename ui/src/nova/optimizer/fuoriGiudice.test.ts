// Module r, cause 6 of the judge-metro test re-measured on 23/12 («fuori»: a passage off every line of the judge).
// The judge walks a move from where the engine ends the visit before it (visitStarts `end`) to where the engine enters
// the column after it; the moves of its report (read by the judge-metro test) carried the drawn line instead.
// r.fuori.1 walkedLine: the drawn line with no exit and no entry; the exit replaces the first point, the entry the last
// r.fuori.2 01 (183-923): the move leaves from visitStarts `end` (30.55; 4.59), not from the node (30.28; 5.05)

import { check, done } from "../core/testkit";
import { walkedLine } from "./stradaA";
import type { Vec2 } from "../../types";

const line: Vec2[] = [[30.28, 5.055], [32, 5.1], [33.475, 5.17]];
check(walkedLine({ line }) === line, "r.fuori.1 no exit, no entry: the drawn line");
const w = walkedLine({ line, exit: [30.55, 4.589] });
check(w.length === 3 && w[0][0] === 30.55 && w[0][1] === 4.589 && w[2] === line[2], "r.fuori.2 the exit (visitStarts end) replaces the node");
const w2 = walkedLine({ line, exit: [30.55, 4.589], entryAt: [34.28, 5.17] });
check(w2[2][0] === 34.28 && w2[1] === line[1], "r.fuori.1 the entry replaces the last point, the middle kept");
const two: Vec2[] = [[0, 0], [1, 0]];
const w3 = walkedLine({ line: two, exit: [0, 0.5] });
check(w3.length === 2 && w3[0][1] === 0.5 && w3[1] === two[1], "r.fuori.1 a two-point line: both ends, no point lost");

done("fuoriGiudice");
