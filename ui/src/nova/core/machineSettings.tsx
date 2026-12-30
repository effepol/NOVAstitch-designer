// Rows a module adds to the Machine section of the Design tab (module 0; contract rev 1888, for module r's
// optimizer). Each row edits one value of the design's nova.optimizer: a number, a switch or a choice.
// The value is saved with the design (one commit, one Undo step); absent in the design, the row shows the
// entry's default. Rows appear in their own section, after Filum's, in `order`; nothing registered,
// nothing is shown and the Design tab is as before.

import { useSyncExternalStore } from "react";
import type { NovaOptimizer, NovaThresholds } from "../../types";
import { useStore } from "../../store";
import { Num, Row, Section, Toggle } from "../../components/ui";
import { t as filumT } from "../i18n/filum";
import { t } from "./i18n";
import { NovaSlot } from "./Slot"; // NOVAstitch
import { AdvisedNote } from "./machineBase";

/** A field of nova.optimizer, or one of its thresholds as "thresholds.<name>" (rev 1989: thresholds.overMax). */
export type Key = Exclude<keyof NovaOptimizer, "preset" | "thresholds"> | `thresholds.${keyof NovaThresholds}`;

const threshold = (key: Key): keyof NovaThresholds | null => (key.startsWith("thresholds.") ? (key.slice(11) as keyof NovaThresholds) : null);

interface Base {
  /** "<module>.<name>", unique. */
  id: string;
  module: string;
  /** Lower first; equal orders keep the order of registration. */
  order?: number;
  /** The field of doc.nova.optimizer the row edits. */
  key: Key;
  /** Label and tooltip: keys of the module's texts (or plain text). */
  label: string;
  title?: string;
  /** NOVAstitch (rev 2096): a row that counts only while another row's switch is on. With that one off it is
   *  shown indented under it, off and greyed, and cannot be changed; its saved value is kept. */
  dependsOn?: Key;
}
export type MachineSettingEntry =
  | (Base & {
      kind: "number";
      default: number;
      unit?: string;
      step?: number;
      min?: number;
      max?: number;
      digits?: number;
      /** The recommended range (rev 1978/1979): outside it the value is accepted, with a yellow warning. */
      advised?: readonly [number, number];
    })
  | (Base & { kind: "boolean"; default: boolean })
  | (Base & { kind: "choice"; default: string; options: { value: string; label: string }[] });

const entries = new Map<string, MachineSettingEntry & { seq: number }>();
let seq = 0;
let version = 0;
const listeners = new Set<() => void>();
const changed = () => {
  version++;
  for (const f of [...listeners]) f();
};

/** Register a row; returns the function that removes it. */
export function registerMachineSetting(e: MachineSettingEntry): () => void {
  const had = entries.get(e.id);
  if (had) throw new Error(`Machine setting "${e.id}" from module "${e.module}": the id is already registered by module "${had.module}"`);
  const taken = [...entries.values()].find((x) => x.key === e.key);
  if (taken) throw new Error(`Machine setting "${e.id}" from module "${e.module}": nova.optimizer.${e.key} is already edited by "${taken.id}"`);
  const item = { ...e, seq: seq++ };
  entries.set(e.id, item);
  changed();
  return () => {
    if (entries.get(e.id) === item) {
      entries.delete(e.id);
      changed();
    }
  };
}

/** The rows in the order they are shown. */
export const machineSettings = (): MachineSettingEntry[] =>
  [...entries.values()].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.seq - b.seq);

/** The value a row shows: the design's, else the entry's default. */
export function machineSettingValue(e: MachineSettingEntry, o: NovaOptimizer | undefined): number | boolean | string {
  const th = threshold(e.key);
  const v = th ? o?.thresholds?.[th] : o?.[e.key as Exclude<Key, `thresholds.${string}`>];
  return v === undefined ? e.default : (v as number | boolean | string);
}

/** Set one value of nova.optimizer in the design (one commit). */
export function setMachineSetting(key: Key, v: number | boolean | string): void {
  useStore.getState().commit((d) => ({ ...d, nova: { ...d.nova!, schemaVersion: d.nova?.schemaVersion ?? 1, optimizer: withSetting(d.nova?.optimizer, key, v) } }));
}

/** nova.optimizer with one value set (a threshold inside thresholds, the others kept). */
export function withSetting(o: NovaOptimizer | undefined, key: Key, v: number | boolean | string): NovaOptimizer {
  const th = threshold(key);
  return th ? { ...o, thresholds: { ...o?.thresholds, [th]: v as number } } : { ...o, [key]: v };
}

const text = (k: string) => {
  const a = t(k);
  return a !== k ? a : filumT(k);
};

/** NOVAstitch (rev 2096): whether the switch a row depends on is on (its row's value, else the design's, else on). */
export function dependencyOn(key: Key, o: NovaOptimizer | undefined): boolean {
  const e = machineSettings().find((x) => x.key === key);
  if (e) return machineSettingValue(e, o) !== false;
  const th = threshold(key);
  const v = th ? o?.thresholds?.[th] : o?.[key as Exclude<Key, `thresholds.${string}`>];
  return v !== false;
}

/** The section with the registered rows (in MachineSettings, after Filum's sections). */
export function NovaMachineSettings() {
  useMachineSettingsChanged();
  if (!machineSettings().length) return null;
  return (
    <div data-nova="core" data-sections style={{ display: "contents" }}>
      <Section title={t("core.machine.optimizer")} defaultOpen={false}>
        {/* NOVAstitch (module q, data, Architect, rev 2782) */}
        <NovaSlot name="optimizer" props={{}} />
        <MachineSettingRows />
      </Section>
    </div>
  );
}

/** The registered rows, with the design's values. */
export function MachineSettingRows() {
  const o = useStore((s) => s.doc.nova?.optimizer);
  return <MachineSettingRowsOf o={o} />;
}

/** The registered rows with the values of `o` (nova.optimizer). */
export function MachineSettingRowsOf({ o }: { o: NovaOptimizer | undefined }) {
  useMachineSettingsChanged();
  return (
    <>
      {machineSettings().map((e) => {
        const locked = e.dependsOn !== undefined && !dependencyOn(e.dependsOn, o);
        const v = locked ? false : machineSettingValue(e, o);
        const row = (
          <Row label={text(e.label)} title={e.title ? text(e.title) : undefined}>
            {e.kind === "number" ? (
              <>
                <Num value={v as number} unit={e.unit} step={e.step} min={e.min} max={e.max} digits={e.digits} onChange={(x) => setMachineSetting(e.key, x)} />
                {e.advised && <AdvisedNote advised={e.advised} value={v as number} />}
              </>
            ) : e.kind === "boolean" ? (
              <Toggle on={v as boolean} onChange={(x) => locked || setMachineSetting(e.key, x)} />
            ) : (
              <select className="select" value={v as string} onChange={(ev) => setMachineSetting(e.key, ev.target.value)}>
                {e.options.map((op) => (
                  <option key={op.value} value={op.value}>
                    {text(op.label)}
                  </option>
                ))}
              </select>
            )}
          </Row>
        );
        // NOVAstitch (rev 2096): a dependent row, indented; greyed and untouchable while the row it depends on is off
        if (e.dependsOn !== undefined)
          return (
            <div key={e.id} data-nova={e.module} data-depends={e.dependsOn} aria-disabled={locked || undefined} style={{ paddingLeft: 14, opacity: locked ? 0.45 : undefined, pointerEvents: locked ? "none" : undefined }}>
              {row}
            </div>
          );
        return (
          <span key={e.id} data-nova={e.module} style={{ display: "contents" }}>
            {row}
          </span>
        );
      })}
    </>
  );
}

function useMachineSettingsChanged() {
  useSyncExternalStore(
    (f) => (listeners.add(f), () => void listeners.delete(f)),
    () => version,
    () => version,
  );
}
