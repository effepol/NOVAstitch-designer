// Guide incomplete saltate (rev 2362; the rule proposed for the standard, rev 2359): a guide in nova.guides without
// axis "x" | "y" or without a finite number in at is skipped, the others kept; a nova.guides that is not a list
// means no guides. Nothing breaks: snapping and drawing read only the good ones.
//   gi.1 bad entries skipped, good ones kept in their order;
//   gi.2 not a list (an object, a string): no guides;
//   gi.3 snapping uses only the good ones;
//   gi.4 an edit (add a guide) writes back only good guides.

import { check, done } from "../core/testkit";
import { emptyDoc } from "../../store";
import type { StitchDocument } from "../../types";
import { addGuide, guidesOf, snapPointWith, type SnapOn } from "./guide";

const withRaw = (guides: unknown): StitchDocument => {
  const d = emptyDoc();
  return { ...d, nova: { ...(d.nova ?? { schemaVersion: 1 }), guides } } as unknown as StitchDocument;
};
const raw = [
  { axis: "x", at: 40 },
  { axis: "y" },
  { at: 12 },
  { axis: "z", at: 5 },
  { axis: "x", at: "30" },
  { axis: "y", at: Number.NaN },
  null,
  7,
  { axis: "y", at: 25.5 },
];

// gi.1
const g = guidesOf(withRaw(raw));
check(JSON.stringify(g) === JSON.stringify([{ axis: "x", at: 40 }, { axis: "y", at: 25.5 }]), `gi.1 only the complete guides, in order (${JSON.stringify(g)})`);

// gi.2
check(guidesOf(withRaw({ axis: "x", at: 1 })).length === 0 && guidesOf(withRaw("x")).length === 0, "gi.2 not a list: no guides");

// gi.3
const NONE: SnapOn = { guides: true, nodes: false, grid: false, objects: false, hoop: false };
const grid = { show: false, step: 0, scale: 4 };
const s = snapPointWith(withRaw(raw), [12.3, 25.9], 1, NONE, grid, null);
check(!!s && s[0] === 12.3 && s[1] === 25.5, `gi.3 snaps to the good horizontal guide only, not to the bad «at: 12» (${s})`);
const s2 = snapPointWith(withRaw(raw), [30.4, 60], 1, NONE, grid, null);
check(s2 === null, "gi.3 the guide with at «30» (a string) does not snap");

// gi.4
const added = addGuide(withRaw(raw), { axis: "x", at: 70 });
check(JSON.stringify(added.nova?.guides) === JSON.stringify([{ axis: "x", at: 40 }, { axis: "y", at: 25.5 }, { axis: "x", at: 70 }]), `gi.4 an edit writes back the good guides (${JSON.stringify(added.nova?.guides)})`);

done("guide incomplete saltate");
