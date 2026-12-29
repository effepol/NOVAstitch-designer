// Module q (B55, PR 5): the design a letter is tried in: as the store's empty one, without the store, that a worker can't load.

import { INKSTITCH_DEFAULTS } from "../../../lib/machines";
import type { StitchDocument } from "../../../types";

export const emptyDoc = (): StitchDocument => ({ version: 1, name: "", threads: [], objects: [], hoop: { name: "", width: 100, height: 100 }, fabric: "cotton", machine: { ...INKSTITCH_DEFAULTS } });
