// Module q (B50, rev 2500): «Satin too wide» with a variety is said by the sewn
// stitches: not where the variety splits them, still where one stays long.
// NOVA_TABLE=1 prints every satin variety's longest stitch of the cover.

import { readFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "../core/testkit";
import { nodeEngine } from "../font-creator/headless/nodeEngine";
import { t } from "../i18n/filum";
import { setLanguage } from "../core/i18n";
import { computeIssues } from "../../lib/issues";
import { defaultStitch } from "../../lib/geometry";
import { emptyDoc } from "../../store";
import { FLAG, type DesignObject, type PlanData, type StitchDocument, type StitchParams, type SubPath } from "../../types";
import { baseVarieties, bisatinPatch, randomPatch, type Patch } from "./varieties";

setLanguage("en");
const TABLE = !!(process as unknown as { env: Record<string, string | undefined> }).env.NOVA_TABLE;
const { planOf } = nodeEngine(readFileSync(path.join(process.cwd(), "src/wasm/pkg/filum_wasm_bg.wasm")));
const STRAIGHT: SubPath = { closed: false, nodes: [{ p: [40, 60] }, { p: [100, 60] }] };
const CURVE: SubPath = { closed: false, nodes: Array.from({ length: 25 }, (_, i) => ({ p: [70 + 30 * Math.cos((Math.PI * i) / 24), 60 + 30 * Math.sin((Math.PI * i) / 24)] as [number, number] })) };
const satin = (width: number, patch: Patch, paths = [STRAIGHT]): DesignObject =>
  ({ id: "s", name: "s", thread: "t", visible: true, locked: false, trimAfter: false, stopAfter: false, paths, stitch: { ...defaultStitch("satin"), width, maxStitchLength: 0, ...patch } as unknown as StitchParams });
const docOf = (...objects: DesignObject[]): StitchDocument => ({ ...emptyDoc(), objects });
const warned = (doc: StitchDocument, plan: PlanData | null) => computeIssues(doc, plan).filter((i) => i.title === t("filum.messaggi.satin_too_wide"));
/** The cover's longest stitch, measured here on its own. */
function longest({ coords, flags }: PlanData): number {
  let l = 0;
  const off = FLAG.COMMANDS | FLAG.UNDERLAY | FLAG.TRAVEL;
  for (let i = 1; i < flags.length; i++) if (!((flags[i] | flags[i - 1]) & off)) l = Math.max(l, Math.hypot(coords[2 * i] - coords[2 * i - 2], coords[2 * i + 1] - coords[2 * i - 1]));
  return l;
}

const all: { id: string; patch: Patch }[] = [...baseVarieties().filter((v) => v.type === "satin").map((v) => ({ id: v.id, patch: v.values as Patch })), { id: "(casuale)", patch: randomPatch("satin", true) }];
const rows: string[] = [];
const wrong: string[] = [];
let split = 0;
for (const { id, patch } of all) {
  const row = [id];
  for (const w of [10, 15])
    for (const paths of [[STRAIGHT], [CURVE]]) {
      const doc = docOf(satin(w, patch, paths));
      const plan = planOf(doc);
      const l = longest(plan);
      row.push(l.toFixed(2));
      if (l <= 9) split++;
      if (warned(doc, plan).length !== (l > 9 ? 1 : 0)) wrong.push(`${id} ${w}`);
    }
  rows.push(row.join("\t"));
}
if (TABLE) console.log(["variety\t10 straight\t10 curve\t15 straight\t15 curve", ...rows].join("\n"));
check(all.length === baseVarieties().filter((v) => v.type === "satin").length + 1 && split > 0 && split < all.length * 4 && !wrong.length, `every satin variety, 10 and 15 mm, straight and curved: a message only where a stitch is over 9 mm (${split} of ${all.length * 4} split; wrong: ${wrong.join() || "none"})`);

for (const w of [10, 15]) {
  const plain = docOf(satin(w, {}));
  const is = warned(plain, planOf(plain));
  check(is.length === 1 && is[0].detail === t("filum.messaggi.v1_mm_stitches_can_snag", { v1: w.toFixed(1) }) && warned(plain, null).length === 1, `${w} mm without a variety: as before`);
}
// one whose lengths are long: the message stays, with the stitch's own length
const long = docOf(satin(15, { splitLengthPattern: [12] }));
const plan = planOf(long);
const is = warned(long, plan);
check(longest(plan) > 9 && is.length === 1 && is[0].detail === t("filum.messaggi.v1_mm_stitches_can_snag", { v1: longest(plan).toFixed(1) }), `a variety that leaves long stitches: the message says how long (${longest(plan).toFixed(1)} mm)`);
const limited = docOf(satin(15, { splitLengthPattern: [12], maxStitchLength: 7 }));
check(!is[0].fix && !!warned(docOf(satin(15, {})), null)[0].fix && longest(planOf(limited)) > 9 && warned(limited, planOf(limited)).length === 1, "«Split at 7 mm» is not offered where it changes no stitch, and a limit that does nothing does not take the message away");
check(warned(long, null).length === 0, "with a variety, before the stitches are known: no message");
for (const [w, n] of [[10, 0], [15, 0], [20, 1]]) {
  const doc = docOf(satin(w, bisatinPatch(true)));
  const p = planOf(doc);
  const m = warned(doc, p);
  check(longest(p) > 9 === !!n && m.length === n && (!n || !!m[0].fix), `bisatin, ${w} mm: ${n ? "still a message" : "no message"}, its longest stitch is ${longest(p).toFixed(1)} mm`);
}
const cut = docOf(satin(20, { ...bisatinPatch(true), maxStitchLength: 7 }));
check(longest(planOf(cut)) <= 7.1 && !warned(cut, planOf(cut)).length, "bisatin, 20 mm: «Split at 7 mm» splits it");
// the object's own stitches, not those of the one beside it
const two = docOf({ ...satin(15, {}), id: "a" }, { ...satin(15, all[0].patch, [CURVE]), id: "b" });
check(warned(two, planOf(two)).map((i) => i.objId).join() === "a", "two satins: only the one without a variety");
done("wide satin with a variety");
