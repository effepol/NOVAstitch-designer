// Module p, B4 point 1 (0's #517, #519, #522, #524): S and E exact on line and column types, as the Assistito tells
// the model. S and E set through the bridge (set_start_end), then the engine's plan: the object's first stitch at S,
// its last at E.
//  x.1 running, S and E on the same end: out to the other end and back, first at S, last at E
//  x.2 triple (3 repeats), S on an end, E halfway: first at S, last at E
//  x.3 running, E alone halfway, after a line ending near the far end: starts at the end nearest the thread, last at E
//  x.4 satin, E alone halfway: starts at the head nearest the thread, last stitch at E
//  x.5 bisatin, S on a head, E on the other: first at S, last at E
//  x.6 bisatin, S on a head, E halfway: first at S, last at E

import { check, done } from "../core/testkit";
import { useStore } from "../../store";
import { FLAG, type StitchDocument, type StitchParams, type Vec2 } from "../../types";
import { defaultStitch } from "../../lib/geometry";
import { installFilumCommands } from "../core/filumCommands";
import { registerSequenceCommands } from "../sequence/commands";
import { design, obj, poly, rails, satin } from "../sequence/corpus";
import { fullPlan } from "../sequence/dst";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";

const TOL = 0.1;
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pt = (p: Vec2) => `(${p[0].toFixed(2)}, ${p[1].toFixed(2)})`;
const run = (extra: Record<string, unknown> = {}) => ({ ...(defaultStitch("running") as object), ...extra }) as StitchParams;

/** The first and last stitch of object `id` in the engine's plan. */
function ends(doc: StitchDocument, id: string): { first: Vec2; last: Vec2 } | null {
  const k = doc.objects.findIndex((o) => o.id === id);
  const p = fullPlan(doc);
  const pts: Vec2[] = [];
  for (let i = 0; i < p.flags.length; i++) if (p.objects[i] === k && !(p.flags[i] & FLAG.COMMANDS)) pts.push([p.coords[2 * i], p.coords[2 * i + 1]]);
  return pts.length ? { first: pts[0], last: pts[pts.length - 1] } : null;
}

async function main() {
  installFilumCommands();
  registerSequenceCommands();
  installTools();
  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false, inProgram: true };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const why = (r: WindowReply) => (r.ok ? "ok" : `${r.code}: ${r.reason}`);
  const S = () => useStore.getState();

  /** Put the design in, set S and/or E through the tool, then read the object's first and last stitch. */
  async function sewn(objects: StitchDocument["objects"], id: string, se: { start?: Vec2; end?: Vec2 }): Promise<{ err: string; first?: Vec2; last?: Vec2 }> {
    S().setDoc(design(objects), { history: false });
    for (const which of ["start", "end"] as const) {
      const p = se[which];
      if (!p) continue;
      const r = await call("set_start_end", { id, which, point: p });
      if (!r.ok) return { err: why(r) };
    }
    const e = ends(S().doc, id);
    return e ? { ...e, err: "" } : { err: "no stitches" };
  }
  const LINE: Vec2[] = [[10, 30], [60, 30]];

  // x.1
  let e = await sewn([obj("L", run(), [poly(LINE, false)])], "L", { start: [10, 30], end: [10, 30] });
  check(!e.err && dist(e.first!, [10, 30]) <= TOL && dist(e.last!, [10, 30]) <= TOL, `x.1 running, S and E on the same end: first at S, last at E (${e.err || `${pt(e.first!)} → ${pt(e.last!)}`})`);

  // x.2
  e = await sewn([obj("L", run({ repeats: 3 }), [poly(LINE, false)])], "L", { start: [60, 30], end: [35, 30] });
  check(!e.err && dist(e.first!, [60, 30]) <= TOL && dist(e.last!, [35, 30]) <= TOL, `x.2 triple, S on an end, E halfway: first at S, last at E (${e.err || `${pt(e.first!)} → ${pt(e.last!)}`})`);

  // x.3 the line before ends near (60, 30): the thread comes from there
  const before = obj("A", run(), [poly([[60, 10], [60, 25]], false)]);
  e = await sewn([before, obj("L", run(), [poly(LINE, false)])], "L", { end: [35, 30] });
  check(!e.err && dist(e.first!, [60, 30]) <= TOL && dist(e.last!, [35, 30]) <= TOL, `x.3 running, E alone halfway: from the end nearest the thread, last at E (${e.err || `${pt(e.first!)} → ${pt(e.last!)}`})`);

  // x.4 a satin column from x 10 to 60 (rails at y 30 and 36); the thread comes from near its x 60 head
  e = await sewn([before, obj("C", satin(), rails(10, 60, 30))], "C", { end: [35, 33] });
  check(!e.err && e.first![0] > 55 && dist(e.last!, [35, 33]) <= TOL, `x.4 satin, E alone halfway: from the head nearest the thread, last at E (${e.err || `${pt(e.first!)} → ${pt(e.last!)}`})`);

  // x.5, x.6 bisatin
  e = await sewn([obj("B", satin({ bisatin: true }), rails(10, 60, 30))], "B", { start: [10, 33], end: [60, 33] });
  check(!e.err && dist(e.first!, [10, 33]) <= TOL && dist(e.last!, [60, 33]) <= TOL, `x.5 bisatin, S on a head, E on the other: first at S, last at E (${e.err || `${pt(e.first!)} → ${pt(e.last!)}`})`);
  e = await sewn([obj("B", satin({ bisatin: true }), rails(10, 60, 30))], "B", { start: [10, 33], end: [35, 33] });
  check(!e.err && dist(e.first!, [10, 33]) <= TOL && dist(e.last!, [35, 33]) <= TOL, `x.6 bisatin, S on a head, E halfway: first at S, last at E (${e.err || `${pt(e.first!)} → ${pt(e.last!)}`})`);

  done("assistente/esatti");
}
void main();
