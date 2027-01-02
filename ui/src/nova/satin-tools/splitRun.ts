// Module m, B39–B40 (rev 2461–2462): «Dividi e dirigi»'s Enter without the program stopped. The plan is worked out
// once, in a worker (split.worker.ts), on the design as it is at Enter; meanwhile the shape stays as it is and the
// rest of the design is usable. The answer goes on the design as it is then, in one Undo step (m.split.apply), only if
// what the plan replaces (the shape, and anything else it changed) is still as it was at Enter; otherwise it is thrown
// away with a message. A second Enter on another shape goes in line; on the same shape it is refused.
// Save, Export and closing know the work (core/pendingWork): the file goes out at once with the shape whole.

import type { DesignObject, NovaMode, SplitGroup, StitchDocument } from "../../types";
import { useStore } from "../../store";
import { t } from "../core/i18n";
import { runFromPanel } from "../core/commands";
import { beginWork } from "../core/pendingWork";
import { redrawCanvas } from "../core/registry";
import { objectName } from "../../lib/objectName";
import { keepAbsent } from "../../lib/docCheck";
import { addSplitMemory, splitWarnings, type SplitParams, type SplitPlan } from "./split";

import { answerOf, splitContext, type SplitAnswer, type SplitJob, type SplitPatch } from "./splitJob";
import type { GroupChange } from "./group";
import { brotherOn, groupSignature, withGroup } from "./fratello";
import { brotherRunner, markBrothered } from "./fratelloWatch";
import { letterCellOpen } from "../core/registry";
import "./texts";

/** How a job reaches the plan: the worker in the app; at once, on the main thread, where there is none (Node). */
export type SplitTransport = (job: SplitJob) => SplitAnswer | Promise<SplitAnswer>;

/** No worker: today's plan, on the main thread, given back at once (the tests of the tool, the bridge's Node). */
const inline: SplitTransport = (job) => answerOf(job);

/** The app's: one worker, kept, the jobs in the order they come, the answers by number. */
export function workerTransport(): SplitTransport {
  let w: Worker | null = null;
  let next = 0;
  const waiting = new Map<number, { ok: (a: SplitAnswer) => void; no: (e: Error) => void }>();
  const worker = () => {
    if (w) return w;
    w = new Worker(new URL("./split.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<{ n: number; ok: true; answer: SplitAnswer } | { n: number; ok: false; error: string }>) => {
      const m = e.data, p = waiting.get(m.n);
      waiting.delete(m.n);
      if (p) (m.ok ? p.ok(m.answer) : p.no(new Error(m.error)));
    };
    // the worker stopped (out of memory, a file that does not load): every job waiting fails, the next starts a new one
    w.onerror = (e) => {
      e.preventDefault?.();
      for (const p of waiting.values()) p.no(new Error(e.message || t("m.split.workerStopped")));
      waiting.clear();
      w?.terminate();
      w = null;
    };
    return w;
  };
  return (job) =>
    new Promise((ok, no) => {
      const n = ++next;
      waiting.set(n, { ok, no });
      worker().postMessage({ n, job });
    });
}

let transport: SplitTransport = inline;
/** The transport in use (install.ts sets the worker's in the app; tests their own); returns the function that puts back the one before. */
export function setSplitTransport(tr: SplitTransport): () => void {
  const prev = transport;
  transport = tr;
  return () => {
    transport = prev;
  };
}

/** The shapes being split: their object and the design at Enter (B64: a group being made again, by its shape's id). */
const running = new Map<string, { shape: DesignObject; before: StitchDocument; params: SplitParams; edit: boolean }>();
/** Whether the shape is being split. */
export const splitBusy = (id: string | null | undefined): boolean => !!id && running.has(id);
/** B83: a group's change asked while it is being made again: started when the work is over (the last one asked). */
const waitingChange = new Map<string, () => void>();
/** B123.2: the shapes whose waiting change is a new start and end: the one being worked out is thrown away for it. */
const waitingEnds = new Set<string>();
const isEnds = (c: GroupChange | undefined): boolean => !!c && !("overlap" in c);
/** B123.2: in the app (install.ts), a new start and end waits for the brother's route; in the tests as before. */
let brotherFirst = false;
export function setBrotherFirst(v: boolean): () => void {
  brotherFirst = v;
  return () => void (brotherFirst = false);
}
/** The shapes being split, as they were at Enter, with their lines (the tool draws them frozen). */
export const busySplits = (): { shape: DesignObject; params: SplitParams; edit: boolean }[] => [...running.values()];

/** A field the plan sets may have changed meanwhile only to the value the plan gives it (e.g. a split before this one
 *  set nova.schemaVersion). */
const sameValue = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * `ids` (the design's order) with the plan's work put in: the ones replaced out, the plan's new ones where the first
 * replaced one was (at the end when none is replaced).
 */
function placed<X>(ids: string[], replaced: Set<string>, added: X[], keep: (id: string) => X): X[] {
  const out: X[] = [];
  let put = false;
  for (const id of ids) {
    if (!replaced.has(id)) out.push(keep(id));
    else if (!put) {
      out.push(...added);
      put = true;
    }
  }
  if (!put) out.push(...added);
  return out;
}

/**
 * The plan's patch on `cur`, the design now (`before`: the design at Enter). Null when what the plan replaces is no
 * longer as it was (the shape changed, deleted, undone), or when the design changed so that the plan's order cannot be
 * kept. With `cur` the design at Enter: the plan's design, byte for byte, with the design's own objects.
 */
export function applySplitPatch(cur: StitchDocument, before: StitchDocument, patch: SplitPatch): StitchDocument | null {
  const was = new Map(before.objects.map((o) => [o.id, o]));
  const now = new Map(cur.objects.map((o) => [o.id, o]));
  const kept = new Set(patch.objects.filter((x): x is string => typeof x === "string"));
  const given = patch.objects.filter((x): x is DesignObject => typeof x !== "string");
  // replaced: what the plan took away or changed, as it was at Enter
  const replaced = new Set(before.objects.filter((o) => !kept.has(o.id)).map((o) => o.id));
  for (const id of replaced) if (now.get(id) !== was.get(id)) return null;
  for (const o of given) if (!was.has(o.id) && now.has(o.id)) return null;
  for (const id of kept) if (!now.has(id) && !was.has(id)) return null;
  let objects: DesignObject[];
  if (cur.objects === before.objects) objects = patch.objects.map((x) => (typeof x === "string" ? now.get(x)! : x));
  else {
    // the plan's order must be the design's with its work put in, so that it can be put the same way on the design now
    const planIds = patch.objects.map((x) => (typeof x === "string" ? x : x.id));
    const expected = placed(before.objects.map((o) => o.id), replaced, given.map((o) => o.id), (id) => id);
    if (expected.join("\u0000") !== planIds.join("\u0000")) return null;
    objects = placed(cur.objects.map((o) => o.id), replaced, given, (id) => now.get(id)!);
  }
  const out = { ...cur, objects } as StitchDocument & Record<string, unknown>;
  const b = before as unknown as Record<string, unknown>, c = cur as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(patch.fields)) {
    if (c[k] !== b[k] && !sameValue(c[k], v)) return null;
    out[k] = v;
  }
  if (Object.keys(patch.nova).length || patch.groups) {
    const bn = (before.nova ?? {}) as Record<string, unknown>, cn = (cur.nova ?? {}) as Record<string, unknown>;
    const nova = { ...cn };
    for (const [k, v] of Object.entries(patch.nova)) {
      if (cn[k] !== bn[k] && !sameValue(cn[k], v)) return null;
      nova[k] = v;
    }
    if (patch.groups) {
      const wasG = new Map((before.nova?.splitGroups ?? []).map((g) => [g.id, g]));
      const nowG = new Map((cur.nova?.splitGroups ?? []).map((g) => [g.id, g]));
      const keptG = new Set(patch.groups.filter((x): x is string => typeof x === "string"));
      const givenG = patch.groups.filter((x): x is SplitGroup => typeof x !== "string");
      const replacedG = new Set([...wasG.keys()].filter((id) => !keptG.has(id)));
      for (const id of replacedG) if (nowG.get(id) !== wasG.get(id)) return null;
      for (const g of givenG) if (!wasG.has(g.id) && nowG.has(g.id)) return null;
      const curG = cur.nova?.splitGroups ?? [];
      let groups: SplitGroup[];
      if (cur.nova?.splitGroups === before.nova?.splitGroups) groups = patch.groups.map((x) => (typeof x === "string" ? nowG.get(x)! : x));
      else {
        const planIds = patch.groups.map((x) => (typeof x === "string" ? x : x.id));
        const expected = placed([...wasG.keys()], replacedG, givenG.map((g) => g.id), (id) => id);
        if (expected.join("\u0000") !== planIds.join("\u0000")) return null;
        groups = placed(curG.map((g) => g.id), replacedG, givenG, (id) => nowG.get(id)!);
      }
      nova.splitGroups = groups;
    }
    out.nova = nova as unknown as StitchDocument["nova"];
  }
  // what the objects changed by the plan remember of the file (a structured copy loses it, B14)
  return keepAbsent(before, out);
}

/** The group Enter is putting in the design while its step commits, when planned on the design as it is then. */
let madeNow: string | null = null;
export const justMadeGroup = (): string | null => madeNow;

/** What the tool does around a split: its lines back, the new objects selected, its preview given the plan's. */
export interface SplitHooks {
  back: () => void;
  select: (ids: string[]) => void;
  /** The design unchanged since Enter: the group made, with the plan (start, end, T's offered), for the preview. */
  fresh?: (doc: StitchDocument, g: SplitGroup, info: Omit<SplitPlan, "doc">) => void;
  /** B64: after its step, a group made (the grey directions, rev 2028) or made again (the links uncovered too). */
  after?: () => void;
}

/** B64: m.split.edit's params, with the plan made in the worker. */
export interface PlannedEdit {
  group: string;
  cuts: SplitParams["cuts"];
  rungs: SplitParams["directions"];
  laps?: SplitParams["laps"];
  planned?: PlannedSplit["planned"];
}

/** The params of m.split.apply when the plan is already made (in the worker): the patch and the design at Enter. */
export interface PlannedSplit {
  planned: { before: StitchDocument; patch: SplitPatch; brother?: { record: SplitGroup; objects: DesignObject[] } };
}

/** B123.2: the plan on the design, then the brother's route of the group where it has one (in the same command). */
export function applyPlanned(doc: StitchDocument, p: PlannedSplit["planned"]): StitchDocument {
  const made = applySplitPatch(doc, p.before, p.patch);
  if (!made) return doc;
  return p.brother ? withGroup(made, p.brother.record, p.brother.objects) : made;
}

/**
 * Enter: the plan of `params` in the worker. `back` gives the tool its lines again when nothing is applied; `select`
 * selects what the split made. False: the shape is already being split (nothing started, a message).
 * B64: with `edit`, a made group's new lines (m.split.edit): `params.id` is its shape's, the plan its making again.
 * B83: with `edit.change`, its start and end or its overlap (m.split.setEnds, m.split.setOverlap), its lines its own. A
 * change asked while the group is being made again waits, the last one only, and starts when the work is over.
 */
export function startSplit(params: SplitParams, mode: NovaMode, hooks: SplitHooks, edit?: { group: string; change?: GroupChange }): boolean {
  const { back, select } = hooks;
  // B127: in the cell of a letter the jumps stay (told here: the worker has no Font Creator)
  if (params.keepJumps === undefined && letterCellOpen()) params = { ...params, keepJumps: true };
  const toast = (key: string, vars?: Record<string, string>, kind: "info" | "error" = "error") => useStore.getState().toast(t(key, vars), kind);
  /** The message's key: the group's own where it is a change of its lines (B83: or of its start, end, overlap). */
  const say = (key: string) => (edit ? key.replace("m.split.", edit.change ? "m.split.change." : "m.split.edit.") : key);
  if (running.has(params.id)) {
    if (edit?.change) {
      waitingChange.set(params.id, () => void startSplit(params, mode, hooks, edit));
      if (isEnds(edit.change)) waitingEnds.add(params.id);
      else waitingEnds.delete(params.id);
      return true;
    }
    toast(say("m.split.stillWorking"), undefined, "info");
    return false;
  }
  const before = useStore.getState().doc;
  const recordIn = (d: StitchDocument) => (edit ? d.nova?.splitGroups?.find((g) => g.id === edit.group) : undefined);
  const record = recordIn(before);
  if (edit && !record) return false;
  const shape = record ? record.source : before.objects.find((o) => o.id === params.id);
  if (!shape) return false;
  /** What the plan replaces: the shape, or the group's record (a change of the group gives another). */
  const what = (d: StitchDocument): unknown => (edit ? recordIn(d) : d.objects.find((o) => o.id === params.id));
  const was = what(before);
  running.set(params.id, { shape, before, params, edit: !!edit });
  const end = beginWork(() => t(say("m.split.notInFile"), { name: objectName(shape, before.objects) }));
  const after = () => {
    // B83: the change asked meanwhile (the last one), on the group as it is now
    const next = waitingChange.get(params.id);
    waitingChange.delete(params.id);
    waitingEnds.delete(params.id);
    next?.();
  };
  const finish = (a: SplitAnswer | Error) => {
    let later: Promise<void> | void = undefined;
    try {
      later = done(a);
    } finally {
      if (later) void later.finally(after);
      else after();
    }
  };
  const done = (a: SplitAnswer | Error): Promise<void> | void => {
    // NOVAstitch (module m, B123 point 2, rev 2879): a group's new start and end waits for the brother's route before
    // it goes on the design: the number of stitches changes once, to the final one; the work's notice stays meanwhile
    // S or E moved again meanwhile: the last place counts, this one is not put on the design (one number, one Undo step)
    const superseded = () => isEnds(edit?.change) && waitingEnds.has(params.id);
    if (superseded()) return void drop();
    const ends = isEnds(edit?.change) && brotherOn() && transport !== inline && brotherFirst && !(a instanceof Error) && a.kind === "made";
    if (ends && !(a instanceof Error) && a.kind === "made") {
      const made = applySplitPatch(useStore.getState().doc, before, a.patch);
      const rec = made?.nova?.splitGroups?.find((g) => g.id === edit!.group);
      if (made && rec) {
        const alone: StitchDocument = { ...made, objects: made.objects.filter((o) => o.group === rec.id), nova: { ...made.nova!, splitGroups: [rec] } };
        markBrothered(groupSignature(made, rec));
        return brotherRunner()(alone, rec.id)
          .then((d) => {
            const r = d?.nova?.splitGroups?.find((g) => g.id === rec.id);
            if (!d || !r) return undefined;
            const objects = keepAbsent(made, d).objects.filter((o) => o.group === rec.id);
            markBrothered(groupSignature(withGroup(made, r, objects), r));
            return { record: r, objects };
          })
          .catch(() => undefined)
          .then((brother) => (superseded() ? drop() : commit(a, brother)));
      }
    }
    commit(a);
  };
  const drop = () => {
    running.delete(params.id);
    end();
  };
  const commit = (a: SplitAnswer | Error, brother?: { record: SplitGroup; objects: DesignObject[] }) => {
    running.delete(params.id);
    end();
    // B123.2: «Rifaccio il gruppo…» goes away even when nothing changes on the design
    redrawCanvas();
    // B40: the parts the worker worked out, in this thread's memory first: the edit passes and the preview that follow
    // the split find them, as after today's Enter (otherwise they would work them out again here, the program stopped)
    if (!(a instanceof Error) && a.memory && transport !== inline) addSplitMemory(a.memory);
    const s = useStore.getState(), now = what(s.doc);
    if (a instanceof Error) {
      toast(say("m.split.failed"), { reason: a.message });
      if (now === was || edit) back();
      return;
    }
    // a group's plan with nothing to make: the group was changed by hand meanwhile
    if (now !== was || (edit && a.kind === "nothing")) {
      toast(say("m.split.changed"));
      if (now || edit) back();
      return;
    }
    if (a.kind === "nothing") return toast("m.split.nothing");
    if (a.kind === "blocked") {
      // B126: the cut offered is promised only where there is one (the answer says whether every red piece has one)
      toast(a.allCut === false ? "m.split.blocked.noCut" : "m.split.blocked");
      back();
      return;
    }
    const prev = s.doc;
    const ids = new Set(prev.objects.map((o) => o.id));
    const mine = new Set(record ? [...record.pieceIds, ...record.linkIds, ...(record.contourUnderlayIds ?? [])] : []);
    const wasSelected = edit ? s.selection.length > 0 && s.selection.every((id) => mine.has(id)) : s.selection.length === 1 && s.selection[0] === params.id;
    // the design as at Enter: what follows (the edit pass, the preview) takes the plan's start, end and T's
    const fresh = prev === before && !!a.info.record;
    madeNow = fresh ? a.info.record! : null;
    let ran = true;
    try {
      if (edit?.change) ran = runFromPanel("overlap" in edit.change ? "m.split.setOverlap" : "m.split.setEnds", { group: edit.group, ...edit.change, planned: { before, patch: a.patch, ...(brother ? { brother } : {}) } });
      else if (edit) ran = runFromPanel<PlannedEdit>("m.split.edit", { group: edit.group, cuts: params.cuts, rungs: params.directions, ...(params.laps ? { laps: params.laps } : {}), planned: { before, patch: a.patch } });
      else ran = runFromPanel<SplitParams & PlannedSplit>("m.split.apply", { ...params, planned: { before, patch: a.patch } });
    } finally {
      madeNow = null;
    }
    const after = useStore.getState();
    // refused for what Ottimizza holds (B137): its notice alone, not «the design changed» (0 on #710)
    if (!ran) {
      back();
      return;
    }
    if (after.doc === prev) {
      toast("m.split.changed");
      back();
      return;
    }
    // what it made is selected, as today, if the person has not selected something else meanwhile
    const added = after.doc.objects.filter((o) => !ids.has(o.id)).map((o) => o.id);
    const g = fresh ? after.doc.nova?.splitGroups?.find((x) => x.id === a.info.record) : undefined;
    // B123.2: the brother's route has its own start, end and T's: worked out again, not the plan's
    if (g && !brother) hooks.fresh?.(after.doc, g, a.info);
    if (added.length && (wasSelected || !after.selection.length)) select(added);
    // a change of a group's lines warns as before (the links uncovered), not as Enter
    if (!edit) for (const w of splitWarnings({ ...a.info, doc: after.doc } as SplitPlan, mode)) toast(w, undefined, "info");
    hooks.after?.();
  };
  let out: SplitAnswer | Promise<SplitAnswer>;
  try {
    out = transport({ doc: before, params, ctx: splitContext(before), ...(edit ? { edit } : {}) });
  } catch (e) {
    finish(e instanceof Error ? e : new Error(String(e)));
    return true;
  }
  if (out instanceof Promise) out.then(finish, (e) => finish(e instanceof Error ? e : new Error(String(e))));
  else finish(out);
  return true;
}
