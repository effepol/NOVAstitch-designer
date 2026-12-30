// B311: a passage the program put, shorter than the minimum stitch, gives no message in the Issues panel; the user's own
// short piece does, and so does a long passage that sews nothing.
import { check, done } from "./testkit";
import { computeIssues } from "../../lib/issues";
import { emptyDoc } from "../../store";
import { planOfDoc } from "../needle-path/fixture";
import { registerIssueCheck } from "./issueChecks";
import { shortPieceIssues } from "./shortPieces";
import { t } from "./i18n";
import { t as tf } from "../i18n/filum";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";

registerIssueCheck({ id: "0.short", module: "0", check: (doc) => shortPieceIssues(doc) });
const run = (id: string, pts: Vec2[]): DesignObject =>
  ({ id, name: id, thread: "t1", visible: true, locked: false, paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }], stitch: { type: "running", length: 2.5, tolerance: 0.2, repeats: 1, beanRepeats: 0 }, trimAfter: false, stopAfter: false }) as DesignObject;
const base = emptyDoc();
const zero: Vec2[] = [[20, 20], [20, 20]];
const doc = (minStitch: number): StitchDocument => ({
  ...base,
  threads: [{ id: "t1", name: "Red", color: "#cc0000", brand: "", code: "" }],
  machine: { ...base.machine, minStitch },
  objects: [run("line", [[10, 20], [20, 20]]), run("a-rp1", zero), run("g-l1", zero), run("mine", zero), run("after", [[20, 20], [30, 25]])],
  nova: { ...base.nova!, splitGroups: [{ id: "g", pieceIds: [], linkIds: ["g-l1"], cuts: [], directions: [] }] as never },
});
const of = (d: StitchDocument, plan: ReturnType<typeof planOfDoc>, title: string) => computeIssues(d, plan).filter((i) => i.title === title).map((i) => i.objId).join();

const none = tf("filum.messaggi.produces_no_stitches"), short = t("core.short.title");
for (const min of [0.3, 0]) {
  const d = doc(min), plan = planOfDoc(d);
  check(of(d, plan, none) === "mine", `ap.1 minimum stitch ${min}: «${none}» only for the user's piece (${of(d, plan, none)})`);
  check(of(d, plan, short) === (min ? "mine" : ""), `ap.2 minimum stitch ${min}: «${short}» (${of(d, plan, short)})`);
}
{
  // a passage of 5 mm with no stitches in the plan: said
  const d = doc(0.3), long: StitchDocument = { ...d, objects: [d.objects[0], run("b-rp2", [[20, 20], [25, 20]])] };
  const plan = planOfDoc({ ...long, objects: [long.objects[0]] });
  check(of(long, plan, none) === "b-rp2", `ap.3 a long passage that sews nothing is said (${of(long, plan, none)})`);
}
done("avvisi-passaggi");
