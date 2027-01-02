// Module m: the «fratello minore» in the app (rev 2219–2220). A group made again by m (its record replaced: a new
// group, lines, start and end, overlap, corners) is made at once with today's route; then the brother works on it off
// the main thread and its answer takes the group's place in the same undo step, only if the group is still the one it
// worked on and its undo step is still there. Opening a design, undo, «Ottimizza disegno» and «De-ottimizza» start
// nothing: these write the groups' records anew (withGroupRecords) after «mai peggio di oggi» has judged the design, so
// the brother starts nothing on a change these commands commit (0's report, 26/12).

import type { SplitGroup, StitchDocument } from "../../types";
import { useStore } from "../../store";
import { getLanguage } from "../core/i18n";
import { letterCellOpen } from "../core/registry";
import { brotherOn, groupSignature, withGroup } from "./fratello";
import { keepAbsent } from "../../lib/docCheck";
import { carryGroupPreview } from "./group";
import { runningCommand } from "../core/running";

/** The optimizer's commands on the whole design: they write the groups' records anew after judging the design. */
const OPTIMIZER = new Set(["r.optimize.design", "r.deoptimize.design"]);

/** Whether the change being committed is one of these two commands' own: already judged, nothing is made again on it. */
export const optimizerCommits = (): boolean => OPTIMIZER.has(runningCommand()?.id ?? "");

/** The brother on a group alone: the group with its route, or null (today's stays). */
export type BrotherRunner = (doc: StitchDocument, group: string) => Promise<StitchDocument | null>;

/** The runner of the app: one worker, kept, the answers by number. */
export function workerRunner(): BrotherRunner {
  let w: Worker | null = null;
  let next = 0;
  const waiting = new Map<number, { ok: (d: StitchDocument | null) => void; no: (e: Error) => void }>();
  const worker = () => {
    if (w) return w;
    w = new Worker(new URL("./fratello.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<{ n: number; ok: true; doc: StitchDocument | null } | { n: number; ok: false; error: string }>) => {
      const m = e.data, p = waiting.get(m.n);
      waiting.delete(m.n);
      if (p) (m.ok ? p.ok(m.doc) : p.no(new Error(m.error)));
    };
    w.onerror = (e) => {
      for (const p of waiting.values()) p.no(new Error(e.message || "fratello: the worker stopped"));
      waiting.clear();
      w?.terminate();
      w = null;
    };
    return w;
  };
  return (doc, group) =>
    new Promise((ok, no) => {
      const n = ++next;
      waiting.set(n, { ok, no });
      // B194.1: in the Font Creator's letter cell the brother keeps an S or an E on the middle of a testata where it is
      worker().postMessage({ n, doc, group, lang: getLanguage(), font: letterCellOpen() });
    });
}

// NOVAstitch (module m, B123 point 2, rev 2879): one runner for the app, shared with the change of a group's start and
// end (splitRun), which asks the brother before it commits: one number of stitches, the final one
let shared: BrotherRunner | null = null;
export const brotherRunner = (): BrotherRunner => (shared ??= workerRunner());
/** The makings whose brother's answer is already in the design (B123.2): the watch does not ask again. */
const settledSigs = new Set<string>();
export const markBrothered = (sig: string): void => void settledSigs.add(sig);

/** The groups whose record a change replaced (made again by m). */
function remade(before: StitchDocument, after: StitchDocument): SplitGroup[] {
  const old = new Map((before.nova?.splitGroups ?? []).map((g) => [g.id, g]));
  return (after.nova?.splitGroups ?? []).filter((g) => old.get(g.id) !== g && old.get(g.id)?.pieceIds.join() !== g.pieceIds.join());
}

/** Watches the design; returns the function that stops it. Every answer that arrives is returned by `settled`. */
export function brotherWatch(run: BrotherRunner = brotherRunner(), settled?: (p: Promise<void>) => void): () => void {
  // the groups' makings already given to the brother (and its own answers)
  const tried = new Set<string>();
  return useStore.subscribe((s, prev) => {
    if (s.doc === prev.doc || !brotherOn()) return;
    // only a change that is an undo step of its own (a command): not an undo, not a design opened
    if (s.past[s.past.length - 1] !== prev.doc) return;
    // «Ottimizza disegno», «De-ottimizza»: the optimizer's own change, already judged (0's report, 26/12)
    if (optimizerCommits()) return;
    const base = prev.doc, groups = remade(prev.doc, s.doc);
    if (!groups.length) return;
    // a design opened passes here too and then empties the undo list (loadDoc): only a step still there counts
    queueMicrotask(() => {
      const st = useStore.getState();
      if (!st.past.includes(base)) return;
      for (const g of groups) {
        const sig = groupSignature(s.doc, g);
        if (!sig || tried.has(sig) || settledSigs.has(sig)) continue;
        tried.add(sig);
        const alone: StitchDocument = { ...s.doc, objects: s.doc.objects.filter((o) => o.group === g.id), nova: { ...s.doc.nova!, splitGroups: [g] } };
        const done = run(alone, g.id)
          .then((d) => {
            const now = useStore.getState(), cur = now.doc;
            const cg = cur.nova?.splitGroups?.find((x) => x.id === g.id);
            const rec = d?.nova?.splitGroups?.find((x) => x.id === g.id);
            // the group changed meanwhile, its step is gone, or no route at zero: today's stays
            if (!d || !rec || !cg || groupSignature(cur, cg) !== sig || !now.past.includes(base)) return;
            // B14: what the worker sends back has lost the fields absent in the file; they come back by id
            const next = withGroup(cur, rec, keepAbsent(cur, d).objects.filter((o) => o.group === g.id));
            tried.add(groupSignature(next, rec));
            // the group selected (its pieces, its links) stays selected, by its new pieces
            const had = new Set([...cg.pieceIds, ...cg.linkIds]);
            const picked = now.selection.some((id) => had.has(id));
            // B64: the same plan as the making it follows: its preview (start, end, T's) is not worked out again
            const made = next.nova?.splitGroups?.find((x) => x.id === g.id);
            if (made) carryGroupPreview(cur, cg, next, made);
            // the same undo step as the making it follows
            now.setDoc(next, { history: false, keepSelection: true });
            if (picked) {
              const g2 = next.nova?.splitGroups?.find((x) => x.id === g.id);
              if (g2) useStore.getState().select(reselect(now.selection, had, [...g2.pieceIds, ...g2.linkIds].filter((id) => next.objects.some((o) => o.id === id))));
            }
          })
          .catch(() => {
            // the brother failed: today's route stays
          });
        settled?.(done);
      }
    });
  });
}

/**
 * The selection after a group was made again: the group's old ids give way to its new ones, where the first of
 * them was; every other shape stays, in its order (the first clicked still commands, «Operazioni fra forme»).
 */
export function reselect(selection: readonly string[], old: ReadonlySet<string>, now: readonly string[]): string[] {
  const at = selection.findIndex((id) => old.has(id));
  if (at < 0) return [...selection];
  const rest = selection.filter((id) => !old.has(id) && !now.includes(id));
  const before = selection.slice(0, at).filter((id) => !old.has(id) && !now.includes(id)).length;
  return [...rest.slice(0, before), ...now, ...rest.slice(before)];
}
