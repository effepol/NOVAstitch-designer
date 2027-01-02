// Module q, Varietà Creator: its work (preset-creator/session.ts) and its ways
// to begin.

import { useStore } from "../../store";
import { t } from "../core/i18n";
import { openPanel } from "../core/openPanels";
import { copyOf, newId } from "../preset-files/identity";
import { nameIn, type Data, type Preset } from "../preset-files/types";
import { getLanguage } from "../core/i18n";
import { createSession } from "../preset-creator/session";
import type { DesignObject } from "../../types";
import { dataOfStitch, kindOfStitch, newData, type Kind } from "./model";

export const VARIETY_PANEL = "q.variety";
export const varietySession = createSession("variety");

export const openVarietyCreator = (): void => openPanel(VARIETY_PANEL);

const fresh = (data: Data): Preset => ({ type: "variety", id: newId(), rev: 1, name: "", data });

export const startNew = (kind: Kind): void => varietySession.leave(() => varietySession.start(fresh(newData(kind))));
export const startCopy = (p: Preset): void => varietySession.leave(() => varietySession.start(copyOf(p, t("q.c.copyName", { name: nameIn(p, getLanguage()) }))));

/** The variety of the first object selected that has one. */
export function selectedData(): Data | null {
  const { doc, selection } = useStore.getState();
  for (const o of doc.objects) {
    if (!selection.includes(o.id)) continue;
    const d = dataOfStitch(o.stitch);
    if (d) return d;
  }
  return null;
}
/** «Create variety» beside an object's list: its variety, or a new one of its kind. */
export function startFromObject(o: DesignObject): void {
  const kind = kindOfStitch(o.stitch);
  if (kind) varietySession.leave(() => varietySession.start(fresh(dataOfStitch(o.stitch) ?? newData(kind))));
}
export function startFromSelection(): void {
  const d = selectedData();
  if (d) varietySession.leave(() => varietySession.start(fresh(d)));
  else varietySession.say("error", t("q.v.selection.none"));
}
