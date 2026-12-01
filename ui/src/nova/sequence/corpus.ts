// Module b, part 3: designs for the tests of start and end (b.16–b.28). The
// b.27 corpus has no start or end set anywhere: every stitch type of Filum and
// the NOVAstitch ones, sewn one after the other as in a real design, so the
// engine also puts its own automatic starts in.

import { readFileSync } from "node:fs";
import path from "node:path";
import type { DesignObject, FillParams, StitchDocument, StitchParams, SubPath, Vec2 } from "../../types";
import { defaultStitch, fillMethodDefaults } from "../../lib/geometry";
import { emptyDoc } from "../../store";
import { readProject } from "../format/read";

export const poly = (pts: Vec2[], closed: boolean): SubPath => ({ closed, nodes: pts.map((p) => ({ p })) });
export const square = (x: number, y: number, s = 30): SubPath => poly([[x, y], [x + s, y], [x + s, y + s], [x, y + s]], true);
/** Two straight rails from x0 to x1 at height y, `w` mm apart. */
export const rails = (x0: number, x1: number, y: number, w = 6): SubPath[] => [poly([[x0, y], [x1, y]], false), poly([[x0, y + w], [x1, y + w]], false)];

export const obj = (id: string, stitch: StitchParams, paths: SubPath[], extra: Partial<DesignObject> = {}): DesignObject => ({
  id,
  name: id,
  thread: "t1",
  visible: true,
  locked: false,
  paths,
  stitch,
  trimAfter: false,
  stopAfter: false,
  ...extra,
});
export const fill = (method: FillParams["method"], extra: Partial<FillParams> = {}): StitchParams =>
  ({ ...(defaultStitch("fill") as StitchParams & FillParams), ...fillMethodDefaults(method), ...extra }) as StitchParams;
export const satin = (extra: Record<string, unknown> = {}): StitchParams => ({ ...(defaultStitch("satin") as object), ...extra }) as StitchParams;

export const design = (objects: DesignObject[], name = "Prova"): StitchDocument => ({
  ...emptyDoc(),
  name,
  threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }],
  objects,
  hoop: { name: "200 × 200 mm", width: 200, height: 200 },
});

const METHODS: FillParams["method"][] = ["tatami", "contour", "spiral", "radial", "hilbert", "stipple", "meander", "guided", "circular", "flow", "curved", "cross", "tartan"];

/** b.27: designs without start or end, every stitch type (the example Stemma too). */
export function corpus(): { name: string; doc: StitchDocument }[] {
  const out: { name: string; doc: StitchDocument }[] = [];
  // every fill method, each after a running line (so the engine's automatic start is in play)
  for (const m of METHODS) out.push({ name: `fill ${m}`, doc: design([obj("L", defaultStitch("running"), [poly([[5, 5], [60, 5]], false)]), obj("F", fill(m), [square(10, 20)])]) });
  out.push({ name: "fill tatami without underlay", doc: design([obj("L", defaultStitch("running"), [poly([[5, 5], [60, 5]], false)]), obj("F", fill("tatami", { underlay: false, underlayAuto: false }), [square(10, 20)])]) });
  // running: open, closed; satin: plain, two rails sewn after a line, bisatin, foam, layered 3D; appliqué
  out.push({
    name: "lines, satins, appliqué",
    doc: design([
      obj("R1", defaultStitch("running"), [poly([[5, 5], [60, 5]], false)]),
      obj("R2", defaultStitch("running"), [square(70, 5, 20)]),
      obj("S1", satin(), rails(10, 60, 40)),
      obj("S2", satin(), rails(70, 120, 40)),
      obj("S3", satin({ bisatin: true }), rails(10, 60, 60, 8)),
      obj("S4", satin({ foam: { contourPasses: 1, densityFactor: 1.45, caps: true } }), rails(70, 120, 60, 8)),
      obj("S5", { ...(satin() as object), type: "layered3d", layers: 2, underlayZigzagSpacing: 1, shrinkPerLayer: 0.6 } as StitchParams, rails(10, 60, 80, 8)),
      obj("A1", defaultStitch("applique"), [square(70, 80, 25)]),
    ]),
  });
  const stemma = path.resolve(process.cwd(), "../schema/examples/Stemma.filum");
  const st = readProject("Stemma.filum", new TextEncoder().encode(readFileSync(stemma, "utf8"))).doc;
  // without any start or end
  out.push({ name: "Stemma.filum", doc: { ...st, objects: st.objects.map(({ start: _s, end: _e, ...o }) => o) } });
  return out;
}

/** A short fingerprint of a plan: every record's flags, object and position to 0.01 mm. */
export function fingerprint(p: { coords: Float32Array; flags: Uint8Array; objects: Uint32Array }): string {
  let h = 0x811c9dc5;
  const mix = (v: number) => {
    h ^= v & 0xffff;
    h = Math.imul(h, 0x01000193) >>> 0;
    h ^= (v >>> 16) & 0xffff;
    h = Math.imul(h, 0x01000193) >>> 0;
  };
  for (let i = 0; i < p.flags.length; i++) {
    mix(p.flags[i]);
    mix(p.objects[i]);
    mix(Math.round(p.coords[2 * i] * 100));
    mix(Math.round(p.coords[2 * i + 1] * 100));
  }
  return `${p.flags.length}:${h.toString(16)}`;
}

/** b.20: satin on foam, layered 3D and bisatin with S and E in the middle — they keep today's behaviour (choice of the end only). */
export function corpusB20(): { name: string; doc: StitchDocument }[] {
  const se = { start: [30, 64] as Vec2, end: [45, 64] as Vec2 };
  return [
    { name: "satin on foam, S and E in the middle", doc: design([obj("S", satin({ foam: { contourPasses: 1, densityFactor: 1.45, caps: true } }), rails(10, 60, 60, 8), se)]) },
    { name: "layered 3D, S and E in the middle", doc: design([obj("S", { ...(satin() as object), type: "layered3d", layers: 2, underlayZigzagSpacing: 1, shrinkPerLayer: 0.6 } as StitchParams, rails(10, 60, 60, 8), se)]) },
    { name: "bisatin, S and E in the middle", doc: design([obj("S", satin({ bisatin: true }), rails(10, 60, 60, 8), se)]) },
  ];
}
