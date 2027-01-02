// Module b (Sequence list): the commands of the contract (section 3, «b — Lista
// sequenza»). Each one is a pure function of the document, run only through
// runCommand: one command = one undo step. The order of doc.objects stays the
// only source of the sewing order; no geometry and no stitch parameter changes (b.reorder: module m
// makes again the «Dividi e dirigi» groups with automatic S/E whose neighbours changed).

import type { DesignObject, LockStyle, StitchDocument, Vec2 } from "../../types";
import { registerCommand, type Command } from "../core/commands";
import { solo } from "../../lib/layerTools";
import { groupInfo } from "../../lib/layerRows";
import { currentMode } from "../core/mode";
import { useStore } from "../../store";
import { t } from "../core/i18n";
import { refreshAutoEnds, remadeOldGroups } from "../satin-tools/group";
import "../satin-tools/texts";
// NOVAstitch (module 0, PR 4, 16/12): Ottimizza's order is kept until «De-ottimizza»
import { reorderRefused } from "../core/optimizedRows";
import { lockedMoved, refuseLocked } from "../core/lockedObjects";
import { withOptimize, type OptimizeState } from "../core/noOptimize";
import { personsTrim } from "../core/letteringTrims"; // NOVAstitch (module q, 31/12, Architect, rev 3102)
import { refuseReorder } from "../core/orderLocked";

export type Ties = "both" | "start" | "end" | "none";
export const TIES: Ties[] = ["both", "start", "end", "none"];

/** The ties an object has (absent = both, as in Filum). */
export const tiesOf = (o: DesignObject): Ties => o.ties ?? "both";
export const hasStartTie = (t: Ties) => t === "both" || t === "start";
export const hasEndTie = (t: Ties) => t === "both" || t === "end";
/** The ties with one end turned on or off. */
export function withTie(t: Ties, end: "start" | "end", on: boolean): Ties {
  const s = end === "start" ? on : hasStartTie(t);
  const e = end === "end" ? on : hasEndTie(t);
  return s && e ? "both" : s ? "start" : e ? "end" : "none";
}

/** Assisted: every object keeps the standard ties at both ends (b.6); the icons change nothing. */
const tiesLocked = () => currentMode() === "assisted";

/** The document with one object changed; the same document when the object is missing or nothing changes. */
function patchObject(doc: StitchDocument, id: string, fn: (o: DesignObject) => DesignObject): StitchDocument {
  const i = doc.objects.findIndex((o) => o.id === id);
  if (i < 0) return doc;
  const next = fn(doc.objects[i]);
  if (next === doc.objects[i]) return doc;
  const objects = doc.objects.slice();
  objects[i] = next;
  return { ...doc, objects };
}

/** An object without a field (the field disappears from the file). */
function without<K extends keyof DesignObject>(o: DesignObject, key: K): DesignObject {
  if (!(key in o)) return o;
  const { [key]: _, ...rest } = o;
  return rest as DesignObject;
}

type Lock = NonNullable<DesignObject["lock"]>;
/** The object's own lock for one end taken away: that end sews the machine's (standard) shape. */
function standardLock(o: DesignObject, end: "start" | "end"): DesignObject {
  const lock = o.lock;
  if (!lock) return o;
  const keys: (keyof Lock)[] = end === "start" ? ["start", "startScale", "startLength"] : ["end", "endScale", "endLength"];
  if (!keys.some((k) => k in lock)) return o;
  const rest: Lock = { ...lock };
  for (const k of keys) delete rest[k];
  return Object.keys(rest).length ? { ...o, lock: rest } : without(o, "lock");
}

// ---- the pure functions ----

/** Moves the objects `ids` (keeping their order) so that the first lands at `toIndex` among the others. */
export function reorder(doc: StitchDocument, p: { ids: string[]; toIndex: number }): StitchDocument {
  const ids = new Set(p.ids);
  const moving = doc.objects.filter((o) => ids.has(o.id));
  if (!moving.length) return doc;
  // NOVAstitch (module 0, PR 4): a piece of Ottimizza moved, or an object put between two: refused, with the notice
  if (reorderRefused(doc, p.ids, p.toIndex)) throw refuseReorder();
  // NOVAstitch (module 0, PR 5): a locked object is not moved
  if (lockedMoved(doc, p.ids, p.toIndex)) throw refuseLocked();
  const rest = doc.objects.filter((o) => !ids.has(o.id));
  const at = Math.max(0, Math.min(rest.length, Math.round(p.toIndex)));
  const objects = [...rest.slice(0, at), ...moving, ...rest.slice(at)];
  if (objects.every((o, i) => o === doc.objects[i])) return doc;
  // «Dividi e dirigi» groups with automatic S/E whose neighbours changed are made again by module m
  // (contract, «m parte 3 — gruppi con S/E automatici quando cambiano i vicini», point 2): same undo step
  const moved = { ...doc, objects };
  const out = refreshAutoEnds(moved);
  if (remadeOldGroups(moved, out)) queueMicrotask(() => useStore.getState().toast(t("m.split.oldRules")));
  return out;
}

/** Turns the ties at the start and end on or off; a tie turned on is born standard (machine.lockStart / lockEnd). */
export function setTies(doc: StitchDocument, p: { id: string; ties: Ties }): StitchDocument {
  if (tiesLocked() || !TIES.includes(p.ties)) return doc;
  return patchObject(doc, p.id, (o) => {
    const was = tiesOf(o);
    if (was === p.ties) return o;
    let next = p.ties === "both" ? without(o, "ties") : { ...o, ties: p.ties };
    if (!hasStartTie(was) && hasStartTie(p.ties)) next = standardLock(next, "start");
    if (!hasEndTie(was) && hasEndTie(p.ties)) next = standardLock(next, "end");
    return next;
  });
}

/** The object's own lock shape at the start and/or end; null = the standard one (the machine's). */
export function setLock(doc: StitchDocument, p: { id: string; start?: LockStyle | null; end?: LockStyle | null }): StitchDocument {
  if (tiesLocked()) return doc;
  return patchObject(doc, p.id, (o) => {
    let next = o;
    for (const end of ["start", "end"] as const) {
      const v = p[end];
      if (v === undefined) continue;
      if (v === null) next = standardLock(next, end);
      else if (next.lock?.[end] !== v) next = { ...next, lock: { ...next.lock, [end]: v } };
    }
    return next;
  });
}

export function setTrimAfter(doc: StitchDocument, p: { id: string; value: boolean }): StitchDocument {
  return patchObject(doc, p.id, (o) => (o.trimAfter === !!p.value ? o : { ...personsTrim(o), trimAfter: !!p.value }));
}

export function setStopAfter(doc: StitchDocument, p: { id: string; value: boolean }): StitchDocument {
  return patchObject(doc, p.id, (o) => (o.stopAfter === !!p.value ? o : { ...o, stopAfter: !!p.value }));
}

const samePoint = (a: Vec2 | undefined, b: Vec2) => !!a && a[0] === b[0] && a[1] === b[1];
const isPoint = (v: unknown): v is Vec2 => Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n));

function setPoint(doc: StitchDocument, id: string, key: "start" | "end", point: Vec2 | null): StitchDocument {
  return patchObject(doc, id, (o) => {
    if (point === null) return without(o, key);
    if (!isPoint(point) || samePoint(o[key], point)) return o;
    return { ...o, [key]: [point[0], point[1]] };
  });
}

/** Where the object starts sewing; null = automatic (the field disappears from the file). */
export const setStart = (doc: StitchDocument, p: { id: string; point: Vec2 | null }) => setPoint(doc, p.id, "start", p.point);
/** Where the object ends sewing; null = automatic. */
export const setEnd = (doc: StitchDocument, p: { id: string; point: Vec2 | null }) => setPoint(doc, p.id, "end", p.point);

/** What follows an object: a trim, a jump, sewn through to the next, or as the program decides. */
export type LinkChoice = "trim" | "jump" | "join" | "auto";
export const LINK_CHOICES: LinkChoice[] = ["trim", "jump", "join", "auto"];

/** The choice in force on an object (trim after wins, as in the engine). */
export const linkChoice = (o: DesignObject): LinkChoice => (o.trimAfter ? "trim" : (o.link ?? "auto"));

/**
 * The connection after an object (contract «b, parte 2»): trim = trimAfter; jump / join =
 * the object's link (module 0's field); auto = neither, the program decides with the trim
 * distance. In Assisted the program decides: no change.
 */
export function setLink(doc: StitchDocument, p: { id: string; link: LinkChoice }): StitchDocument {
  if (currentMode() === "assisted" || !LINK_CHOICES.includes(p.link)) return doc;
  return patchObject(doc, p.id, (o) => {
    const want = p.link === "trim" || p.link === "auto" ? undefined : p.link;
    if (o.trimAfter === (p.link === "trim") && o.link === want) return o;
    const base = personsTrim(without(o, "link"));
    if (p.link === "trim") return { ...base, trimAfter: true };
    if (p.link === "auto") return { ...base, trimAfter: false };
    return { ...base, trimAfter: false, link: p.link };
  });
}

// ---- the Layers' options, in the Sequence panel (interface 0.3, i3.3) ----

/** A document whose objects `ids` get `patch`; the same document when none changes. */
function patchAll(doc: StitchDocument, ids: string[], patch: (o: DesignObject) => Partial<DesignObject> | null): StitchDocument {
  const set = new Set(ids);
  let changed = false;
  const objects = doc.objects.map((o) => {
    if (!set.has(o.id)) return o;
    const p = patch(o);
    if (!p || Object.entries(p).every(([k, v]) => o[k as keyof DesignObject] === v)) return o;
    changed = true;
    return { ...o, ...p };
  });
  return changed ? { ...doc, objects } : doc;
}

/** Show or hide objects (a row, a lettering, a group). */
export const setVisible = (doc: StitchDocument, p: { ids: string[]; visible: boolean }) => patchAll(doc, p.ids, () => ({ visible: !!p.visible }));

/** Show only these objects (alt-click on an eye); again: show everything (Filum's solo). */
export function showOnly(doc: StitchDocument, p: { ids: string[] }): StitchDocument {
  const next = solo(doc, p.ids);
  return next.objects.every((o, i) => o === doc.objects[i]) ? doc : next;
}

/** Lock or unlock objects. */
export const setLocked = (doc: StitchDocument, p: { ids: string[]; locked: boolean }) => patchAll(doc, p.ids, () => ({ locked: !!p.locked }));
/** NOVAstitch (module m, B96): the lock's three states, Libero, Bloccato, «Non ottimizzare» (core/noOptimize.ts). */
export function setOptimize(doc: StitchDocument, p: { ids: string[]; state: OptimizeState }): StitchDocument {
  const set = new Set(p.ids);
  let changed = false;
  const objects = doc.objects.map((o) => {
    if (!set.has(o.id)) return o;
    const n = withOptimize(o, p.state);
    if (JSON.stringify(n) === JSON.stringify(o)) return o;
    changed = true;
    return n;
  });
  return changed ? { ...doc, objects } : doc;
}

/** A group's name; empty, or the name the group would get anyway: its own name goes (as in Filum's Layers). */
export function renameGroup(doc: StitchDocument, p: { group: string; name: string }): StitchDocument {
  const names = doc.groupNames ?? {};
  const name = (p.name ?? "").trim();
  if ((names[p.group] ?? "") === name) return doc;
  const auto = !name || name === groupInfo(doc.objects, { ...names, [p.group]: "" }, doc.groupParents).get(p.group)?.name;
  const { [p.group]: _, ...rest } = names;
  const next = auto ? rest : { ...rest, [p.group]: name };
  if (JSON.stringify(next) === JSON.stringify(names)) return doc;
  return { ...doc, groupNames: Object.keys(next).length ? next : undefined };
}

// ---- registration ----

export const COMMANDS: Command<never>[] = [
  { id: "b.reorder", label: { it: "Cambia l'ordine di cucitura", en: "Change the sewing order" }, apply: reorder },
  { id: "b.setTies", label: { it: "Fermature", en: "Lock stitches" }, apply: setTies },
  { id: "b.setLock", label: { it: "Forma della fermatura", en: "Lock stitch shape" }, apply: setLock },
  { id: "b.setTrimAfter", label: { it: "Rasafilo dopo", en: "Trim after" }, apply: setTrimAfter },
  { id: "b.setStopAfter", label: { it: "Stop dopo", en: "Stop after" }, apply: setStopAfter },
  { id: "b.setVisible", label: { it: "Mostra o nascondi", en: "Show or hide" }, apply: setVisible },
  { id: "b.showOnly", label: { it: "Mostra solo questo", en: "Show only this" }, apply: showOnly },
  { id: "b.setLocked", label: { it: "Blocca o sblocca", en: "Lock or unlock" }, apply: setLocked },
  { id: "b.setOptimize", label: { it: "Libero, bloccato o non ottimizzare", en: "Free, locked or do not optimise" }, apply: setOptimize },
  { id: "b.renameGroup", label: { it: "Rinomina il gruppo", en: "Rename the group" }, apply: renameGroup },
  { id: "b.setLink", label: { it: "Collegamento al successivo", en: "Connection to the next" }, apply: setLink },
  { id: "b.setStart", label: { it: "Partenza", en: "Start point" }, apply: setStart },
  { id: "b.setEnd", label: { it: "Arrivo", en: "End point" }, apply: setEnd },
] as unknown as Command<never>[];

/** Registers the commands of module b; returns the function that removes them. */
export function registerSequenceCommands(): () => void {
  const offs = COMMANDS.map((c) => registerCommand(c));
  return () => offs.forEach((off) => off());
}
