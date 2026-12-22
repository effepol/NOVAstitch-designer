// Module q: the work in a preset creator, the same for all of them: the preset
// being made, the step shown, what was saved, its own Undo. It lives outside
// the panel, so a panel closed and opened again finds the work as it was. The
// design is never touched from here.

import { useSyncExternalStore } from "react";
import { t } from "../core/i18n";
import { checkPreset, usable, type Finding } from "../preset-files/check";
import { canonical, compare, copyOf } from "../preset-files/identity";
import type { Entry } from "../preset-files/read";
import type { Data, Preset } from "../preset-files/types";
import { basePresets, checkOptions, presetFolder } from "./store";
import "./texts";

export const STEPS = ["open", "make", "try", "save"] as const;
export type Step = (typeof STEPS)[number];

export interface State {
  /** null: step «open». */
  draft: Preset | null;
  /** The draft as last saved or opened; null: never saved. */
  saved: Preset | null;
  step: Step;
  past: Preset[];
  future: Preset[];
  message: { kind: "info" | "error"; text: string } | null;
  /** What waits for the answer to «save the changes?». */
  asking: (() => void) | null;
  busy: boolean;
  /** The person's presets of this type, and what is wrong in their folder. */
  mine: Preset[];
  problems: string[];
}

export type Answer = "save" | "discard" | "cancel";

/** Undo keeps this many steps. */
export const HISTORY = 100;

const EMPTY: State = { draft: null, saved: null, step: "open", past: [], future: [], message: null, asking: null, busy: false, mine: [], problems: [] };

export function createSession(type: string) {
  let state: State = EMPTY;
  const listeners = new Set<() => void>();
  const set = (p: Partial<State>) => {
    state = { ...state, ...p };
    for (const fn of [...listeners]) fn();
  };
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  };
  const get = (): State => state;
  /** Changed since it was saved. A new one counts from its first change. */
  const dirty = (): boolean => !!state.draft && (state.saved ? canonical(state.saved) !== canonical(state.draft) : state.past.length > 0);
  const failed = (e: unknown) => set({ busy: false, message: { kind: "error", text: (e as Error)?.message ?? String(e) } });

  /** The person's list, read again from the folder when `again`. */
  const refresh = async (again = false): Promise<void> => {
    try {
      const f = await presetFolder();
      if (again) await f.reload();
      set({ mine: f.list(type), problems: f.problems() });
    } catch (e) {
      failed(e);
    }
  };

  /** Work on a preset: `saved` when it is one of the person's, as it is in the folder. */
  const start = (p: Preset, saved = false): void => set({ draft: p, saved: saved ? p : null, step: "make", past: [], future: [], message: null, asking: null });

  /** Do `then` once the changes are saved or given up. */
  const leave = (then: () => void): void => {
    if (dirty()) set({ asking: then });
    else then();
  };

  const save = async (): Promise<boolean> => {
    const p = state.draft;
    if (!p || state.busy) return false;
    set({ busy: true, message: null });
    try {
      const f = await presetFolder();
      const s = await f.save(p);
      // what was changed while it was being written stays, and stays to be saved
      const now = state.draft;
      const draft = now && now !== p && now.id === s.id ? { ...now, rev: s.rev } : s;
      set({ busy: false, draft, saved: s, mine: f.list(type), problems: f.problems(), message: { kind: "info", text: t("q.c.saved", { name: s.name }) } });
      return true;
    } catch (e) {
      failed(e);
      return false;
    }
  };

  return {
    type,
    get,
    subscribe,
    use: (): State => useSyncExternalStore(subscribe, get, get),
    dirty,
    refresh,
    start,
    leave,
    save,
    /** A change to the draft, one step of its Undo; nothing changed, no step. */
    change(fn: (p: Preset) => Preset): void {
      const p = state.draft;
      if (!p) return;
      const next = fn(p);
      if (canonical(next) === canonical(p)) return;
      set({ draft: next, past: [...state.past, p].slice(-HISTORY), future: [], message: null });
    },
    changeData(fn: (d: Data) => Data): void {
      this.change((p) => ({ ...p, data: fn(p.data) }));
    },
    undo(): void {
      const { draft, past, future } = state;
      if (draft && past.length) set({ draft: past[past.length - 1], past: past.slice(0, -1), future: [draft, ...future], message: null });
    },
    redo(): void {
      const { draft, past, future } = state;
      if (draft && future.length) set({ draft: future[0], past: [...past, draft], future: future.slice(1), message: null });
    },
    go(step: Step): void {
      if (step === "open") leave(() => set({ ...EMPTY, mine: state.mine, problems: state.problems }));
      else if (state.draft) set({ step });
    },
    async answer(a: Answer): Promise<void> {
      const then = state.asking;
      set({ asking: null });
      if (!then || a === "cancel") return;
      // not saved (no name, a name taken…): the work stays, with the reason
      if (a === "save" && !(await save())) return set({ step: "save" });
      then();
    },
    /** A preset of a file from anywhere: the person's own if it is there already, else as it comes, or a copy when its id is taken. */
    take(p: Preset): void {
      const m = compare(p, basePresets(type), state.mine);
      if (m.kind === "same" && state.mine.includes(m.found)) start(m.found, true);
      else if (m.kind === "new" || m.kind === "copy" || m.kind === "name" || m.kind === "baseName") start(p);
      else start(copyOf(p, t("q.c.copyName", { name: p.name })));
    },
    /** Which presets of a file can be taken here. */
    takeable: (entries: readonly Entry[]): Preset[] => entries.filter((e) => e.usable && e.preset.type === type).map((e) => e.preset),
    async remove(id: string): Promise<void> {
      try {
        const f = await presetFolder();
        await f.remove(id);
        // deleted while it is open: the work stays, as one never saved
        set({ mine: f.list(type), problems: f.problems(), ...(state.saved?.id === id ? { saved: null } : {}) });
      } catch (e) {
        failed(e);
      }
    },
    say: (kind: "info" | "error", text: string): void => set({ message: { kind, text } }),
    findings: (): Finding[] => (state.draft ? checkPreset(state.draft, checkOptions()) : []),
    ready: (): boolean => !!state.draft && usable(checkPreset(state.draft, checkOptions())),
  };
}

export type Session = ReturnType<typeof createSession>;
