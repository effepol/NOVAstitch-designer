// Rule 3 (the human decision-maker, 08/12): a cut taken as an end that runs along the piece's flank is a
// flank, only where the column leaves more than 1 mm² of the piece unsewn and the column it gives
// covers more. The tribal «sinistra»: the horn at the top right was left without satin (its
// piece's ends were the cut towards the spiral, along the flank, and the cuts below); now the
// column goes to the horn's tip, sewn in and out without jumps. The other shapes stay the same.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { planSplit, setFlankRule, type Line, type SplitPlan } from "./split";
import { A3_CUTS, A3_HOLE, A3_OUT, B_CUTS, B_HOLE, B_OUT, K_CUTS, K_OUT, ring, shape, T_CUTS, T_OUT } from "./fixtures";
import tribal from "./tribal.json";
import { brotherDoc } from "./fratello";
import { optimizerEngine } from "../optimizer/optimizerEngine";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = new StitchEngine();
type Plan = { coords: Float32Array; flags: Uint8Array; objects: Uint32Array };
const THREADS = [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }];
const docOf = (o: DesignObject): StitchDocument => ({ ...emptyDoc(), threads: THREADS, objects: [o] });
const satins = (p: SplitPlan) => p.doc.objects.filter((o) => o.stitch.type === "satin");
const outline = (o: DesignObject): Vec2[] => [...o.paths[0].nodes.map((n) => n.p), ...[...o.paths[1].nodes].reverse().map((n) => n.p)];
function inside(poly: Vec2[], q: Vec2): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const key = (p: SplitPlan | null) => p && JSON.stringify({ blocked: p.blocked.map((b) => b.outline), made: satins(p).map((o) => o.paths.map((sp) => sp.nodes.map((n) => n.p))) });
/** The plan with rule 3 off and on. */
function both(o: DesignObject, cuts: Line[], directions: Line[], S: Vec2 | null = null, E: Vec2 | null = null): [SplitPlan | null, SplitPlan | null] {
  setFlankRule(false);
  const before = planSplit(docOf(o), { id: o.id, cuts, directions, start: S, end: E });
  setFlankRule(true);
  const after = planSplit(docOf(o), { id: o.id, cuts, directions, start: S, end: E });
  return [before, after];
}

// --- the tribal «sinistra»: the horn at the top right ----------------------------------------
type Set = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sua: Set; sinistra: Set; destra: Set };
const TRI: DesignObject = { ...shape("tri", []), paths: T.paths };
// along the horn, from its base to near its tip
const HORN: Vec2[] = [[76.4, 17.6], [78, 16.6], [79.5, 15.8]];
const [before, after] = both(TRI, T.sinistra.cuts, T.sinistra.directions);
const sewn = (p: SplitPlan | null, q: Vec2) => !!p && satins(p).some((o) => inside(outline(o), q));
check(!!before && HORN.every((q) => !sewn(before, q)), "«sinistra» without rule 3: the horn has no satin (as on main)");
check(!!after && !after.blocked.length && HORN.every((q) => sewn(after, q)), `«sinistra» with rule 3: the horn sewn to the tip (${HORN.filter((q) => sewn(after, q)).length} of ${HORN.length} points in a column)`);
check(!!after && !!before && satins(after).length === satins(before).length, `«sinistra»: as many pieces (${after && satins(after).length})`);
if (after) {
  // B167 (rev 2893–2896, beyond «Cucitura dritta fino a» the thread is cut): the making alone now cuts two runs that left the
  // shape for 7.4 mm (0 jumps and 1 trim before, 2 jumps and 3 trims with split.ts's net); measured, as the user gets it, after
  // the brother's route (fratelloWatch), which sews it with no jump and the last trim only
  const gid = after.doc.nova!.splitGroups!.at(-1)!.id;
  const sewnDoc = brotherDoc(after.doc, gid, optimizerEngine()) ?? after.doc;
  const pl = engine.plan(JSON.stringify(sewnDoc)) as Plan;
  // (the first move, to S, is no jump between stitches)
  const jumps = [...pl.flags].filter((f, i) => i > 0 && f & 1).length;
  const trims = [...pl.flags].filter((f) => f & 2).length;
  check(jumps === 0 && trims <= 1, `«sinistra»: no jump, only the last trim (${jumps} jumps, ${trims} trims)`);
  // the contour underlay in the horn: all under the satin
  const polys = satins(after).map(outline);
  let bare = 0;
  for (let i = 1; i < pl.flags.length; i++) {
    if (pl.objects[i] !== 0 || pl.objects[i - 1] !== 0 || pl.flags[i] & 0x1f) continue;
    const a: Vec2 = [pl.coords[2 * i - 2], pl.coords[2 * i - 1]];
    const b: Vec2 = [pl.coords[2 * i], pl.coords[2 * i + 1]];
    const m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (m[0] < 72 || m[1] > 22) continue;
    if (!polys.some((poly) => inside(poly, m))) bare += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  check(bare < 0.05, `«sinistra»: the contour underlay in the horn all under the satin (${bare.toFixed(2)} mm out)`);
  // the base of the horn's piece (the human decision-maker 09/12): C the end, B along the rail, no fan of
  // long stitches into the corner on the right: no satin stitch there longer than 5 mm
  const satinAt = new Set(after.doc.objects.flatMap((o, k) => (o.stitch.type === "satin" ? [k] : [])));
  let longest = 0;
  for (let i = 1; i < pl.flags.length; i++) {
    if (pl.objects[i] !== pl.objects[i - 1] || !satinAt.has(pl.objects[i]) || (pl.flags[i] | pl.flags[i - 1]) & 0x1f) continue;
    const [x, y] = [pl.coords[2 * i], pl.coords[2 * i + 1]];
    if (x < 60 || x > 69 || y < 28 || y > 36) continue;
    longest = Math.max(longest, Math.hypot(x - pl.coords[2 * i - 2], y - pl.coords[2 * i - 1]));
  }
  check(longest > 0 && longest <= 5, `«sinistra»: in the base of the horn's piece no satin stitch over 5 mm (longest ${longest.toFixed(2)} mm)`);
}

// --- the other shapes: the same pieces with rule 3 as without it ------------------------------
for (const name of ["sua", "destra"] as const) {
  const [b, a] = both(TRI, T[name].cuts, T[name].directions);
  check(!!a && key(a) === key(b), `tribal «${name}»: the same pieces as without rule 3`);
}
const LETTERS: [string, DesignObject, Line[], Vec2 | null, Vec2 | null][] = [
  ["k", shape("k", [K_OUT]), K_CUTS, [1, 14], [7.75, 0]],
  ["b", shape("b", [B_OUT, B_HOLE]), B_CUTS, [1, 13.5], [1, 0.5]],
  ["a", shape("a", [A3_OUT, A3_HOLE]), A3_CUTS, null, null],
  ["t", shape("t", [T_OUT]), T_CUTS, [1, 13.5], [4, -1]],
];
for (const [name, o, cuts, S, E] of LETTERS) {
  const [b, a] = both(o, cuts, [], S, E);
  check(!!a && key(a) === key(b), `«${name}»: the same pieces as without rule 3`);
}

// --- a true end stays an end: a bar cut across ----------------------------------------------
// across the cut lies the bar's length, not a flank: both columns end on the cut
const BAR: Vec2[] = [[0, 0], [20, 0], [20, 4], [0, 4]];
const [bb, ba] = both({ ...shape("bar", []), paths: [ring(BAR)] }, [[[10, -1], [10, 5]]], []);
check(!!ba && key(ba) === key(bb) && satins(ba).length === 2, "the bar cut across: two columns, as without rule 3");
if (ba) {
  const ends = satins(ba).flatMap((o) => [o.paths[0].nodes[0].p, o.paths[1].nodes[0].p, o.paths[0].nodes.at(-1)!.p, o.paths[1].nodes.at(-1)!.p]);
  check(ends.filter((q) => Math.abs(q[0] - 10) < 0.6).length === 4, "the bar: both columns end on the cut");
}
setFlankRule(true);

done("rule 3: a cut along the flank is a flank where the column leaves part of the piece out");
