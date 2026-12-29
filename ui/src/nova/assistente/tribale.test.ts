// Module p, battery of 07/12: «Dividi e dirigi» on the the human decision-maker's tribal shape (satin-tools/tribal.json)
// off the hoop, through the window's side of the bridge as the model calls it. 1 his 15 cuts and his
// directions that count (76 of 84: more than the old limit of 50), the shape off the hoop, start and end on
// it (off the hoop too): taken, the group made, inside_hoop false in the answer; 2 the group's ends changed
// off the hoop: taken; 3 the same shape inside the hoop: a start off the hoop is still refused, the design as
// it was; the group made there says inside_hoop true; 4 more than 150 directions: refused; 5 all his 84
// directions: the 10th goes out of its piece, refused with its number and «ask the user» (rule, 10/12).

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import type { StitchDocument, SubPath, Vec2 } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { registerSatinToolCommands } from "../satin-tools/commands";
import { lineStatus, type Line } from "../satin-tools/split";
import tribal from "../satin-tools/tribal.json";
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
  const S = () => useStore.getState();
  const json = () => JSON.stringify(S().doc);

  const T = tribal as unknown as { paths: SubPath[]; sua: { cuts: Line[]; directions: Line[] } };
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Nero", color: "#000000", brand: "", code: "" }] } as StitchDocument;
  const place = (dx: number) => {
    const sh = (p: Vec2): Vec2 => [p[0] + dx, p[1]];
    const paths = T.paths.map((sp) => ({ ...sp, nodes: sp.nodes.map((nd) => ({ p: sh(nd.p), ...(nd.i ? { i: sh(nd.i) } : {}), ...(nd.o ? { o: sh(nd.o) } : {}) })) }));
    const o = { ...blankObject(d0, paths, defaultStitch("fill"), "tr", "t1", "tr"), name: "Tribale" };
    S().setDoc({ ...d0, objects: [o] }, { history: false });
    S().set({ past: [], future: [], selection: [] });
    const status = lineStatus(o, { cuts: T.sua.cuts.map((l) => l.map(sh) as Line), directions: T.sua.directions.map((l) => l.map(sh) as Line) });
    return {
      sh,
      cuts: T.sua.cuts.map((l) => l.map(sh) as Line),
      directions: T.sua.directions.map((l) => l.map(sh) as Line).filter((_, i) => status.directions[i]),
    };
  };
  // 1 off the hoop (x from 88.75 to 170.9 mm), start and end on the shape, off the hoop too
  let p = place(80);
  check(S().doc.hoop.width === 100 && S().doc.hoop.height === 100, "the hoop: 100 × 100 mm, the shape from x 88.75 to 170.9");
  check(p.directions.length === 76 && p.directions.length > 50, `1 his directions that count: ${p.directions.length} (over the old 50)`);
  let r = await call("split_and_direct", { id: "tr", cuts: p.cuts, directions: p.directions, start: p.sh([30, 25]), end: p.sh([60, 40]) });
  let res = result(r);
  check(r.ok && res!.columns > 10 && res!.inside_hoop === false && S().past.length === 1, `  taken off the hoop: ${res?.columns ?? JSON.stringify(r)} columns, inside_hoop false, one step`);

  // 2 the group's ends changed, off the hoop
  r = await call("split_and_direct", { group: res?.group, start: p.sh([60, 40]), end: p.sh([30, 25]) });
  check(r.ok && result(r)!.inside_hoop === false && S().past.length === 2, `2 the group's ends moved off the hoop: taken (${r.ok ? "ok" : JSON.stringify(r)})`);

  // 3 inside the hoop: a start off the hoop is a slip, refused
  p = place(0);
  const before = json();
  r = await call("split_and_direct", { id: "tr", cuts: p.cuts, start: [120, 25] });
  check(!r.ok && r.code === "outside_hoop" && r.field === "start" && json() === before, "3 the shape inside the hoop, start off it: refused, the design as it was");
  r = await call("split_and_direct", { id: "tr", cuts: p.cuts, directions: p.directions, start: [30, 25] });
  check(result(r)?.inside_hoop === true, "  the group made inside: inside_hoop true");

  // 5 his whole drawing: direction 10 goes out of its piece; refused with its number, the user asked
  p = place(0);
  const all = (tribal as unknown as { sua: { directions: Line[] } }).sua.directions;
  const before5 = json();
  r = await call("split_and_direct", { id: "tr", cuts: p.cuts, directions: all });
  check(!r.ok && r.code === "line_misses" && r.field === "directions.9" && r.reason.includes("La direzione 10") && r.reason.includes("un pezzo solo") && r.reason.includes("chiedigli") && json() === before5, "5 all his 84 directions: the 10th goes out of its piece, refused with its number, ask the user (rule confirmed 10/12)");

  // 4 the new limit
  p = place(0);
  r = await call("split_and_direct", { id: "tr", directions: Array.from({ length: 151 }, () => p.directions[0]) });
  check(!r.ok && r.code === "bad_argument" && r.field === "directions", "4 more than 150 directions: refused");
  done("assistente/tribale");
}
void main();
