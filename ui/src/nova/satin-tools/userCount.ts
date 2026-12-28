// Module m, B117 point 2 (the human decision-maker, rev 2860): how many objects the user sees. A «Dividi e dirigi» group
// is one, a lettering is one, a design already optimized counts the user's pieces: a visit («<id>-vN», visitOf) is its
// piece, the optimizer's passages and sparse copies («-rpN», «-rzN») are none of their own. One function for every
// count shown (the bar, the status line, «Seleziona simili»).

import type { DesignObject, StitchDocument } from "../../types";
import { groupIds } from "./split";

const madeByOptimizer = (id: string) => /-r[pz]\d+$/.test(id);
const visitOf = (o: DesignObject) => (o as DesignObject & { visitOf?: string }).visitOf;

/** The key of what the user sees as one object: its group, its lettering, its piece. */
function unitKeys(doc: StitchDocument): (o: DesignObject) => string | null {
  const inGroup = new Map<string, string>();
  for (const g of doc.nova?.splitGroups ?? []) for (const id of groupIds(g)) inGroup.set(id, g.id);
  return (o) => {
    const piece = visitOf(o) ?? o.id;
    const g = inGroup.get(o.id) ?? inGroup.get(piece);
    if (g) return `g:${g}`;
    if (o.text?.group) return `t:${o.text.group}`;
    if (madeByOptimizer(o.id)) return null;
    return `o:${piece}`;
  };
}

/** The objects among `ids` as the user counts them; the optimizer's passages alone count as what they are. */
export function userCount(doc: StitchDocument, ids?: readonly string[]): number {
  const want = ids ? new Set(ids) : null;
  const objs = want ? doc.objects.filter((o) => want.has(o.id)) : doc.objects;
  const key = unitKeys(doc);
  const units = new Set<string>();
  for (const o of objs) {
    const k = key(o);
    if (k) units.add(k);
  }
  return units.size || objs.length;
}

/** The one «Dividi e dirigi» group the objects are all in, if they are. */
export function oneGroup(doc: StitchDocument, ids: readonly string[]): string | null {
  if (!ids.length) return null;
  const key = unitKeys(doc);
  const byId = new Map(doc.objects.map((o) => [o.id, o]));
  const keys = new Set(ids.map((id) => (byId.has(id) ? key(byId.get(id)!) : null)));
  const [k] = keys;
  return keys.size === 1 && k?.startsWith("g:") ? k.slice(2) : null;
}

/** B121 point 3 (rev 2869): the running stitches the program made, that the user does not touch: a «Dividi e dirigi»
 *  group's links (and their visits), and Ottimizza's passages (a lettering's too). A running stitch the user
 *  drew stays, in a group or not. */
export function programRun(doc: StitchDocument): (o: DesignObject) => boolean {
  const links = new Set<string>();
  for (const g of doc.nova?.splitGroups ?? []) g.linkIds.forEach((id) => links.add(id));
  return (o) => o.stitch.type === "running" && (madeByOptimizer(o.id) || links.has(o.id) || links.has(visitOf(o) ?? o.id));
}

/** The objects whose settings the panel shows: without the program's running stitches, unless there is nothing else. */
export function shownInPanel(doc: StitchDocument, objects: DesignObject[]): DesignObject[] {
  const made = programRun(doc);
  const own = objects.filter((o) => !made(o));
  return own.length ? own : objects;
}
