// Module b — branching invisible to the user (contract, 03/12; «m parte 3» point 4 and the
// answers to module b): a «Dividi e dirigi» group selected on the design shows its one start
// (S) and one end (E), to drag; a double click puts one back to automatic. They snap as an ordinary object's do (part 4): inside the
// shape it was made from or on its edge, holes included. At the release module m makes the
// group again with them (m.split.setEnds): one command, one undo step. The canvas drag is
// module 0's (onDrag on a registered layer).

import type { PlanData, StitchDocument, Vec2 } from "../../types";
import { planOf, useStore } from "../../store";
import { registerCanvasLayer, redrawCanvas, type LayerDragEvent } from "../core/registry";
import { runFromPanel } from "../core/commands";
import { boundsMid, nearestMark, pinGap, pinReach } from "../../canvas/handles";
import { branchOf, stillDoc, type Branch } from "./branch";
import { drawMarks, startEndMarksOf, type Mark } from "./overlay";
import { snapPoint } from "./snap";
import { splitBusy } from "../satin-tools/splitRun"; // module m, B123.2

/** The group the selection is (part of), when it is one group only. */
export function selectedBranch(doc: StitchDocument, selection: string[]): Branch | null {
  let b: Branch | null = null;
  for (const id of selection) {
    const x = branchOf(doc, id);
    if (!x || (b && x !== b)) return null;
    b = x;
  }
  return b;
}

/** The group's S and E pins (its own, or where it sews first and last). */
export function groupPins(doc: StitchDocument, plan: Pick<PlanData, "coords" | "flags" | "objects"> | null, b: Branch): Mark[] {
  return startEndMarksOf(doc, plan).filter((m) => b.ids.includes(m.objId));
}

/** A pin being dragged: which, of which group, where it is now (snapped). */
let moving: { group: string; which: "start" | "end"; p: Vec2; from: Vec2 } | null = null;

/** The group whose pin is being dragged (the «Start and end» layer leaves it to the handles). */
export const movingGroup = (): string | null => moving?.group ?? null;

/** Where a pin dropped at `p` goes: inside the group's shape or on its edge (part 4's rule). */
export const snapGroupEnd = (b: Branch, p: Vec2): Vec2 => snapPoint(b.g.source, p);

/** The start and end module m makes the group with, after one pin moved to `p`; the other stays as it is (null: automatic). */
export function movedEnds(b: Branch, which: "start" | "end", p: Vec2): { group: string; start: Vec2 | null; end: Vec2 | null } {
  const q = snapGroupEnd(b, p);
  return { group: b.g.id, start: which === "start" ? q : b.g.start, end: which === "end" ? q : b.g.end };
}

/** The selected group, and the plan of the document on screen (as the other layers of b: a stale plan of another document is not used). */
const current = () => {
  const s = useStore.getState();
  // while the design is dragged, the document before the drag (stillDoc): not worked out at every frame
  const doc = stillDoc();
  const b = s.selection.length ? selectedBranch(doc, s.selection) : null;
  const stale = () => (s.plan && s.plan.objects.every((k) => k < doc.objects.length) ? s.plan : null);
  return { s, doc, b, plan: b ? (planOf.get(doc) ?? stale()) : null };
};

function pinAt(p: Vec2, scale: number, press = false): { b: Branch; m: Mark } | null {
  const { doc, b, plan } = current();
  if (!b) return null;
  // NOVAstitch (module m, B125, rev 2885): the whole drop and 22 px around it, the nearest; overlapping, the second press the other
  // B128.3 (rev 2906): narrower only where the group is small on the screen, its middle left to it
  // B123.2: a pin let go while its group is made again is taken where it is drawn
  const w = waiting(b);
  const pins = groupPins(doc, plan, b).map((m0) => (w && w.which === m0.kind ? { ...m0, p: w.p } : m0));
  const ids = new Set([...b.g.pieceIds, ...b.g.linkIds]);
  const mid = boundsMid(doc.objects.filter((o) => ids.has(o.id)));
  const m = nearestMark(pins, (x) => `${b.g.id}:${x.kind}`, (x) => pinGap(x.p, p, scale), p, scale, press, (x) => pinReach(x.p, mid, scale));
  return m ? { b, m } : null;
}

type Ends = { group: string; start: Vec2 | null; end: Vec2 | null };
/** Module m makes the group again with these ends (one command, one undo step); the new group stays selected. */
function setEndsHere(ends: Ends): void {
  runFromPanel("m.split.setEnds", ends);
  const g = useStore.getState().doc.nova?.splitGroups?.find((x) => x.id === ends.group);
  if (g) useStore.getState().select([...g.pieceIds, ...g.linkIds]);
}
// NOVAstitch (module m, B123 point 2, rev 2879): in the app module m makes the group again off the main thread (its
// install sets it); here, in the tests and wherever m sets nothing, as before
let endsRunner: (ends: Ends) => void = setEndsHere;
export function setGroupEndsRunner(run: ((ends: Ends) => void) | null): void {
  endsRunner = run ?? setEndsHere;
}
export const setEnds = (ends: Ends): void => endsRunner(ends);

/** Two clicks on the same pin within this time (ms) are a double click. */
const DOUBLE_MS = 500;
let lastClick: { group: string; which: "start" | "end"; at: number } | null = null;

/**
 * A click (no drag) on a pin (exported for the tests; `now` in ms). The second on the same pin
 * soon after is a double click: that end goes back to automatic, as for an ordinary object's.
 * A single click leaves the group selected (it does not go to Filum, which would open the cut lines).
 */
export function clickGroupEnd(p: Vec2, scale: number, now: number = Date.now()): void {
  const hit = pinAt(p, scale, true);
  if (!hit) {
    lastClick = null;
    return;
  }
  const { b, m } = hit;
  const again = lastClick && lastClick.group === b.g.id && lastClick.which === m.kind && now - lastClick.at <= DOUBLE_MS;
  lastClick = again ? null : { group: b.g.id, which: m.kind, at: now };
  if (!again || (m.kind === "start" ? b.g.start : b.g.end) === null) return;
  setEnds({ group: b.g.id, start: m.kind === "start" ? null : b.g.start, end: m.kind === "end" ? null : b.g.end });
  redrawCanvas();
}

/** A pin let go, while its group is being made again: drawn there meanwhile. */
let letGo: { group: string; which: "start" | "end"; p: Vec2 } | null = null;
const waiting = (b: Branch): typeof letGo => {
  // until the work is over (a second move while it works waits, and keeps it on: the last place is shown)
  if (letGo && !splitBusy(b.g.source.id)) letGo = null;
  return letGo && letGo.group === b.g.id ? letGo : null;
};

/** Within 2 screen pixels of where the pin was taken: let go in the same place. */
export const still = (from: Vec2, p: Vec2, scale: number): boolean => Math.hypot(p[0] - from[0], p[1] - from[1]) <= 2 / scale;

/** A drag step on a pin (exported for the tests); true when the drag is the pin's. */
export function dragGroupEnd(e: Pick<LayerDragEvent, "kind" | "p"> & { info: { scale: number } }): boolean {
  if (e.kind === "start") {
    const hit = pinAt(e.p, e.info.scale, true);
    moving = hit ? { group: hit.b.g.id, which: hit.m.kind, p: hit.m.p, from: hit.m.p } : null;
    return !!moving;
  }
  const { b } = current();
  if (!moving || !b || b.g.id !== moving.group) {
    moving = null;
    return false;
  }
  moving = { ...moving, p: snapGroupEnd(b, e.p) };
  if (e.kind === "end") {
    const { which, from } = moving;
    moving = null;
    // NOVAstitch (module m, B117 point 3, rev 2860): the pin let go where it was taken: nothing is made again (an
    // automatic S stays automatic, no stitch changes)
    if (!still(from, e.p, e.info.scale)) {
      // B123.2: while module m makes the group again, the pin stays where it was let go
      letGo = { group: b.g.id, which, p: snapGroupEnd(b, e.p) };
      setEnds(movedEnds(b, which, e.p));
    }
  }
  redrawCanvas();
  return true;
}

/** The layer of the selected group's S and E handles; returns the function that removes it. */
export function registerGroupEnds(): () => void {
  return registerCanvasLayer({
    id: "b.groupEnds",
    module: "b",
    order: 13,
    draw: (ctx, info) => {
      const { doc, b, plan } = current();
      if (!b) return;
      const w = waiting(b);
      const pins = groupPins(doc, plan, b).map((m) => (moving && moving.group === b.g.id && moving.which === m.kind ? { ...m, p: moving.p, auto: false } : w && w.which === m.kind ? { ...m, p: w.p, auto: false } : m));
      drawMarks(ctx, pins, info.scale);
    },
    hit: (p, info) => !!pinAt(p, info.scale),
    onClick: (p, info) => clickGroupEnd(p, info.scale),
    onDrag: (e) => dragGroupEnd(e),
  });
}
