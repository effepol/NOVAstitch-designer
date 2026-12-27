// Module q: «Settings» over the optimizer's rows.

import { registerSlot } from "../core/slots";
import { SavedSettings } from "./SavedSettings";

export const install = (): (() => void) => registerSlot({ id: "q.optimizerSettings", module: "q", slot: "optimizer", Component: SavedSettings });
