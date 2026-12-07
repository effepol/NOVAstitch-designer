// Base values of the Machine section (module 0; contract rev 1896): the user saves the open
// design's two connection thresholds («Sew through up to», «Trim jumps over») as the values
// every new design starts with. A new design takes the factory values, then the machine chosen
// for new designs (Preferences ▸ Export), then these (the last wins). Designs already saved keep
// their own values. Kept in the program's settings (core.machineBase), never in a design.

import { useSyncExternalStore } from "react";
import { useStore } from "../../store";
import type { StitchDocument } from "../../types";
import type { Prefs } from "./prefs";
import { t as coreT } from "./i18n";

/** The settings key. */
export const MACHINE_BASE_PREF = "core.machineBase";

/** The fields a base can hold. */
export interface MachineBase {
  sewThrough?: number;
  trimDistance?: number;
}

let base: MachineBase | null = null;
let saveTo: Prefs | null = null;
const listeners = new Set<() => void>();
const changed = () => {
  for (const fn of [...listeners]) fn();
};

const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined);

/** Only the known fields, with valid numbers; null when none is left. */
function clean(v: unknown): MachineBase | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const out: MachineBase = {};
  const s = num(o.sewThrough);
  const t = num(o.trimDistance);
  if (s !== undefined) out.sewThrough = s;
  if (t !== undefined) out.trimDistance = t;
  return Object.keys(out).length ? out : null;
}

/** The user's base values, or null (the factory values). */
export const machineBase = (): MachineBase | null => base;

/** At start: the base values saved last time; changes are saved there. */
export function loadMachineBase(p: Prefs): void {
  base = clean(p.get(MACHINE_BASE_PREF));
  saveTo = p;
  changed();
}

/** «Use as the base for new designs»: the open design's two thresholds. */
export async function saveMachineBase(doc: Readonly<StitchDocument> = useStore.getState().doc): Promise<void> {
  const next = clean({ sewThrough: doc.machine.sewThrough ?? 3, trimDistance: doc.machine.trimDistance });
  if (saveTo) await saveTo.set(MACHINE_BASE_PREF, next);
  base = next;
  changed();
}

/** «Back to factory values»: no base values any more. */
export async function clearMachineBase(): Promise<void> {
  if (saveTo) await saveTo.remove(MACHINE_BASE_PREF, () => true);
  base = null;
  changed();
}

/** A new design with the user's base values over the factory's and the profile's. */
export const withMachineBase = (d: StitchDocument): StitchDocument => (base ? { ...d, machine: { ...d.machine, ...base } } : d);

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const useMachineBase = () => useSyncExternalStore(subscribe, machineBase, machineBase);

const report = (what: string) => (e: unknown) => console.warn(`nova: ${what}`, e);

/** The two commands at the end of the thresholds, in the Machine section. */
export function MachineBaseButtons() {
  const b = useMachineBase();
  return (
    <div data-nova="core" className="dz-inline" style={{ flexWrap: "wrap", gap: 6, margin: "4px 0" }}>
      <button className="btn sm" title={coreT("core.machine.base_use_title")} onClick={() => saveMachineBase().catch(report("the base values could not be saved"))}>
        {coreT("core.machine.base_use")}
      </button>
      <button className="btn sm" disabled={!b} title={coreT("core.machine.base_factory_title")} onClick={() => clearMachineBase().catch(report("the base values could not be cleared"))}>
        {coreT("core.machine.base_factory")}
      </button>
    </div>
  );
}

/** Preferences ▸ Export, under the machine for new designs: which base values are on. */
export function MachineBaseRow() {
  const b = useMachineBase();
  const mm = coreT("core.unit.mm");
  return (
    <div data-nova="core" className="dz-inline" style={{ flexWrap: "wrap", gap: 6 }}>
      <span className="hint">
        {b
          ? coreT("core.machine.base_on", { sew: `${b.sewThrough ?? 3} ${mm}`, trim: `${b.trimDistance ?? 10} ${mm}` })
          : coreT("core.machine.base_none")}
      </span>
      {b && (
        <button className="btn sm" title={coreT("core.machine.base_factory_title")} onClick={() => clearMachineBase().catch(report("the base values could not be cleared"))}>
          {coreT("core.machine.base_factory")}
        </button>
      )}
    </div>
  );
}
