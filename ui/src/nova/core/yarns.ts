// NOVAstitch (module m, board B150–B156, B174): the thread list's entries that are not a weight number alone.
// A thread of such an entry keeps its weight number (Serafil 200/2: 75, for the needle, the work sheet and the
// programs that do not know the entry) and carries the entry in its `nova.yarn`: its name and the density factor
// it is sewn with (nsd.schema.json, SPEC §6.3, §6.4). The engine reads the factor from the file, not from this
// list: the same design sews the same everywhere, also if this list changes one day.

import type { DesignObject, StitchDocument, Thread, ThreadWeight, Yarn } from "../../types";
import { THREAD_WEIGHTS, threadWeightInfo } from "../../lib/materials";

/** A thread's weight: its own, else the design's (as `weightOfThread`, which imports this file). */
const weightOfThread = (doc: StitchDocument, th: Thread | undefined) => (th?.weight ?? doc.options?.threadWeight ?? 40) as ThreadWeight;

/** An entry of the list with its own values. */
export interface YarnEntry {
  /** The name written in the file (`nova.yarn.id`). */
  id: string;
  /** The name the lists show. */
  label: string;
  /** The weight number the file keeps. */
  weight: ThreadWeight;
  /** Stitch spacing relative to No. 40 (1): the human decision-maker's, sewn and chosen (B174). */
  densityScale: number;
  /** Linear density (g per km), from the label. */
  tex: number;
  needle: string;
  /** Smallest text (mm, cap height). */
  minText: number;
}

/** The entries, each after the weight it sits beside in the lists. */
export const YARNS: YarnEntry[] = [
  // B174 (rev 3042): 7 % denser than No. 75 (0.5 × 0.28 / 0.30), sewn and chosen by the human decision-maker; needle 60 (B177)
  { id: "serafil-200-2", label: "Amann Serafil 200/2", weight: 75, densityScale: 0.467, tex: 10, needle: "60/8", minText: 2.5 },
];

/** A choice of the thread lists: a weight number, or a list entry (`yarn`). */
export interface ThreadChoice {
  /** The weight number ("75") or the entry's name ("serafil-200-2"). */
  key: string;
  weight: ThreadWeight;
  yarn?: Yarn;
  /** The entry's name; none for a weight number. */
  label?: string;
  /** Satin spacing recommended for it (mm). */
  spacing: number;
  needle: string;
  minText: number;
}

const ofWeight = (w: ThreadWeight): ThreadChoice => {
  const i = threadWeightInfo(w);
  return { key: String(i.weight), weight: i.weight, spacing: i.spacing, needle: i.needle, minText: i.minText };
};
const ofYarn = (y: YarnEntry): ThreadChoice => ({
  key: y.id,
  weight: y.weight,
  yarn: { id: y.id, densityScale: y.densityScale },
  label: y.label,
  spacing: Math.round(0.4 * y.densityScale * 10000) / 10000,
  needle: y.needle,
  minText: y.minText,
});

/** The lists' choices: the weights, each entry after its weight (75, Serafil 200/2, 60, 40, 30, 12). */
export const THREAD_CHOICES: ThreadChoice[] = THREAD_WEIGHTS.flatMap((w) => [ofWeight(w.weight), ...YARNS.filter((y) => y.weight === w.weight).map(ofYarn)]);

/** A thread's choice: its entry when it has one (one of another program's: its name, its factor), else its weight. */
export function choiceOfThread(doc: StitchDocument, th: Thread | undefined): ThreadChoice {
  const y = th?.nova?.yarn;
  const w = weightOfThread(doc, th);
  if (!y) return ofWeight(w);
  const known = THREAD_CHOICES.find((c) => c.key === y.id);
  if (known && known.yarn?.densityScale === y.densityScale) return known;
  return { ...ofWeight(w), key: y.id, yarn: y, label: known?.label ?? y.id, spacing: Math.round(0.4 * y.densityScale * 10000) / 10000 };
}

/** The key of a thread's choice. */
export const choiceKey = (doc: StitchDocument, th: Thread | undefined) => choiceOfThread(doc, th).key;

/** The choice of a key of the lists. */
export const choiceOf = (key: string): ThreadChoice | undefined => THREAD_CHOICES.find((c) => c.key === key);

/** A thread made of choice `c`: its weight, and its entry or none (the rest of `nova` stays). */
export function withChoice(th: Thread, c: ThreadChoice): Thread {
  const nova = { ...(th.nova ?? {}) };
  if (c.yarn) nova.yarn = c.yarn;
  else delete nova.yarn;
  const out: Thread = { ...th, weight: c.weight, nova };
  if (!Object.keys(nova).length) delete out.nova;
  return out;
}

/** What the lists show for a choice: «Filo N. 75», or the entry's name. */
export const choiceText = (c: ThreadChoice, weightNo: (n: number) => string) => c.label ?? weightNo(c.weight);

/** NOVAstitch (module m, B176–B178): what a font's thread says of the letters written for it (`nova.sewnFor`): its
 *  weight number, and its list entry when it has a valid one; nothing when the thread has no weight. */
export function sewnForOf(th: Thread | undefined): NonNullable<NonNullable<DesignObject["nova"]>["sewnFor"]> | undefined {
  const w = th?.weight;
  if (typeof w !== "number" || !(w > 0)) return undefined;
  const y = th?.nova?.yarn;
  return { weight: w, ...(validYarn(y) ? { yarn: { id: y.id, densityScale: y.densityScale } } : {}) };
}

/** The factor an object's spacing is sewn with, as the engine does (`sewn_scale_of`): the thread's, over the thread
 *  its values were written for, never above 1. */
export function sewnScaleOf(doc: StitchDocument, o: DesignObject): number {
  const th = doc.threads.find((t) => t.id === o.thread);
  const y = th?.nova?.yarn;
  const chosen = validYarn(y) ? y.densityScale : weightScale(weightOfThread(doc, th));
  const sf = o.nova?.sewnFor;
  if (!sf || typeof sf !== "object") return chosen;
  const font = validYarn(sf.yarn) ? sf.yarn.densityScale : Number.isInteger(sf.weight) && sf.weight > 0 && sf.weight <= 1000 ? weightScale(sf.weight) : null;
  return font ? Math.min(chosen / font, 1) : chosen;
}

const validYarn = (y: Yarn | undefined): y is Yarn => !!y && typeof y.id === "string" && !!y.id && Number.isFinite(y.densityScale) && y.densityScale > 0 && y.densityScale <= 4;

/** A weight number's factor, as the engine's `thread_density_scale`. */
export function weightScale(w: number): number {
  const known: Record<number, number> = { 0: 1, 40: 1, 75: 0.5, 60: 0.875, 30: 1.25, 12: 2 };
  return known[w] ?? Math.min(2, Math.max(0.5, Math.sqrt(40 / w)));
}
