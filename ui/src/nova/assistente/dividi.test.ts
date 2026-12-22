// Module p, phase 3, split_and_direct (module m's «Dividi e dirigi» from the chat), through the window's
// side of the bridge as the model calls it: an «L» cut into two satin columns, a direction, start and end
// from a point and from Indica, a cut drawn with Indica's drag (the line pressed → let go), the group's
// lines, ends and overlap changed and the group unlinked, one Undo step each; an «L» with a running stitch
// split as if it had the fill (module m's asFill). A «t» with no cut is refused
// with the cut module m suggests; a line that misses the shape, a locked shape, two changes at once:
// refused, the design as it was. Undo all the way gives the design back.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { toolPointer } from "../core/registry";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { ring, T_CUTS, T_OUT } from "../satin-tools/fixtures";
import "../satin-tools/texts";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { getIndicated, INDICA_TOOL, installIndica, setIndicated } from "./indica";
import { installTools } from "./install";

async function main() {
  setLanguage("it");
  installFilumCommands();
  registerSatinToolCommands();
  installTools();
  installIndica();
  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);
  const S = () => useStore.getState();
  const json = () => JSON.stringify(S().doc);

  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const shape = (id: string, pts: Vec2[]): DesignObject => ({ ...blankObject(d0, [ring(pts)], defaultStitch("fill"), id, "t1", id), name: id });
  // an «L»: the stem 4 × 30 mm, the foot 20 × 4 mm
  const L: Vec2[] = [[10, 10], [14, 10], [14, 36], [30, 36], [30, 40], [10, 40]];
  const tee = shape("t", T_OUT.map(([x, y]) => [60 + x * 2, 20 + y * 2] as Vec2));
  const open: DesignObject = { ...shape("open", [[100, 10], [120, 10], [120, 30]]), paths: [{ closed: false, nodes: ([[100, 10], [120, 10], [120, 30]] as Vec2[]).map((p) => ({ p })) }], stitch: defaultStitch("running") };
  const runL: DesignObject = { ...shape("runL", L.map(([x, y]) => [x + 100, y + 40] as Vec2)), stitch: defaultStitch("running") };
  S().setDoc({ ...d0, objects: [shape("L", L), shape("L2", L.map(([x, y]) => [x + 30, y + 60] as Vec2)), tee, open, runL] }, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const first = json();

  // the «L» with one cut across the stem where the foot begins, a direction in the foot
  const cut: [Vec2, Vec2] = [[9, 36], [15, 36]];
  const dir: [Vec2, Vec2] = [[20, 37], [20, 39]];
  let r = await call("split_and_direct", { id: "L", cuts: [cut], directions: [dir] });
  let res = result(r)!;
  check(r.ok && res.columns === 2 && S().past.length === 1, `an «L» with one cut: two satin columns, one Undo step (${r.ok ? res.columns : JSON.stringify(r)})`);
  check(res.automatic_direction?.length === 1 && res.directions.length === 1 && res.cuts.length === 1, "  the column with the direction line keeps it, the other gets the automatic one");
  check(S().selection.length === 2 && res.pieces.every((p: { id: string }) => S().doc.objects.find((o) => o.id === p.id)?.stitch.type === "satin"), "  two satins, selected");
  const g = res.group as string;
  const seen = result(await call("read_design"))!.split_groups;
  check(seen.length === 1 && seen[0].group === g && seen[0].from === "L" && seen[0].edited_by_hand === false, "read_design: the group with its lines");

  // start and end: a point, then Indica's click
  r = await call("split_and_direct", { group: g, start: [12, 11] });
  check(r.ok && result(r)!.start.join() === "12,11" && S().past.length === 2, "start from a point: one Undo step");
  setIndicated(null);
  check(refused(await call("split_and_direct", { group: g, indicated: "end" }), "no_point", "indicated"), "end from Indica with nothing marked: refused");
  toolPointer(INDICA_TOOL, { kind: "down", p: [29, 38], button: 0, shift: false, alt: false, ctrl: false, scale: 4 });
  toolPointer(INDICA_TOOL, { kind: "up", p: [29, 38], button: 0, shift: false, alt: false, ctrl: false, scale: 4 });
  r = await call("split_and_direct", { group: g, indicated: "end" });
  check(r.ok && result(r)!.end.join() === "29,38" && S().past.length === 3, "end from Indica's click: one Undo step");

  // the overlap; two changes at once refused
  r = await call("split_and_direct", { group: g, overlap: 0.6 });
  check(r.ok && result(r)!.overlap_mm === 0.6 && S().past.length === 4, "the overlap: one Undo step");
  check(refused(await call("split_and_direct", { group: g, overlap: 0.4, start: [12, 12] }), "bad_argument", "group"), "two changes at once: refused");
  check(refused(await call("split_and_direct", { group: g }), "bad_argument", "group"), "nothing to change: refused");
  check(refused(await call("split_and_direct", { id: "L2", group: g }), "bad_argument", "id"), "id and group together: refused");

  // a cut drawn with Indica's drag on the second «L»
  toolPointer(INDICA_TOOL, { kind: "down", p: [39, 96], button: 0, shift: false, alt: false, ctrl: false, scale: 4 });
  toolPointer(INDICA_TOOL, { kind: "move", p: [42, 96], button: 0, shift: false, alt: false, ctrl: false, scale: 4 });
  toolPointer(INDICA_TOOL, { kind: "up", p: [45, 96], button: 0, shift: false, alt: false, ctrl: false, scale: 4 });
  const ind = getIndicated() as { area: unknown; line: [Vec2, Vec2] };
  check(!!ind && JSON.stringify(ind.line) === "[[39,96],[45,96]]" && !!ind.area, "Indica's drag: the area and the line, pressed → let go");
  r = await call("split_and_direct", { id: "L2", indicated: "cut" });
  res = result(r)!;
  check(r.ok && res.columns === 2 && JSON.stringify(res.cuts) === "[[[39,96],[45,96]]]" && S().past.length === 5, "the cut from Indica's line: two columns, one Undo step");
  const g2 = res.group as string;

  // the group's lines: a direction added (the cut kept)
  r = await call("split_and_direct", { group: g2, directions: [[[50, 97], [50, 99]]] });
  check(r.ok && result(r)!.directions.length === 1 && result(r)!.cuts.length === 1 && S().past.length === 6, "the group's lines: a direction added, the cut kept, one Undo step");

  // refusals: nothing changes
  const b2 = json();
  r = await call("split_and_direct", { id: "t" });
  check(refused(r, "not_a_column", "cuts") && !r.ok && /\[\[[-\d.]+, [-\d.]+\], \[[-\d.]+, [-\d.]+\]\]/.test(r.reason), "a «t» with no cut: refused, with the cut to add");
  check(refused(await call("split_and_direct", { id: "t", cuts: [[[0, 0], [5, 0]]] }), "line_misses", "cuts.0"), "a cut that misses the shape: refused");
  check(refused(await call("split_and_direct", { id: "open" }), "not_closed", "id"), "an open path: refused");
  S().setDoc({ ...S().doc, objects: S().doc.objects.map((o) => (o.id === "t" ? { ...o, locked: true } : o)) }, { history: false });
  check(refused(await call("split_and_direct", { id: "t", cuts: T_CUTS.map(([a, b]) => [[60 + a[0] * 2, 20 + a[1] * 2], [60 + b[0] * 2, 20 + b[1] * 2]]) }), "locked", "id"), "a locked shape: refused");
  S().setDoc(JSON.parse(b2), { history: false });
  check(json() === b2 && S().past.length === 6, "  after the refusals the design as it was, no step");

  // the «t» with module m's cuts: columns
  r = await call("split_and_direct", { id: "t", cuts: T_CUTS.map(([a, b]) => [[60 + a[0] * 2, 20 + a[1] * 2], [60 + b[0] * 2, 20 + b[1] * 2]]) });
  check(r.ok && result(r)!.columns >= 3 && S().past.length === 7, `the «t» with its cuts: columns (${r.ok ? result(r)!.columns : JSON.stringify(r)})`);

  // an «L» with a running stitch: split as if it had the fill, one step (module m's asFill)
  r = await call("split_and_direct", { id: "runL", cuts: [[[109, 76], [115, 76]]] });
  check(r.ok && result(r)!.columns === 2 && S().past.length === 8, `an «L» with a running stitch: two columns, one Undo step (${r.ok ? result(r)!.columns : JSON.stringify(r)})`);

  // unlink: the columns stay
  const pieces = (result(await call("read_design"))!.split_groups as { group: string; pieces: { id: string }[] }[]).find((x) => x.group === g)!.pieces.map((p) => p.id);
  r = await call("split_and_direct", { group: g, unlink: true });
  check(r.ok && result(r)!.unlinked === g && S().past.length === 9 && pieces.every((id) => S().doc.objects.some((o) => o.id === id)), "unlink: one Undo step, the columns stay");
  check(!(result(await call("read_design"))!.split_groups as { group: string }[]).some((x) => x.group === g), "  no longer a group");

  for (let i = 0; i < 9; i++) await call("undo");
  check(json() === first && S().past.length === 0, "Undo all the way: the design as it was");
  done("assistente/dividi");
}

void main();
