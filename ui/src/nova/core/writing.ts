// Module q (B68, B69, decision of the human decision-maker; for module 0's review): while a lettering is edited only the
// shape of its letters is shown. The edit waits outside the design, in a draft: the design, and its plan, stay the ones
// before it, whole, so nothing can ever take a lettering half way. After a pause the lettering is laid out and measured
// (lib/textOps.ts) and goes into the design; the shapes stay until the engine has its stitches.
// Whoever needs the design as written (undo, save, export, Ottimizza, closing) calls finishWriting() first.

import { useSyncExternalStore } from "react";
import { useStore } from "../../store";
import type { DesignObject } from "../../types";
import type { TextSpec } from "../../lib/text";
import { loadFont } from "../../lib/fonts";
import { layoutText } from "../../lib/textLayout";
import { safeSetItem } from "../../lib/storage";

/** No edit for this long: the stitches are computed (ms; decision, B69). */
export const WRITE_PAUSE = 400;
/** The longest wait for a lettering to be ready, before saying it is not (ms; decision, B71). */
export const WRITE_LIMIT = 30000;

export interface Draft {
  group: string;
  /** The lettering as it will be: what the panels show meanwhile. */
  spec: TextSpec;
  /** Its letters, for the shapes only: never in the design. Null: not laid out yet. */
  shapes: DesignObject[] | null;
  /** It is in the design already: only its stitches are missing. */
  settled: boolean;
}

const drafts = new Map<string, Draft>();
const listeners = new Set<() => void>();
let shown: readonly Draft[] = [];
const changed = () => {
  shown = [...drafts.values()];
  for (const f of [...listeners]) f();
};

/** The letterings being edited (the same list until something changes: for useSyncExternalStore). */
export const currentDrafts = (): readonly Draft[] => shown;
export const draftOf = (group: string | null): Draft | null => (group ? (drafts.get(group) ?? null) : null);
export function onDrafts(f: () => void): () => void {
  listeners.add(f);
  return () => void listeners.delete(f);
}

/** An edit: its shapes take the place of the ones before, that stay until the new ones are ready. */
export async function showDraft(group: string, spec: TextSpec): Promise<void> {
  const mine: Draft = { group, spec, shapes: drafts.get(group)?.shapes ?? null, settled: false };
  drafts.set(group, mine);
  changed();
  try {
    const shapes = await layoutText({ ...spec, role: undefined, colorIndex: undefined }, await loadFont(spec.font));
    // a later edit has its own
    if (drafts.get(group) !== mine) return;
    drafts.set(group, { ...mine, shapes });
    changed();
  } catch {
    // the font does not load: the layout says it, at the pause
  }
}

/** The lettering is in the design: the shapes wait for its stitches. */
export function settleDraft(group: string): void {
  const d = drafts.get(group);
  if (!d) return;
  drafts.set(group, { ...d, settled: true });
  changed();
}

export function dropDraft(group: string): void {
  if (drafts.delete(group)) changed();
}

/** The engine's plan of the design as it is now is here (or can't be): the stitches take the shapes' place. */
export function stitchesReady(): void {
  let any = false;
  for (const [g, d] of drafts) if (d.settled) any = drafts.delete(g) || any;
  if (any) changed();
}

/** The text field is empty: the lettering is not shown. */
export function blankDraft(group: string, spec: TextSpec): void {
  drafts.set(group, { group, spec, shapes: [], settled: false });
  changed();
}

/** The autosave's part: the edits not in the design yet. */
export const WRITING_KEY = "filum.autosave.writing";
export function writeWriting(): void {
  const left = shown.filter((d) => !d.settled && d.shapes?.length !== 0).map(({ group, spec }) => ({ group, spec: { ...spec, role: undefined, colorIndex: undefined, letter: undefined } }));
  if (left.length) safeSetItem(WRITING_KEY, JSON.stringify(left));
  else localStorage.removeItem(WRITING_KEY);
}
export function readWriting(): { group: string; spec: TextSpec }[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(WRITING_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((d) => typeof d?.group === "string" && typeof d.spec?.content === "string" && typeof d.spec.font === "string" && Number.isFinite(d.spec.size)) : [];
  } catch {
    return [];
  }
}

/** The letterings being edited, for a component. */
export const useDrafts = (): readonly Draft[] => useSyncExternalStore(onDrafts, currentDrafts, currentDrafts);

/** The stitches are being counted: by the engine, or because a lettering is being edited (statistics and colours show it). */
export function useCounting(): boolean {
  const drafts = useDrafts();
  return useStore((s) => s.planning) || drafts.length > 0;
}
