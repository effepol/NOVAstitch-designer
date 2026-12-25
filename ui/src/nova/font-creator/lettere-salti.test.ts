// B38, B52 (decision rev 2412, 2438), module 0 in module k's rtl.ts: a letter not made of satin columns only («reordered»), sewn
// from S to E. Between two of its pieces the way is sewn (join) only where the pieces sewn after it cover it:
//   ls.1 two strokes apart (a «!»): a jump up to JUMP_MAX (3 mm); longer, no link, and the engine trims it;
//   ls.2 a way lying under the piece sewn next: joined up to JUMP_MAX; longer, no link, and the engine sews it;
//   ls.3 a way over a piece sewn before only: not joined (what is sewn before does not cover it);
//   ls.4 a gap no longer than UNCOVERED_MAX: joined;
//   ls.5 on the engine's plan: no stitch on the way in the open; a trim the user had stays a trim;
//   ls.6 a piece whose real end only the engine knows: no link, the engine decides on its stitches.

import { check, done } from "../core/testkit";
import type { DesignObject, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { fillRect, planOf, run, satin } from "./fontkit";
import { sewGlyph, UNCOVERED_MAX } from "./rtl";

const links = (o: DesignObject[]) => o.map((x) => x.link ?? "-").join();
const FLAG_CMD = 31;
/** Needle points of the plan strictly between a and b, on the line from a to b. */
const between = (objects: DesignObject[], a: Vec2, b: Vec2) => {
  const base = emptyDoc();
  const threads = [{ id: "t1", name: "x", color: "#000000", brand: "", code: "" }];
  const p = planOf({ ...base, threads, objects: objects.map((o) => ({ ...o, thread: "t1" })) });
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let n = 0;
  for (let i = 0; i < p.flags.length; i++) {
    if (p.flags[i] & FLAG_CMD) continue;
    const q = [p.coords[2 * i] - a[0], p.coords[2 * i + 1] - a[1]];
    const at = (q[0] * (b[0] - a[0]) + q[1] * (b[1] - a[1])) / l;
    const off = Math.abs(q[0] * (b[1] - a[1]) - q[1] * (b[0] - a[0])) / l;
    if (off < 0.05 && at > 1 && at < l - 1) n++;
  }
  return n;
};

// ---- ls.1: the stroke of a «!» and its dot: 2 mm apart from end to start, then 16 mm
const kinds = (objects: DesignObject[]) => {
  const threads = [{ id: "t1", name: "x", color: "#000000", brand: "", code: "" }];
  return (planOf({ ...emptyDoc(), threads, objects: objects.map((o) => ({ ...o, thread: "t1" })) }).links ?? []).map((l) => l.kind).join();
};
const near = () => [run("stroke", [[0, 0], [0, 12]]), run("dot", [[0, 14], [0, 16]])];
const bang = () => [run("stroke", [[0, 12], [0, 0]]), run("dot", [[0, 18], [0, 16]])];
{
  const out = sewGlyph(near(), [0, 16], [0, 0], "ltr");
  check(links(out) === "jump,-" && !out.some((o) => o.trimAfter) && kinds(out) === "jump", `ls.1 a part 2 mm apart: a jump (${links(out)}; ${kinds(out)})`);
  check(between(out, out[0].end!, out[1].start!) === 0, "ls.5 …and the engine sews nothing on the way");
  const far = sewGlyph(bang(), [0, 16], [0, 12], "ltr");
  check(links(far) === "-,-" && !far.some((o) => o.trimAfter) && kinds(far) === "trim", `ls.1 18 mm in the open: trimmed by the engine, no trim of the user's written (${links(far)}; ${kinds(far)})`);
}

// ---- ls.2, ls.3: from a line's end to the start of a fill, across the fill
{
  const objs = [run("line", [[-6, 5], [0, 5]]), fillRect("f", 0, 0, 10, 10, 0)];
  const line: DesignObject = { ...objs[0], start: [0, 5], end: [-6, 5] };
  const fill: DesignObject = { ...objs[1], start: [10, 5], end: [9, 5] };
  // S on the line's far end: the line first, up to the fill's edge, then the fill from its far side
  const under = sewGlyph([{ ...line }, { ...fill, start: [0.5, 5], end: [9.5, 5] }], [-6, 5], [0.5, 5], "ltr");
  check(under[0].id === "line" && kinds(under) === "sew", `ls.2 6.5 mm under the fill sewn next: sewn by the engine, no trim (${under[0].id} ${links(under)}; ${kinds(under)})`);
  // the same under a satin column sewn next, 2 mm: joined
  const short = sewGlyph([run("line", [[2, 0], [2, -6]]), satin("col", 8, 0, 0, 0, 2), run("tail", [[8, 3], [8, 0]])].map((o, n) => (n === 0 ? { ...o, start: [2, 0], end: [2, -6] } : o)) as DesignObject[], [2, -6], [8, 3], "ltr");
  const at = short.findIndex((o) => o.id === "line");
  check(at === 0 && short[1].id === "col" && short[0].link === "join", `ls.2 2 mm under a column sewn next: joined (${short.map((o) => o.id)} ${links(short)})`);
  // S in the fill: the fill first, ending at its far side; the way to the line passes over the fill only
  const over = sewGlyph([{ ...fill, start: [9.5, 5], end: [5, 5] }, { ...line, start: [-6, 5], end: [0, 5] }], [5, 5], [-6, 5], "ltr");
  check(over[0].id === "f" && links(over) === "-,-" && kinds(over) === "trim", `ls.3 9 mm over what is sewn before only: trimmed (${over[0].id} ${links(over)})`);
}

// ---- ls.4
for (const [d, want] of [[UNCOVERED_MAX - 0.05, "join,-"], [UNCOVERED_MAX + 0.7, "jump,-"]] as const) {
  const out = sewGlyph([run("a", [[0, 0], [5, 0]]), run("b", [[5 + d, 0], [10, 0]])], [10, 0], [0, 0], "ltr");
  check(links(out) === want, `ls.4 a gap of ${d.toFixed(2)} mm: ${want} (${links(out)})`);
}

// ---- ls.5
{
  const cut = bang().map((o) => ({ ...o, trimAfter: true }));
  const out = sewGlyph(cut, [0, 18], [0, 0], "ltr");
  check(out[0].trimAfter === true && out[0].link === undefined, "ls.5 a trim the user had between two pieces stays");
}
// ---- ls.6: a piece whose ends the engine may move (a fill, its S and E set or not; two lines): no link written
{
  const two = { ...run("two", [[11, 0], [11, 5]]), paths: [...run("p", [[11, 0], [11, 5]]).paths, ...run("q", [[14, 0], [14, 5]]).paths] } as DesignObject;
  for (const method of ["tatami", "cross", "guided", "tartan"]) {
    const f = { ...fillRect("x", 0, 0, 10, 10, 0) };
    f.stitch = { ...f.stitch, method } as DesignObject["stitch"];
    const a = sewGlyph([run("l", [[10.2, 5], [16, 5]]), { ...f, start: [1, 1], end: [10, 5] }], [1, 1], [16, 5], "ltr");
    check(links(a) === "-,-", `ls.6 a ${method} fill: left to the engine (${links(a)})`);
  }
  const b = sewGlyph([two, run("l", [[11.2, 5], [16, 5]])], [16, 5], [11, 0], "ltr");
  check(links(b) === "-,-", `ls.6 two lines in one piece: left to the engine (${links(b)})`);
}
done("lettere-salti");
