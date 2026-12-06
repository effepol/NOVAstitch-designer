// Module p, phase 2, letterings: module 0's named commands 0.text.add and 0.text.set (one Undo step each,
// the same lettering the Lettering panel makes, with today's lettering) and its list of fonts: the bundled
// ones, the downloads, the user's (the FONT folder and imported fonts). The letters take a moment to make,
// so these run with runCommandAsync. Module k's sewing «a rami» comes later, through 0.text.set.

import { useStore } from "../../../store";
import { objectBounds } from "../../../lib/geometry";
import { members } from "../../../lib/text";
import type { DesignObject } from "../../../types";
import { CommandError, runCommandAsync } from "../../core/commands";
import { availableFonts, type FontLists } from "../../core/textCommands";
import { t } from "../../core/i18n";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

/** The letterings of the design, as read_design gives them: group, text, font, height, spacings, objects. */
export function letterings(objects: DesignObject[] = useStore.getState().doc.objects): Record<string, unknown>[] {
  const seen = new Map<string, DesignObject[]>();
  for (const o of objects) if (o.text?.group) seen.set(o.text.group, [...(seen.get(o.text.group) ?? []), o]);
  return [...seen.entries()].map(([group, objs]) => {
    const s = objs[0].text!;
    return { group, text: s.content, font: s.font, height: s.size, letter_spacing: s.letterSpacing, word_spacing: s.wordSpacing ?? 0, line_spacing: s.lineSpacing, objects: objs.map((o) => o.id), box: boxOfAll(objs) };
  });
}

function boxOfAll(objs: DesignObject[]) {
  const bs = objs.map((o) => objectBounds(o)).filter((b): b is NonNullable<typeof b> => !!b);
  if (!bs.length) return null;
  const x = Math.min(...bs.map((b) => b.x));
  const y = Math.min(...bs.map((b) => b.y));
  const r = (v: number) => Math.round(v * 100) / 100;
  return { x: r(x), y: r(y), w: r(Math.max(...bs.map((b) => b.x + b.w)) - x), h: r(Math.max(...bs.map((b) => b.y + b.h)) - y) };
}

function lettering(group: string): Record<string, unknown> {
  const l = letterings().find((x) => x.group === group)!;
  const hoop = useStore.getState().doc.hoop;
  const b = l.box as { x: number; y: number; w: number; h: number } | null;
  const inside = !b || (b.x >= 0 && b.y >= 0 && b.x + b.w <= hoop.width && b.y + b.h <= hoop.height);
  return { ...l, inside_hoop: inside };
}

export async function listFonts(lists?: FontLists): Promise<Record<string, unknown>> {
  return { fonts: await availableFonts(lists) };
}

export async function addText(a: Args): Promise<Record<string, unknown>> {
  const before = new Set(useStore.getState().doc.objects.map((o) => o.id));
  const p: Args = { text: a.text, height: a.height, position: a.position };
  if (a.font !== undefined) p.font = a.font;
  if (a.thread !== undefined) p.thread = a.thread;
  await runCommandAsync("0.text.add", p);
  const made = useStore.getState().doc.objects.filter((o) => !before.has(o.id));
  const group = made.find((o) => o.text?.group)?.text?.group;
  if (!group) return refuse("no_letters", "p.tool.text_none");
  // as the Lettering tool does: the new lettering is selected
  useStore.setState({ selection: made.map((o) => o.id), nodeSel: [] });
  return { ...lettering(group), ...state() };
}

const SET_NAMES: Record<string, string> = { text: "text", font: "font", height: "height", letter_spacing: "letterSpacing", word_spacing: "wordSpacing", line_spacing: "lineSpacing" };

export async function setText(a: Args): Promise<Record<string, unknown>> {
  const group = String(a.group);
  if (!members(useStore.getState().doc.objects, group).length) refuse("not_found", "p.tool.text_not_found", { group }, "group");
  const p: Args = { group };
  for (const [k, f] of Object.entries(SET_NAMES)) if (a[k] !== undefined) p[f] = a[k];
  if (Object.keys(p).length === 1) refuse("bad_argument", "p.tool.text_nothing", {}, "text");
  const before = useStore.getState().doc;
  await runCommandAsync("0.text.set", p);
  return { changed: useStore.getState().doc !== before, ...lettering(group), ...state() };
}
