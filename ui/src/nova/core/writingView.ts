// Module q (B69; for module 0's review): what the canvas shows of a lettering being edited (writing.ts): its old
// stitches and outlines hidden, the letters' shapes in its place, in the thread's colour, the selection's box and
// handles on them. Pure: the design and its plan are read, never changed.

import { objectOutline, objectPath, outlineFill, type Mat } from "../../lib/geometry";
import type { DesignObject, PlanData, StitchDocument } from "../../types";
import type { Draft } from "./writing";

const planCache = new WeakMap<PlanData, { key: string; out: PlanData }>();
const EMPTY: ReadonlySet<string> = new Set();
export const writingGroups = (drafts: readonly Draft[]): ReadonlySet<string> => (drafts.length ? new Set(drafts.map((d) => d.group)) : EMPTY);

/** The plan without the stitches of the letterings being edited: the same records, some left out of the drawing. The
 *  same plan while the same letterings are edited, so a key draws no stitch again.
 *  `objects`: the ones the plan was made of (they may not be the design's any more). */
export function planWithoutDrafts(plan: PlanData | null, objects: readonly DesignObject[] | undefined, drafts: readonly Draft[]): PlanData | null {
  if (!plan || !drafts.length || !objects) return plan;
  const groups = writingGroups(drafts);
  const key = [...groups].join();
  const hit = planCache.get(plan);
  if (hit?.key === key) return hit.out;
  const gone = objects.map((o) => !!o.text && groups.has(o.text.group));
  const n = plan.flags.length;
  const hide = plan.hide ? plan.hide.slice() : new Uint8Array(n);
  for (let i = 0; i < n; i++) if (gone[plan.objects[i]]) hide[i] = 1;
  const out = { ...plan, hide };
  planCache.set(plan, { key, out });
  return out;
}

const docCache = new WeakMap<StitchDocument, { drafts: readonly Draft[]; out: StitchDocument }>();
/** The design with the new shapes where the letterings being edited are: for drawing, the handles and the boxes only.
 *  Once a lettering is in the design (settled) its shapes are its objects: moved, undone or recoloured, they follow. */
export function docWithShapes(doc: StitchDocument, drafts: readonly Draft[]): StitchDocument {
  const open = drafts.filter((d) => !d.settled && d.shapes);
  if (!open.length) return doc;
  const hit = docCache.get(doc);
  if (hit?.drafts === drafts) return hit.out;
  const by = new Map(open.map((d) => [d.group, d.shapes!.map((s, i) => ({ ...s, id: `shape:${d.group}:${i}` }))]));
  const put = new Set<string>();
  const objects = doc.objects.flatMap((o) => {
    const g = o.text?.group;
    const shapes = g ? by.get(g) : undefined;
    if (!g || !shapes) return [o];
    if (put.has(g)) return [];
    put.add(g);
    return shapes;
  });
  // a lettering being created: not in the design yet
  for (const [g, shapes] of by) if (!put.has(g)) objects.push(...shapes);
  const out = { ...doc, objects };
  docCache.set(doc, { drafts, out });
  return out;
}

/** The selection on that design: the shapes of a selected lettering, all of them. */
export function selectionWithShapes(doc: StitchDocument, shown: StitchDocument, selection: string[]): string[] {
  if (doc === shown || !selection.length) return selection;
  const picked = new Set(selection);
  const groups = new Set(doc.objects.filter((o) => picked.has(o.id) && o.text).map((o) => o.text!.group));
  return shown.objects.filter((o) => picked.has(o.id) || (!!o.text && groups.has(o.text.group))).map((o) => o.id);
}

/** The letters of the letterings being edited, full, in the thread's colour, no stitches. `live`: a drag going on. */
export function drawShapes(ctx: CanvasRenderingContext2D, shown: StitchDocument, drafts: readonly Draft[], scale: number, live: { ids: string[]; m: Mat } | null): void {
  if (!drafts.length) return;
  const groups = writingGroups(drafts);
  const colors = new Map(shown.threads.map((t) => [t.id, t.color]));
  const moved = new Set(live?.ids);
  for (const o of shown.objects) {
    if (!o.text || !groups.has(o.text.group) || o.visible === false) continue;
    const full = o.stitch.type === "satin" ? objectOutline(o) : objectPath(o);
    if (!full) continue;
    const color = colors.get(o.thread) ?? "#222";
    ctx.save();
    if (live && moved.has(o.id)) ctx.transform(...live.m);
    if (o.stitch.type === "satin" || o.stitch.type === "fill") {
      ctx.fillStyle = color;
      ctx.fill(full, o.stitch.type === "satin" ? outlineFill(o) : "evenodd");
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.4, 1.4 / scale);
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.stroke(full);
    }
    ctx.restore();
  }
}
