// NOVAstitch (module m, B11): the name an object is shown with. Its own name, else its type and its number
// (its place in the design, the list's number) through t(): an object with no name in the file is not given one.

import { t } from "../nova/core/i18n";
import type { DesignObject } from "../types";

const TYPED = new Set(["applique", "fill", "manual", "none", "running", "satin"]);

/** The object's name, or «Colonna satin 5» / «Satin column 5»: the number is its place in `at` (the design's
 *  objects) or `at` itself (a list's number, from 1); without it, the type alone. */
export function objectName(o: DesignObject, at?: readonly DesignObject[] | number): string {
  if (o.name) return o.name;
  const type = TYPED.has(o.stitch?.type) ? t(`filum.pannelli.tipo.${o.stitch.type}`) : t("core.object.kind");
  const n = typeof at === "number" ? at : at ? at.findIndex((x) => x.id === o.id) + 1 : 0;
  // the type and the number: no catalog text of its own (a text of placeholders only matches Filum's reference)
  return n > 0 ? `${type} ${n}` : type;
}

/** NOVAstitch (module m, B14, rev 2385): a name made from `base` (a part, a copy, a contour…): an object with no
 *  name gives parts with no name, shown by type and number like it and never written. */
export const derivedName = (base: string | undefined, name: string): string => (base ? name : "");
