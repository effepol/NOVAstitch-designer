// Start / end pins (S, E) on the canvas (module 0, from the trials of build 1,
// the human decision-maker 25/11): the area that takes the mouse was a circle of 8 px
// around the pin's tip, while the pin is drawn as a drop above it (its letter
// about 12 px above the tip), so a click on the letter missed. Now a circle
// of 11 px around the pin's head takes it too; the pin is drawn as before.

// B125 (rev 2885): the whole drop takes the mouse, from its letter to its tip, with 22 px around it; of S and E near
// each other the nearest to the pointer; overlapping, a second press takes the other. Every S and E: objects, letters
// of letterings, groups, and the two marks of «Dividi e dirigi».

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { handleAt, handleHit, HANDLE_HIT_PX, PIN_REACH_PX, pinGap, type Handle } from "../../canvas/handles";

const scale = 4; // px per mm
const at = (h: Handle, dx: number, dy: number) => handleHit(h, [h.p[0] + dx / scale, h.p[1] + dy / scale], scale);
const start: Handle = { kind: "start", objId: "o", p: [10, 10] };
const end: Handle = { kind: "end", objId: "o", p: [30, 10] };
const TOP = 8 * 2.4, HALF = 8 * 0.8;

check(PIN_REACH_PX === 22 && HANDLE_HIT_PX === 8, `the pin takes the mouse ${PIN_REACH_PX} px around its drop; other handles ${HANDLE_HIT_PX} px`);
for (const h of [start, end]) {
  const k = h.kind.toUpperCase().slice(0, 1);
  check([0, -8 * 1.55, -TOP].every((dy) => pinGap(h.p, [h.p[0], h.p[1] + dy / scale], scale) === 0), `${k}: the tip, the letter and the top are on the drop`);
  check(at(h, 0, 21) && at(h, 21 + HALF, -TOP / 2) && at(h, -21 - HALF, -TOP / 2) && at(h, 0, -TOP - 21), `${k}: 21 px from the drop, all round, takes the pin`);
  check(!at(h, 0, 23) && !at(h, 23 + HALF, -TOP / 2) && !at(h, 0, -TOP - 23), `${k}: 23 px from the drop does not`);
}
// the other handles keep Filum's 8 px around their point, and come first where they are
const angle: Handle = { kind: "angle", objId: "o", p: [10, 10] };
check(at(angle, 7, 0) && !at(angle, 10, 0), "other handles: 8 px around their point, as before");
check(handleAt([start, angle], [10 + 3 / scale, 10], scale, false) === angle, "an ordinary handle under a pin's reach is still taken");
// S and E near each other: the nearest; on the same place, the second press takes the other
const near: Handle = { kind: "end", objId: "o", p: [10 + 20 / scale, 10] };
check(handleAt([start, near], [10 + 4 / scale, 10], scale, false) === start && handleAt([start, near], [10 + 16 / scale, 10], scale, false) === near, "of S and E 20 px apart, the nearest to the pointer");
const same: Handle = { kind: "end", objId: "o", p: [10, 10] };
const q: [number, number] = [10, 10 - 6 / scale];
const one = handleAt([start, same], q, scale, true), two = handleAt([start, same], q, scale, true), three = handleAt([start, same], q, scale, true);
check(!!one && !!two && one !== two && three === one, "S and E on one another: a press takes one, the second the other, the third the first again");
check(handleAt([start, same], q, scale, false) === handleAt([start, same], q, scale, false), "the pointer only passing over changes nothing");

const canvas = readFileSync(path.join(process.cwd(), "src", "canvas", "Canvas.tsx"), "utf8");
check((canvas.match(/handleAt\(handlesRef\.current, p, s\.view\.scale, (true|false)\)/g) ?? []).length === 2, "the canvas uses it for the press and for the hover");
const interactive = readFileSync(path.join(process.cwd(), "src", "canvas", "interactive.ts"), "utf8");
check(/const r = 8 \/ scale;/.test(interactive) && /ctx\.fillText\(letter, p\[0\], p\[1\] - r \* 1\.55\);/.test(interactive) && /p\[1\] - r \* 2\.4\)/.test(interactive), "the pin is drawn as before");
// the pins of groups and letters (module b, nova/sequence) take the mouse with the same rule
for (const f of ["groupEnds.ts", "letters.ts"]) {
  const src = readFileSync(path.join(process.cwd(), "src", "nova", "sequence", f), "utf8");
  check(/nearestMark\(/.test(src) && /pinGap\(/.test(src), `${f}: the same area and the nearest`);
}

done("segnalini di partenza e arrivo");
