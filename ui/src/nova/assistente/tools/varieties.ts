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
  varietyList,
  varietyPatch,
  type Patch,
  type VarietyKind,
} from "../../varieties/varieties";
import "../../varieties/texts";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

/** What read_design says of an object's variety; null when its stitch takes none. */
export function varietyOf(st: StitchParams): Record<string, unknown> | null {
  const kind = kindOf(st);
  if (!kind) return null;
  const s = st as unknown as Record<string, unknown>;
  return { kind, variety: varietyInUse(st, kind), random: randomOn(st, kind), ...(kind === "satin" ? { bisatin: !!s.bisatin } : {}) };
}

/** The choices for each kind: «Normale», the library (program and user), tatami's carvings. */
export function listVarieties(): Record<string, unknown> {
  const lang = getLanguage();
  const of = (kind: VarietyKind) => [
    { id: NORMAL_ID, name: t("n.normal") },
    ...varietyList(kind).map((v) => ({ id: v.id, name: v.name[lang], ...(v.user ? { user: true } : {}) })),
    ...(kind === "tatami" ? CARVINGS.map((c) => ({ id: carveId(c), name: t(`n.carve.${c}`) })) : []),
  ];
  return { tatami: of("tatami"), satin: of("satin") };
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
      return { id: now.id, name: now.name, ...varietyOf(now.stitch) };
    }),
    ...state(),
  };
}
