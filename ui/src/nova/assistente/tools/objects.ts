// Module p, phase 1 (P5b): select, delete, duplicate, thread and colour. Delete, duplicate and thread are
// module 0's named commands (0.objects.delete, 0.objects.duplicate, 0.object.setThread), one Undo step
// each; the selection is not part of the design (no step), as clicking objects is not.

import { useStore } from "../../../store";
import { CommandError, runCommand } from "../../core/commands";
import { t } from "../../core/i18n";
import { boxOf, offHoop } from "./design";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

function targets(a: Args): string[] {
  if (Array.isArray(a.ids) && a.ids.length) return a.ids as string[];
  const sel = useStore.getState().selection;
  if (!sel.length) refuse("no_objects", "p.tool.no_objects", {}, "ids");
  return sel;
}

const brief = (ids: string[]) =>
  useStore
    .getState()
    .doc.objects.filter((o) => ids.includes(o.id))
    .map((o) => ({ id: o.id, name: o.name, thread: o.thread, box: boxOf(o) }));

export function selectObjects(a: Args): Record<string, unknown> {
  const doc = useStore.getState().doc;
  let ids: string[];
  if (a.all === true) {
    if (a.ids !== undefined) refuse("bad_argument", "p.tool.all_or_ids", {}, "all");
    ids = doc.objects.filter((o) => o.visible).map((o) => o.id);
  } else {
    ids = (a.ids as string[] | undefined) ?? [];
    for (const id of ids) if (!doc.objects.some((o) => o.id === id)) refuse("not_found", "p.tool.not_found", { id }, "ids");
  }
  useStore.setState({ selection: [...new Set(ids)], nodeSel: [] });
  return { selection: brief(useStore.getState().selection) };
}

export function deleteObjects(a: Args): Record<string, unknown> {
  const ids = targets(a);
  // a locked object is never deleted from the chat (Delete would take it with the others)
  const locked = useStore.getState().doc.objects.find((o) => ids.includes(o.id) && o.locked);
  if (locked) refuse("locked", "p.tool.locked", { name: locked.name }, "ids");
  const asked = brief(ids);
  runCommand("0.objects.delete", { ids });
  return { deleted: asked.map((o) => o.name), ...state() };
}

export function duplicateObjects(a: Args): Record<string, unknown> {
  const ids = targets(a);
  const before = new Set(useStore.getState().doc.objects.map((o) => o.id));
  runCommand("0.objects.duplicate", { ids });
  const copies = useStore
    .getState()
    .doc.objects.filter((o) => !before.has(o.id))
    .map((o) => o.id);
  // as Duplicate does: the copies are selected
  useStore.setState({ selection: copies });
  return { copies: brief(copies), design_inside_hoop: offHoop().length === 0, ...state() };
}

export function setThread(a: Args): Record<string, unknown> {
  const ids = targets(a);
  const p: Args = { ids };
  for (const k of ["thread", "color", "name"]) if (a[k] !== undefined) p[k] = a[k];
  runCommand("0.object.setThread", p);
  const d = useStore.getState().doc;
  return { objects: brief(ids), threads: d.threads.map((th) => ({ id: th.id, name: th.name, color: th.color })), ...state() };
}
