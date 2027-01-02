// Module q (B68; review of module 0): what is asked while a lettering is being edited is done on the lettering finished.
// The screen shows the new text already, the design has the old one until the lettering is in it: Duplicate, Copy,
// «Convert to shapes», a split would take the old one. One place for all of them, instead of one line in each: a click, a
// shortcut, Copy, Cut and Paste wait for finishFirst(), then go on as they were asked. The fields where one writes or
// drags (text, numbers, sliders, lists) are left alone: they are the editing itself. One that can't be finished, once the
// person was told, holds nothing any more: New, Undo or another font are the way out. Presses on the canvas: Canvas.tsx.

import { clipLater, copySelection } from "../../lib/arrange";
import { useStore } from "../../store";
import { finishFirst, mustWait } from "./pendingWork";

const FIELDS = "input,textarea,select,label,option,[contenteditable],.text-editor";
const inField = (e: Event) => !!(e.target as Element | null)?.closest?.(FIELDS);
/** Keys that change nothing by themselves, or press the focused button (its click is held). */
const FREE = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "Tab", "Enter", " ", "Escape"]);

export function installWritingInput(w: Window & typeof globalThis = window): () => void {
  // done again after the wait: it goes through
  const again = new WeakSet<Event>();
  const hold = (e: Event, then: () => void) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    // it can't be finished: the person is told (finishFirst), and nothing is done on the old text
    void finishFirst(false).then((ok) => ok && then());
  };
  const replay = (target: EventTarget | null, e: Event) => {
    again.add(e);
    (target instanceof w.Node && !target.isConnected ? w.document.body : (target ?? w)).dispatchEvent(e);
  };
  const click = (e: MouseEvent) => {
    if (!mustWait() || again.has(e) || e.button !== 0 || inField(e)) return;
    const { target, clientX, clientY, ctrlKey, shiftKey, altKey, metaKey, detail } = e;
    // the button may be drawn again meanwhile: then there is nothing left to click
    hold(e, () => target instanceof w.Node && target.isConnected && replay(target, new w.MouseEvent("click", { bubbles: true, cancelable: true, composed: true, view: w, clientX, clientY, ctrlKey, shiftKey, altKey, metaKey, detail })));
  };
  const key = (e: KeyboardEvent) => {
    if (!mustWait() || again.has(e) || FREE.has(e.key) || inField(e)) return;
    // Copy, Cut, Paste: their own events below
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && ["c", "x", "v"].includes(e.key.toLowerCase())) return;
    const { target, key, code, ctrlKey, shiftKey, altKey, metaKey, repeat } = e;
    hold(e, () => replay(target, new w.KeyboardEvent("keydown", { bubbles: true, cancelable: true, composed: true, key, code, ctrlKey, shiftKey, altKey, metaKey, repeat })));
  };
  const copy = (cut: boolean) => (e: ClipboardEvent) => {
    const s = useStore.getState();
    if (!mustWait() || inField(e) || s.dialog || !s.selection.length || w.getSelection()?.toString()) return;
    // the clipboard takes the text only now: a sign that Paste understands in this window, should the system refuse the
    // objects after the wait
    e.clipboardData?.setData("text/plain", clipLater());
    hold(e, () => {
      const text = copySelection(cut);
      if (text) void w.navigator.clipboard?.writeText(text).catch(() => {});
    });
  };
  const paste = (e: ClipboardEvent) => {
    if (!mustWait() || again.has(e) || inField(e) || useStore.getState().dialog) return;
    // readable only now
    const data = new w.DataTransfer();
    const text = e.clipboardData?.getData("text/plain");
    if (text) data.setData("text/plain", text);
    for (const f of e.clipboardData?.files ?? []) data.items.add(f);
    const { target } = e;
    hold(e, () => replay(target, new w.ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data })));
  };
  const onCopy = copy(false);
  const onCut = copy(true);
  w.addEventListener("click", click, true);
  w.addEventListener("keydown", key, true);
  w.addEventListener("copy", onCopy, true);
  w.addEventListener("cut", onCut, true);
  w.addEventListener("paste", paste, true);
  return () => {
    w.removeEventListener("click", click, true);
    w.removeEventListener("keydown", key, true);
    w.removeEventListener("copy", onCopy, true);
    w.removeEventListener("cut", onCut, true);
    w.removeEventListener("paste", paste, true);
  };
}
