// NOVAstitch (module m, B138): the pen while it draws. What the panel and the canvas share: the two ends, the sharp
// corners, the node chosen, the tight bends of the column as it is now; and the canvas's draft (its nodes and widths),
// which the panel changes through `draft()` and `redraw()`. One pen at a time, as one canvas.

import { useSyncExternalStore } from "react";
import type { PenDraft } from "../../canvas/penTool";
import type { PenCap, PenShape, PenTight } from "./pen";

export const PEN_TOOL = "m.pen";

export interface PenSessionState {
  start: PenCap;
  end: PenCap;
  /** Nodes (by index in the draft) sewn as a sharp corner. */
  sharp: number[];
  /** The node chosen (the last one pressed), or null. */
  node: number | null;
  /** The tight bends of the column as drawn now. */
  tight: PenTight[];
  /** The object the draft opens again (B138: double-click), or null for a new column. */
  reopens: string | null;
  /** Up at every change, so the panel follows the draft. */
  seq: number;
}

const fresh = (): PenSessionState => ({ start: "round", end: "round", sharp: [], node: null, tight: [], reopens: null, seq: 0 });
let state: PenSessionState = fresh();
const listeners = new Set<() => void>();
let access: { draft: () => PenDraft | null; redraw: () => void; open: (d: PenDraft) => void } | null = null;

const emit = () => listeners.forEach((f) => f());

export const penSession = (): PenSessionState => state;

/** Change the pen's state; the panel and the canvas follow. */
export function setPenSession(p: Partial<Omit<PenSessionState, "seq">>): void {
  state = { ...state, ...p, seq: state.seq + 1 };
  emit();
}

/** A new column: the ends round, no sharp corner, nothing chosen. */
export function resetPenSession(): void {
  state = { ...fresh(), seq: state.seq + 1 };
  emit();
}

/** The canvas gives its draft to the panel (null when it goes). */
export function setPenDraftAccess(a: typeof access): void {
  access = a;
  emit();
}

/** The canvas's draft of the pen, or null. */
export const penDraft = (): PenDraft | null => {
  const d = access?.draft() ?? null;
  return d && d.kind === "pen" ? d : null;
};

/** Give the canvas this draft to go on drawing (the pen picked first: picking a tool drops the draft). */
export function openPenDraft(d: PenDraft): boolean {
  if (!access) return false;
  access.open(d);
  return true;
}

/** Draw the canvas again after the panel changed the draft. */
export function penRedraw(): void {
  access?.redraw();
  state = { ...state, seq: state.seq + 1 };
  emit();
}

/** The draft drawn so far, as the pen's shape (`cursor`: one point more, under the pointer). */
export function draftShape(d: PenDraft, cursor?: { p: [number, number]; width: number }): PenShape {
  const nodes = cursor ? [...d.nodes, { p: cursor.p }] : d.nodes;
  const widths = cursor ? [...d.widths, cursor.width] : d.widths;
  return { line: { closed: false, nodes }, widths, start: state.start, end: state.end, sharp: state.sharp.filter((i) => i > 0 && i < nodes.length - 1) };
}

/** The node indices after one is inserted at `at` or removed from `at`: the sharp corners and the node chosen follow. */
export function penNodesShifted(at: number, by: 1 | -1): void {
  const move = (i: number) => (by > 0 ? (i >= at ? i + 1 : i) : i > at ? i - 1 : i === at ? -1 : i);
  const sharp = state.sharp.map(move).filter((i) => i >= 0);
  const node = state.node === null ? null : move(state.node);
  setPenSession({ sharp, node: node !== null && node >= 0 ? node : null });
}

export function usePenSession(): PenSessionState {
  return useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    () => state,
  );
}
