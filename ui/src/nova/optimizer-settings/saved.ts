// Module q (rev 2782): the optimizer's settings kept with a name: a preset of type «optimizer» (SPEC §15) in the person's
// folder, with every row of the panel as the design has it.

import { machineSettings, machineSettingValue, withSetting } from "../core/machineSettings";
import { canonical, newId } from "../preset-files/identity";
import type { Data, Preset } from "../preset-files/types";
import { knownData } from "../preset-files/check";
import { presetFolder } from "../preset-creator/store";
import { useStore } from "../../store";
import type { NovaOptimizer } from "../../types";

/** Every row's value: the design's, or the program's where the design has none. */
export const settingsOf = (o: NovaOptimizer | undefined): NovaOptimizer => machineSettings().reduce<NovaOptimizer>((out, e) => withSetting(out, e.key, machineSettingValue(e, o)), {});

/** What a preset sets: its rows; those it does not name, as the program has them. */
export const settingsIn = (p: Preset | null): NovaOptimizer => settingsOf(p ? (knownData(p, { optimizer: machineSettings() }).data as NovaOptimizer) : undefined);

export const sameSettings = (a: NovaOptimizer | undefined, b: NovaOptimizer | undefined): boolean => canonical(settingsOf(a)) === canonical(settingsOf(b));

/** The design's settings become the preset's (null: the program's own), in one step; what no row edits stays. */
export function applySettings(p: Preset | null): void {
  const next = settingsIn(p);
  useStore.getState().commit((d) => {
    const had = d.nova?.optimizer;
    return { ...d, nova: { ...d.nova!, schemaVersion: d.nova?.schemaVersion ?? 1, optimizer: { ...had, ...next, ...(next.thresholds ? { thresholds: { ...had?.thresholds, ...next.thresholds } } : {}) } } };
  });
}

/** Keeps the design's settings under a name; one of the person's with that name takes the new values. */
export async function keepSettings(name: string): Promise<Preset> {
  const f = await presetFolder();
  const data = settingsOf(useStore.getState().doc.nova?.optimizer) as unknown as Data;
  const plain = (s: string) => s.normalize("NFC").trim().toLowerCase();
  const had = f.list("optimizer").find((p) => plain(p.name) === plain(name));
  return f.save(had ? { ...had, data } : { type: "optimizer", id: newId(), rev: 1, name: name.trim(), data });
}
export const forgetSettings = async (id: string): Promise<boolean> => (await presetFolder()).remove(id);
