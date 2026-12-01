// The thread weight belongs to the thread, not to the design (module 0, build 2,
// decision of 30/11): in one design white 40, red 40 and red 60 live together;
// red 40 and red 60 are two threads (two cones, two needles). The design's
// weight (options.threadWeight) is only the weight new threads start with.
// The engine already reads it per thread (assemble.rs); these are the
// interface's rules.

import type { DesignObject, StitchDocument, Thread, ThreadWeight } from "../../types";
import { defaultDesignOptions, uid } from "../../lib/geometry";
import { setObjectsThread } from "../../lib/textSettle";
import { threadWeightInfo } from "../../lib/materials";
import { t } from "../i18n/filum";

/** The weight new threads start with (the design's; No. 40 when none). */
export const newThreadWeight = (doc: StitchDocument): ThreadWeight => (doc.options?.threadWeight ?? 40) as ThreadWeight;

/** A thread's weight: its own, else the design's. */
export const weightOfThread = (doc: StitchDocument, th: Thread | undefined): ThreadWeight => (th?.weight ?? newThreadWeight(doc)) as ThreadWeight;

/** The weight of an object's thread (the design's when the thread is gone). */
export const weightOfObject = (doc: StitchDocument, o: Pick<DesignObject, "thread">): ThreadWeight =>
  weightOfThread(doc, doc.threads.find((x) => x.id === o.thread));

/** The weights of the threads the objects use, from the finest (75) to the heaviest (12). */
export function usedWeights(doc: StitchDocument): ThreadWeight[] {
  const used = new Set(doc.objects.map((o) => o.thread));
  const ws = new Set(doc.threads.filter((th) => used.has(th.id)).map((th) => weightOfThread(doc, th)));
  return [...ws].sort((a, b) => b - a);
}

/** Objects that move together with `ids` when their thread changes (the letters of the same lettering colour). */
function moving(doc: StitchDocument, ids: string[]): Set<string> {
  const probe = setObjectsThread(doc.objects, ids, "\u0000probe");
  return new Set(probe.filter((o) => o.thread === "\u0000probe").map((o) => o.id));
}

/**
 * The selected objects get the weight `w`. A thread used only by them changes;
 * a thread shared with other objects stays as it is for those, and the
 * selection gets a new thread like it (colour, brand, code) with the new weight
 * (one already in the design with that weight is used instead of a copy).
 */
export function setObjectsWeight(doc: StitchDocument, ids: string[], w: ThreadWeight): StitchDocument {
  const sel = moving(doc, ids);
  let threads = doc.threads.slice();
  let objects = doc.objects;
  let changed = false;
  for (const thId of new Set(doc.objects.filter((o) => sel.has(o.id)).map((o) => o.thread))) {
    const th = threads.find((x) => x.id === thId);
    if (!th || weightOfThread(doc, th) === w) continue;
    const shared = doc.objects.some((o) => o.thread === thId && !sel.has(o.id));
    changed = true;
    if (!shared) {
      threads = threads.map((x) => (x.id === thId ? { ...x, weight: w } : x));
      continue;
    }
    const same = threads.find((x) => x.id !== thId && x.color.toLowerCase() === th.color.toLowerCase() && x.brand === th.brand && x.code === th.code && weightOfThread(doc, x) === w);
    const copy: Thread = same ?? { ...th, id: uid("t"), weight: w };
    if (!same) threads.splice(threads.indexOf(th) + 1, 0, copy);
    const mine = objects.filter((o) => sel.has(o.id) && o.thread === thId).map((o) => o.id);
    objects = setObjectsThread(objects, mine, copy.id);
  }
  return changed ? { ...doc, threads, objects } : doc;
}

/**
 * The weight new threads start with (Material panel). The threads already in
 * the design keep the weight they have: the ones that followed the design's
 * weight get it as their own.
 */
export function setNewThreadWeight(doc: StitchDocument, w: ThreadWeight): StitchDocument {
  const before = newThreadWeight(doc);
  const threads = before === w ? doc.threads : doc.threads.map((th) => (th.weight ? th : { ...th, weight: before }));
  return { ...doc, threads, options: { ...(doc.options ?? defaultDesignOptions()), threadWeight: w } };
}

/** How many other objects use the thread of these objects (they keep it when the weight changes). */
export function othersOnThread(doc: StitchDocument, ids: string[]): number {
  const sel = moving(doc, ids);
  const threads = new Set(doc.objects.filter((o) => sel.has(o.id)).map((o) => o.thread));
  return doc.objects.filter((o) => threads.has(o.thread) && !sel.has(o.id)).length;
}

/** The weight the calibration swatch is sewn with: the selected object's thread, else the new threads'. */
export function calibrationWeight(doc: StitchDocument, selection: string[]): ThreadWeight {
  const o = doc.objects.find((x) => selection.includes(x.id));
  return o ? weightOfObject(doc, o) : newThreadWeight(doc);
}

/** The print sheet's thread and needle rows: every weight the threads use (one weight: as Filum's sheet). */
export function printWeightRows(doc: StitchDocument, fabricNeedle: string): { thread: string; needle: string } {
  const ws = usedWeights(doc);
  const list = ws.length ? ws : [newThreadWeight(doc)];
  const thread = list.map((w) => t("filum.finestre.thread_no", { n: w })).join(" · ");
  if (list.length === 1) {
    const info = threadWeightInfo(list[0]);
    return { thread, needle: fabricNeedle + (info.weight !== 40 ? t("filum.finestre.needle_for_thread", { needle: info.needle }) : "") };
  }
  const extra = list.filter((w) => w !== 40).map((w) => t("filum.pannelli.no_weight_thread_needle", { weight: w, needle: threadWeightInfo(w).needle }));
  return { thread, needle: fabricNeedle + extra.join("") };
}
