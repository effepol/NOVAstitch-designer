// Module b — lettering «a rami» (contract, «Scritte: ogni lettera come un gruppo a rami»; release
// 1.0, 06/12): with module k, a lettering's row has «Spezza in caratteri» in its menu (k.lettering.split;
// once split it stays split, one row per letter), and the selected lettering shows one S and one E
// per letter, to drag along the letter's shape; a double click puts one back to the font's or the
// rule's (k.lettering.setEnds, one undo step). The link objects module k adds inside a letter show
// no S and E of their own. Without module k (its commands not registered) all stays as before.
// Commands and functions agreed with module k on 06/12.

import { draftOf } from "../core/writing";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { useStore } from "../../store";
import { members } from "../../lib/text";
import { getCommand, runFromPanel } from "../core/commands";
import { registerCanvasLayer, redrawCanvas, type LayerDragEvent } from "../core/registry";
import { boundsMid, nearestMark, pinGap, pinReach } from "../../canvas/handles";
import { isLetterLink, letterMarkers, lettersOf, snapToLetter } from "../font-creator/lettering";
import { stillDoc } from "./branch";
import { drawMarks, type Mark } from "./overlay";

/** Module k is there: its lettering commands are registered. */
export const withLetters = (): boolean => !!getCommand("k.lettering.split") && !!getCommand("k.lettering.setEnds");

/**
 * An object of a lettering «a rami» with its letters' S and E (module k): it shows no S and E of
 * its own, as a piece or a link of a «Dividi e dirigi» group; the link objects module k adds
 * inside a letter never do.
 */
export function inLetter(doc: StitchDocument, o: DesignObject | undefined): boolean {
  if (!o?.text || !withLetters()) return false;
  return isLetterLink(o) || (o.text.letter !== undefined && letterPins(doc, o.text.group).length > 0);
}

/** The lettering is split into its letters (TextSpec.nova.split; once true it stays true). */
export const isSplit = (o: DesignObject | undefined): boolean => !!o?.text?.nova?.split;

/** «Spezza in caratteri» on the row of a lettering not split yet (embroidery fonts: the objects know their letter). */
export const canSplit = (o: DesignObject | undefined): boolean => withLetters() && !!o?.text && !isSplit(o) && o.text.letter !== undefined;

/** Splits the lettering into its letters (module k's command: one undo step). */
export const splitLettering = (group: string): void => void runFromPanel("k.lettering.split", { group });

/** A letter's row: its objects in sewing order, by text.letter; an object without a number goes with the letter before it. */
export interface LetterRun {
  letter: number;
  char: string;
  ids: string[];
}

/** The letters of a split lettering, in sewing order (its ids: the lettering's objects, in sewing order). */
export function letterRuns(doc: StitchDocument, ids: string[]): LetterRun[] {
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const objs = ids.map((id) => byId.get(id)).filter((o): o is DesignObject => !!o);
  const chars = new Map((lettersOf(objs) ?? []).map((l) => [l.letter, l.char]));
  const out: LetterRun[] = [];
  for (const o of objs) {
    const n = o.text?.letter;
    const last = out[out.length - 1];
    if (last && (n === undefined || n === last.letter)) last.ids.push(o.id);
    else out.push({ letter: n ?? 0, char: n === undefined ? "" : (chars.get(n) ?? ""), ids: [o.id] });
  }
  return out;
}

/** The lettering the selection is (part of), when it is one lettering only. */
export function selectedLettering(doc: StitchDocument, selection: string[]): string | null {
  if (!selection.length || !withLetters()) return null;
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  let g: string | null = null;
  for (const id of selection) {
    const x = byId.get(id)?.text?.group;
    if (!x || (g && x !== g)) return null;
    g = x;
  }
  return g;
}

/** A letter's S or E pin. */
export interface LetterPin extends Mark {
  letter: number;
}

/** The pins worked out once per document (they are drawn and hit-tested at every frame). */
const pinCache = new WeakMap<DesignObject[], Map<string, LetterPin[]>>();

/** The S and E pins of a lettering's letters (none for a lettering without an embroidery font). */
export function letterPins(doc: StitchDocument, group: string): LetterPin[] {
  let m = pinCache.get(doc.objects);
  if (!m) pinCache.set(doc.objects, (m = new Map()));
  let pins = m.get(group);
  if (!pins) m.set(group, (pins = workPins(doc, group)));
  return pins;
}

function workPins(doc: StitchDocument, group: string): LetterPin[] {
  const objs = members(doc.objects, group);
  const marks = letterMarkers(objs);
  if (!marks) return [];
  const index = new Map(doc.objects.map((o, i) => [o.id, i]));
  const out: LetterPin[] = [];
  for (const m of marks) {
    // the pin belongs to the letter's first object of the font (not a link module k added)
    const first = objs.find((o) => o.text?.letter === m.letter && !isLetterLink(o)) ?? objs.find((o) => o.text?.letter === m.letter);
    if (!first) continue;
    const n = (index.get(first.id) ?? 0) + 1;
    out.push({ objId: first.id, n, letter: m.letter, kind: "start", p: m.start, auto: !m.manual.start });
    out.push({ objId: first.id, n, letter: m.letter, kind: "end", p: m.end, auto: !m.manual.end });
  }
  return out;
}

/** A pin being dragged: which, of which letter of which lettering, where it is now (on the letter). */
let moving: { group: string; letter: number; which: "start" | "end"; p: Vec2 } | null = null;

/** The lettering whose pin is being dragged. */
export const movingLettering = (): string | null => moving?.group ?? null;

const current = () => {
  const s = useStore.getState();
  const doc = stillDoc();
  const group = selectedLettering(doc, s.selection);
  // NOVAstitch (module q, data, Architect, B69): no pins on a lettering being edited
  return { doc, group: draftOf(group) ? null : group };
};

function pinAt(p: Vec2, scale: number, press = false): { group: string; pin: LetterPin } | null {
  const { doc, group } = current();
  if (!group) return null;
  // NOVAstitch (module m, B125, rev 2885): the whole drop and 22 px around it, the nearest; overlapping, the second press the other
  // B128.3 (rev 2906): narrower only where the letter is small on the screen, its middle left to it
  const mids = new Map<string, Vec2 | null>();
  const mid = (id: string) => (mids.has(id) ? mids.get(id)! : (mids.set(id, boundsMid(doc.objects.filter((o) => o.id === id))), mids.get(id)!));
  const pin = nearestMark(letterPins(doc, group), (x) => `${x.objId}:${x.kind}`, (x) => pinGap(x.p, p, scale), p, scale, press, (x) => pinReach(x.p, mid(x.objId), scale));
  return pin ? { group, pin } : null;
}

/** Module k sets that end of that letter (a point: set by hand; null: back to the font's or the rule's). */
function setEnd(group: string, letter: number, which: "start" | "end", p: Vec2 | null): void {
  const before = useStore.getState().selection;
  runFromPanel("k.lettering.setEnds", { group, letter, [which]: p });
  // the lettering stays selected (its objects may be made again)
  const ids = new Set(useStore.getState().doc.objects.map((o) => o.id));
  if (!before.every((id) => ids.has(id))) useStore.getState().select(members(useStore.getState().doc.objects, group).map((o) => o.id));
}

/** Two clicks on the same pin within this time (ms) are a double click. */
const DOUBLE_MS = 500;
let lastClick: { group: string; letter: number; which: "start" | "end"; at: number } | null = null;

/** A click (no drag) on a pin (exported for the tests; `now` in ms): the second soon after puts that end back to the font's or the rule's. */
export function clickLetterEnd(p: Vec2, scale: number, now: number = Date.now()): void {
  const hit = pinAt(p, scale, true);
  if (!hit) {
    lastClick = null;
    return;
  }
  const { group, pin } = hit;
  const again = lastClick && lastClick.group === group && lastClick.letter === pin.letter && lastClick.which === pin.kind && now - lastClick.at <= DOUBLE_MS;
  lastClick = again ? null : { group, letter: pin.letter, which: pin.kind, at: now };
  if (!again || pin.auto) return;
  setEnd(group, pin.letter, pin.kind, null);
  redrawCanvas();
}

/** A drag step on a pin (exported for the tests); true when the drag is the pin's. */
export function dragLetterEnd(e: Pick<LayerDragEvent, "kind" | "p"> & { info: { scale: number } }): boolean {
  if (e.kind === "start") {
    const hit = pinAt(e.p, e.info.scale, true);
    moving = hit ? { group: hit.group, letter: hit.pin.letter, which: hit.pin.kind, p: hit.pin.p } : null;
    return !!moving;
  }
  const { doc, group } = current();
  if (!moving || group !== moving.group) {
    moving = null;
    return false;
  }
  moving = { ...moving, p: snapToLetter(members(doc.objects, group), moving.letter, e.p) ?? moving.p };
  if (e.kind === "end") {
    const { letter, which, p } = moving;
    moving = null;
    setEnd(group, letter, which, p);
  }
  redrawCanvas();
  return true;
}

/** The layer of the selected lettering's S and E pins, one pair per letter; returns the function that removes it. */
export function registerLetterEnds(): () => void {
  return registerCanvasLayer({
    id: "b.letterEnds",
    module: "b",
    order: 14,
    draw: (ctx, info) => {
      const { doc, group } = current();
      if (!group) return;
      const pins = letterPins(doc, group).map((m) => (moving && moving.group === group && moving.letter === m.letter && moving.which === m.kind ? { ...m, p: moving.p, auto: false } : m));
      drawMarks(ctx, pins, info.scale);
    },
    hit: (p, info) => !!pinAt(p, info.scale),
    onClick: (p, info) => clickLetterEnd(p, info.scale),
    onDrag: (e) => dragLetterEnd(e),
  });
}
