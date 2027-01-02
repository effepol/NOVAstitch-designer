// Module q (B124, decision of the human decision-maker, rev 2748; for module 0's review): while one writes nothing waits.
// The lettering goes into the design as its font sews it; where its letters meet best (font-creator/recipe/joined.ts) is
// worked out meanwhile, and takes its place when it is ready, in every step of Undo that has it: no step of its own, and
// the same design however fast it was written.
// Whoever takes the design away (Save, Export, Undo, Ottimizza, a command) waits for it (pendingWork.ts); a click does not.

import { inHistory, useStore } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { syncClones } from "../../lib/clones";
import { generateText, type TextSpec } from "../../lib/text";
import { carryOver, settleTexts } from "../../lib/textSettle";
import { awake } from "./trimOver";
import { lettersNotJoined } from "./textPasses";

const running = new Map<string, Promise<void>>();
let swapping = false;
/** Its own change of the design and its steps is going in: not an Undo (lib/textOps.ts applyEdit, B237). */
export const meetingSwaps = (): boolean => swapping;
interface Writer {
  /** The lettering is going into the design by the writing itself: it says so with meetLater. */
  busy(group: string): boolean;
  /** What the layout gives the lettering now: else its new starts and ends would pass for the person's. */
  laid(group: string, spec: TextSpec, objs: DesignObject[]): void;
}
let writer: Writer | null = null;
/** From lib/textOps.ts. */
export const setWriter = (w: Writer): void => void (writer = w);

export const meeting = (): boolean => running.size > 0;
export async function finishMeetings(): Promise<void> {
  while (running.size) await Promise.all(running.values());
}

const of = (d: StitchDocument, group: string) => d.objects.filter((o) => o.text?.group === group);
const sameList = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);
const specOf = (o: DesignObject): TextSpec => {
  const { letter: _l, glyph: _g, ...spec } = o.text!;
  void _l, void _g;
  return awake({ ...spec, role: undefined, colorIndex: undefined });
};
/** The lettering but for where it is and its name: a copy has the same. */
const sameText = (o: DesignObject) => {
  const { group: _g, anchor: _a, ...rest } = specOf(o);
  void _g, void _a;
  return JSON.stringify(rest);
};

/** The lettering `group`, just put in the design as its font sews it; `made`: as the layout gave it. */
export function meetLater(group: string, made: DesignObject[] | null): void {
  const now = of(useStore.getState().doc, group);
  if (now[0]?.text?.letter === undefined) return;
  // one lettering after the other of the same name: the last one written stays
  const mine: Promise<void> = (running.get(group) ?? Promise.resolve())
    .then(() => meet(now, made))
    .catch((e) => console.warn("nova: where the letters meet could not be worked out; they are sewn as they were", e))
    .finally(() => {
      if (running.get(group) === mine) running.delete(group);
    });
  running.set(group, mine);
}

async function meet(rough: DesignObject[], made: DesignObject[] | null): Promise<void> {
  const group = rough[0].text!.group;
  const has = (d: StitchDocument) => sameList(of(d, group), rough);
  const inUse = () => {
    const s = useStore.getState();
    return [s.doc, ...s.past, ...s.future].some(has);
  };
  // written on meanwhile, with no step of its own: nobody has it any more
  if (!inUse()) return;
  const spec = specOf(rough[0]);
  if (!made) {
    const plain = { ...spec };
    lettersNotJoined.add(plain);
    made = await generateText(plain);
  }
  const objs = await generateText(spec, rough);
  if (!objs.length || JSON.stringify(objs.map(sewn)) === JSON.stringify(made.map(sewn))) return;
  const next = carryOver(rough, made, objs);
  const { selection, doc } = useStore.getState();
  const current = has(doc);
  const wasSelected = current && rough.some((o) => selection.includes(o.id));
  swapping = true;
  inHistory((d) => {
    if (!has(d)) return d;
    const at = d.objects.findIndex((o) => o.text?.group === group);
    const rest = d.objects.filter((o) => o.text?.group !== group);
    return settleTexts(syncClones({ ...d, objects: [...rest.slice(0, at), ...next, ...rest.slice(at)] }, d), d);
  });
  swapping = false;
  if (current) writer?.laid(group, spec, objs);
  if (wasSelected) useStore.getState().select([...selection.filter((id) => !rough.some((o) => o.id === id)), ...next.map((o) => o.id)]);
}
const sewn = ({ id: _i, name: _n, text: _t, ...o }: DesignObject) => (void _i, void _n, void _t, o);

// moved, recoloured or copied while it is worked out: that one too
useStore.subscribe((s, prev) => {
  if (!running.size || s.doc.objects === prev.doc.objects) return;
  const before = new Map<string, DesignObject[]>();
  for (const o of prev.doc.objects) if (o.text && o.text.letter !== undefined) before.set(o.text.group, [...(before.get(o.text.group) ?? []), o]);
  const rough = new Set([...running.keys()].flatMap((g) => (before.has(g) ? [sameText(before.get(g)![0])] : [])));
  const seen = new Set<string>();
  for (const o of s.doc.objects) {
    const g = o.text?.group;
    if (!g || o.text!.letter === undefined || seen.has(g)) continue;
    seen.add(g);
    if (swapping || o.locked) continue;
    const was = before.get(g);
    if (was ? running.has(g) && !writer?.busy(g) && !sameList(was, of(s.doc, g)) : rough.has(sameText(o))) meetLater(g, null);
  }
});
