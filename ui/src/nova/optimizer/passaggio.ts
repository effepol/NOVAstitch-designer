import type { DesignObject } from "../../types";

/** A passage the optimizer added. */
export const isPassage = (o: DesignObject): boolean => /-rp\d+$/.test(o.id);
