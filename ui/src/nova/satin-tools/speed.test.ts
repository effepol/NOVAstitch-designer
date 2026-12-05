// Speed of «Dividi e dirigi» on a real drawing (decision of 05/12): the tribal shape of the
// Signor Poletti, his cuts and directions and the two symmetric variants. planSplit stays
// near today's time (about 2 s locally; at most 6 s on GitHub's checks), and the same
// drawing with the same lines always gives the same pieces (with and without the memory).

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

const LIMIT = 6000;
for (const name of ["sua", "sinistra", "destra"] as const)
  for (const dirs of [true, false]) {
    const tag = `${name}${dirs ? "" : " senza direzioni"}`;
    const params = { id: "tri", cuts: T[name].cuts, directions: dirs ? T[name].directions : [] };
    clearSplitMemory();
    const t0 = performance.now();
    const p = planSplit(doc, params);
    const ms = Math.round(performance.now() - t0);
    console.log(`     tribale ${tag}: ${ms} ms, ${p?.parts} pezzi, ${p?.blocked.length} rossi, ${p?.uncovered} collegamenti scoperti`);
    check(!!p && ms < LIMIT, `tribale ${tag}: planSplit in ${ms} ms (limite ${LIMIT} ms)`);
    const again = planSplit(doc, params);
    check(shapeOf(again) === shapeOf(p), `tribale ${tag}: the same lines give the same pieces`);
    // after other drawings were worked out in between, and with the memory forgotten
    planSplit(doc, { id: "tri", cuts: T.destra.cuts.slice(0, 7), directions: [] });
    const later = planSplit(doc, params);
    clearSplitMemory();
    const fresh = planSplit(doc, params);
    check(shapeOf(later) === shapeOf(p) && shapeOf(fresh) === shapeOf(p), `tribale ${tag}: the same pieces after other drawings and without the memory`);
  }
done("Dividi e dirigi: speed on the tribal shape");
