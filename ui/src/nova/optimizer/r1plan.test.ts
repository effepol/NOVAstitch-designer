// Contract test r.1 on the engine's real plan (module r, phase 2). Three fills of one thread: A and H
// at two opposite corners, T drawn last over a corner of each (so it is sewn after them). Today: from A
// to H the straight connection is longer than «Rasafilo sui salti oltre» (10 mm), so the machine trims.
// «Ottimizza disegno»: A, a passage under T (a running-stitch object -rp1, at least the margin inside
// T's border, stitches of at most 2.5 mm), H, T; no trim and no jump between them in the plan, nothing
// in sight; the fills' own settings untouched, only their start and end set.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { runCommand } from "../core/commands";
import { fillRect, planOf } from "../font-creator/fontkit";
import { distToRings, insideRings } from "./cover";
import { registerClassicOptimize, registerOptimizerCommands } from "./install";
import { optimizationsOf } from "./doc";

const off = registerOptimizerCommands();
const offClassic = registerClassicOptimize();
const s = () => useStore.getState();
const THREADS = [
  { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" },
];
const A = fillRect("A", 0, 0, 10, 10, 0);
const H = fillRect("H", 20, 20, 10, 10, 0);
const T = fillRect("T", 8, 8, 14, 14, 45);
s().setDoc({ ...emptyDoc(), threads: THREADS, objects: [A, H, T] });

const between = (doc: StitchDocument) =>
  (planOf(doc).links ?? []).filter((l) => l.kind !== "colorChange");
const before = planOf(s().doc);
const linksBefore = between(s().doc);
check(
  linksBefore.some((l) => l.kind === "trim"),
  `today: a trim between the fills (${linksBefore.map((l) => l.kind).join(", ")})`,
);

const undoBefore = s().past?.length ?? 0;
runCommand("r.optimize.classic", {});
const d = s().doc;
const ids = d.objects.map((o) => o.id);
check(
  JSON.stringify(ids) === JSON.stringify(["A", "A-rp1", "H", "T"]),
  `the order: A, a passage, H, T (${ids.join(", ")})`,
);

const p = d.objects.find((o) => o.id === "A-rp1") as DesignObject;
const ring = [T.paths[0].nodes.map((n) => n.p)];
const path = p.paths[0].nodes.map((n) => n.p);
const margin = 1;
check(
  path.every(
    (q) => insideRings(ring, q) && distToRings(ring, q) >= margin - 1e-6,
  ),
  "the passage lies under T, at least the margin (1 mm) inside its border",
);
check(
  p.stitch.type === "running" &&
    (p.stitch as { length: number }).length <= 2.5 + 1e-9,
  "the passage: running stitch, stitches of at most 2.5 mm",
);

const after = planOf(d);
const links = between(d);
check(
  links.every((l) => l.kind === "sew"),
  `the plan: no trim and no jump between the objects (${links.map((l) => l.kind).join(", ")})`,
);
check(
  links.every((l) => !l.visible),
  "nothing in sight between them",
);
check(
  after.stats.trims < before.stats.trims,
  `fewer trims in the plan (${before.stats.trims} → ${after.stats.trims})`,
);
check(
  after.stats.jumps <= before.stats.jumps,
  `no more jumps (${before.stats.jumps} → ${after.stats.jumps})`,
);

for (const f of [A, H, T]) {
  const o = d.objects.find((x) => x.id === f.id)!;
  const { start, end, ...rest } = o;
  void end;
  check(
    JSON.stringify(rest) === JSON.stringify(f) && (!!start || f === A),
    `${f.id}: the fill untouched, only its start and end set (A, the first, starts where the engine likes)`,
  );
}
const rec = optimizationsOf(d);
check(
  rec.length === 1 &&
    rec[0].level === "design" &&
    rec[0].status === "optimized" &&
    rec[0].algorithm === "r/1" &&
    rec[0].objectIds.join() === ids.join(),
  "the record in the design (nova.optimizations)",
);
check((s().past?.length ?? 0) === undoBefore + 1, "one Undo step");

off();
offClassic();
done("r.1 on the plan");
