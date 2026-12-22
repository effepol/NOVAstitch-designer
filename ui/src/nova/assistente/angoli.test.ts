// Module p, phase 3, set_corners (module m's «Angoli» buttons from the chat), through the window's side of
// the bridge as the model calls it: an «L» satin column with the four styles, one Undo step each; the style
// it already has and a straight bar (no sharp corner): no step; an object that is no satin and a locked one:
// refused, the design as it was. Then corner by corner (module m's #427): read_design gives each corner's
// number and type, set_corners on one corner, «Rendi modificabile» (free), the number out of range refused.
// Undo all the way gives the design back.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { cornerStyleOf, cornerTypes } from "../satin-tools/corners";
import { ring } from "../satin-tools/fixtures";
import "../satin-tools/texts";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";

async function main() {
  setLanguage("it");
  installFilumCommands();
  registerSatinToolCommands();
  installTools();
  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);
  const S = () => useStore.getState();
  const json = () => JSON.stringify(S().doc);

  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const shape = (id: string, pts: Vec2[]): DesignObject => ({ ...blankObject(d0, [ring(pts)], defaultStitch("fill"), id, "t1", id), name: id });
  const L: Vec2[] = [[10, 10], [14, 10], [14, 36], [30, 36], [30, 40], [10, 40]];
  S().setDoc({ ...d0, objects: [shape("L", L), shape("bar", [[50, 10], [54, 10], [54, 40], [50, 40]]), shape("sq", [[70, 10], [90, 10], [90, 30], [70, 30]])] }, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const first = json();

  // the «L» and the bar as satin columns
  check(result(await call("split_and_direct", { id: "L" }))?.columns === 1, "the «L» made one satin column (split_and_direct, no cut)");
  check(result(await call("set_stitch", { ids: ["bar"], style: "satin" }))?.made === "satin_column", "the bar made a satin column");
  const satinOf = (from: string) => {
    const g = S().doc.nova!.splitGroups!.find((x) => x.source.name === from)!;
    return S().doc.objects.find((o) => g.pieceIds.includes(o.id) && o.stitch.type === "satin")!;
  };
  let steps = S().past.length;

  // the four styles, one step each
  for (const style of ["mitred", "capped", "overlap", "normal"]) {
    const id = satinOf("L").id;
    const r = await call("set_corners", { id, style });
    const res = result(r);
    check(r.ok && res!.corners === 1 && res!.changed === true && S().past.length === steps + 1 && cornerStyleOf(S().doc, satinOf("L").id) === style, `«${style}»: the «L»'s corner, one Undo step (${r.ok ? res!.style : JSON.stringify(r)})`);
    steps = S().past.length;
  }

  // the style it has: no step; a straight bar: no corner, no step
  await call("set_corners", { id: satinOf("L").id, style: "mitred" });
  steps = S().past.length;
  let r = await call("set_corners", { id: satinOf("L").id, style: "mitred" });
  check(r.ok && result(r)!.changed === false && S().past.length === steps, "the style it already has: changed false, no step");
  r = await call("set_corners", { id: satinOf("bar").id, style: "mitred" });
  check(r.ok && result(r)!.corners === 0 && /angoli vivi/.test(result(r)!.note) && S().past.length === steps, "a straight bar: no sharp corner, no step, the answer says so");

  // refusals
  check(refused(await call("set_corners", { id: "sq", style: "mitred" }), "not_satin", "id"), "a fill: refused");

  // a satin along a square's outline: no sharp corner of a satin for module m
  check(result(await call("set_stitch", { ids: ["sq"], style: "satin" }))?.made === "satin_contour", "the square: a satin along its outline");
  steps = S().past.length;
  r = await call("set_corners", { id: "sq", style: "mitred" });
  check(r.ok && result(r)!.corners === 0 && S().past.length === steps, "  no sharp corner for the buttons: no step");
  // a satin along an open path with a 60° turn (no group): mitred makes it a group, in one step
  const v = result(await call("add_shape", { kind: "path", nodes: [[100, 60], [120, 60], [110, 77.3]], closed: false, stitch: "satin" }))!;
  steps = S().past.length;
  r = await call("set_corners", { id: v.id, style: "mitred" });
  const res = result(r);
  check(r.ok && res!.corners === 1 && res!.changed && res!.objects?.length > 0 && !!res!.split_group && S().past.length === steps + 1, `a satin on a path with a sharp turn: mitred, now a group, one Undo step (${r.ok ? res!.corners : JSON.stringify(r)})`);
  steps = S().past.length;
  const before = json();
  check(refused(await call("set_corners", { id: "nessuno", style: "mitred" }), "not_found", "id"), "an object that is not there: refused");
  check(refused(await call("set_corners", { id: satinOf("L").id, style: "round" }), "bad_argument", "style"), "a style that is not there: refused by the schema");
  const lid = satinOf("L").id;
  S().setDoc({ ...S().doc, objects: S().doc.objects.map((o) => (o.id === lid ? { ...o, locked: true } : o)) }, { history: false });
  check(refused(await call("set_corners", { id: lid, style: "capped" }), "locked", "id"), "a locked piece: refused");
  S().setDoc(JSON.parse(before), { history: false });
  check(json() === before && S().past.length === steps, "  after the refusals the design as it was, no step");

  // ---- corner by corner (module m's #427: corner number, each corner's type, «Rendi modificabile») ----
  const z = result(await call("add_shape", { kind: "path", nodes: [[100, 100], [130, 100], [115, 126], [145, 126]], closed: false, stitch: "satin" }))!;
  const types = (id: string) => cornerTypes(S().doc, id).map((c) => c.kind ?? "none");
  const listed = (list: { corner: number; type: string }[]) => list.map((c) => `${c.corner}:${c.type}`).join(" ");
  const asM = (id: string) => types(id).map((k, i) => `${i}:${k}`).join(" ");
  let zo = (result(await call("read_design"))!.objects as any[]).find((o) => o.id === z.id);
  check(zo.corners?.length === 2 && listed(zo.corners) === asM(z.id) && zo.corners.every((c: any) => c.path === 0 && c.node > 0), `read_design: the «Z» satin's two corners with number, node and type, as module m reads them (${zo.corners && listed(zo.corners)})`);
  // one corner: mitred on corner 1 only, one step; the satin becomes a group
  steps = S().past.length;
  r = await call("set_corners", { id: z.id, style: "mitred", corner: 1 });
  let zr = result(r);
  let zid = zr?.split_group?.pieces?.[0]?.id ?? z.id;
  check(r.ok && zr!.changed && zr!.corner === 1 && S().past.length === steps + 1 && types(zid)[1] === "mitred" && types(zid)[0] !== "mitred" && listed(zr!.corner_types) === asM(zid), `corner 1 mitred, corner 0 as it was, one Undo step (${r.ok ? listed(zr!.corner_types) : JSON.stringify(r)})`);
  // the other corner: capped, the first stays mitred
  steps = S().past.length;
  r = await call("set_corners", { id: zid, style: "capped", corner: 0 });
  zr = result(r);
  zid = zr?.split_group?.pieces?.[0]?.id ?? zid;
  check(r.ok && zr!.changed && S().past.length === steps + 1 && types(zid).join() === "capped,mitred" && zr!.style === null, `corner 0 capped, corner 1 still mitred, style null (mixed) (${r.ok ? listed(zr!.corner_types) : JSON.stringify(r)})`);
  const grp = (result(await call("read_design"))!.split_groups as any[]).find((g) => g.pieces.some((p: any) => p.id === zid));
  check(!!grp && listed(grp.corners) === "0:capped 1:mitred" && grp.corners[1].path === 0, "read_design: the group's corners in split_groups");
  // the type it already has on one corner: no step
  steps = S().past.length;
  r = await call("set_corners", { id: zid, style: "mitred", corner: 1 });
  check(r.ok && result(r)!.changed === false && S().past.length === steps, "corner 1 already mitred: changed false, no step");
  // «Rendi modificabile» on corner 0: free, its lines stay as ordinary lines; corner 1 untouched
  const linesBefore = JSON.stringify(S().doc.nova!.splitGroups!.find((g) => g.pieceIds.includes(zid))!.cuts);
  r = await call("set_corners", { id: zid, style: "free", corner: 0 });
  zr = result(r);
  check(r.ok && zr!.changed && S().past.length === steps + 1 && types(zid).join() === "free,mitred" && JSON.stringify(S().doc.nova!.splitGroups!.find((g) => g.pieceIds.includes(zid))!.cuts) === linesBefore, `free on corner 0: «Rendi modificabile», its lines kept, one Undo step (${r.ok ? listed(zr!.corner_types) : JSON.stringify(r)})`);
  // a type with no corner chosen: every corner that is not free
  steps = S().past.length;
  r = await call("set_corners", { id: zid, style: "normal" });
  zr = result(r);
  zid = zr?.split_group?.pieces?.[0]?.id ?? zid;
  check(r.ok && zr!.changed && S().past.length === steps + 1 && types(zid).join() === "free,normal", `normal with no corner: corner 1 normal, the free corner 0 left as it is (${r.ok ? listed(zr!.corner_types) : JSON.stringify(r)})`);
  // free with no corner: every corner; again: nothing to free
  steps = S().past.length;
  r = await call("set_corners", { id: zid, style: "free" });
  check(r.ok && result(r)!.changed && S().past.length === steps + 1 && types(zid).join() === "free,free", "free with no corner: every corner free, one Undo step");
  steps = S().past.length;
  r = await call("set_corners", { id: zid, style: "free" });
  check(r.ok && result(r)!.changed === false && /già tutti/.test(result(r)!.note) && S().past.length === steps, "  free again: nothing to free, no step, the answer says so");
  r = await call("set_corners", { id: zid, style: "mitred" });
  check(r.ok && result(r)!.changed === false && /numero/.test(result(r)!.note) && S().past.length === steps, "  a type with no corner when all are free: no step, the answer says to give the corner's number");
  // refusals on the number
  const zBefore = json();
  r = await call("set_corners", { id: zid, style: "mitred", corner: 2 });
  check(refused(r, "out_of_range", "corner") && /da 0 a 1/.test((r as any).reason) && json() === zBefore, "corner 2 of two: refused (out_of_range, corner), the design as it was");
  check(refused(await call("set_corners", { id: zid, style: "mitred", corner: -1 }), "bad_argument", "corner") && json() === zBefore, "corner −1: refused by the schema");
  // a type on a free corner by its number: taken back
  r = await call("set_corners", { id: zid, style: "overlap", corner: 1 });
  zr = result(r);
  zid = zr?.split_group?.pieces?.[0]?.id ?? zid;
  check(r.ok && zr!.changed && types(zid).join() === "free,overlap" && S().past.length === steps + 1, `a free corner given a type by its number: overlap on corner 1 (${r.ok ? listed(zr!.corner_types) : JSON.stringify(r)})`);

  // ---- a style the corner cannot have (rev 2267: module m's tool skips it and says why) ----
  // module m's «M»: at the V in the middle (corner 1) a mitred cut would leave a piece that is no column
  const m = result(await call("add_shape", { kind: "path", nodes: [[10, 140], [10, 104], [26, 124], [42, 104], [42, 140], [60, 140], [60, 112]], closed: false, stitch: "satin" }))!;
  zo = (result(await call("read_design"))!.objects as any[]).find((o) => o.id === m.id);
  check(zo.corners?.length === 5 && zo.corners.every((c: any) => c.type === "normal"), `a satin with no line: every corner Normale (rev 2270) (${zo.corners && listed(zo.corners)})`);
  steps = S().past.length;
  const mBefore = json();
  r = await call("set_corners", { id: m.id, style: "mitred", corner: 1 });
  const reason = r.ok ? "" : r.reason;
  check(refused(r, "not_a_column", "style") && json() === mBefore && S().past.length === steps, `Mitrale on the V: refused, the design as it was (${r.ok ? "ok" : r.code})`);
  check(/capped \(«A cappuccio»\)/.test(reason) && !/mitred \(«Mitrale»\)/.test(reason) && /Chiedi all'utente/.test(reason), `  the answer says the styles that can go there, not Mitrale (${reason})`);
  r = await call("set_corners", { id: m.id, style: "capped", corner: 1 });
  check(r.ok && result(r)!.changed && listed(result(r)!.corner_types).startsWith("0:normal 1:capped"), `  A cappuccio, as offered: done (${r.ok ? listed(result(r)!.corner_types) : JSON.stringify(r)})`);

  while (S().past.length) await call("undo");
  check(json() === first, "Undo all the way: the design as it was");
  done("assistente/angoli");
}
void main();
