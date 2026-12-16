// Module p, phase 2, order and starts: module b's named commands (b.reorder, b.setStart / b.setEnd,
// b.setTies, b.setLink), one Undo step each. The sewing order is the order of the objects in the design.
// A point left out is the one the user marked with Indica. In Assisted the program keeps the ties and
// the connections (module b): the tools say so instead of answering as if done.

import { useStore } from "../../../store";
import type { DesignObject, Vec2 } from "../../../types";
import { CommandError, runCommand } from "../../core/commands";
import { currentMode } from "../../core/mode";
import { t } from "../../core/i18n";
import { linkChoice, tiesOf } from "../../sequence/commands";
import { getIndicated } from "../indica";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

function objectOf(id: string, field = "id"): DesignObject {
  const o = useStore.getState().doc.objects.find((x) => x.id === id);
  if (!o) refuse("not_found", "p.tool.not_found", { id }, field);
  return o!;
}

function unlocked(id: string): DesignObject {
  const o = objectOf(id);
  if (o.locked) refuse("locked", "p.tool.locked", { name: o.name }, "id");
  return o;
}

/** The sewing order as the model reads it: place (from 1), id, name. */
export const sewingOrder = () => useStore.getState().doc.objects.map((o, i) => ({ place: i + 1, id: o.id, name: o.name }));

/** What an object has about its sewing: start, end, ties, the connection after it. */
export const sewingOf = (o: DesignObject) => ({ start: o.start ?? null, end: o.end ?? null, ties: tiesOf(o), link: linkChoice(o) });

export function setOrder(a: Args): Record<string, unknown> {
  const ids = [...new Set(a.ids as string[])];
  for (const id of ids) objectOf(id, "ids");
  const before = useStore.getState().doc;
  // a place past the end is not moved to the end in silence (battery of 07/12): refused with the last place
  const last = before.objects.filter((o) => !ids.includes(o.id)).length + 1;
  if (Number(a.place) > last) refuse("out_of_range", "p.tool.order_place_too_big", { place: Number(a.place), last }, "place");
  // On an optimized design module 0 blocks every move that touches Ottimizza's objects (b.reorder, PR 4, rev 2231):
  // a CommandError "optimized". The model is told that De-ottimizza is the user's to confirm; it does not run it.
  try {
    runCommand("b.reorder", { ids, toIndex: Number(a.place) - 1 });
  } catch (e) {
    if (e instanceof CommandError && e.code === "optimized") refuse("optimized", "p.tool.order_optimized", {}, "ids");
    throw e;
  }
  const changed = useStore.getState().doc !== before;
  return { changed, order: sewingOrder(), ...state() };
}

export function setStartEnd(a: Args): Record<string, unknown> {
  const o = unlocked(String(a.id));
  const which = a.which === "end" ? "end" : "start";
  let point: Vec2 | null;
  if (a.automatic === true) {
    if (a.point !== undefined) refuse("bad_argument", "p.tool.point_or_automatic", {}, "automatic");
    point = null;
  } else if (Array.isArray(a.point)) point = [a.point[0] as number, a.point[1] as number];
  else {
    const ind = getIndicated();
    if (!ind) refuse("no_point", "p.tool.no_point", {}, "point");
    if (!("point" in ind!)) refuse("no_point", "p.tool.area_not_point", {}, "point");
    point = (ind as { point: Vec2 }).point;
  }
  const doc = useStore.getState().doc;
  if (point && (point[0] < 0 || point[1] < 0 || point[0] > doc.hoop.width || point[1] > doc.hoop.height)) refuse("outside_hoop", "p.tool.point_outside", {}, "point");
  runCommand(which === "start" ? "b.setStart" : "b.setEnd", { id: o.id, point });
  return { id: o.id, name: o.name, ...sewingOf(objectOf(o.id)), ...state() };
}

export function setTies(a: Args): Record<string, unknown> {
  const o = unlocked(String(a.id));
  if (currentMode() === "assisted") refuse("assisted_mode", "p.tool.assisted_ties", {}, "ties");
  runCommand("b.setTies", { id: o.id, ties: a.ties });
  return { id: o.id, name: o.name, ...sewingOf(objectOf(o.id)), ...state() };
}

export function setConnection(a: Args): Record<string, unknown> {
  const o = unlocked(String(a.id));
  if (currentMode() === "assisted") refuse("assisted_mode", "p.tool.assisted_link", {}, "link");
  runCommand("b.setLink", { id: o.id, link: a.link });
  return { id: o.id, name: o.name, ...sewingOf(objectOf(o.id)), ...state() };
}
