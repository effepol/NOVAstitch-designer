// Module q: the sample of a variety, sewn by the engine as the design is, on a
// document of its own (module n's sample, with the size, distance and angle the
// person chooses). What is seen is what is sewn; the design is not touched.

import { rectPath } from "../../lib/geometry";
import type { StitchDocument } from "../../types";
import { sampleDoc } from "../varieties/thumbs";
import type { Data } from "../preset-files/types";
import { kindOfData } from "./model";
import type { Sample } from "./params";

export function sampleOf(data: Data, s: Sample): StitchDocument {
  const kind = kindOfData(data);
  const { type: _type, ...patch } = data;
  const doc = sampleDoc(kind === "fill" ? "tatami" : "satin", patch);
  const o = doc.objects[0];
  const [paths, own] =
    kind === "fill"
      ? [[rectPath(0, 0, s.width, s.height)], { angle: s.angle, rowSpacing: s.spacing }]
      : [[{ closed: false, nodes: [{ p: [0, s.height / 2] as [number, number] }, { p: [s.width, s.height / 2] as [number, number] }] }], { width: s.height, spacing: s.spacing }];
  return { ...doc, objects: [{ ...o, paths, stitch: { ...o.stitch, ...own } as typeof o.stitch }] };
}
