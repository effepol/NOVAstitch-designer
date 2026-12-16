// Module m, the «fratello minore» of the engine for the «Dividi e dirigi» groups (contract rev 2175–2176, plan
// approved rev 2219): the group's inner route (order of the pieces, their ways, the links, start and end) worked out
// with strada A's rules and judge (module r, whole pieces), limited to the group, at every making of the group.
// Kept as they are: the shapes, the cuts, the lines, the corner types, the contour underlays; only the order and the
// links change. No route keeping to the rule of zero and never worse than today's: today's (sequence) stays.
//
// Step 2 of the plan: the switch the tests compare with (on: the brother, off: today's sequence). The route itself
// comes in step 3, on module r's whole pieces (claude/r-pezzi-interi).

let on = true;

/** The brother on or off (the tests compare it with today's sequence). */
export function setBrother(v: boolean): void {
  on = v;
}

/** Whether the group's route is the brother's. */
export const brotherOn = (): boolean => on;
