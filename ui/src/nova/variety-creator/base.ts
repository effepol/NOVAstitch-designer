// Module q: the program's own varieties and carvings, for the creator: base
// presets, only copied. A carving says it is one in its name: «Mattoni» is also
// a variety's, and two base presets do not share a name.

import { baseOf } from "../base-presets/base";
import type { Preset } from "../preset-files/types";

export const baseVarieties = (): Preset[] => baseOf("variety");
