// NOVAstitch (module 0, Architect rev 2136, with rev 1988 point 6): letterings saved before the change
// of module k still carry the font's protections: a forced lock on the last object of each letter and
// minJump 3 on every object (protect.ts). When such a lettering is laid out again, carryOver (textSettle.ts)
// does not take them for the user's: they go. Locks really set by the user stay: on the whole
// lettering, or on an object of a letter that is not its last one.

import { check, done } from "./testkit";
import type { DesignObject } from "../../types";
import { carryOver } from "../../lib/textSettle";
import { PROTECTIONS } from "../font-creator/protect";

/** A lettering of three letters, two objects each, as laid out today (no font lock, no minJump). */
const laid = (): DesignObject[] =>
  [0, 1, 2].flatMap((letter) =>
    [0, 1].map(
      (k) =>
        ({
          id: `l${letter}o${k}`,
          name: "x",
          thread: "t1",
          visible: true,
          paths: [{ nodes: [{ p: [letter * 10 + k * 3, 0] }], closed: false }],
          stitch: { type: "running" },
          text: { content: "abc", letter, role: "glyph", colorIndex: 0 },
        }) as unknown as DesignObject,
    ),
  );
const isLast = (o: DesignObject) => o.id.endsWith("o1");
/** As saved before: the font's lock on each letter's last object, the font's minJump 3 on all. */
const savedBefore = (): DesignObject[] => laid().map((o) => ({ ...o, minJump: PROTECTIONS.minJump, ...(isLast(o) ? { forceLock: true } : {}) }));

// no lock set by hand: the font's lock and minimum jump go
let out = carryOver(savedBefore(), laid(), laid());
check(out.every((o) => !o.forceLock), `no hand lock: no forced lock left (${out.filter((o) => o.forceLock).map((o) => o.id)})`);
check(out.every((o) => o.minJump === undefined), "no hand lock: the font's minimum jump 3 goes");

// a lock on the whole lettering by hand: it stays on every object
out = carryOver(
  savedBefore().map((o) => ({ ...o, forceLock: true })),
  laid(),
  laid(),
);
check(out.every((o) => o.forceLock === true), "a lock on the whole lettering, by hand: it stays on every object");

// a lock by hand on an object of a letter that is not its last one: it stays there, the font's go
out = carryOver(
  savedBefore().map((o) => (o.id === "l1o0" ? { ...o, forceLock: true } : o)),
  laid(),
  laid(),
);
check(out.find((o) => o.id === "l1o0")!.forceLock === true, "a lock by hand on letter 2's first object stays");
check(out.filter((o) => isLast(o)).every((o) => !o.forceLock), "…and the font's locks on the last objects go");

// a minimum jump other than the font's, by hand, on the whole lettering: it stays (k.68)
out = carryOver(
  savedBefore().map((o) => ({ ...o, minJump: 5 })),
  laid(),
  laid(),
);
check(out.every((o) => o.minJump === 5), "a minimum jump of 5 mm by hand stays");

// the text changed (other letters): nothing of the font's comes back either
const fresh = laid().slice(0, 4);
out = carryOver(savedBefore(), laid(), fresh);
check(out.every((o) => !o.forceLock && o.minJump === undefined), "other letters: no font lock, no font minimum jump");

// a lettering saved today (no font lock): as before
out = carryOver(
  laid().map((o) => (o.id === "l2o1" ? { ...o, forceLock: true } : o)),
  laid(),
  laid(),
);
check(out.find((o) => o.id === "l2o1")!.forceLock === true, "saved today, one lock by hand on a last object: it stays");

done("j scritte salvate prima");
