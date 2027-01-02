// Base values for new designs (module 0; contract rev 1896, extended rev 1978/1979). Four values a new design
// starts with: «Sew through up to» and «Trim jumps over» (the design's machine), «Margin under fills» and
// «Pieces over the sewing allowed up to» (the design's nova.optimizer: fillMargin and
// thresholds.overMax, rev 1989; module r's rows). The user sets them in
// Preferences ▸ Optimise ▸ Base values for new designs, or saves the open design's with the Machine section's
// button. A new design takes the factory values, then the machine chosen for new designs, then these (the last
// wins). Designs already saved keep their own values. Kept in the program's settings (core.machineBase), never
// in a design. Each value has a recommended range: outside it the value is accepted, with a yellow warning,
// here and in the design panel's rows.

import { useSyncExternalStore } from "react";
import { useStore } from "../../store";
import type { StitchDocument } from "../../types";
import type { Prefs } from "./prefs";
import { Num, Row } from "../../components/ui";
import { getLanguage, t as coreT, useLanguage } from "./i18n";

/** The settings key. */
export const MACHINE_BASE_PREF = "core.machineBase";

/** The fields a base can hold. */
export interface MachineBase {
  sewThrough?: number;
  trimDistance?: number;
  fillMargin?: number;
  /** nova.optimizer.thresholds.overMax (rev 1989). */
  overMax?: number;
}
export type BaseKey = keyof MachineBase;

/** Each value: where it goes in a design, NOVAstitch's value, the recommended range and the input's limits. */
export const BASE_FIELDS: {
  key: BaseKey;
  in: "machine" | "optimizer" | "thresholds";
  value: number;
  advised: [number, number];
  step: number;
  min: number;
  max?: number;
  label: string;
}[] = [
  { key: "sewThrough", in: "machine", value: 3, advised: [2, 4], step: 0.5, min: 0, label: "core.base.sew_through" },
  { key: "trimDistance", in: "machine", value: 10, advised: [6, 12], step: 0.5, min: 0.5, label: "core.base.trim" },
  { key: "fillMargin", in: "optimizer", value: 1, advised: [0.8, 1.5], step: 0.1, min: 0, max: 5, label: "core.base.fill_margin" },
  { key: "overMax", in: "thresholds", value: 1, advised: [0.5, 1.5], step: 0.1, min: 0, max: 5, label: "core.base.over_sewn" },
];
const field = (k: BaseKey) => BASE_FIELDS.find((f) => f.key === k)!;

/** NOVAstitch's values: what a new design starts with when the user has none. */
export const NOVA_BASE: Required<MachineBase> = Object.fromEntries(BASE_FIELDS.map((f) => [f.key, f.value])) as Required<MachineBase>;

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
  for (const f of BASE_FIELDS) {
    const x = num(o[f.key]);
    if (x !== undefined) out[f.key] = x;
  }
  return Object.keys(out).length ? out : null;
}

/** The user's base values, or null (NOVAstitch's). */
export const machineBase = (): MachineBase | null => base;

/** The value a new design starts with. */
export const baseValue = (k: BaseKey): number => base?.[k] ?? NOVA_BASE[k];

/** Outside the recommended range (accepted, with a yellow warning). */
export function outsideAdvised([lo, hi]: readonly [number, number], v: number): boolean {
  return v < lo - 1e-9 || v > hi + 1e-9;
}

/** The recommended range of a base value. */
export const advisedOf = (k: BaseKey): [number, number] => field(k).advised;

/** «2–4 mm», «0,8–1,5 mm» in Italian. */
export function advisedText([lo, hi]: readonly [number, number]): string {
  const n = (x: number) => (getLanguage() === "it" ? String(x).replace(".", ",") : String(x));
  return `${n(lo)}–${n(hi)} ${coreT("core.unit.mm")}`;
}

/** At start: the base values saved last time; changes are saved there. */
export function loadMachineBase(p: Prefs): void {
  base = clean(p.get(MACHINE_BASE_PREF));
  saveTo = p;
  changed();
}

async function store(next: MachineBase | null): Promise<void> {
  if (saveTo) {
    if (next) await saveTo.set(MACHINE_BASE_PREF, next);
    else await saveTo.remove(MACHINE_BASE_PREF, () => true);
  }
  base = next;
  changed();
}

/** One value from Preferences: the four are saved (the others as they are now). */
export function setBaseValue(k: BaseKey, v: number): Promise<void> {
  const all = Object.fromEntries(BASE_FIELDS.map((f) => [f.key, baseValue(f.key)])) as MachineBase;
  return store(clean({ ...all, [k]: v }));
}

/** «Use as the base for new designs»: the open design's four values. */
export function saveMachineBase(doc: Readonly<StitchDocument> = useStore.getState().doc): Promise<void> {
  const o = doc.nova?.optimizer;
  return store(
    clean({
      sewThrough: doc.machine.sewThrough ?? NOVA_BASE.sewThrough,
      trimDistance: doc.machine.trimDistance,
      fillMargin: o?.fillMargin ?? NOVA_BASE.fillMargin,
      overMax: o?.thresholds?.overMax ?? NOVA_BASE.overMax,
    }),
  );
}

/** «Restore the NOVAstitch values»: no base values of the user's any more. */
export const clearMachineBase = (): Promise<void> => store(null);

/** A new design with the user's base values over the factory's and the profile's. */
export function withMachineBase(d: StitchDocument): StitchDocument {
  if (!base) return d;
  const pick = (where: "machine" | "optimizer" | "thresholds") =>
    Object.fromEntries(BASE_FIELDS.filter((f) => f.in === where && base![f.key] !== undefined).map((f) => [f.key, base![f.key]]));
  const opt = pick("optimizer");
  const th = pick("thresholds");
  const out: StitchDocument = { ...d, machine: { ...d.machine, ...pick("machine") } };
  if (Object.keys(opt).length || Object.keys(th).length) {
    const was = d.nova?.optimizer;
    out.nova = {
      ...d.nova!,
      schemaVersion: d.nova?.schemaVersion ?? 1,
      optimizer: { ...was, ...opt, ...(Object.keys(th).length ? { thresholds: { ...was?.thresholds, ...th } } : {}) },
    };
  }
  return out;
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const useMachineBase = () => useSyncExternalStore(subscribe, machineBase, machineBase);

const report = (what: string) => (e: unknown) => console.warn(`nova: ${what}`, e);

/** Beside a value: the recommended range, in yellow when the value is outside it. */
export function AdvisedNote({ advised, value }: { advised: readonly [number, number]; value: number }) {
  useLanguage();
  const out = outsideAdvised(advised, value);
  return (
    <span data-nova="core" data-nova-advised={out ? "out" : "in"} className="hint" style={{ display: "block", ...(out ? { color: "var(--warning-text)" } : {}) }}>
      {out ? `⚠ ${coreT("core.base.outside", { range: advisedText(advised) })}` : coreT("core.base.advised", { range: advisedText(advised) })}
    </span>
  );
}

/** The two commands at the end of the thresholds, in the Machine section. */
export function MachineBaseButtons() {
  const b = useMachineBase();
  return (
    <div data-nova="core" className="dz-inline" style={{ flexWrap: "wrap", gap: 6, margin: "4px 0" }}>
      <button className="btn sm" title={coreT("core.machine.base_use_title")} onClick={() => saveMachineBase().catch(report("the base values could not be saved"))}>
        {coreT("core.machine.base_use")}
      </button>
      <button className="btn sm" disabled={!b} title={coreT("core.base.restore_title")} onClick={() => clearMachineBase().catch(report("the base values could not be cleared"))}>
        {coreT("core.base.restore")}
      </button>
    </div>
  );
}

/** Preferences ▸ Optimise ▸ Base values for new designs: the four values and «Restore the NOVAstitch values». */
export function BaseValuesRows() {
  const b = useMachineBase();
  useLanguage();
  const mm = coreT("core.unit.mm");
  return (
    <>
      {BASE_FIELDS.map((f) => {
        const v = baseValue(f.key);
        return (
          <Row key={f.key} label={coreT(f.label)} title={coreT(`${f.label}_title`)}>
            <Num value={v} unit={mm} step={f.step} min={f.min} max={f.max} onChange={(x) => setBaseValue(f.key, x).catch(report("the base values could not be saved"))} />
            <AdvisedNote advised={f.advised} value={v} />
          </Row>
        );
      })}
      <div className="dz-inline" style={{ flexWrap: "wrap", gap: 6, margin: "4px 0" }}>
        <button className="btn sm" disabled={!b} title={coreT("core.base.restore_title")} onClick={() => clearMachineBase().catch(report("the base values could not be cleared"))}>
          {coreT("core.base.restore")}
        </button>
      </div>
    </>
  );
}
