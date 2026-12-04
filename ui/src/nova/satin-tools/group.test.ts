// Module m, part 2 — the «Dividi e dirigi» group stays editable: tests m.12,
// m.13, m.15 and m.17 (contract, «m parte 2», Architect's decisions of
// 01/12). The group keeps in nova.splitGroups the shape it was made from, its
// cuts and rungs, start and end, and its stitch settings; every change makes
// its satins again in one undo step; start and end change only the order, the
// ways and the links; «Scollega» leaves plain satins. A piece or a link
// deleted or reshaped by hand unlinks the group; moved all together, the group
// follows (04/12); all pieces gone, it is dropped on saving. Since the rails rule of 02/12 the «A» is cut along its legs' flanks.

import { check, done } from "../core/testkit";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, SplitGroup, StitchDocument, SubPath, Vec2 } from "../../types";
import { runCommand } from "../core/commands";
import { readProject } from "../format/read";
import { nsdText } from "../format/serialize";
import { registerSatinToolCommands } from "./commands";
import { parsePreset } from "../presets/preset";
import { applyPreset } from "../presets/apply";
import { type Line } from "./split";
import { followHandEdits, splitGroupOf, splitGroupState } from "./group";

const s = () => useStore.getState();
const doc = () => s().doc;
const off = registerSatinToolCommands();
const enc = new TextEncoder();

const ring = (pts: Vec2[]): SubPath => ({ closed: true, nodes: pts.map((p) => ({ p })) });
const A: DesignObject = {
  id: "A",
  name: "A",
  thread: "T1",
  visible: true,
  locked: false,
  paths: [
    ring([
      [0, 0],
      [3, 0],
      [3.9, 3],
      [8.1, 3],
      [9, 0],
      [12, 0],
      [7.5, 15],
      [4.5, 15],
    ]),
    ring([
      [4.5, 5],
      [6, 10],
      [7.5, 5],
    ]),
  ],
  stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  trimAfter: false,
  stopAfter: false,
};
const CUT1: Line = [
  [2.1, 7],
  [9.9, 7],
];
// the crossbar cut off along the legs' inner flanks (rails rule of 02/12: a cut
// along a flank is part of the leg's rail, an end of the bar)
const FL: Line = [
  [3.9, 3],
  [4.5, 5],
];
const FR: Line = [
  [8.1, 3],
  [7.5, 5],
];
/** Apex, two legs and the bar: four satins. */
const CUTS: Line[] = [CUT1, FL, FR];
const RUNG: Line = [
  [1.8, 6],
  [4.8, 6],
];
function start(): void {
  const d: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Rosso", color: "#cc0000", brand: "", code: "" }], objects: [A] };
  s().setDoc(d);
}
const groups = (d: StitchDocument = doc()): SplitGroup[] => d.nova?.splitGroups ?? [];
const satins = (d: StitchDocument = doc()) => d.objects.filter((o) => o.stitch.type === "satin");
const shapes = (os: DesignObject[]) => os.map((o) => JSON.stringify(o.paths)).sort();
const near = (p: Vec2 | null, q: Vec2 | null) => !!p && !!q && Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-9;

// --- the group after «Dividi e dirigi» ---------------------------------------------
start();
runCommand("m.split.apply", { id: "A", cuts: CUTS, directions: [RUNG], start: [1.5, 0.5], end: [10.5, 0.5] });
const g = groups()[0];
check(groups().length === 1, "a «Dividi e dirigi» group is recorded in nova.splitGroups");
check(!!g && g.source.id === "A" && JSON.stringify(g.source.paths) === JSON.stringify(A.paths), "it keeps the shape it was made from");
check(!!g && g.cuts.length === 3 && g.rungs.length === 1 && near(g.start, [1.5, 0.5]) && near(g.end, [10.5, 0.5]), "…its cuts, rungs, start and end");
check(!!g && g.pieceIds.length === 4 && g.pieceIds.every((id) => satins().some((o) => o.id === id)), "…its pieces (the four satins)");
check(!!g && g.linkIds.every((id) => doc().objects.some((o) => o.id === id && o.stitch.type === "running")), "…and its links");
check(!!g && satins().every((o) => o.group === g.id) && doc().objects.every((o) => o.group === g.id), "every piece and link is in the group");
check(!!g && g.stitch.width > 0 && !("type" in g.stitch && (g.stitch as { type?: string }).type !== "satin"), "…and its satin settings");
check(!!g && splitGroupOf(doc(), satins()[0].id)?.id === g.id, "a piece leads to its group");

// --- m.12: saved and opened again, still editable -------------------------------------
const text = nsdText(doc());
const back = readProject("Prova.nsd", enc.encode(text)).doc;
const gb = groups(back)[0];
check(!!gb && JSON.stringify(gb) === JSON.stringify(JSON.parse(JSON.stringify(g))), "m.12: the .nsd keeps the group: shape, cuts, rungs, start and end");
check(!/\d\.\d{7,}/.test(JSON.stringify(gb)), "m.12: its numbers have at most 6 decimals");
s().setDoc(back);
const piecesBack = shapes(satins());
runCommand("m.split.edit", { group: gb.id, cuts: [FL, FR], rungs: gb.rungs });
check(satins().length === 2 && groups()[0]?.cuts.length === 2, "m.12: opened again, the group is still edited (one cut taken away: two satins)");
s().undo();
check(JSON.stringify(shapes(satins())) === JSON.stringify(piecesBack), "…and one Annulla brings the pieces back");

// --- m.13: moving a cut makes the pieces again, in one undo step; the other lines stay -----
start();
runCommand("m.split.apply", { id: "A", cuts: CUTS, directions: [RUNG], start: [1.5, 0.5], end: [10.5, 0.5] });
const g13 = groups()[0];
const before13 = shapes(satins());
const past = s().past.length;
const moved: Line = [
  [1.8, 6],
  [10.2, 6],
];
runCommand("m.split.edit", { group: g13.id, cuts: [moved, FL, FR], rungs: g13.rungs });
check(s().past.length === past + 1, "m.13: moving a cut is one undo step");
check(JSON.stringify(shapes(satins())) !== JSON.stringify(before13) && satins().length === 4, "m.13: the pieces are made again");
const g13b = groups()[0];
check(g13b.id === g13.id && JSON.stringify(g13b.cuts.slice(1)) === JSON.stringify([FL, FR]) && JSON.stringify(g13b.rungs) === JSON.stringify(g13.rungs), "m.13: the other lines stay where they were");
check(near(g13b.start, g13.start) && near(g13b.end, g13.end), "m.13: start and end stay too");
check(doc().objects.every((o) => o.group === g13.id) && g13b.pieceIds.every((id) => satins().some((o) => o.id === id)), "m.13: the new pieces are the group's");
s().undo();
check(JSON.stringify(shapes(satins())) === JSON.stringify(before13) && JSON.stringify(groups()[0].cuts[0]) === JSON.stringify(CUT1), "m.13: one Annulla brings the old pieces and the old cut back");

// --- m.15: moving start or end changes order and ways, never cuts and rungs ---------------
start();
runCommand("m.split.apply", { id: "A", cuts: CUTS, directions: [RUNG], start: [1.5, 0.5], end: [10.5, 0.5] });
const g15 = groups()[0];
const order = () => doc().objects.map((o) => (o.stitch.type === "satin" ? `${Math.round(o.paths[0].nodes[0].p[0])}:${(o.stitch as { reverse?: boolean }).reverse}` : "link")).join(" ");
const before15 = { order: order(), pieces: shapes(satins()) };
runCommand("m.split.setEnds", { group: g15.id, start: [6, 14.5], end: [1.5, 0.5] });
const g15b = groups()[0];
check(order() !== before15.order, `m.15: start and end moved: another order or way (${before15.order} → ${order()})`);
check(JSON.stringify(shapes(satins())) === JSON.stringify(before15.pieces), "m.15: the pieces themselves are the same");
check(JSON.stringify(g15b.cuts) === JSON.stringify(g15.cuts) && JSON.stringify(g15b.rungs) === JSON.stringify(g15.rungs), "m.15: cuts and rungs identical before and after");
check(near(g15b.start, [6, 14.5]) && near(g15b.end, [1.5, 0.5]), "m.15: the group keeps its new start and end (in the group, not in the pieces)");
check(satins().every((o) => !o.start && !o.end), "m.15: the pieces' own start and end are not used");

// --- the group's stitch settings --------------------------------------------------------
// changed on the whole group (every piece alike): they become the group's and stay after a change
const wide = doc().objects.map((o) => (o.stitch.type === "satin" ? { ...o, stitch: { ...o.stitch, spacing: 0.33 } } : o));
s().setDoc({ ...doc(), objects: wide });
runCommand("m.split.edit", { group: g15.id, cuts: g15.cuts, rungs: g15.rungs });
check(satins().every((o) => o.stitch.type === "satin" && o.stitch.spacing === 0.33) && groups()[0].stitch.spacing === 0.33, "a setting changed on every piece is the group's: kept when the pieces are made again");
// changed on one piece: lost at the next change (the panel says so beforehand)
const one = doc().objects.map((o, k) => (k === doc().objects.findIndex((x) => x.stitch.type === "satin") ? { ...o, stitch: { ...o.stitch, spacing: 0.5 } as DesignObject["stitch"] } : o));
s().setDoc({ ...doc(), objects: one });
check(splitGroupState(doc(), groups()[0]).pieceEdited, "a setting changed on a single piece is seen (the panel warns that it will be lost)");
runCommand("m.split.edit", { group: g15.id, cuts: g15.cuts, rungs: g15.rungs });
check(satins().every((o) => o.stitch.type === "satin" && o.stitch.spacing === 0.33), "…and lost when the pieces are made again");

// a change of fabric: module e updates every piece (as every object), the group takes it on
{
  start();
  runCommand("m.split.apply", { id: "A", cuts: CUTS, directions: [], start: null, end: null });
  const preset = parsePreset("prova.json", {
    schemaVersion: 1,
    id: "prova",
    rev: 1,
    name: { it: "Prova", en: "Test" },
    base: "cotton",
    elastic: false,
    overlap: { flat: 0.2, cap: 0.4 },
    satin: { pullComp: 0.37 },
    limits: { minSpacingRatio: 0.75 },
    info: { it: "Prova", en: "Test" },
    stabilizer: { type: "tear-away", weight: "medium" },
    topping: "none",
    needlePoint: "normal",
  });
  const r = applyPreset(doc(), preset, null);
  s().setDoc(r.doc);
  check(satins().every((o) => o.stitch.type === "satin" && o.stitch.pullComp === 0.37), "a new fabric preset changes every piece, as every object");
  check(splitGroupState(doc(), groups()[0]).state === "ok" && !splitGroupState(doc(), groups()[0]).pieceEdited, "…the group stays whole, no piece set apart");
  runCommand("m.split.edit", { group: groups()[0].id, cuts: groups()[0].cuts, rungs: [] });
  check(satins().every((o) => o.stitch.type === "satin" && o.stitch.pullComp === 0.37) && groups()[0].stitch.pullComp === 0.37, "…and made again the group keeps the fabric's values");
}

// --- a piece deleted or reshaped by hand: the group unlinks ---------------------------------
start();
runCommand("m.split.apply", { id: "A", cuts: CUTS, directions: [], start: null, end: null });
check(splitGroupState(doc(), groups()[0]).state === "ok", "a group as made is whole");
const gone = { ...doc(), objects: doc().objects.filter((o) => o.id !== groups()[0].pieceIds[0]) };
check(splitGroupState(gone, groups(gone)[0]).state === "broken", "a piece deleted by hand: the group is broken (it will unlink)");
const reshaped = {
  ...doc(),
  objects: doc().objects.map((o) => (o.id === groups()[0].pieceIds[1] ? { ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ p: [n.p[0] + 0.5, n.p[1]] as Vec2 })) })) } : o)),
};
{
  const id = groups()[0].pieceIds[1];
  const hand = followHandEdits({ before: doc(), after: reshaped, removed: [], moved: [id] });
  check(hand.unlinked && groups(hand.doc).length === 0 && JSON.stringify(hand.doc.objects) === JSON.stringify(reshaped.objects), "a piece reshaped by hand: the group unlinks when it happens, the satins stay as they are");
  // moved all together (turned a quarter and shifted): the group follows, its shape and lines with it
  const turn = (p: Vec2): Vec2 => [-p[1] + 20, p[0] + 5];
  const whole = { ...doc(), objects: doc().objects.map((o) => ({ ...o, paths: o.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((n) => ({ ...n, p: turn(n.p) })) })) })) };
  const ids = doc().objects.map((o) => o.id);
  const follow = followHandEdits({ before: doc(), after: whole, removed: [], moved: ids });
  const gf = groups(follow.doc)[0];
  const near6 = (p: Vec2, q: Vec2) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-5;
  check(!follow.unlinked && !!gf && gf.cuts.every((c, k) => near6(c[0], turn(groups()[0].cuts[k][0])) && near6(c[1], turn(groups()[0].cuts[k][1]))), "the whole group moved and turned by hand: it follows, its cuts with it");
  check(!!gf && near6(gf.source.paths[0].nodes[2].p, turn(groups()[0].source.paths[0].nodes[2].p)) && splitGroupState(follow.doc, gf).state === "ok", "…and the shape it was made from: still whole");
}
const recoloured = { ...doc(), objects: doc().objects.map((o) => ({ ...o, thread: "T1" })) };
check(splitGroupState(recoloured, groups(recoloured)[0]).state === "ok", "…while other changes (thread, settings) leave it whole");

// making the group again checks its pieces first (Architect, 01/12 evening): one deleted
// by hand unlinks the group instead, in the same step; it is never made again
start();
runCommand("m.split.apply", { id: "A", cuts: CUTS, directions: [RUNG], start: [1.5, 0.5], end: [10.5, 0.5] });
{
  const gd = groups()[0];
  const without = { ...doc(), objects: doc().objects.filter((o) => o.id !== gd.pieceIds[0]) };
  s().setDoc(without);
  for (const [id, params] of [
    ["m.split.setEnds", { group: gd.id, start: [6, 14.5], end: null }],
    ["m.split.edit", { group: gd.id, cuts: [FL, FR], rungs: [] }],
  ] as const) {
    const pastU = s().past.length;
    runCommand(id, params);
    check(groups().length === 0 && s().past.length === pastU + 1, `${id} on a group with a piece deleted by hand: unlinked instead, in the same step`);
    check(!doc().objects.some((o) => o.id === gd.pieceIds[0]) && JSON.stringify(doc().objects) === JSON.stringify(without.objects), "…the deleted piece is not made again, the rest stays as it was");
    s().undo();
    check(groups().length === 1, "…and one Annulla brings the group back");
  }
}

// --- m.17: «Scollega» -----------------------------------------------------------------
start();
runCommand("m.split.apply", { id: "A", cuts: CUTS, directions: [RUNG], start: null, end: null });
const g17 = groups()[0];
const objs17 = JSON.stringify(doc().objects);
runCommand("m.split.unlink", { group: g17.id });
check(groups().length === 0, "m.17: «Scollega» drops the group's lines (no record left)");
check(JSON.stringify(doc().objects) === objs17, "m.17: the satins (and links) stay exactly as they were: the same stitches");
s().undo();
check(groups().length === 1, "m.17: one Annulla links them again");

// --- saving: a group whose pieces are all gone is dropped ----------------------------------
const empty = { ...doc(), objects: doc().objects.filter((o) => !groups()[0].pieceIds.includes(o.id)) };
const saved = readProject("Vuoto.nsd", enc.encode(nsdText(empty))).doc;
check(groups(saved).length === 0, "all pieces deleted: the group is dropped on saving");
const kept = readProject("Pieno.nsd", enc.encode(nsdText(doc()))).doc;
check(groups(kept).length === 1, "…a group with its pieces is kept");

off();
done("module m — editable group");
