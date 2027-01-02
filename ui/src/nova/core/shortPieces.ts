// Module 0 (B41–B42, decision rev 2418–2419): a sewn object shorter than the machine's minimum stitch
// (machine.minStitch, the design's) is a piece the machine sews in one hole, with a trim, a jump and a lock of
// its own: the Issues panel says which and where. Designs saved before the lettering left such pieces out keep
// them until their lettering is laid out again. A letter's last link (B46) is left out: drawn it may be a point, but
// it takes the needle from the column's end to the letter's E, a stitch of its own.
// B311: so is a passage the program put (Optimise's, a split group's): of 0.00 mm, it tells the engine where the column
// before it ends. It is nothing the user drew or can mend: neither this message nor «Produces no stitches».

import type { Issue } from "../../lib/issues";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { objectBoundsCached } from "../../lib/geometry";
import { isPassage } from "../optimizer/passaggio";
import { getLanguage, t } from "./i18n";

const SEWN_NOT = new Set(["none"]);

/** How big an object is as sewn: the diagonal of its bounds (curves, a satin's width and a centre line's
 *  columns included, as the canvas draws it); null: nothing drawn. */
function sizeOf(o: DesignObject): { size: number; at: Vec2 } | null {
  const b = objectBoundsCached(o);
  if (!b) return null;
  return { size: Math.hypot(b.w, b.h), at: [b.x + b.w / 2, b.y + b.h / 2] };
}

/** The last link of a letter (the Font Creator's ids «…-ltrN», «…-rtlN»): after an object joined to it, joined to
 *  nothing itself. */
const lastLetterLink = (objs: DesignObject[], i: number): boolean =>
  /-(ltr|rtl)\d+$/.test(objs[i].id) && i > 0 && objs[i - 1].link === "join" && objs[i].link !== "join";

const ofGroups = new WeakMap<StitchDocument, Set<string>>();
/** A passage the program put, shorter than the minimum stitch (or of 0.00 mm). A longer one is not left out: if it sews
 *  nothing, something is wrong. */
export function shortPassage(doc: StitchDocument, o: DesignObject): boolean {
  if (o.stitch.type !== "running") return false;
  if (!isPassage(o)) {
    let links = ofGroups.get(doc);
    if (!links) {
      links = new Set((doc.nova?.splitGroups ?? []).flatMap((g) => (g.linkIds ?? []).filter((id) => !(g.contourUnderlayIds ?? []).includes(id))));
      ofGroups.set(doc, links);
    }
    if (!links.has(o.id)) return false;
  }
  const s = sizeOf(o);
  return !!s && (s.size < 0.005 || s.size < (doc.machine?.minStitch ?? 0.3));
}

const mm = (v: number): string => (getLanguage() === "it" ? v.toFixed(2).replace(".", ",") : v.toFixed(2));

export function shortPieceIssues(doc: StitchDocument): Issue[] {
  const min = doc.machine?.minStitch ?? 0.3;
  if (!(min > 0)) return [];
  const out: Issue[] = [];
  doc.objects.forEach((o, i) => {
    if (o.visible === false || SEWN_NOT.has(o.stitch.type) || lastLetterLink(doc.objects, i) || shortPassage(doc, o)) return;
    const s = sizeOf(o);
    if (!s || s.size >= min) return;
    out.push({
      id: `0.short:${o.id}`,
      objId: o.id,
      level: "warning",
      title: t("core.short.title"),
      detail: t("core.short.detail", { name: o.name, mm: mm(s.size), min: mm(min) }),
      at: s.at,
    });
  });
  return out;
}
