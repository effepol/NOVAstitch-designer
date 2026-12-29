// Module p, phase 2, varieties: module n's library (the program's varieties and the user's own) and its
// named command n.variety.set, one Undo step. A variety is for tatami or for satin; «Normale» takes it
// away; tatami also has Filum's carvings (carve:…), which are one choice with the variety; «Casuale» and
// «Bisatin» (satin) are switches. All as the «Varietà» fields of the Stitch panel.

import { useStore } from "../../../store";
import type { DesignObject, StitchParams } from "../../../types";
import { CommandError, runCommand } from "../../core/commands";
import { getLanguage, t } from "../../core/i18n";
/** Module n's command (varieties/Panel.tsx: SET_COMMAND). */
const SET_COMMAND = "n.variety.set";
import {
  CARVINGS,
  bisatinPatch,
  carveId,
  carvePatch,
  carvingOf,
  kindOf,
  NORMAL_ID,
  randomOn,
  randomPatch,
  varietyById,
  varietyInUse,
  varietyPatch,
  type Patch,
  type VarietyKind,
} from "../../varieties/varieties";
import "../../varieties/texts";
import { inUse, itemsFor, offered, onShelf, search, type Item } from "../../variety-window/items";
import { FAMILIES, familyOf, type Family } from "../../variety-window/families";
import "../../variety-window/texts";
import { defaultStitch } from "../../../lib/geometry";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

/** What read_design says of an object's variety; null when its stitch takes none. With the object: its family
 *  (#542) and, for one of the user's own varieties made in the Variety Creator, its id («preset:…»). */
export function varietyOf(st: StitchParams, o?: DesignObject): Record<string, unknown> | null {
  const kind = kindOf(st);
  if (!kind) return null;
  const s = st as unknown as Record<string, unknown>;
  const base = { kind, variety: varietyInUse(st, kind), random: randomOn(st, kind), ...(kind === "satin" ? { bisatin: !!s.bisatin } : {}) };
  if (!o) return base;
  const used = inUse(o, itemsFor(o, getLanguage()));
  return { ...base, ...(used?.key.startsWith("preset:") ? { variety: used.key } : {}), family: used?.family ?? null, ...(used?.warning ? { warning: used.warning } : {}) };
}

/** An object of a kind, only to ask the window's list what that kind can take. */
const sample = (kind: VarietyKind): DesignObject =>
  ({ id: "p.sample", name: "", thread: "", visible: true, locked: false, paths: [], trimAfter: false, stopAfter: false, stitch: kind === "tatami" ? { ...defaultStitch("fill"), method: "tatami" } : defaultStitch("satin") }) as unknown as DesignObject;

const listed = (items: readonly Item[]) =>
  items.map((i) => ({ id: i.key, name: i.name, family: i.family, ...(i.mine ? { user: true } : {}), ...(i.warning ? { warning: i.warning } : {}) }));

/** The choices for each kind, as module q's window lists them (#542, #565): «Normale», the program's varieties, the
 *  carvings (tatami), the user's own (old files and the Variety Creator's presets), each with its family and, when it
 *  has one, its warning; not those the window no longer offers. A hundred and more: with no filter (B10) only the
 *  families, with how many each kind has, «Normale» and the user's own; with family, search or kind the varieties. */
export function listVarieties(a: Args = {}): Record<string, unknown> {
  const lang = getLanguage();
  if (a.family !== undefined && !familyOf(a.family)) refuse("bad_argument", "p.tool.variety_family", { families: FAMILIES.join(", ") }, "family");
  const searched = typeof a.search === "string" && a.search.trim() !== "";
  const filtered = a.family !== undefined || searched || a.kind !== undefined;
  // NOVAstitch (module q, data, Architect): not those the window no longer offers
  const all = (kind: VarietyKind) => offered(itemsFor(sample(kind), lang), []);
  if (!filtered) {
    const tat = all("tatami");
    const sat = all("satin");
    const few = (items: Item[]) => listed(items.filter((i) => i.key === NORMAL_ID || i.mine));
    const count = (items: Item[], f: Family) => onShelf(items, f, []).length;
    return {
      families: FAMILIES.map((f) => ({ id: f, name: t(`q.w.family.${f}`), tatami: count(tat, f), satin: count(sat, f) })),
      count: { tatami: tat.length, satin: sat.length },
      tatami: few(tat),
      satin: few(sat),
      message: t("p.tool.variety_ask_filter"),
    };
  }
  const pick = (kind: VarietyKind) => {
    let items = all(kind);
    if (a.family !== undefined) items = onShelf(items, a.family as Family, []);
    if (searched) items = search(items, a.search as string);
    return listed(items);
  };
  const kinds: VarietyKind[] = a.kind === "tatami" || a.kind === "satin" ? [a.kind] : ["tatami", "satin"];
  return { ...Object.fromEntries(kinds.map((k) => [k, pick(k)])), families: FAMILIES.map((f) => ({ id: f, name: t(`q.w.family.${f}`) })) };
}

function targets(a: Args): DesignObject[] {
  const doc = useStore.getState().doc;
  let ids: string[];
  if (Array.isArray(a.ids) && a.ids.length) ids = a.ids as string[];
  else {
    ids = useStore.getState().selection;
    if (!ids.length) refuse("no_objects", "p.tool.no_objects", {}, "ids");
  }
  return ids.map((id) => {
    const o = doc.objects.find((x) => x.id === id);
    if (!o) refuse("not_found", "p.tool.not_found", { id }, "ids");
    if (o!.locked) refuse("locked", "p.tool.locked", { name: o!.name }, "ids");
    return o!;
  });
}

export function setVariety(a: Args): Record<string, unknown> {
  if (a.variety === undefined && a.random === undefined && a.bisatin === undefined) refuse("bad_argument", "p.tool.variety_nothing", {}, "variety");
  const objs = targets(a);
  const none = objs.find((o) => !kindOf(o.stitch));
  if (none) refuse("no_variety", "p.tool.variety_none", { name: none.name }, "ids");
  const kind = kindOf(objs[0].stitch)!;
  if (objs.some((o) => kindOf(o.stitch) !== kind)) refuse("mixed_kinds", "p.tool.variety_mixed", {}, "ids");

  // one of the user's own varieties from the Variety Creator: module q's command, as the window applies it
  if (typeof a.variety === "string" && a.variety.startsWith("preset:")) {
    if (a.random !== undefined || a.bisatin !== undefined) refuse("bad_argument", "p.tool.variety_preset_alone", {}, "variety");
    const item = itemsFor(objs[0], getLanguage()).find((i) => i.key === a.variety);
    if (!item) refuse("unknown_variety", "p.tool.variety_unknown", { id: a.variety }, "variety");
    const before = useStore.getState().doc;
    runCommand(item!.command, item!.params(objs.map((o) => o.id)));
    const doc = useStore.getState().doc;
    return { changed: doc !== before, objects: objs.map((o) => doc.objects.find((x) => x.id === o.id)!).map((now) => ({ id: now.id, name: now.name, ...varietyOf(now.stitch, now) })), ...state() };
  }
  let patch: Patch = {};
  let carving = false;
  if (a.variety !== undefined) {
    const id = String(a.variety);
    const c = CARVINGS.find((x) => carveId(x) === id);
    if (c) {
      if (kind !== "tatami") refuse("wrong_kind", "p.tool.variety_kind", { id, kind }, "variety");
      // the size each object has stays; one patch for all: the size only when none has one
      patch = carvePatch(c, objs[0].stitch);
      carving = true;
    } else if (id === NORMAL_ID) patch = varietyPatch(kind, null);
    else {
      const v = varietyById(id);
      if (!v) refuse("unknown_variety", "p.tool.variety_unknown", { id }, "variety");
      if (v!.type !== kind) refuse("wrong_kind", "p.tool.variety_kind", { id, kind }, "variety");
      // a variety the window no longer offers (#565): only on objects that have it already, as the window
      const off = objs.find((o) => itemsFor(o, getLanguage()).some((i) => i.key === id && i.retired && !i.on));
      if (off) refuse("retired", "p.tool.variety_retired", { name: off.name }, "variety");
      patch = varietyPatch(kind, v!);
    }
  } else carving = kind === "tatami" && objs.some((o) => !!carvingOf(o.stitch));
  if (a.random !== undefined) {
    if (a.random === true && carving) refuse("bad_argument", "p.tool.variety_random_carve", {}, "random");
    patch = { ...patch, ...randomPatch(kind, a.random === true) };
  }
  if (a.bisatin !== undefined) {
    if (kind !== "satin") refuse("wrong_kind", "p.tool.variety_bisatin", {}, "bisatin");
    patch = { ...patch, ...bisatinPatch(a.bisatin === true) };
  }
  const before = useStore.getState().doc;
  runCommand(SET_COMMAND, { ids: objs.map((o) => o.id), patch });
  const doc = useStore.getState().doc;
  return {
    changed: doc !== before,
    objects: objs.map((o) => {
      const now = doc.objects.find((x) => x.id === o.id)!;
      return { id: now.id, name: now.name, ...varietyOf(now.stitch, now) };
    }),
    ...state(),
  };
}
