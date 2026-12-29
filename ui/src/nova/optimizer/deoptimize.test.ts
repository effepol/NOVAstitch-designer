// Module r: strada A's record and «De-ottimizza» (rev 2031, 2034, 2038), pure part.
// - d.1 «Ottimizza disegno» on strada A writes one entry «r/A», level design, with the design before whole;
// - d.2 designOptimized / canDeoptimize: not optimized, whole (with before), columns (without it), running; rev 2251:
//   visits and passages without an entry (the «fratello minore»'s) are not an optimization;
// - d.3 De-ottimizza «whole»: the objects before, identical, and no entry;
// - d.4 De-ottimizza «columns»: one column per visited one, with its id, no visits or passages, no entry;
// - d.5 editedSince: false as optimized; true after a manual edit (nova.edited) or an object moved;
// - d.6 strada A's entry owns no lettering (the old way does not optimize its letters again);
// - d.7 the objects are strada A's as before (the record touches only nova).
// Rev 2259 (the session of the app: draw, Ottimizza, «cancella tutto», draw again, Ottimizza):
// - d.8 the objects of the entry all gone, other objects drawn: not optimized, the entry does not count;
// - d.9 the design emptied: not optimized;
// - d.10 the new design is optimized as one never optimized: the same objects and verdict, one entry r-1 with it as before;
// - d.11 only some objects deleted (all the pieces of A): De-ottimizza gives the design before without A;
// - d.12 only the optimizer's passages left (named by its entry): the entry does not count, De-ottimizza takes them out
//   (no object back); rev 2251: passes no entry names (the brother's) are not an optimization.
// Rev 2264: the objects added after Ottimizza stay:
// - d.13 an object added (also between two optimized ones): De-ottimizza gives the design before, then it; not «lost»;
// - d.14 added and one of the design deleted: the design before without it, then the added one, in their order.
// Rev 2651, the design stays where it is (the moves themselves: q.196, on a lettering):
// - d.15 a line the optimizer begins from another point is not taken for a move, neither still nor moved.
// Board B240, a group the «fratello minore» made (its visits are the design before's):
// - d.16 De-ottimizza gives every piece back, whatever number its visit has after Ottimizza, still or moved; a column the
//   user deleted stays out.

import { check, done } from "../core/testkit";
import type { StitchDocument, Vec2 } from "../../types";
import { defaultStitch, transformObject, translateMat, type Mat } from "../../lib/geometry";
import { emptyDoc } from "../../store";
import { satin } from "../font-creator/fontkit";
import { optimizerEngine } from "./optimizerEngine";
import { stradaAAnswer, optimizeDesignAWith } from "./stradaAEngine";
import { canDeoptimize, deoptimizeDesign, designOptimized, editedSince, recordA } from "./deoptimize";
import { ALGORITHM_A, optimizationsOf } from "./doc";
import { ownsLettering } from "./commands";
import { PROGRAM_SEARCH } from "./params";

const eng = optimizerEngine();
const RED = { id: "k1", name: "Rosso", color: "#cc0000", brand: "", code: "" };
const doc: StitchDocument = { ...emptyDoc(), threads: [RED], objects: [satin("A", 0, 0, 10, 0, 2), satin("B", 10, 0, 10, 10, 2), satin("C", 0, 0, 0, 10, 2)].map((o) => ({ ...o, thread: "k1" })) };
const P = PROGRAM_SEARCH;

const out = stradaAAnswer(eng, { doc, params: P }).doc;
const rec = recordA(out);
check(optimizationsOf(out).length === 1 && rec?.algorithm === ALGORITHM_A && rec.level === "design" && rec.status === "optimized" && JSON.stringify(rec.before?.objects) === JSON.stringify(doc.objects) && rec.objectIds.join() === out.objects.map((o) => o.id).join(), `d.1 one entry «r/A» with the design before (${JSON.stringify({ ...rec, before: rec?.before?.objects.length, params: undefined })})`);

const noBefore: StitchDocument = { ...out, nova: { ...out.nova, optimizations: optimizationsOf(out).map(({ before: _b, ...x }) => x) } as StitchDocument["nova"] };
const signsOnly: StitchDocument = { ...out, nova: { schemaVersion: 1 } as StitchDocument["nova"] };
const c = (d: StitchDocument, r = false) => JSON.stringify(canDeoptimize(d, r));
check(
  !designOptimized(doc) && c(doc) === '{"ok":false,"why":"not-optimized"}' && designOptimized(out) && c(out) === '{"ok":true,"kind":"whole"}' && c(noBefore) === '{"ok":true,"kind":"columns"}' && c(signsOnly) === '{"ok":false,"why":"not-optimized"}' && !designOptimized(signsOnly) && deoptimizeDesign(signsOnly) === signsOnly && c(out, true) === '{"ok":false,"why":"running"}',
  `d.2 canDeoptimize: ${c(doc)} ${c(out)} ${c(noBefore)} ${c(signsOnly)} ${c(out, true)}`,
);

const back = deoptimizeDesign(out);
check(JSON.stringify(back.objects) === JSON.stringify(doc.objects) && optimizationsOf(back).length === 0 && !designOptimized(back) && deoptimizeDesign(doc) === doc, `d.3 whole: the design before, identical (${back.objects.map((o) => o.id).join()})`);

const cols = deoptimizeDesign(noBefore);
check(cols.objects.map((o) => o.id).sort().join() === "A,B,C" && cols.objects.every((o) => !(o as { visitOf?: string }).visitOf && !(o as { span?: unknown }).span && !/-rp\d+$/.test(o.id)) && optimizationsOf(cols).length === 0, `d.4 columns: ${cols.objects.map((o) => o.id).join()}`);

const edited: StitchDocument = { ...out, objects: out.objects.map((o, i) => (i === 0 ? { ...o, nova: { ...o.nova, edited: ["stitch.density"] } } : o)) };
const moved: StitchDocument = { ...out, objects: [...out.objects].reverse() };
check(!editedSince(out) && editedSince(edited) && editedSince(moved), `d.5 editedSince: ${editedSince(out)} ${editedSince(edited)} ${editedSince(moved)}`);

const lettered: StitchDocument = { ...out, objects: out.objects.map((o) => ({ ...o, text: { group: "g" } as never })) };
check(!ownsLettering({ group: "g" } as never, lettered), "d.6 strada A's entry owns no lettering");

const plain = optimizeDesignAWith(eng, doc, P).doc;
check(JSON.stringify(plain.objects) === JSON.stringify(out.objects), "d.7 the objects are strada A's, the record touches only nova");

const fresh = [satin("D", 30, 0, 40, 0, 2), satin("E", 30, 5, 40, 5, 2)].map((o) => ({ ...o, thread: "k1" }));
const redrawn: StitchDocument = { ...out, objects: fresh };
check(recordA(redrawn) === undefined && !designOptimized(redrawn) && c(redrawn) === '{"ok":false,"why":"not-optimized"}' && deoptimizeDesign(redrawn) === redrawn && !editedSince(redrawn), `d.8 drawn again after «cancella tutto»: ${c(redrawn)}`);
const emptied: StitchDocument = { ...out, objects: [] };
check(!designOptimized(emptied) && c(emptied) === '{"ok":false,"why":"not-optimized"}', `d.9 emptied: ${c(emptied)}`);

const again = stradaAAnswer(eng, { doc: redrawn, params: P }), first = stradaAAnswer(eng, { doc: { ...doc, objects: fresh }, params: P });
const rec2 = recordA(again.doc);
check(
  JSON.stringify(again.doc.objects) === JSON.stringify(first.doc.objects) && JSON.stringify(again.report.verdict) === JSON.stringify(first.report.verdict) && optimizationsOf(again.doc).length === 1 && rec2?.id === "r-1" && JSON.stringify(rec2?.before?.objects) === JSON.stringify(fresh),
  `d.10 the new design as one never optimized (verdict ${JSON.stringify(again.report.verdict)}, ${again.doc.objects.map((o) => o.id).join()} / ${first.doc.objects.map((o) => o.id).join()})`,
);

const ofA = (o: { id: string; visitOf?: string }) => o.id === "A" || (o as { visitOf?: string }).visitOf === "A";
const withoutA: StitchDocument = { ...out, objects: out.objects.filter((o) => !ofA(o)) };
const backNoA = deoptimizeDesign(withoutA);
check(
  out.objects.some(ofA) && c(withoutA) === '{"ok":true,"kind":"whole"}' && JSON.stringify(backNoA.objects) === JSON.stringify(doc.objects.filter((o) => o.id !== "A")) && optimizationsOf(backNoA).length === 0,
  `d.11 A deleted: De-ottimizza without A (${backNoA.objects.map((o) => o.id).join()})`,
);

// a passage of the optimizer left alone (this small design has none of its own: one made as strada A names them)
// (rev 2251: named by the entry, as strada A's entry names every object of its result; the brother's passes, which no
// entry names, are not an optimization)
const passagesOnly: StitchDocument = {
  ...out,
  objects: [{ ...out.objects[0], id: "A-rp1", visitOf: undefined, span: undefined } as StitchDocument["objects"][number]],
  nova: { ...out.nova, optimizations: optimizationsOf(out).map((x) => (x.algorithm === ALGORITHM_A ? { ...x, objectIds: [...x.objectIds, "A-rp1"] } : x)) } as StitchDocument["nova"],
};
const backP = deoptimizeDesign(passagesOnly);
check(
  passagesOnly.objects.length > 0 && recordA(passagesOnly) === undefined && c(passagesOnly) === '{"ok":true,"kind":"columns"}' && backP.objects.length === 0 && optimizationsOf(backP).length === 0,
  `d.12 only passages left: ${c(passagesOnly)} → ${backP.objects.length} objects (${passagesOnly.objects.map((o) => o.id).join()})`,
);

const N1 = { ...satin("N1", 0, 20, 10, 20, 2), thread: "k1" }, N2 = { ...satin("N2", 0, 25, 10, 25, 2), thread: "k1" };
const addedEnd: StitchDocument = { ...out, objects: [...out.objects, N1, N2] };
const addedMid: StitchDocument = { ...out, objects: [out.objects[0], N1, ...out.objects.slice(1), N2] };
const bE = deoptimizeDesign(addedEnd), bM = deoptimizeDesign(addedMid);
const want = JSON.stringify([...doc.objects, N1, N2]);
check(
  JSON.stringify(bE.objects) === want && JSON.stringify(bM.objects) === want && !editedSince(addedEnd) && !editedSince(addedMid) && optimizationsOf(bE).length === 0,
  `d.13 added after: kept after the design before (${bE.objects.map((o) => o.id).join()} / ${bM.objects.map((o) => o.id).join()}), not lost (${editedSince(addedEnd)} ${editedSince(addedMid)})`,
);
const addedNoA: StitchDocument = { ...out, objects: [N2, ...out.objects.filter((o) => !ofA(o)), N1] };
const bNA = deoptimizeDesign(addedNoA);
check(
  JSON.stringify(bNA.objects) === JSON.stringify([...doc.objects.filter((o) => o.id !== "A"), N2, N1]) && editedSince(addedNoA),
  `d.14 added and A deleted: ${bNA.objects.map((o) => o.id).join()} (changed since ${editedSince(addedNoA)})`,
);
const star = { ...satin("S", 0, 0, 9, 0, 2), thread: "k1", stitch: defaultStitch("running"), paths: [{ closed: true, nodes: ([[20, 0], [23, 9], [15, 3], [25, 3], [17, 9]] as Vec2[]).map((p) => ({ p })) }] } as StitchDocument["objects"][number];
const from = (k: number, way: 1 | -1) => ({ ...star, paths: [{ closed: true, nodes: star.paths[0].nodes.map((_, i, all) => all[(((k + way * i) % 5) + 5) % 5]) }] });
const drawn: StitchDocument = { ...out, objects: [...out.objects, star], nova: { ...out.nova, optimizations: optimizationsOf(out).map((x) => ({ ...x, objectIds: [...x.objectIds, "S"], before: { ...x.before!, objects: [...doc.objects, star] } })) } as StitchDocument["nova"] };
const right = translateMat(30, -4);
const offBy = ([k, way]: [number, 1 | -1], m?: Mat) => {
  const objects = [...out.objects, from(k, way)].map((o) => (m ? transformObject(o, m) : o));
  const got = deoptimizeDesign({ ...drawn, objects }).objects, want = [...doc.objects, star].map((o) => (m ? transformObject(o, m) : o));
  return Math.max(...want.flatMap((o, i) => o.paths[0].nodes.map((n, j) => Math.hypot(n.p[0] - got[i].paths[0].nodes[j].p[0], n.p[1] - got[i].paths[0].nodes[j].p[1]))));
};
const offs = ([[0, 1], [2, 1], [3, -1]] as [number, 1 | -1][]).flatMap((w) => [offBy(w), offBy(w, right)]);
check(Math.max(...offs) < 1e-6, `d.15 a closed line sewn from another point or the other way is not a move (${offs.map((x) => x.toFixed(3)).join(" ")} mm)`);

const visit = (id: string, n: number) => ({ ...doc.objects.find((o) => o.id === id)!, id: `${id}-v${n}`, visitOf: id, span: { from: [0, 0], to: [10, 0] } }) as unknown as StitchDocument["objects"][number];
const made = { ...doc, objects: [visit("A", 1), visit("B", 2), visit("C", 3)] };
const remade: StitchDocument = { ...made, objects: [visit("B", 1), visit("A", 1), visit("C", 2)], nova: { schemaVersion: 1, optimizations: [{ id: "r-1", level: "design", algorithm: ALGORITHM_A, params: {}, status: "optimized", objectIds: ["B-v1", "A-v1", "C-v2"], before: { objects: made.objects } }] } as unknown as StitchDocument["nova"] };
const names = (d: StitchDocument) => d.objects.map((o) => o.id).join();
const movedGroup = deoptimizeDesign({ ...remade, objects: remade.objects.map((o) => transformObject(o, right)) });
check(
  JSON.stringify(deoptimizeDesign(remade).objects) === JSON.stringify(made.objects) && names(movedGroup) === names(made) && Math.abs(movedGroup.objects[0].paths[0].nodes[0].p[0] - made.objects[0].paths[0].nodes[0].p[0] - 30) < 1e-6
    && names(deoptimizeDesign({ ...remade, objects: remade.objects.filter((o) => o.id !== "B-v1") })) === "A-v1,C-v3",
  `d.16 a group's visits back: ${names(deoptimizeDesign(remade))}, moved ${names(movedGroup)}`,
);
done("deoptimize");
