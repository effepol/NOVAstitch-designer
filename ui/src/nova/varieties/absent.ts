// Module q: a field another program writes `null`, or as an empty list, is for
// the engine a field that is not there. The interface reads it the same (B53).

/** The field says something. */
export const isSet = (v: unknown): boolean => v != null && !(Array.isArray(v) && !v.length);

/** The fields that say something. */
export const setFields = (o: object): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([, v]) => isSet(v)));
