// The canvas label (module 0, the human decision-maker 25/11): the hint or value Filum
// draws next to the cursor (Canvas.tsx penHint, iRef.current.tooltip, the
// satin's width) covered the aiming point under module c's cross. It is drawn
// at the bottom of the canvas, centred (at the top when the cursor is there),
// for 10 s after a tool is chosen, and again at every choice of a tool, the
// same one too. A drag's values (Δ mm, angle) stay while dragging.

/** How long the label stays after a tool is chosen (ms). */
export const HINT_MS = 10_000;

// the program's start counts as a choice: the first tool's hints show too
let pickedAt = Date.now();
const listeners = new Set<() => void>();

/** A tool was chosen (store.setTool calls this, for the same tool too). */
export function markToolPicked(now = Date.now()): void {
  pickedAt = now;
  for (const fn of [...listeners]) fn();
}

/** Called at every choice of a tool; returns the function that stops it. */
export function onToolPicked(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Is the label shown now? While dragging, always (the drag's values). */
export const hintVisible = (now: number, dragging: boolean): boolean => dragging || now - pickedAt < HINT_MS;

/** Where the label goes (CSS px of the canvas; x: its left edge, y: its text's baseline). */
export function hintPosition(width: number, height: number, textWidth: number, cursor: [number, number] | null): { x: number; y: number } {
  const x = Math.max(8, (width - textWidth) / 2);
  const bottom = height - 22;
  // the cursor on the label's place: at the top instead, away from it
  const onIt = !!cursor && cursor[1] > bottom - 40 && Math.abs(cursor[0] - width / 2) < textWidth / 2 + 40;
  return { x, y: onIt ? 34 : bottom };
}

// NOVAstitch (module m for module 0, B80, B83): in a narrow window (down to 900 px) the label was longer than the
// canvas and went out on the right. Now it goes on to more lines, between its items («·»); an item too long for a
// line alone goes on between its words. Never cut in the middle.

/** From one line's baseline to the next (CSS px). */
export const HINT_LINE = 17;
const SEP = " · ";

export interface HintLine {
  text: string;
  /** What was between it and the line before in the hint (« · » or « »); "" for the first. */
  joint: string;
  /** Its left edge and its baseline (CSS px of the canvas). */
  x: number;
  y: number;
}

/** The label's lines and box in a canvas `width` × `height` (CSS px), `measure` giving a text's width. */
export function hintLayout(width: number, height: number, text: string, measure: (s: string) => number, cursor: [number, number] | null): { lines: HintLine[]; box: { x: number; y: number; w: number; h: number } } {
  const max = Math.max(40, width - 30);
  // the pieces, each with what comes before it: the items, an item too long alone in its words
  const pieces: { text: string; joint: string }[] = [];
  text.split(SEP).forEach((item, i) => {
    const joint = i ? SEP : "";
    if (measure(item) <= max) return void pieces.push({ text: item, joint });
    item.split(" ").forEach((w, k) => pieces.push({ text: w, joint: k ? " " : joint }));
  });
  const rows: { text: string; joint: string }[] = [];
  for (const p of pieces) {
    const cur = rows[rows.length - 1];
    if (cur && measure(cur.text + p.joint + p.text) <= max) cur.text += p.joint + p.text;
    else rows.push({ text: p.text, joint: rows.length ? p.joint : "" });
  }
  const widths = rows.map((r) => measure(r.text));
  const w = Math.max(0, ...widths);
  const n = rows.length;
  // one line: where it always was; more: the last there, the others above it
  const at = hintPosition(width, height - (n - 1) * HINT_LINE, w, null);
  // the cursor on it: as hintPosition, from the first line's baseline (one line: the same place as before; 0's review)
  const onIt = !!cursor && cursor[1] > at.y - 40 && Math.abs(cursor[0] - width / 2) < w / 2 + 40;
  const first = onIt ? 34 : at.y;
  const left = Math.max(8, (width - w) / 2);
  const lines = rows.map((r, i) => ({ text: r.text, joint: r.joint, x: n === 1 ? left : Math.max(8, (width - widths[i]) / 2), y: first + i * HINT_LINE }));
  return { lines, box: { x: left - 7, y: first - 15, w: w + 14, h: 22 + (n - 1) * HINT_LINE } };
}

// NOVAstitch (module 0, Architect): the toasts go above the label, 8 px away, while it is shown at the bottom.
// The label is drawn on the canvas, so the painter says where it is (the top of its box, in the window's CSS
// px), and null when it is not shown at the bottom; the toasts listen.

/** The gap between the label and the lowest toast (px). */
export const TOAST_GAP = 8;
/** Where the toast column sits with no label under it: its bottom, from the window's bottom (px). */
export const TOAST_BOTTOM = 48;

let labelTop: number | null = null;
const boxListeners = new Set<() => void>();

/** The painter: the label's box top in the window (CSS px), or null when none is at the bottom. */
export function setLabelTop(top: number | null): void {
  const v = top === null ? null : Math.round(top);
  if (v === labelTop) return;
  labelTop = v;
  for (const fn of [...boxListeners]) fn();
}
export const labelTopNow = (): number | null => labelTop;
export function onLabelMoved(fn: () => void): () => void {
  boxListeners.add(fn);
  return () => boxListeners.delete(fn);
}

/** The toast column's bottom (px from the window's bottom): above the label with the gap, else where it was. */
export function toastBottom(windowHeight: number, top: number | null): number {
  if (top === null) return TOAST_BOTTOM;
  return Math.max(TOAST_BOTTOM, windowHeight - top + TOAST_GAP);
}
