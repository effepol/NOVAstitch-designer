// Module p, rev 2356 point 2: set_start_end as module b's S and E markers on the canvas, through the bridge as the
// model calls it.
//  e.1 an ordinary object: its own S (b.setStart), one Undo step, of "object"
//  e.2 a piece of a «Dividi e dirigi» group: the group's one S (m.split.setEnds), one Undo step, of "group";
//      automatic: the group's S back to automatic
//  e.3 a letter of a lettering (module k's commands there): that letter's E (k.lettering.setEnds), set by hand,
//      one Undo step, of "letter", the point snapped to the letter (k's own, the text pass sews it); automatic:
//      back to the font's
//  e.4 a point off the hoop on an ordinary object: refused, the design as it was
//  Undo all the way: the design as it was

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject } from "../core/filumObjects";
import { registerCommand } from "../core/commands";
import { setLanguage } from "../core/i18n";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { registerSequenceCommands } from "../sequence/commands";
import { letterPins } from "../sequence/letters";
import { letteringDoc } from "../font-creator/letteringFixture";
import { isLetterLink, setLetterEnds, snapToLetter } from "../font-creator/lettering";
import { members } from "../../lib/text";
import { ring } from "../satin-tools/fixtures";
import "../satin-tools/texts";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";

async function main() {
  setLanguage("it");
  installFilumCommands();
  registerSequenceCommands();
  registerSatinToolCommands();
  registerCommand({ id: "k.lettering.setEnds", label: { it: "k", en: "k" }, apply: setLetterEnds });
  installTools();
  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const why = (r: WindowReply) => (r.ok ? JSON.stringify(r.result).slice(0, 220) : `${r.code}: ${r.reason}`);
  const S = () => useStore.getState();
  const json = () => JSON.stringify(S().doc);
  const near = (a: Vec2 | null | undefined, b: Vec2) => !!a && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;

  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const shape = (id: string, pts: Vec2[]): DesignObject => ({ ...blankObject(d0, [ring(pts)], defaultStitch("fill"), id, "t1", id), name: id });
  const L: Vec2[] = [[10, 10], [14, 10], [14, 36], [30, 36], [30, 40], [10, 40]];
  const letters = letteringDoc("ciao", "T").doc.objects;
  S().setDoc({ ...d0, objects: [shape("sq", [[60, 10], [80, 10], [80, 30], [60, 30]]), shape("L", L), ...letters] }, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const first = json();
  let steps = 0;

  // e.1 an ordinary object
  let r = await call("set_start_end", { id: "sq", which: "start", point: [62, 12] });
  check(result(r)?.of === "object" && near(S().doc.objects.find((o) => o.id === "sq")!.start, [62, 12]) && S().past.length === ++steps, `e.1 an ordinary object: its own S, one Undo step (${why(r)})`);

  // e.2 a piece of a group: the group's S
  check(result(await call("split_and_direct", { id: "L" }))?.columns === 1, "the «L» as a «Dividi e dirigi» group");
  steps = S().past.length;
  const g = () => S().doc.nova!.splitGroups!.find((x) => x.source.name === "L")!;
  const piece = g().pieceIds[0];
  r = await call("set_start_end", { id: piece, which: "start", point: [12, 12] });
  check(result(r)?.of === "group" && near(g().start, [12, 12]) && S().past.length === steps + 1, `e.2 a piece of the group: the group's S moved, one Undo step (${why(r)})`);
  r = await call("set_start_end", { id: g().pieceIds[0], which: "start", automatic: true });
  check(result(r)?.of === "group" && !g().start && S().past.length === steps + 2, `    automatic: the group's S back to automatic (${why(r)})`);
  steps = S().past.length;

  // e.3 a letter: its own E, by module k
  const letterObj = S().doc.objects.find((o) => o.text?.group === "T" && o.text?.letter === 1 && !isLetterLink(o))!;
  const pin = (kind: "start" | "end") => letterPins(S().doc, "T").find((p) => p.letter === 1 && p.kind === kind)!;
  const endBefore = pin("end").p;
  // a point between the letter's S and E (module k snaps it to the letter)
  const to: Vec2 = [(pin("start").p[0] + endBefore[0]) / 2, (pin("start").p[1] + endBefore[1]) / 2];
  r = await call("set_start_end", { id: letterObj.id, which: "end", point: to });
  check(result(r)?.of === "letter" && result(r)!.letter === 1 && result(r)!.automatic === false && !pin("end").auto && near(result(r)!.point, snapToLetter(members(S().doc.objects, "T"), 1, to)!) && !near(result(r)!.point, endBefore) && S().past.length === steps + 1, `e.3 a letter: its own E set by hand, where module k put it, one Undo step (${why(r)})`);
  r = await call("set_start_end", { id: letterObj.id, which: "end", automatic: true });
  check(result(r)?.of === "letter" && result(r)!.automatic === true && result(r)!.point === null && pin("end").auto && S().past.length === steps + 2, `    automatic: back to the font's E (${why(r)})`);
  steps = S().past.length;

  // e.4 off the hoop
  const before = json();
  r = await call("set_start_end", { id: "sq", which: "end", point: [-5, 12] });
  check(!r.ok && r.code === "outside_hoop" && json() === before && S().past.length === steps, `e.4 a point off the hoop: refused, the design as it was (${why(r)})`);

  while (S().past.length) await call("undo");
  check(json() === first, "Undo all the way: the design as it was");
  done("assistente/inizioFine");
}
void main();
