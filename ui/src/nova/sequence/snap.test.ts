// Module b, part 4 — tests b.29, b.30 and the pins of b.35, b.36 (contract «b parte 4», 02/12):
// the start (S) and end (E) pins dragged on the canvas stay on the object.

import { check, done } from "../core/testkit";
import type { DesignObject, StitchParams, Vec2 } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { dragHandle } from "../../canvas/handles";
import { fill, obj, poly, rails, satin, square } from "./corpus";

const near = (a: Vec2 | undefined, b: Vec2, tol = 0.02) => !!a && Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
/** The object after dragging its S or E pin to `p` (the canvas's own drag). */
const drag = (o: DesignObject, kind: "start" | "end", p: Vec2): DesignObject => dragHandle(o, { kind, objId: o.id, p } as never, p, 1, false).object!;

// b.29 a fill: inside, the pin stays; outside, it goes to the nearest point of the edge
{
  const f = obj("F", fill("tatami"), [square(10, 20)]);
  check(near(drag(f, "start", [20, 30]).start, [20, 30]), "b.29 S dropped inside a fill stays where it is");
  check(near(drag(f, "start", [5, 30]).start, [10, 30]), "b.29 S dragged out of a fill goes to the nearest edge");
  check(near(drag(f, "end", [50, 60]).end, [40, 50]), "b.29 E dragged out past a corner goes to the corner");
  check(near(drag(f, "end", [25, 21]).end, [25, 21]), "b.29 E near the edge but inside stays");
  const a = obj("A", defaultStitch("applique"), [square(10, 20)]);
  check(near(drag(a, "start", [25, 10]).start, [25, 20]), "b.29 appliqué: S dragged out goes to the edge");
  // a hole: a pin dropped in it goes to the hole's edge
  const holed = obj("H", fill("tatami"), [square(0, 0, 30), square(10, 10, 10)]);
  check(near(drag(holed, "start", [12, 15]).start, [10, 15]), "b.29 S dropped in a hole goes to the hole's edge");
  // a satin column: inside it, it stays; outside, on its edge
  const s = obj("S", satin(), rails(10, 60, 40));
  check(near(drag(s, "start", [30, 43]).start, [30, 43]), "b.29 S inside a satin column stays");
  check(near(drag(s, "start", [30, 50]).start, [30, 46]), "b.29 S dragged out of a satin column goes to its edge");
  const l3 = obj("L3", { ...(satin() as object), type: "layered3d", layers: 2, underlayZigzagSpacing: 1, shrinkPerLayer: 0.6 } as StitchParams, rails(10, 60, 40));
  check(near(drag(l3, "end", [30, 30]).end, [30, 40]), "b.29 3D layers: E dragged out goes to the edge");
}

// b.30 a line: the pin goes to its nearest point
{
  const line = obj("L", defaultStitch("running"), [poly([[0, 0], [40, 0], [40, 30]], false)]);
  check(near(drag(line, "start", [20, 5]).start, [20, 0]), "b.30 S dragged off a line goes to its nearest point");
  check(near(drag(line, "end", [50, 35]).end, [40, 30]), "b.30 E past the line's end goes to the end");
  check(near(drag(line, "start", [42, 10]).start, [40, 10]), "b.30 S beside the second side goes onto it");
  const loop = obj("C", defaultStitch("running"), [square(10, 20)]);
  check(near(drag(loop, "start", [15, 32]).start, [10, 32]), "b.30 a closed line: S inside it goes onto the line");
}

// b.35 motif: S only at the ends (one in the middle goes to the nearest end), E at the other end
{
  const motif = obj("M", { ...(defaultStitch("running") as object), motif: { kind: "wave", size: 3 } } as StitchParams, [poly([[0, 0], [40, 0]], false)]);
  const a = drag(motif, "start", [30, 2]);
  check(near(a.start, [40, 0]) && near(a.end, [0, 0]), "b.35 motif: S in the middle goes to the nearest end, E to the other");
  const b = drag(motif, "start", [5, -3]);
  check(near(b.start, [0, 0]) && near(b.end, [40, 0]), "b.35 motif: S near the first end, E at the last");
  const c = drag(motif, "end", [8, 0]);
  check(near(c.end, [0, 0]) && near(c.start, [40, 0]), "b.35 motif: E dragged to one end, S goes to the other");
}

// b.36 3D foam: S at the nearest end, E marked at the other end
{
  const foam = obj("Fo", satin({ foam: { contourPasses: 1, densityFactor: 1.45, caps: true } }), rails(10, 60, 40));
  const a = drag(foam, "start", [45, 42]);
  check(near(a.start, [60, 43]) && near(a.end, [10, 43]), "b.36 foam: S in the middle goes to the nearest end, E to the other");
  const b = drag(foam, "end", [12, 44]);
  check(near(b.end, [10, 43]) && near(b.start, [60, 43]), "b.36 foam: E dragged near one end, S goes to the other");
}

done("start and end pins on the object (b.29, b.30, b.35, b.36)");
