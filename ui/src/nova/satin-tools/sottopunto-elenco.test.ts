// The group's contour underlays named in its record (contract rev 2187-2188, standard ac0f14a): making a group
// writes nova.splitGroups[].contourUnderlayIds, all its contour underlays in sewing order (the first: the part holding
// S with its counters, then one for each part standing apart), and contourUnderlayId = the first. During the passage
// each id is in linkIds too: a program that does not know the list (0.7.0-ottimizza.1) makes the group again without
// leaving them behind. groupGraph gives the first as `underlay` and the others as `partUnderlays` with their part;
// splitGroupState counts each once, an id of the list with no object = broken. A file with the old field alone: a
// list of one; with neither: found by its shape, as before.

import { check, done } from "../core/testkit";
import { registerLetterCell } from "../core/registry";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { emptyDoc } from "../../store";
import type { DesignObject, Fabric, SplitGroup, StitchDocument, Vec2 } from "../../types";
import { groupIds, planSplit, type Line } from "./split";
import { followHandEdits, groupGraph, groupPlan, splitGroupState } from "./group";
import { nsdText } from "../format/serialize";
import { readProject } from "../format/read";
import lettere from "./lettere.json";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
type L = { fabric: Fabric; source: DesignObject; cuts: Line[]; rungs: Line[]; laps: Line[] | null; start: Vec2 | null; end: Vec2 | null; stitch: DesignObject["stitch"] };
const FILL = { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"];
const docWith = (fabric: Fabric, o: DesignObject): StitchDocument => ({ ...emptyDoc(), fabric, threads: [{ id: o.thread, name: "Nero", color: "#060606", brand: "", code: "" }], objects: [o] });
const rect = (x: number, y: number, w: number, h: number) => ({ closed: true, nodes: ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as Vec2[]).map((p) => ({ p })) });
const shape = (paths: DesignObject["paths"]): DesignObject => ({ id: "s", name: "s", thread: "T1", visible: true, locked: false, paths, stitch: FILL, trimAfter: false, stopAfter: false });
const rec = (d: StitchDocument): SplitGroup => d.nova!.splitGroups![0];
const withRecord = (d: StitchDocument, change: (g: SplitGroup) => SplitGroup): StitchDocument => ({ ...d, nova: { ...d.nova!, splitGroups: [change(rec(d))] } });

const madeI = (): StitchDocument => {
  const l = (lettere as unknown as Record<string, L>).i;
  return planSplit(docWith(l.fabric, l.source), { id: l.source.id, cuts: l.cuts, directions: l.rungs, laps: l.laps ?? [], start: l.start, end: l.end, stitch: l.stitch as never })!.doc;
};
const madeOf = (paths: DesignObject["paths"]): StitchDocument => {
  const p = planSplit(docWith("cotton", shape(paths)), { id: "s", cuts: [], directions: [] });
  if (!p || p.blocked.length) throw new Error("not made");
  return p.doc;
};

// --- each shape: the list in the record, the old field its first, all of them in linkIds too; groupGraph names them ---
const cases: [string, () => StitchDocument, number][] = [
  ["i", madeI, 2],
  // (a body and its two dots)
  ["ü", () => madeOf([rect(0, 0, 6, 2), rect(0, 4, 2, 2), rect(4, 4, 2, 2)]), 3],
  [":", () => madeOf([rect(0, 0, 2, 2), rect(0, 6, 2, 2)]), 2],
];
for (const [name, make, parts] of cases) {
  const d = make();
  const g = rec(d);
  const ids = g.contourUnderlayIds ?? [];
  const objs = d.objects.filter((o) => o.group === g.id);
  check(ids.length === parts, `${name}: ${parts} contour underlays in the list (${ids.length})`);
  check(g.contourUnderlayId === ids[0] && objs[0].id === ids[0], `${name}: the old field is the first, the group's first object`);
  check(ids.every((id) => g.linkIds.includes(id)), `${name}: during the passage each is in linkIds too`);
  check(ids.every((id) => objs.find((o) => o.id === id)?.stitch.type === "running"), `${name}: each a running stitch of the group`);
  check(new Set(groupIds(g)).size === objs.length, `${name}: the group's objects, each once (${groupIds(g).length} of ${objs.length})`);
  // each part underlay sewn just before the first satin after it, in its own part
  for (const id of ids.slice(1)) {
    const k = objs.findIndex((o) => o.id === id);
    // B127 (rev 2905, the human decision-maker's rule rev 2896): up to «Cucitura dritta fino a» (3 mm here) a jump, beyond it a trim
    check(objs[k - 1]?.link === "jump" || objs[k - 1]?.trimAfter === true, `${name}: ${id} right after a jump or a trim`);
  }
  const gg = groupGraph(d, g.id);
  check(gg?.underlay?.id === ids[0], `${name}: groupGraph: underlay = the first`);
  const pu = gg?.partUnderlays ?? [];
  check(pu.length === parts - 1 && pu.every((u, j) => u.id === ids[j + 1]), `${name}: groupGraph: partUnderlays = the others, in order (${pu.map((u) => u.id).join(",")})`);
  check(pu.every((u) => u.part >= 0 && u.part < gg!.parts.length) && new Set(pu.map((u) => u.part)).size === pu.length, `${name}: each with its part (${pu.map((u) => u.part).join(",")} of ${gg?.parts.length})`);
  // every piece of an underlay's part sewn after it (from a part a jump may go on to another first: the ü)
  for (const u of pu) {
    const k = objs.findIndex((o) => o.id === u.id);
    const at = gg!.parts[u.part].map((id) => objs.findIndex((o) => o.id === id));
    check(at.length > 0 && at.every((i) => i > k), `${name}: ${u.id}: the pieces of its part sewn after it`);
  }
  check(JSON.stringify(gg!.partUnderlays![0].path) === JSON.stringify(objs.find((o) => o.id === ids[1])!.paths[0].nodes.map((n) => n.p)), `${name}: its path as it is`);
  // saved and read again: the same
  const again = readProject("x.nsd", new TextEncoder().encode(nsdText(d))).doc as StitchDocument;
  check(JSON.stringify(rec(again).contourUnderlayIds) === JSON.stringify(ids), `${name}: saved and read again, the list the same`);
  check(splitGroupState(d, g).state === "ok", `${name}: the group whole`);
}

const d = madeI();
const g = rec(d);
const [stem, dot] = g.contourUnderlayIds!;

// --- an id of the list with no object: the group broken ---------------------------------------------------------------
{
  const gone: StitchDocument = { ...d, objects: d.objects.filter((o) => o.id !== dot) };
  check(splitGroupState(gone, rec(gone)).state === "broken", "the dot's underlay deleted: the group broken");
  const offList = withRecord(gone, (x) => ({ ...x, linkIds: x.linkIds.filter((id) => id !== dot) }));
  check(splitGroupState(offList, rec(offList)).state === "broken", "…also when it is in the list only (not in linkIds)");
}

// --- moved all together: the group follows; the underlays count in the move -----------------------------------------
{
  const mv = (o: DesignObject): DesignObject => ({ ...o, paths: o.paths.map((p) => ({ ...p, nodes: p.nodes.map((n) => ({ ...n, p: [n.p[0] + 5, n.p[1]] as Vec2 })) })) });
  const after: StitchDocument = { ...d, objects: d.objects.map((o) => (o.group === g.id ? mv(o) : o)) };
  const f = followHandEdits({ before: d, after, removed: [], moved: after.objects.filter((o) => o.group === g.id).map((o) => o.id) });
  check(!f.unlinked && f.doc.nova!.splitGroups!.length === 1, "moved all together: the group follows");
  const one = followHandEdits({ before: d, after: { ...d, objects: d.objects.map((o) => (o.id === dot ? mv(o) : o)) }, removed: [], moved: [dot] });
  check(one.unlinked, "the dot's underlay moved alone (a change by hand): the group unlinked");
}

// --- a file with the old field alone: a list of one; made again, both written ----------------------------------------
{
  const old = withRecord(d, ({ contourUnderlayIds: _x, ...x }) => (void _x, x));
  const gg = groupGraph(old, g.id);
  check(splitGroupState(old, rec(old)).state === "ok" && gg?.underlay?.id === stem && !gg.partUnderlays, "old field alone: the underlay is the first, no part underlays");
  const again = groupPlan(old, rec(old))!;
  const r = rec(again.doc);
  check(r.contourUnderlayIds?.length === 2 && r.contourUnderlayId === r.contourUnderlayIds[0], "made again: both written");
  // neither field: by its shape, as before
  const none = withRecord(d, ({ contourUnderlayIds: _x, contourUnderlayId: _y, ...x }) => (void _x, void _y, x));
  check(groupGraph(none, g.id)?.underlay?.id === stem, "neither field: the first found by its shape, as before");
}

// --- the list wins over the old field --------------------------------------------------------------------------------
{
  const odd = withRecord(d, (x) => ({ ...x, contourUnderlayId: dot }));
  check(groupGraph(odd, g.id)?.underlay?.id === stem, "an old field unlike the list's first: the list wins");
}

// --- a new file made again by the rules before (0.7.0-ottimizza.1: only pieceIds + linkIds leave): no double -------------
{
  const oldIds = new Set([...g.pieceIds, ...g.linkIds]);
  const left = d.objects.filter((o) => o.group === g.id && !oldIds.has(o.id));
  check(left.length === 0, `the rules before take away every object of the group (left ${left.length})`);
  const again = groupPlan(d, g)!;
  const objs = again.doc.objects.filter((o) => o.group === g.id);
  check(objs.filter((o) => o.name.endsWith("contour underlay")).length === 2 && objs.length === d.objects.filter((o) => o.group === g.id).length, "made again: two underlays, as many objects as before (no double)");
}


// B127 (rev 2905; the human decision-maker's rule, rev 2896): a jump to a part standing apart, up to «Cucitura dritta fino
// a» a jump, beyond it the thread cut; the length as core/trattoScoperto measures it
{
  const jumpIn = (gap: number, limit?: number) => {
    const doc = docWith("cotton", shape([rect(0, 0, 2, 2), rect(0, 2 + gap, 2, 2)]));
    const d = planSplit(limit === undefined ? doc : { ...doc, machine: { ...doc.machine, sewThrough: limit } as never }, { id: "s", cuts: [], directions: [] })!.doc;
    const objs = d.objects.filter((o) => o.group === rec(d).id);
    const k = objs.findIndex((o) => o.link === "jump" || o.trimAfter);
    const a = objs[k], b = objs[k + 1];
    return { link: a?.link ?? null, trim: a?.trimAfter === true, from: a, to: b };
  };
  const far = jumpIn(4);
  check(far.trim && far.link === null, `«:» with its parts 4 mm apart: the thread cut (${JSON.stringify([far.link, far.trim])})`);
  const near = jumpIn(4, 10);
  check(near.link === "jump" && !near.trim, `…with «Cucitura dritta fino a» 10 mm: a jump, not cut (${JSON.stringify([near.link, near.trim])})`);
}

// B127, 0 on #702: in the cell of a letter of the Font Creator (core/registry letterCellOpen) the jump stays a jump at any
// distance: the font is drawn at one size, the lettering trims at its real size. Made, made again (m.split.edit, groupPlan),
// never in the group's record nor in the file; outside the cell the «:» 4 mm apart is still cut.
{
  const doc = docWith("cotton", shape([rect(0, 0, 2, 2), rect(0, 2 + 4, 2, 2)]));
  const links = (d: StitchDocument) => d.objects.filter((o) => o.group === rec(d).id).map((o) => [o.link ?? null, !!o.trimAfter]);
  const trims = (d: StitchDocument) => d.objects.filter((o) => o.trimAfter).length;
  const off = registerLetterCell(() => true);
  const made = planSplit(doc, { id: "s", cuts: [], directions: [] })!.doc;
  const again = groupPlan(made, rec(made), { cuts: [] })!.doc;
  off();
  check(trims(made) === 0 && links(made).some(([l]) => l === "jump"), `the cell of a letter: the «:» 4 mm apart keeps its jump, no trim (${JSON.stringify(links(made))})`);
  check(trims(again) === 0 && links(again).some(([l]) => l === "jump"), `…made again (m.split.edit): still no trim (${JSON.stringify(links(again))})`);
  check(!("keepJumps" in rec(made)) && !nsdText(made).includes("keepJumps"), "…the letter cell is not in the group's record nor in the file");
  const outside = planSplit(doc, { id: "s", cuts: [], directions: [] })!.doc;
  check(trims(outside) > 0, `…outside the cell, the cell gone: cut again (${trims(outside)} trims)`);
  const told = planSplit(doc, { id: "s", cuts: [], directions: [], keepJumps: true })!.doc;
  check(trims(told) === 0, "…the parameter alone (the worker, «novastitch font crea»): no trim");
}

done("sottopunto-elenco");
