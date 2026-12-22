// Module q, Frame Creator: its work (preset-creator/session.ts) and its ways to
// begin.

import { useStore } from "../../store";
import { getLanguage, t } from "../core/i18n";
import { openPanel } from "../core/openPanels";
import { createSession } from "../preset-creator/session";
import { copyOf, newId } from "../preset-files/identity";
import { nameIn, type Data, type Preset } from "../preset-files/types";
import { myPreset } from "../preset-creator/mine";
import { dataOfDesign, NEW_HOOP } from "./model";

export const HOOP_PANEL = "q.hoop";
export const hoopSession = createSession("hoop");

export const openFrameCreator = (): void => openPanel(HOOP_PANEL);

const fresh = (data: Data): Preset => ({ type: "hoop", id: newId(), rev: 1, name: String(data.name ?? ""), data });

export const startNew = (): void => hoopSession.leave(() => hoopSession.start(fresh({ ...NEW_HOOP })));
export const startCopy = (p: Preset): void => hoopSession.leave(() => hoopSession.start(copyOf(p, t("q.c.copyName", { name: nameIn(p, getLanguage()) }))));
/** The hoop of the design: with no name, since its own is most often a base hoop's. */
export const startFromDesign = (): void => hoopSession.leave(() => hoopSession.start(fresh({ ...dataOfDesign(useStore.getState().doc), name: "" })));

/** «Edit hoop» on one of the person's presets. */
export function editMyHoop(id: string): boolean {
  const p = myPreset(id);
  if (p?.type !== "hoop") return false;
  openFrameCreator();
  if (hoopSession.get().draft?.id !== id) hoopSession.leave(() => hoopSession.start(p, true));
  return true;
}

/** The name in the preset's list and the one the design shows are the same. */
export const rename = (p: Preset, name: string): Preset => ({ ...p, name, data: { ...p.data, name } });
