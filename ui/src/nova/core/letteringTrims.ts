// NOVAstitch (module q, 31/12, Architect, rev 3102): the trims a lettering puts on its pieces by itself (from its font, a
// recipe, or on the way to a dot or an accent) say where to begin, they are no order of the person's (rev 2648). They are
// marked, so that «Optimise design» can do without them. Never marked: a trim the person put on the object, and those
// asked for in «Between letters» and «Trims».
//
// A key of our own on the object (NSD SPEC §9), kept in the .nsd; the engine does not read it. It counts only together with
// `trimAfter`. A design saved before has none: its trims are taken as the person's, as they always were.

import type { DesignObject } from "../../types";
import type { TextSpec } from "../../lib/text";

export const LETTERING_TRIM = "app.novastitch.designer.letteringTrim";

/** The trim after the object is the lettering's own, not the person's. */
export const isLetteringTrim = (o: DesignObject): boolean => o.trimAfter && o[LETTERING_TRIM] === true;

/** The object without the mark: its trim, if any, is the person's. */
export function personsTrim(o: DesignObject): DesignObject {
  if (!(LETTERING_TRIM in o)) return o;
  const { [LETTERING_TRIM]: _m, ...rest } = o;
  void _m;
  return rest as DesignObject;
}

/** A lettering just laid out, its own trims marked. Where trims were asked for between the letters, those on a letter's last
 *  piece (its last of each colour, when sewn colour by colour) are the person's. */
export function letteringTrims(objects: DesignObject[], spec: TextSpec): DesignObject[] {
  const asked = (!!spec.trims && spec.trims !== "never") || spec.nova?.link === "trim";
  const last = new Map<string, DesignObject>();
  if (asked)
    for (const o of objects) {
      last.set(`${o.text?.letter}`, o);
      last.set(`${o.text?.letter}/${o.colorSortIndex ?? ""}`, o);
    }
  const persons = new Set(last.values());
  return objects.map((o) => (o.trimAfter && !persons.has(o) ? { ...o, [LETTERING_TRIM]: true as const } : personsTrim(o)));
}
