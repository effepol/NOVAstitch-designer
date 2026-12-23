// Module 0 (B41–B42, decision rev 2418–2419): a sewn object shorter than the machine's minimum stitch
// (machine.minStitch, the design's) is a piece the machine sews in one hole, with a trim, a jump and a lock of
// its own: the Issues panel says which and where. Designs saved before the lettering left such pieces out keep
// them until their lettering is laid out again.

import type { Issue } from "../../lib/issues";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { objectBoundsCached } from "../../lib/geometry";
import { getLanguage, t } from "./i18n";

const SEWN_NOT = new Set(["none"]);

/** How big an object is as sewn: the diagonal of its bounds (curves, a satin's width and a centre line's
 *  columns included, as the canvas draws it); null: nothing drawn. */
function sizeOf(o: DesignObject): { size: number; at: Vec2 } | null {
  const b = objectBoundsCached(o);
  if (!b) return null;
  return { size: Math.hypot(b.w, b.h), at: [b.x + b.w / 2, b.y + b.h / 2] };
}

const mm = (v: number): string => (getLanguage() === "it" ? v.toFixed(2).replace(".", ",") : v.toFixed(2));

export function shortPieceIssues(doc: StitchDocument): Issue[] {
  const min = doc.machine?.minStitch ?? 0.3;
  if (!(min > 0)) return [];
  const out: Issue[] = [];
  for (const o of doc.objects) {
    if (o.visible === false || SEWN_NOT.has(o.stitch.type)) continue;
    const s = sizeOf(o);
    if (!s || s.size >= min) continue;
    out.push({
      id: `0.short:${o.id}`,
      objId: o.id,
      level: "warning",
      title: t("core.short.title"),
      detail: t("core.short.detail", { name: o.name, mm: mm(s.size), min: mm(min) }),
      at: s.at,
    });
  }
  return out;
}
