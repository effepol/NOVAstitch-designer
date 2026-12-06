// Speed of «Dividi e dirigi» on a real drawing (decisions of 05/12): the tribal shape of the
// Signor Poletti, his cuts and directions and the two symmetric variants, drawn as a user
// draws it. After each line the preview works out the pieces only (the red ones): at most
// 2 s each. Enter, after the drawing, works out the rest (sewing order, links, T's): at most
// 6 s (8 s for the all-left copy without directions). The time from nothing is printed. The same drawing with the same lines always gives the
// same pieces (with and without the memory, after other drawings in between).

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

const PREVIEW = 2000;
const ENTER = 6000;
// the symmetric copy made for the test, all left and with no directions (not a real drawing): 8 s
// (decision of the Signor Poletti, 05/12: its time changes with the machine, 5.4–6.8 s on 4 cores)
const ENTER_SLOW: Record<string, number> = { "sinistra senza direzioni": 8000 };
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
    console.log(`     tribale ${tag}: anteprima dopo ogni linea ${previews.join(", ")} ms`);
    check(worst <= PREVIEW, `tribale ${tag}: the preview after each line within ${PREVIEW} ms (at most ${worst} ms)`);
    // Enter
    const params = { id: "tri", cuts, directions: dirs };
    const [p, enter] = timed(() => planSplit(doc, params));
    // from nothing (the memory forgotten): printed
    clearSplitMemory();
    const [fresh, zero] = timed(() => planSplit(doc, params));
    console.log(`     tribale ${tag}: Invio ${enter} ms, da zero ${zero} ms; ${p?.parts} pezzi, ${p?.blocked.length} rossi, ${p?.uncovered} collegamenti scoperti`);
    const limit = ENTER_SLOW[tag] ?? ENTER;
    check(!!p && enter <= limit, `tribale ${tag}: Enter within ${limit} ms (${enter} ms)`);
    check(shapeOf(fresh) === shapeOf(p), `tribale ${tag}: the same pieces with and without the memory`);
    if (name === "sua") {
      // after other drawings were worked out in between, and twice in a row
      planSplit(doc, { id: "tri", cuts: T.destra.cuts.slice(0, 7), directions: [] });
      const later = planSplit(doc, params);
      check(shapeOf(later) === shapeOf(p) && shapeOf(planSplit(doc, params)) === shapeOf(p), `tribale ${tag}: the same pieces after other drawings, and twice in a row`);
    }
  }
done("Dividi e dirigi: speed on the tribal shape");
