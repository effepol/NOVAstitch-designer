// Pannello Problemi (rev 2333, 2338; elenco approvato dal decisore): what is drawn on purpose is not a problem.
//   pr.1 a line on top of another: a note (info), out of the tab's count; the same words as before;
//   pr.2 lines partly on top of each other: a note, as above;
//   pr.3 a line running over itself: no message any more;
//   pr.4 long stitches: not for the manual stitch (the user puts them there; over 12,1 mm the DST message says it),
//        still for a running line.

import { check, done } from "../core/testkit";
import { computeIssues } from "../../lib/issues";
import { defaultStitch } from "../../lib/geometry";
import { emptyDoc } from "../../store";
import { FLAG, type DesignObject, type PlanData, type StitchDocument, type Vec2 } from "../../types";
import { setLanguage } from "../core/i18n";
import { t as filumT } from "../i18n/filum";

setLanguage("it");
const line = (id: string, pts: Vec2[], type: "running" | "manual" = "running"): DesignObject => ({
  id, name: id, thread: "T1", visible: true, locked: false,
  paths: [{ closed: false, nodes: pts.map((p) => ({ p })) }],
  stitch: type === "running" ? { ...(defaultStitch("running") as Extract<DesignObject["stitch"], { type: "running" }>), length: 2.5 } : { type: "manual" },
  trimAfter: false, stopAfter: false,
} as DesignObject);
const docOf = (objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), objects });
const counted = (l: string) => l === "error" || l === "warning";
const titled = (doc: StitchDocument, key: string, plan: PlanData | null = null) => computeIssues(doc, plan).filter((i) => i.title === filumT(key));

// pr.1 B lies wholly on A
let d = docOf([line("A", [[10, 10], [60, 10]]), line("B", [[20, 10], [50, 10]])]);
let is = titled(d, "filum.messaggi.line_on_top_of_another");
check(is.length === 1 && is[0].level === "info" && !counted(is[0].level), `pr.1 line on top of another: a note (${is.map((i) => i.level).join() || "none"})`);
check(is[0]?.detail === filumT("filum.messaggi.it_lies_on_v1_the", { v1: "A", mm: "30" }), `pr.1 the same words (${is[0]?.detail})`);

// pr.2 B lies on A for part of its length
d = docOf([line("A", [[10, 10], [60, 10]]), line("B", [[40, 10], [80, 10], [80, 40]])]);
is = titled(d, "filum.messaggi.lines_on_top_of_each");
check(is.length === 1 && is[0].level === "info", `pr.2 lines partly on top of each other: a note (${is.map((i) => i.level).join() || "none"})`);

// pr.3 a line going there and back
d = docOf([line("A", [[10, 10], [60, 10], [10, 10.1]])]);
check(titled(d, "filum.messaggi.line_runs_over_itself").length === 0, "pr.3 a line over itself: no message");

// pr.4 a 20 mm stitch, manual and running
const planOf = (perObject: Vec2[][]): PlanData => {
  const pts = perObject.flatMap((ps, i) => ps.map((p, k) => ({ p, i, f: k === 0 && i > 0 ? FLAG.JUMP : 0 })));
  return { coords: new Float32Array(pts.flatMap((x) => x.p)), flags: new Uint8Array(pts.map((x) => x.f)), objects: new Uint32Array(pts.map((x) => x.i)), threads: [], stats: { stitches: pts.length } as PlanData["stats"] };
};
const long: Vec2[] = [[10, 50], [30, 50]];
d = docOf([line("M", long, "manual")]);
check(titled(d, "filum.messaggi.long_stitches", planOf([long])).length === 0, "pr.4 manual stitch: no «Punti lunghi»");
d = docOf([line("R", long)]);
check(titled(d, "filum.messaggi.long_stitches", planOf([long])).length === 1, "pr.4 running line: «Punti lunghi» as before");

done("problemi");
