// Module q: the person's presets, read at the start of the program: the lists
// show them, and a design saved carries copies of those it refers to.

import { BASE_ID } from "../base-presets/base";
import { setPresetSource } from "../preset-files/copies";
import { followMine, myPresets } from "./mine";

export async function install(): Promise<void> {
  setPresetSource(() => myPresets(), (id) => id.startsWith(BASE_ID));
  await followMine();
}
