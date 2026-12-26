// NOVAstitch (module 0, board B152, rev 2597): where a line really ends. A line sewn an even number of times goes and
// comes back: it ends where it begins (the engine's repeat_path). The one place that says it: the lettering (rtl.ts,
// endsOf) and the path optimizer read it from here.

import type { DesignObject, Vec2 } from "../../types";

/** Whether the object is one open line sewn there and back: its last stitch is where its first one is. */
export function comesBack(o: DesignObject): boolean {
  const s = o.stitch;
  if (s.type !== "running" || s.ripple) return false;
  const sewn = o.paths.filter((p) => p.nodes.length >= 2);
  return sewn.length === 1 && !sewn[0].closed && s.repeats >= 2 && s.repeats % 2 === 0;
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Of a line that comes back, from `a` to `b` as drawn: the end it begins and ends at. As the engine turns a line: by its
 *  start, else by its end (sewn toward it, and back), else as drawn. */
export function homeEnd(o: Pick<DesignObject, "start" | "end">, a: Vec2, b: Vec2): Vec2 {
  if (o.start) return dist(o.start, b) < dist(o.start, a) ? b : a;
  if (o.end) return dist(o.end, a) < dist(o.end, b) ? b : a;
  return a;
}
