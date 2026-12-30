// Module m, B194.1 (the human decision-maker, 30/12): in a font's letter an S or an E set on the middle of a column's
// testata stays there, so the join with the letter before does not move without a reason; it goes to a corner of that
// testata only where from the middle thread stays in sight or a piece over the sewing beyond 1 mm, and from the corner
// not (B190.2's check). Outside the Font Creator nothing changes (fine-angolo.test).
// Point by point: both where they are, else the end alone on a corner, else the start alone, else both.
//   ff.1 a column (an «I», as k.50's), S on the middle of its foot: made in the letter's cell, the needle starts there;
//   ff.2 the «k» of the bench, S and E on the middle of two testate: from the middle E thread stays in sight, so the
//        needle ends on a corner of that testata, nothing in sight, one trim; S stays on its middle; the group keeps
//        S and E as set;
//   ff.3 B196 (the human decision-maker, 30/12): the «I» with E on the middle of its top, from where 2 mm stay in sight:
//        the needle ends on a corner of the top, where only its last stitch (0.10 mm along the rail) stays, which up to
//        0.5 mm counts as none; S stays on the middle of the foot.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { emptyDoc } from "../../store";
import { FLAG, type DesignObject, type StitchDocument, type Vec2 } from "../../types";
import { planWith } from "../optimizer/stradaAEngine";
import { applySplit, cornersOf, type Line } from "./split";
import { groupPlan } from "./group";
import { brotherDoc, END_STITCH_MM, groupMeasure } from "./fratello";
import { K_CUTS, K_OUT, shape } from "./fixtures";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = optimizerEngine();
const G = (d: StitchDocument) => d.nova!.splitGroups![0];
const objs = (d: StitchDocument) => d.objects.filter((o) => o.group === G(d).id);
const near = (a: Vec2, b: Vec2, tol = 0.05) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
const r = (p: Vec2) => `(${p[0].toFixed(2)}, ${p[1].toFixed(2)})`;
const made = (outer: Vec2[], cuts: Line[]): StitchDocument =>
  applySplit({ ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [{ ...shape("forma", [outer]), thread: "T1" } as DesignObject] }, { id: "forma", cuts, directions: [], keepJumps: true } as never);
/** As the letter's cell makes it: the group with S and E, then the brother in the cell. */
function inCell(d0: StitchDocument, S: Vec2, E: Vec2) {
  const p = groupPlan(d0, G(d0), { start: S, end: E, keepJumps: true })!;
  const d = brotherDoc(p.doc, G(p.doc).id, eng, undefined, true, true) ?? p.doc;
  const pl = planWith(eng, { ...d, objects: objs(d) });
  const idx = [...pl.flags.keys()].filter((i) => !(pl.flags[i] & FLAG.COMMANDS));
  const at = (i: number): Vec2 => [pl.coords[2 * i], pl.coords[2 * i + 1]];
  return { d, m: groupMeasure(d, objs(d), eng), first: at(idx[0]), last: at(idx[idx.length - 1]) };
}

void (async () => {
  // --- ff.1 an «I» -------------------------------------------------------------------------------------------------
  const I = made([[0, 0], [4, 0], [4, 20], [0, 20]], [[[0, 10], [4, 10]]]);
  const p1 = groupPlan(I, G(I), { start: [2, 0], keepJumps: true })!;
  const d1 = brotherDoc(p1.doc, G(p1.doc).id, eng, undefined, true, true) ?? p1.doc;
  const pl = planWith(eng, { ...d1, objects: objs(d1) });
  const f1 = [...pl.flags.keys()].find((i) => !(pl.flags[i] & FLAG.COMMANDS))!;
  const first1: Vec2 = [pl.coords[2 * f1], pl.coords[2 * f1 + 1]];
  check(near(first1, [2, 0]), `ff.1 the «I», S on the middle of its foot: the needle starts there (${r(first1)})`);

  // --- ff.2 the «k» --------------------------------------------------------------------------------------------------
  const k = made(K_OUT, K_CUTS);
  const kS: Vec2 = [1, 0], kE: Vec2 = [7.75, 0];
  const k2 = inCell(k, kS, kE);
  const ce = cornersOf(objs(k2.d), kE) ?? [];
  check(near(k2.first, kS) && ce.some((c) => near(c, k2.last)) && k2.m.sight < 0.005 && !k2.m.pieces && k2.m.trims === 1, `ff.2 the «k», S and E on the middle of two testate: S stays, E on a corner, nothing in sight, one trim (${r(k2.first)} ${r(k2.last)}, ${k2.m.sight.toFixed(2)} mm, ${k2.m.pieces} pieces, ${k2.m.trims} trims)`);
  check(near(G(k2.d).start!, kS, 1e-5) && near(G(k2.d).end!, kE, 1e-5), "ff.2 the group keeps S and E as set");
  // --- ff.3 the «I», E on the middle of its top ----------------------------------------------------------------------
  const i3 = inCell(I, [2, 0], [2, 20]);
  check(near(i3.first, [2, 0]) && (near(i3.last, [0, 20], 0.15) || near(i3.last, [4, 20], 0.15)) && i3.m.sight <= END_STITCH_MM && !i3.m.pieces, `ff.3 the «I», E on the middle of its top: S stays, E on a corner, only the last stitch in sight (${r(i3.first)} ${r(i3.last)}, ${i3.m.sight.toFixed(2)} mm, ${i3.m.pieces} pieces)`);
  check(near(G(i3.d).end!, [2, 20], 1e-5), "ff.3 the group keeps E as set");
  done("Nel Creatore di font l'inizio e la fine a metà del fondo restano, se da lì non resta filo in vista (B194.1)");
})();
