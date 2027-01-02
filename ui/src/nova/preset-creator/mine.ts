// Module q: the person's presets as the program has them now, for the lists
// outside the creators and for the copies a design carries. Followed from the
// start of the program (install.ts).

import type { Preset } from "../preset-files/types";
import { presetFolder } from "./store";

let list: Preset[] = [];
let version = 0;
const listeners = new Set<() => void>();

export const myPresets = (type?: string): Preset[] => (type === undefined ? list : list.filter((p) => p.type === type));
export const myPreset = (id: string): Preset | undefined => list.find((p) => p.id === id);
export const mineVersion = (): number => version;
export function onMine(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** A folder that cannot be read is no presets here; the creators say why. */
export async function followMine(): Promise<() => void> {
  try {
    const f = await presetFolder();
    const read = () => {
      list = f.list();
      version++;
      for (const fn of [...listeners]) fn();
    };
    read();
    return f.subscribe(read);
  } catch (e) {
    console.error("nova: preset folder", e);
    return () => {};
  }
}
