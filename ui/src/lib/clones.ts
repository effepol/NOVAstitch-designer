// Linked clones (Ink/Stitch / Inkscape clones): an object that follows
// another one — its shape and stitch settings — through its own transform.
// The engine sees ordinary objects: the store re-derives every clone from
// its original after each change. A clone can keep its own fill angle
// (Ink/Stitch's clone `angle`) and be unlinked into a plain copy.
//
// Shared: the SVG importer's <use> clones, the Edit menu and lettering can
// make clones the same way.

import type { DesignObject, StitchDocument } from "../types";
import { applyMat, mulMat, transformObject, translateMat, uid, type Mat } from "./geometry";
import { layerSetOf, plainGroupOf, plainLayerStitch } from "./fillLayers";
import { isFixedMember } from "./layerRows";

export interface CloneLink {
  /** The original's id. */
  of: string;
  /** Original → clone transform, and the rotation it contains (degrees, rotateAbout's sign). */
  m: Mat;
  rot: number;
  /** Own fill angle (Ink/Stitch clone `angle`), instead of the original's turned with the clone. */
  angle?: number;
}

export { mulMat };

// derived shapes, cached per original object (unchanged originals give the same objects)
const cache = new WeakMap<DesignObject, Map<string, Pick<DesignObject, "paths" | "stitch" | "thread" | "span">>>();

function derive(src: DesignObject, link: CloneLink): Pick<DesignObject, "paths" | "stitch" | "thread" | "start" | "end" | "span"> {
  const key = JSON.stringify([link.m, link.rot, link.angle]);
  let m = cache.get(src);
  if (!m) cache.set(src, (m = new Map()));
  const hit = m.get(key);
  if (hit) return hit;
  const t = transformObject({ ...src, clone: undefined }, link.m, link.rot);
  let stitch = t.stitch;
  if (stitch.type === "fill" && link.angle != null) stitch = { ...stitch, angle: link.angle };
  // NOVAstitch («b parte 3»): the clone's start and end follow the original's, transformed
  // NOVAstitch (module q, data, Architect, B112): and the stretch of the column, when the original is a visit
  const out = { paths: t.paths, stitch, thread: src.thread, start: t.start, end: t.end, ...(src.span || src.visitOf ? { span: t.span } : {}) };
  m.set(key, out);
  return out;
}

export function invMat(m: Mat): Mat {
  const det = m[0] * m[3] - m[1] * m[2] || 1e-12;
  const [a, b, c, d] = [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det];
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
}

/** The link after the original and the clone were both transformed by `t` (they keep their relation). */
export function conjugate(link: CloneLink, t: Mat): CloneLink {
  return { ...link, m: mulMat(mulMat(t, link.m), invMat(t)) };
}

/**
 * Every clone made to follow its original again; clones of deleted
 * originals become plain objects. With `prev` (the document before the
 * change): a clone transformed together with its original keeps its place
 * relative to it.
 */
export function syncClones(doc: StitchDocument, prev?: StitchDocument): StitchDocument {
  if (!doc.objects.some((o) => o.clone)) return doc;
  if (prev) {
    const before = new Map(prev.objects.map((o) => [o.id, o]));
    const now = new Map(doc.objects.map((o) => [o.id, o]));
    let fixed = false;
    const objects = doc.objects.map((o) => {
      const was = before.get(o.id);
      const src = o.clone && now.get(o.clone.of);
      if (!o.clone || !was?.clone || !src || src === before.get(o.clone.of)) return o;
      if (was.clone.m.every((v, i) => Math.abs(v - o.clone!.m[i]) < 1e-12)) return o;
      // both changed: the clone was transformed by t (m = t · m_old) together with its original
      const t = mulMat(o.clone.m, invMat(was.clone.m));
      fixed = true;
      return { ...o, clone: { ...o.clone, m: mulMat(o.clone.m, invMat(t)) } };
    });
    if (fixed) doc = { ...doc, objects };
  }
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  let changed = false;
  const resolve = (o: DesignObject, depth = 0): DesignObject => {
    const link = o.clone;
    if (!link) return o;
    const src0 = byId.get(link.of);
    if (!src0 || depth > 8 || src0.id === o.id) {
      changed = true;
      const { clone: _c, ...rest } = o;
      void _c;
      return rest;
    }
    // a clone of a clone follows the resolved one
    const src = src0.clone ? resolve(src0, depth + 1) : src0;
    const d = derive(src, link);
    if (o.paths === d.paths && o.stitch === d.stitch && o.thread === d.thread && o.start === d.start && o.end === d.end && (!("span" in d) || o.span === d.span)) return o;
    changed = true;
    return { ...o, ...d };
  };
  const objects = doc.objects.map((o) => resolve(o));
  return changed ? { ...doc, objects } : doc;
}

/**
 * A linked clone of `o`, shifted by `offset` mm. A clone of a clone follows
 * the same original (its link moved on by the offset).
 * NOVAstitch (module q, data, Architect, B112): `columns`, for clones made together: the visits of
 * one column are visits of one other column, never of the original's; a passage under a line runs on its own path.
 */
export function makeClone(o: DesignObject, offset = 5, columns = new Map<string, string>()): DesignObject {
  const link: CloneLink = o.clone ? { ...o.clone, m: mulMat(translateMat(offset, offset), o.clone.m) } : { of: o.id, m: translateMat(offset, offset), rot: 0 };
  // NOVAstitch («b parte 3»): the start and end moved with the copy
  const shift = translateMat(offset, offset);
  const base: DesignObject = { ...o, id: uid(), name: `${o.name.replace(/ clone( \d+)?$/, "")} clone`, clone: link, start: o.start && applyMat(shift, o.start), end: o.end && applyMat(shift, o.end), text: undefined, group: undefined };
  delete base.along;
  if (o.visitOf) {
    if (!columns.has(o.visitOf)) columns.set(o.visitOf, uid());
    base.visitOf = columns.get(o.visitOf);
  }
  if (!o.clone) return { ...base, ...derive(o, link) };
  // the original isn't at hand: the clone's shape moved on (the store derives it again from the original)
  const t = transformObject({ ...o, clone: undefined }, translateMat(offset, offset));
  return { ...base, paths: t.paths, stitch: t.stitch, start: t.start, end: t.end, ...(t.span ? { span: t.span } : {}) };
}

/**
 * The clone as a plain object (it stops following its original). Its
 * stitch is a plain fill of its own: a clone of a gradient / tartan / blend
 * layer carries the original's layer settings, which would make it one more
 * layer of the original's set. With `doc`, a clone sitting in that set's
 * own group moves to the group around it (without: it leaves the group).
 */
export function unlinkClone(o: DesignObject, doc?: StitchDocument): DesignObject {
  const { clone: _c, ...rest } = o;
  void _c;
  if (!layerSetOf(rest)) return rest;
  const group = doc ? plainGroupOf(doc, rest) : isFixedMember(rest) ? undefined : rest.group;
  return { ...rest, group, name: rest.name.replace(/ · colour \d+/, ""), stitch: plainLayerStitch(rest.stitch) };
}

/** How many clones follow `id`. */
export const clonesOf = (doc: StitchDocument, id: string) => doc.objects.filter((o) => o.clone?.of === id);
