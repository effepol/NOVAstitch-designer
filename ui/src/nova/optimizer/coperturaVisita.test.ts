// Module r, cause 3c of the judge-metro test (rev 2390 B18): stitchCover is the one definition of what a column, whole or
// a visit of it, covers (the triangles between three consecutive cover stitches, FILO around them): the metro's shapes
// and the judge's visits read it.
import { check, done } from "../core/testkit";
import { stitchCover } from "./planMeasure";
import type { Vec2 } from "../../types";

// r.3c.1: a satin's zig-zag between two rails 2 mm apart covers between them and FILO (0.2 mm) beyond, no more
const zz: Vec2[] = [];
for (let k = 0; k <= 10; k++) zz.push([k * 0.4, k % 2 ? 2 : 0]);
const t = stitchCover(zz);
check(t([2, 1]), "r.3c.1: the middle of the column is covered");
check(t([2, 2.15]), "r.3c.1: within FILO of the rail is covered");
check(!t([2, 2.4]), "r.3c.1: 0.4 mm beyond the rail is not");
check(!t([6, 1]), "r.3c.1: past the last stitch's FILO is not");
// r.3c.2: fewer than three stitches cover nothing
check(!stitchCover([[0, 0], [1, 1]])([0.5, 0.5]), "r.3c.2: two stitches make no triangle");
done("coperturaVisita");
