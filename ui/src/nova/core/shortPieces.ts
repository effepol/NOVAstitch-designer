// Module 0 (B41–B42, decision rev 2418–2419): a sewn object shorter than the machine's minimum stitch
// (machine.minStitch, the design's) is a piece the machine sews in one hole, with a trim, a jump and a lock of
// its own: the Issues panel says which and where. Designs saved before the lettering left such pieces out keep
// them until their lettering is laid out again.

import type { Issue } from "../../lib/issues";
import type { DesignObject, StitchDocument, Vec2 } from "../../types";
import { getLanguage, t } from "./i18n";

const SEWN_NOT = new Set(["none"]);

/** The farthest two of an object's drawn points are apart (its size); null: no points. */
function sizeOf(o: DesignObject): { size: number; at: Vec2 } | null {
  const pts = o.paths.flatMap((p) => p.nodes.map((n) => n.p));
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { size: Math.hypot(x1 - x0, y1 - y0), at: [(x0 + x1) / 2, (y0 + y1) / 2] };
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
