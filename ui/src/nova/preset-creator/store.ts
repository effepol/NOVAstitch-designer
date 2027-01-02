// Module q: the person's preset folder, one for the program. Opened at the
// first use: on the desktop «preset/» in the app's data, on the web the
// browser's storage. The base presets are given by who has them.

import { machineSettings } from "../core/machineSettings";
import type { CheckOptions } from "../preset-files/check";
import { openPresetFolder, PRESET_DIR, tauriPresetStore, type PresetFolder, type PresetStore } from "../preset-files/folder";
import type { Preset } from "../preset-files/types";

export const isDesktop = (): boolean => !!(globalThis as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;

/** The web build: each file a text in the browser's storage. */
export function browserPresetStore(): PresetStore {
  const key = (name: string) => `nova.${PRESET_DIR}/${name}`;
  const need = (name: string): string => {
    const v = localStorage.getItem(key(name));
    if (v === null) throw new Error(`${name}: not there`);
    return v;
  };
  return {
    async list() {
      const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? "");
      return keys.filter((k) => k.startsWith(key(""))).map((k) => ({ name: k.slice(key("").length), isDirectory: false }));
    },
    read: async (name) => new TextEncoder().encode(need(name)),
    write: async (name, bytes) => localStorage.setItem(key(name), new TextDecoder().decode(bytes)),
    rename: async (from, to) => {
      localStorage.setItem(key(to), need(from));
      localStorage.removeItem(key(from));
    },
    remove: async (name) => localStorage.removeItem(key(name)),
  };
}

/** What the check needs of the program as it is now. */
export const checkOptions = (): CheckOptions => ({ optimizer: machineSettings() });

let storeOf = (): PresetStore => (isDesktop() ? tauriPresetStore() : browserPresetStore());
let opened: Promise<PresetFolder> | null = null;
const base = new Map<string, () => Preset[]>();

/** The base presets of a type; asked at every use, so a list read later is seen. */
export function registerBasePresets(type: string, list: () => Preset[]): () => void {
  base.set(type, list);
  return () => void (base.get(type) === list && base.delete(type));
}
export const basePresets = (type?: string): Preset[] => [...base].filter(([t]) => type === undefined || t === type).flatMap(([, f]) => f());

/** The folder, opened once. One that cannot be read is asked again the next time. */
export function presetFolder(): Promise<PresetFolder> {
  if (!opened) {
    const p = openPresetFolder(storeOf(), () => basePresets(), checkOptions);
    p.catch(() => {
      if (opened === p) opened = null;
    });
    opened = p;
  }
  return opened;
}

/** Another disk (the tests). */
export function setPresetStore(fn: () => PresetStore): void {
  storeOf = fn;
  opened = null;
}

/** «Open folder» (desktop): made if missing, shown in the system's file manager. */
export async function revealPresetFolder(): Promise<void> {
  const { mkdir, BaseDirectory } = await import("@tauri-apps/plugin-fs");
  await mkdir(PRESET_DIR, { baseDir: BaseDirectory.AppConfig, recursive: true });
  const { appConfigDir, join } = await import("@tauri-apps/api/path");
  const { openPath } = await import("@tauri-apps/plugin-opener");
  await openPath(await join(await appConfigDir(), PRESET_DIR));
}
