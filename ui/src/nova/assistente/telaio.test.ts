// Module p, battery of 07/12: «if the design goes off the hoop, say so and propose to centre or reduce it».
// The tools tell the model, as the export sees it (its only true block): 1 read_design, inside_hoop for each
// object and for the design; 2 transform that moves a square off the hoop: its inside_hoop and the design's
// false; 3 a hidden object off the hoop does not count for the design (the export leaves it out); 4 an oval
// hoop: the box inside the hoop's rectangle but a corner out of the ellipse: off; 5 duplicate says it too;
// 6 the 0.5 mm of slack of the export. 2 also checks that transform with move alone is taken: the schema's
// default scale_axis made every move, rotate, mirror and skew refused through the bridge (found here).
// 7 (rev 2356) read_design gives module m's guides (nova.guides), read only: none, then the two of the design.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { ring } from "../satin-tools/fixtures";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { installTools } from "./install";

async function main() {
  setLanguage("it");
  installFilumCommands();
  installTools();
  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const result = (r: WindowReply) => (r.ok ? (r.result as Record<string, any>) : null);
  const S = () => useStore.getState();
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  const sq = (id: string, x: number, y: number, s = 20): DesignObject => ({
    ...blankObject(d0, [ring([[x, y], [x + s, y], [x + s, y + s], [x, y + s]] as Vec2[])], defaultStitch("fill"), id, "t1", id),
    name: id,
  });
  const read = async () => result(await call("read_design"))!;
  const objIn = (r: any, id: string) => r.objects.find((o: any) => o.id === id).inside_hoop;

  // 1
  S().setDoc({ ...d0, objects: [sq("a", 10, 10), sq("b", 50, 50)] }, { history: false });
  let r = await read();
  check(r.inside_hoop === true && objIn(r, "a") === true && objIn(r, "b") === true, "1 read_design: everything on the 100 × 100 hoop");

  // 2 a square moved off the hoop
  const tr = await call("transform", { ids: ["b"], move: [45, 0] });
  let t = result(tr);
  check(t?.objects[0].inside_hoop === false && t?.design_inside_hoop === false, "2 transform off the hoop: the object's and the design's inside_hoop false");
  r = await read();
  check(r.inside_hoop === false && objIn(r, "b") === false && objIn(r, "a") === true, "  read_design says which one");
  t = result(await call("transform", { ids: ["b"], move: [-45, 0] }));
  check(t?.design_inside_hoop === true, "  moved back: true again");

  // 3 hidden
  S().setDoc({ ...d0, objects: [sq("a", 10, 10), { ...sq("h", 150, 10), visible: false }] }, { history: false });
  r = await read();
  check(r.inside_hoop === true && objIn(r, "h") === false, "3 a hidden object off the hoop: off itself, the design still on (the export leaves it out)");

  // 4 oval hoop: the square's corner out of the ellipse
  S().setDoc({ ...d0, hoop: { ...d0.hoop, shape: "oval" }, objects: [sq("c", 2, 2, 15), sq("m", 40, 40)] }, { history: false });
  r = await read();
  check(objIn(r, "c") === false && objIn(r, "m") === true && r.inside_hoop === false, "4 oval hoop: a corner square out of the ellipse is off, the middle one on");

  // 5 duplicate
  S().setDoc({ ...d0, objects: [sq("e", 79, 10)] }, { history: false });
  S().set({ selection: [] });
  const dup = result(await call("duplicate_objects", { ids: ["e"] }));
  const copy = S().doc.objects.find((o) => o.id !== "e")!;
  const cb = copy.paths[0].nodes.map((nd) => nd.p[0]);
  check(typeof dup?.design_inside_hoop === "boolean" && dup!.design_inside_hoop === Math.max(...cb) <= 100.5, `5 duplicate says design_inside_hoop (${dup?.design_inside_hoop}, the copy to x ${Math.max(...cb)})`);

  // 6 the export's slack
  S().setDoc({ ...d0, objects: [sq("s", 80.4, 10)] }, { history: false });
  check((await read()).inside_hoop === true, "6 0.4 mm over: on, as the export (0.5 mm of slack)");
  S().setDoc({ ...d0, objects: [sq("s", 80.6, 10)] }, { history: false });
  check((await read()).inside_hoop === false, "  0.6 mm over: off");
  // 7 the guides
  check(Array.isArray((await read()).guides) && (await read()).guides.length === 0, "7 read_design: no guides, an empty list");
  S().setDoc({ ...S().doc, nova: { ...S().doc.nova, guides: [{ axis: "x", at: 50 }, { axis: "y", at: 12.3456 }] } as never });
  const g = (await read()).guides;
  check(JSON.stringify(g) === '[{"axis":"x","at":50},{"axis":"y","at":12.35}]', `  the design's two guides, in mm (${JSON.stringify(g)})`);

  done("assistente/telaio");
}
void main();
