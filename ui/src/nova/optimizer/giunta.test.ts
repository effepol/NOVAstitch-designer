// Module r: the ends of a ring's visits on its seam (rev 1990). The engine reads a point on the seam as s = 0 for a
// visit's start and s = total for its end (core/tests/satin_stretches.rs):
// r.1990.1 a visit going forward gets the seam exactly (the seam's row sewn: the frame's corner of b's patch)
// r.1990.2 a visit going backward gets its end a hair inside its own arc (1e-4 of the ring), the side it lies on

import { check, done } from "../core/testkit";
import type { Vec2 } from "../../types";
import { rowSnap, type EngineCentre } from "./postman";

// a square ring 10 × 10 from (0, 0) along x first: total 40, a row every 0.5
const pts: Vec2[] = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]];
const ring: EngineCentre = { ring: true, total: 40, points: pts, s: [0, 10, 20, 30, 40], rows: Array.from({ length: 81 }, (_, i) => i * 0.5) } as EngineCentre;
const snap = rowSnap(() => ring);
const near = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9;
const seam: Vec2 = [0, 0];
const after: Vec2 = [1, 0]; // inside the arc just after s = 0
const before: Vec2 = [0, 1]; // inside the arc just before s = total
const hair = 1e-4 * 40;
// r.1990.1
check(near(snap("r", seam, false, undefined, { inner: after, isTo: false }), [0, 0]), "r.1990.1 a start on the seam going forward: exactly the seam (s = 0)");
check(near(snap("r", seam, false, undefined, { inner: before, isTo: true }), [0, 0]), "r.1990.1 an end on the seam coming forward: exactly the seam (s = total)");
// r.1990.2
check(near(snap("r", seam, false, undefined, { inner: after, isTo: true }), [hair, 0]), "r.1990.2 an end on the seam coming backward: a hair after s = 0");
check(near(snap("r", seam, false, undefined, { inner: before, isTo: false }), [0, hair]), "r.1990.2 a start on the seam going backward: a hair before s = total");

done("r ring seam ends (rev 1990)");
