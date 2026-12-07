// Module p, phase 3, look_at_design: the picture the model looks at. The frame (the whole design with a
// 1 mm margin, or a zone), the longest side at most 1024 px or less if asked, the stitches of a zone only,
// the refusals (empty design, no area marked with Indica, a zone empty or outside the hoop, area and
// indicated together, max_px out of range). It changes nothing and makes no Undo step.
// The picture itself comes from a test PictureDeps: the canvas is not in Node (the window's check draws
// the real one).

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import { defaultStitch } from "../../lib/geometry";
import { FLAG, type PlanData, type PlanStats, type StitchDocument } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { blankObject, shapeToolObject } from "../core/filumObjects";
import { setLanguage } from "../core/i18n";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { setIndicated } from "./indica";
import { installTools } from "./install";
import { frameOf, lookAtDesign, MAX_PX, ZONE_PAD, stitchBox, zonePlan, type PictureDeps } from "./tools/preview";
import type { PlanSource } from "./tools/plan";

const near = (a: number, b: number, e = 0.01) => Math.abs(a - b) <= e;

async function main() {
  setLanguage("it");
  installFilumCommands();
  installTools();
  const gate: Gate = { switchOn: () => true, askConsent: async () => true, dragging: () => false };
  let n = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => handleRequest({ id: ++n, tool, args }, gate);
  const refused = (r: WindowReply, code: string, field?: string) => !r.ok && r.code === code && r.reason.length > 0 && (field === undefined || r.field === field);
  const S = () => useStore.getState();

  // a plan: a run from (10,10) to (50,10), a jump, a run from (10,30) to (50,30), a colour change, a run at y 40
  const pts: [number, number, number][] = [];
  for (let x = 10; x <= 50; x += 2) pts.push([x, 10, 0]);
  pts.push([10, 30, FLAG.JUMP]);
  for (let x = 12; x <= 50; x += 2) pts.push([x, 30, 0]);
  pts.push([50, 30, FLAG.COLOR_CHANGE]);
  for (let x = 10; x <= 50; x += 2) pts.push([x, 40, 0]);
  const stats = { stitches: pts.length } as unknown as PlanStats;
  const plan = {
    coords: Float32Array.from(pts.flatMap(([x, y]) => [x, y])),
    flags: Uint8Array.from(pts.map((p) => p[2])),
    objects: new Uint32Array(pts.length),
    threads: [],
    stats,
  } as unknown as PlanData;

  // the stitches' box, the frame
  const sb = stitchBox(plan)!;
  check(sb.x === 10 && sb.y === 10 && sb.w === 40 && sb.h === 30, "stitchBox: the box of the needle points");
  let f = frameOf({ x: 0, y: 0, w: 200, h: 100 }, 1024);
  check(f.width === 1024 && f.height === 512 && near(f.px_per_mm, 5.12), "frameOf: the longest side 1024 px, the proportions kept");
  f = frameOf({ x: 0, y: 0, w: 10, h: 40 }, 256);
  check(f.width === 64 && f.height === 256, "  a tall zone, 256 px asked");

  // a zone: only the stitches near it, a jump where the left-out part was
  const zp = zonePlan(plan, { x: 25, y: 25, w: 10, h: 20 });
  const xs = Array.from({ length: zp.flags.length }, (_, i) => [zp.coords[2 * i], zp.coords[2 * i + 1], zp.flags[i]]);
  const stitched = xs.filter((p) => !(p[2] & FLAG.COMMANDS));
  check(stitched.every((p) => p[0] >= 22 && p[0] <= 38 && p[1] >= 24 && p[1] <= 46), "zonePlan: only the stitches near the zone");
  check(stitched.length > 0 && !xs.some((p) => p[1] === 10 && !(p[2] & FLAG.COLOR_CHANGE)), "  the run outside it is left out");
  check(xs.filter((p) => p[2] & FLAG.COLOR_CHANGE).length === 1, "  the colour change stays (the colours of the blocks)");
  const firstAt40 = xs.findIndex((p) => p[1] === 40 && !(p[2] & FLAG.COLOR_CHANGE));
  check(!!(xs[firstAt40][2] & FLAG.JUMP), "  after a left-out part: a jump, no line across it");
  check(zonePlan(plan, { x: 0, y: 0, w: 100, h: 100 }) === plan, "  a zone around everything: the same plan");

  // the tool
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  S().setDoc(d0, { history: false });
  S().set({ past: [], future: [], selection: [] });
  check(refused(await call("look_at_design"), "empty"), "an empty design: refused");
  const sq = blankObject(d0, [shapeToolObject("rect", { x: 10, y: 10, w: 40, h: 30 }, { kind: "rect", radius: 0, sides: 4, inner: 0.5 }).path], defaultStitch("fill"), "Quadrato", "t1", "a");
  S().setDoc({ ...d0, objects: [sq] }, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const before = JSON.stringify(S().doc);

  const src: PlanSource = { doc: () => S().doc, planOf: (d) => (d === S().doc ? plan : undefined), current: () => ({ plan: null, planning: true, error: null }) };
  const drawn: { plan: PlanData; kind: string; frame: ReturnType<typeof frameOf> }[] = [];
  const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 1, 2, 3]);
  const pic: PictureDeps = {
    async png(p, kind, frame) {
      drawn.push({ plan: p, kind, frame });
      return PNG;
    },
  };
  let r = await lookAtDesign({}, src, pic);
  const img = r.image as { mime_type: string; data: string };
  check(img.mime_type === "image/png" && atob(img.data).charCodeAt(1) === 0x50 && r.bytes === PNG.length, "look_at_design: the PNG in base64");
  check(drawn[0].kind === "realistic" && drawn[0].plan === plan, "  realistic by default, the whole plan");
  const box = r.area_mm as { x: number; y: number; w: number; h: number };
  check(box.x === 9 && box.y === 9 && box.w === 42 && box.h === 32, "  the whole design with a 1 mm margin");
  check(r.width === MAX_PX && r.height === Math.round((32 * MAX_PX) / 42) && near(r.mm_per_px as number, 42 / 1024), "  the longest side 1024 px, mm per pixel");

  r = await lookAtDesign({ kind: "simple", max_px: 300, area: { x: 25, y: 38, w: 10, h: 5 } }, src, pic);
  const ys = Array.from({ length: drawn[1].plan.flags.length }, (_, i) => drawn[1].plan.coords[2 * i + 1]);
  check(drawn[1].kind === "simple" && r.width === 300 && r.height === 150, "  simple, a zone, 300 px asked: the zone's proportions");
  check(!ys.includes(10) && ys.includes(30) && ys.includes(40), `  the stitches within ${ZONE_PAD} mm of the zone (long stitches across its border drawn whole)`);
  setIndicated({ area: { x: 20, y: 20, w: 20, h: 10 } });
  r = await lookAtDesign({ indicated: true }, src, pic);
  check((r.area_mm as { x: number }).x === 20 && r.width === 1024 && r.height === 512, "  the area marked with Indica");

  // refusals through the bridge (before waiting for the engine)
  check(refused(await call("look_at_design", { indicated: true, area: { x: 0, y: 0, w: 5, h: 5 } }), "bad_argument", "indicated"), "area and indicated together: refused");
  setIndicated({ point: [10, 10] });
  check(refused(await call("look_at_design", { indicated: true }), "no_area", "area"), "Indica with a point, not an area: refused");
  setIndicated(null);
  check(refused(await call("look_at_design", { indicated: true }), "no_area", "area"), "Indica with nothing marked: refused");
  check(refused(await call("look_at_design", { area: { x: 10, y: 10, w: 0, h: 5 } }), "bad_argument", "area"), "a zone with no width: refused");
  check(refused(await call("look_at_design", { area: { x: 500, y: 10, w: 10, h: 5 } }), "outside_hoop", "area"), "a zone outside the hoop: refused");
  check(refused(await call("look_at_design", { max_px: 2000 }), "bad_argument", "max_px"), "max_px over 1024: refused by the schema");
  check(refused(await call("look_at_design", { area: "indicated" }), "bad_argument", "area"), "area as a word: refused by the schema");

  const huge: PictureDeps = { png: async () => new Uint8Array(3_000_000) };
  check(await lookAtDesign({}, src, huge).then(() => false, (e) => e.code === "too_big" && e.field === "max_px"), "a picture too big for the connection: refused");

  check(JSON.stringify(S().doc) === before && S().past.length === 0, "nothing changed, no Undo step");
  done("assistente/preview");
}
void main();
