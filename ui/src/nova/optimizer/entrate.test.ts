// Module r, board B216 (rule of the human decision-maker, rev 2813: in a lettering no passage in sight is longer than
// 3 mm, fewer trims or not; in designs nothing changes).
// - en.1 the column after, 2.5 mm away, is begun high up, and the thread goes there slantwise, over 3 mm in sight; the
//   passage from its near side leaves less than 3, with no trim;
// - en.2 a column 4 mm away: no passage is short enough, one trim is put, and nothing else is;
// - en.3 the same objects without letters come out as they are.
// Board B278 (human decision-maker, rev 2969): a piece over the sewing longer than the design allows is cut there alone.
// - en.4 a column left at its far side, the next one near: the thread crosses it, 3 mm: one trim there, the third stays joined;
// - en.5 the next begins on the column: the cut's tie would fall there, nothing is cut (rev 2980);
// - en.6 the join of two visits of the same column, up to 3 mm, is allowed (rev 2368): not cut;
// - en.7 nor is a passage a divided group's rules allow (rev 2222, 2226–2227).

import { check, done } from "../core/testkit";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { emptyDoc } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { planOf } from "../font-creator/fontkit";
import { enteredNear, type EntryTools } from "./entrate";
import { cutPieces, cutStretches, type Sewn } from "./tratti";
import { netSide, neverWorse } from "./maiPeggio";
import { allowedInGroup, groupOfEach } from "./nelVerso";
import { measurePlan } from "./planMeasure";

const K = { id: "k", name: "Nero", color: "#000000", brand: "", code: "" };
const column = (id: string, x: number, y0: number, y1: number, letter: number): DesignObject =>
  ({ id, name: id, thread: "k", visible: true, locked: false, trimAfter: false, stopAfter: false, link: "join", stitch: defaultStitch("satin"),
     text: { group: "g", glyph: id, letter, line: 0, word: 0 }, start: [x + 1.5, y0], end: [x + 3, y1],
     paths: [x, x + 3].map((v) => ({ closed: false, nodes: [{ p: [v, y0] as Vec2 }, { p: [v, y1] as Vec2 }] })) }) as unknown as DesignObject;
const doc = (gap: number, text = true): StitchDocument => ({ ...emptyDoc(), threads: [K],
  objects: [column("a", 0, 0, 6, 0), column("b", 3 + gap, 0, 12, 1)].map((o) => (text ? o : { ...o, text: undefined })) });
const sew = (d: StitchDocument): Sewn => { const plan = planOf(d); return { doc: d, plan, m: measurePlan(d.objects, plan, { overMax: 1, sewThrough: 3, groups: groupOfEach(d) }) }; };
const tools: EntryTools = { sew, limit: 3, fine: (a, b) => a.m.trims <= b.m.trims && a.m.jumps.length <= b.m.jumps.length };
const said = (s: Sewn) => `${s.m.trims} trims, ${s.m.longestSight.toFixed(2)} mm`;

const slant = sew(doc(2.5)), near = enteredNear(slant, tools);
check(slant.m.longestSight > 3 && near.m.longestSight <= 3 && near.m.trims === slant.m.trims && near.doc.objects.length === 3,
  `en.1 entered from its near side (${said(slant)} -> ${said(near)})`);
const far = sew(doc(4)), tried = enteredNear(far, tools), cut = cutStretches(tried, [], sew);
check(tried.m.longestSight > 3 && cut.m.longestSight <= 3 && cut.m.trims === far.m.trims + 1 && cut.doc.objects.filter((o) => o.trimAfter).length === 1 && cut.doc.objects.every((o) => o.ties === "both"),
  `en.2 too far: one trim, both pieces locked at both ends (${said(far)} -> ${said(cut)})`);
const plain = sew(doc(4, false));
check(enteredNear(plain, tools) === plain, "en.3 without letters nothing changes");
const over = (x: Sewn) => x.m.pieces.filter((p) => p.length > 1).length;
const three = (last: Partial<DesignObject>): StitchDocument => ({ ...emptyDoc(), threads: [K], objects: [{ ...column("a", 0, 0, 6, 0), end: [0, 6] as Vec2 }, { ...column("b", 3.5, 0, 6, 1), start: [3.5, 6] as Vec2, end: [6.5, 0] as Vec2, ...last }, { ...column("c", 7, 0, 6, 2), start: [7, 0] as Vec2, end: [10, 6] as Vec2 }] });
const across = sew(three({})), mended = cutPieces(across, 1, sew);
check(over(across) === 1 && over(mended) === 0 && mended.m.trims === across.m.trims + 1 && mended.doc.objects.map((o) => (o.trimAfter ? 1 : 0)).join("") === "100",
  `en.4 the piece over the sewing is cut there alone (${over(across)} -> ${over(mended)}, trims ${across.m.trims} -> ${mended.m.trims})`);
const run = { stitch: defaultStitch("running"), paths: [{ closed: false, nodes: [{ p: [2.2, 5.5] as Vec2 }, { p: [7, 5.5] as Vec2 }] }], start: undefined, end: undefined };
const onIt = sew(three(run)), kept = cutPieces(onIt, 1, sew);
check(over(onIt) > 0 && kept === onIt, `en.5 the next begins on the column: not cut (${over(onIt)} over the sewing)`);
// (0's reading of the change) the pieces the human decision-maker allows are not cut
const joined = three({}), visits: StitchDocument = { ...joined, objects: joined.objects.map((o, i) => (i < 2 ? { ...o, visitOf: "ab" } : o)) as DesignObject[] };
const longest = (x: Sewn) => Math.max(0, ...x.m.pieces.map((p) => p.length));
/** The first column `w` mm wide and the second beside it: the thread between them is one stitch. */
const nearer = (d: StitchDocument, w: number): StitchDocument => ({ ...d, objects: d.objects.map((o, i) => (i === 2 ? o : { ...o, ...(i ? { start: [w + 0.1, 6] as Vec2 } : {}), paths: (i ? [w + 0.1, 6.5] : [0, w]).map((v) => ({ closed: false, nodes: [{ p: [v, 0] as Vec2 }, { p: [v, 6] as Vec2 }] })) })) as DesignObject[] });
const own = sew(nearer(visits, 2.4)), other = sew(nearer(joined, 2.4));
check(longest(own) > 1 && longest(own) <= 3 && cutPieces(own, 1, sew) === own && cutPieces(other, 1, sew).m.trims === other.m.trims + 1,
  `en.6 the join of two visits of a column, ${longest(own).toFixed(2)} mm: not cut (rev 2368); between two columns: cut`);
check(netSide(own.m).pieces === 0 && netSide(other.m).pieces === 1, "en.6 nor does it count against a way in the choice (rev 2992); between two columns it does");
const group = (d: StitchDocument): StitchDocument => ({ ...d, nova: { schemaVersion: 1, splitGroups: [{ id: "G", pieceIds: ["a", "b"], linkIds: [], source: d.objects[0] }] } as unknown as StitchDocument["nova"] });
const inside = sew(group(nearer(joined, 2))), apart = sew(nearer(joined, 2));
check(longest(inside) > 1 && longest(inside) <= 2.5 && cutPieces(inside, 1, sew) === inside && cutPieces(apart, 1, sew).m.trims === apart.m.trims + 1,
  `en.7 in a divided group, ${longest(inside).toFixed(2)} mm: not cut (rev 2222, 2226–2227); the same columns with no group: cut`);
const [inG, noG] = [netSide(inside.m), netSide(apart.m)], way = (deg: number, mm: number) => allowedInGroup([[[0, 0], [mm, 0]]], () => deg);
check(inG.pieces === 0 && noG.pieces === 1, "en.8 in a divided group it does not count against a way (rev 2992); between two columns it does");
check(way(0, 5) === "along" && way(0, 5.1) === null && way(90, 2.5) === "across" && way(90, 2.6) === null, "en.8 along the stitches under it up to 5 mm, across them up to 2.5 (rev 2222, 2227)");
const over1 = { ...inG, acrossOk: 1 }, cut1 = { ...inG, trims: inG.trims + 1 };
check(neverWorse(cut1, over1).keep === "after" && neverWorse(inG, over1).keep === "before", "en.8 across them: better than a trim, worse than the same trims without it (rev 2226–2227)");
done("entrate");
