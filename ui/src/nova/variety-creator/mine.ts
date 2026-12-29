// Module q: which of the person's varieties an object can take, and has.

import type { DesignObject } from "../../types";
import { myPresets } from "../preset-creator/mine";
import { canonical } from "../preset-files/identity";
import type { Preset } from "../preset-files/types";
import { setFields } from "../varieties/absent";
import { withVariety } from "./apply";
import { kindOfData, kindOfStitch } from "./model";

/** The object has this variety: putting it on again would change no value. */
export const hasVariety = (o: DesignObject, p: Preset): boolean => canonical(setFields(withVariety({ ...o, locked: false }, p.data).stitch)) === canonical(setFields(o.stitch));
export const myVarietiesFor = (o: DesignObject): Preset[] => myPresets("variety").filter((p) => kindOfData(p.data) === kindOfStitch(o.stitch));
export const isMyVariety = (o: DesignObject): boolean => myVarietiesFor(o).some((p) => hasVariety(o, p));
