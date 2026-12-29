// Module q: the varieties an object can take, as one list for the panel and the
// window: module n's (the program's, the carvings, the person's old files) and
// the person's presets. What a choice does is the command each list already
// had: the same fields, one undo step.

import type { DesignObject, StitchDocument } from "../../types";
import { getCommand, runFromPanel } from "../core/commands";
import { t } from "../core/i18n";
import { nameIn, type Preset } from "../preset-files/types";
import { APPLY_COMMAND, type ApplyParams } from "../variety-creator/apply";
import { hasVariety, myVarietiesFor } from "../variety-creator/mine";
import { carvingEntries, entriesFor, SET_COMMAND } from "../varieties/entries";
import { carvePatch, carvingOf, kindOf, varietyById, varietyInUse, type Patch, type SetParams, type VarietyKind } from "../varieties/varieties";
import { RETIRED } from "../base-presets/base";
import "./texts";
import en from "./en.json";
import { baseFamily, familyOf, FAMILIES, type Family } from "./families";
import it from "./it.json";
import { warningOf } from "./warnings";

export interface Item {
  /** Its name in the favourites and the last used. */
  key: string;
  name: string;
  /** All its names and its family's, as the search reads them. */
  words: string;
  family: Family | null;
  mine: boolean;
  /** What to know before sewing it. */
  warning?: string;
  /** The program's, no longer offered. */
  retired?: boolean;
  /** The object has it. */
  on: boolean;
  /** Its fields, for the picture. */
  data: Patch;
  command: string;
  params: (ids: string[]) => SetParams | ApplyParams;
}

/** Capitals and accents do not count. */
export const plain = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** What the search reads of one: its names and its family's, in both languages. */
export function wordsOf(names: readonly string[], family: Family | null): string {
  return plain([...names, ...(family ? [it, en].map((c) => c[`q.w.family.${family}`]) : [])].join("\n"));
}

export function itemsFor(o: DesignObject, lang: "it" | "en"): Item[] {
  const kind = kindOf(o.stitch);
  if (!kind) return [];
  const used = varietyInUse(o.stitch, kind);
  const own = [...entriesFor(kind, lang), ...(kind === "tatami" ? carvingEntries(o.stitch) : [])].map((e): Item => {
    const v = varietyById(e.id);
    const family = v?.user ? familyOf(v.family) : baseFamily(e.id);
    // the picture of a carving is the same whatever size the object has
    const carving = carvingOf({ ...o.stitch, ...e.patch } as DesignObject["stitch"]);
    return {
      key: e.id,
      // a carving and a variety can have the same name
      name: carving ? t("q.w.carving", { name: e.name }) : e.name,
      words: wordsOf([e.name, ...(v ? [v.name.it, v.name.en] : [])], family),
      family,
      mine: !!v?.user,
      ...(!v?.user && warningOf(e.id) ? { warning: warningOf(e.id)! } : {}),
      ...(!v?.user && RETIRED.has(e.id) ? { retired: true } : {}),
      on: used === e.id,
      data: carving && kind === "tatami" ? carvePatch(carving) : e.patch,
      command: SET_COMMAND,
      params: (ids) => ({ ids, patch: e.patch }),
    };
  });
  const mine = myVarietiesFor(o).map((p): Item => {
    const { type: _type, ...data } = p.data;
    return {
      key: `preset:${p.id}`,
      name: nameIn(p, lang),
      words: wordsOfPreset(p),
      family: familyOf(p.family),
      mine: true,
      on: hasVariety(o, p),
      data,
      command: APPLY_COMMAND,
      params: (ids) => ({ ids, data: p.data, ref: { id: p.id, rev: p.rev } }),
    };
  });
  return [...own, ...mine];
}

export const wordsOfPreset = (p: Preset): string => wordsOf([p.name, ...Object.values(p.names ?? {})], familyOf(p.family));

/** The one the object has: the preset it says it has, or the first that sews the same. */
export function inUse(o: DesignObject, items: readonly Item[]): Item | null {
  const ref = (o.nova as { varietyPreset?: { id?: unknown } } | undefined)?.varietyPreset?.id;
  return items.find((i) => i.on && i.key === `preset:${String(ref)}`) ?? items.find((i) => i.on) ?? null;
}

/** What can be chosen: one no longer offered only for the object that has it, or for whom has it among the favourites. */
export const offered = (items: readonly Item[], starred: readonly string[]): Item[] => items.filter((i) => !i.retired || i.on || starred.includes(i.key));

export const choose = (i: Item, ids: string[]): void => void runFromPanel(i.command, i.params(ids));
/** The design as the choice would leave it, without making it. */
export const tried = (i: Item, ids: string[]) => (doc: StitchDocument): StitchDocument => getCommand(i.command)!.apply(doc, i.params(ids));

export type Shelf = "all" | "starred" | "mine" | Family;

export function onShelf(items: readonly Item[], shelf: Shelf, starred: readonly string[]): Item[] {
  if (shelf === "all") return [...items];
  if (shelf === "starred") return items.filter((i) => starred.includes(i.key));
  if (shelf === "mine") return items.filter((i) => i.mine);
  return items.filter((i) => i.family === shelf);
}
/** The families with something in them, in their order. */
export const familiesIn = (items: readonly Item[]): Family[] => FAMILIES.filter((f) => items.some((i) => i.family === f));

/** Every word written is in one of its names, or in its family's. */
export function search<T extends { words: string }>(items: readonly T[], text: string): T[] {
  const words = plain(text).split(/\s+/).filter(Boolean);
  return items.filter((i) => words.every((w) => i.words.includes(w)));
}

export type { VarietyKind };
