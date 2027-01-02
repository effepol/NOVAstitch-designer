// B167 (the human decision-maker's rule, rev 2893–2896): beyond «Cucitura dritta fino a» the thread is cut, always. The
// running stitches «Dividi e dirigi» puts between two columns are no exception: a bow of 39 pieces had two of them 20 mm
// long on the cloth, outside the shape, sewn. Measured on the engine's real plan, by core/trattoScoperto (stretchesOf).
// B170–B171: the net is for what the brother's route does not find; it does not change what the route finds (1 trim here).
import { check, done } from "../core/testkit";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { planSplit } from "./split";
import { planOf, wireAppEngine } from "../font-creator/fontkit";
import { stretchesOf } from "../optimizer/tratti";
import fiocco from "./fiocco.json";
import { brotherDoc } from "./fratello";
import { optimizerEngine } from "../optimizer/optimizerEngine";

const F = fiocco as unknown as { source: DesignObject; cuts: never; rungs: never; start: never; end: never; stitch: never; overlap: number; machine: StitchDocument["machine"]; fabric: StitchDocument["fabric"]; threads: StitchDocument["threads"] };

void (async () => {
  await wireAppEngine();
  const doc: StitchDocument = { ...emptyDoc(), machine: F.machine, fabric: F.fabric, threads: F.threads, objects: [F.source] };
  const p = planSplit(doc, { id: F.source.id, cuts: F.cuts, directions: F.rungs, start: F.start, end: F.end, stitch: F.stitch, overlap: F.overlap });
  check(!!p && !p.blocked.length, "the bow: the group is made");
  if (p) {
    const long = stretchesOf(p.doc, planOf(p.doc)).filter((s) => s.over);
    check(!long.length, `the bow: no stretch in sight beyond «Cucitura dritta fino a» (${long.map((s) => s.length.toFixed(1)).join(", ") || "none"})`);
    check(p.doc.objects.some((o) => o.trimAfter), "the bow: the long runs are cut");
    const gid = p.doc.nova!.splitGroups!.at(-1)!.id;
    const b = brotherDoc(p.doc, gid, optimizerEngine());
    const bp = b ? (planOf(b) as unknown as { stats: { trims: number } }) : null;
    const bl = b ? stretchesOf(b, planOf(b)).filter((s) => s.over) : [];
    check(!!b && bp!.stats.trims === 1 && !bl.length, `the bow: the brother's route is still taken over the net, 1 trim, no stretch beyond (${bp?.stats.trims ?? "not taken"})`);
  }
  done("fiocco-taglio");
})();
