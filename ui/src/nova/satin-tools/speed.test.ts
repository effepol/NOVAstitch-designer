// Speed of «Dividi e dirigi» on a real drawing (decisions of 05/12): the tribal shape of the
// Signor Poletti, his cuts and directions and the two symmetric variants, drawn as a user
// draws it. After each line the preview works out the pieces only (the red ones): its time is printed, not checked
// (B48: it failed at 2397 ms on a busy machine; the 2 s of 05/12 is a reference, written beside the time). Enter, after the drawing, works out the rest (sewing order, links, T's): its time is printed, not checked
// (B39, rev 2437: no time limits; Enter works in a worker since B40, the program not stopped), and so is the time from
// nothing. What Enter makes is checked: the pieces, the red ones, the links uncovered as today. The same drawing with
// the same lines always gives the same pieces (with and without the memory, after other drawings in between).

import { check, done } from "../core/testkit";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { clearSplitMemory, planSplit, type Line, type SplitPlan } from "./split";
import tribal from "./tribal.json";

type Set = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Set; sinistra: Set; destra: Set };
const shape: DesignObject = {
  id: "tri",
  name: "Tribale",
  thread: "T1",
  visible: true,
  locked: false,
  paths: T.paths,
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
};
const doc: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [shape] };

/** What a plan made, ids left out: the pieces' rails, the blocked outlines, the offers. */
const shapeOf = (p: SplitPlan | null) =>
  p && JSON.stringify({ parts: p.parts, blocked: p.blocked.map((b) => b.outline), made: p.doc.objects.filter((o) => o.stitch.type === "satin").map((o) => o.paths.map((sp) => sp.nodes.map((n) => n.p))), proposals: p.proposals, uncovered: p.uncovered });
const timed = <X>(f: () => X): [X, number] => {
  const t0 = performance.now();
  const x = f();
  return [x, Math.round(performance.now() - t0)];
};

/** The reference of 05/12 for the preview after a line, printed beside the time (B48: not a check). */
const PREVIEW = 2000;
// What Enter makes today (r-motore 00e83a6): pieces, red pieces, links uncovered (B39: red if the result changes)
const MADE: Record<string, [number, number, number]> = {
  sua: [18, 0, 4],
  "sua senza direzioni": [18, 0, 4],
  sinistra: [19, 0, 4],
  "sinistra senza direzioni": [19, 0, 4],
  destra: [16, 0, 4],
  "destra senza direzioni": [16, 0, 4],
};
for (const name of ["sua", "sinistra", "destra"] as const)
  for (const withDirs of [true, false]) {
    const tag = `${name}${withDirs ? "" : " senza direzioni"}`;
    const { cuts, directions } = T[name];
    const dirs = withDirs ? directions : [];
    clearSplitMemory();
    // the cuts, one by one: the preview after each
    const previews: number[] = [];
    for (let k = 1; k <= cuts.length; k++) previews.push(timed(() => planSplit(doc, { id: "tri", cuts: cuts.slice(0, k), directions: [], piecesOnly: true }))[1]);
    // the directions: the last five one by one (the others drawn before)
    if (withDirs) {
      planSplit(doc, { id: "tri", cuts, directions: dirs.slice(0, dirs.length - 5), piecesOnly: true });
      for (let k = dirs.length - 4; k <= dirs.length; k++) previews.push(timed(() => planSplit(doc, { id: "tri", cuts, directions: dirs.slice(0, k), piecesOnly: true }))[1]);
    }
    const worst = Math.max(...previews);
    console.log(`     tribale ${tag}: anteprima dopo ogni linea ${previews.join(", ")} ms (la peggiore ${worst} ms; riferimento ${PREVIEW} ms${worst > PREVIEW ? ", SUPERATO" : ""})`);
    // Enter
    const params = { id: "tri", cuts, directions: dirs };
    const [p, enter] = timed(() => planSplit(doc, params));
    // from nothing (the memory forgotten): printed
    clearSplitMemory();
    const [fresh, zero] = timed(() => planSplit(doc, params));
    console.log(`     tribale ${tag}: Invio ${enter} ms, da zero ${zero} ms; ${p?.parts} pezzi, ${p?.blocked.length} rossi, ${p?.uncovered} collegamenti scoperti`);
    const made = p && [p.parts, p.blocked.length, p.uncovered];
    check(JSON.stringify(made) === JSON.stringify(MADE[tag]), `tribale ${tag}: Enter makes ${MADE[tag].join("/")} pieces/red/uncovered, as today (${made?.join("/")})`);
    check(shapeOf(fresh) === shapeOf(p), `tribale ${tag}: the same pieces with and without the memory`);
    if (name === "sua") {
      // after other drawings were worked out in between, and twice in a row
      planSplit(doc, { id: "tri", cuts: T.destra.cuts.slice(0, 7), directions: [] });
      const later = planSplit(doc, params);
      check(shapeOf(later) === shapeOf(p) && shapeOf(planSplit(doc, params)) === shapeOf(p), `tribale ${tag}: the same pieces after other drawings, and twice in a row`);
    }
  }
done("Dividi e dirigi: speed on the tribal shape");
