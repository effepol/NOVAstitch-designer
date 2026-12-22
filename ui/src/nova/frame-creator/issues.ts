// Module q: in the Issues list, the objects sewn in the corners that a hoop's
// rounding cuts away. What is out of width × height is the program's own issue.

import { objectBounds } from "../../lib/geometry";
import type { Issue } from "../../lib/issues";
import type { PlanData, StitchDocument } from "../../types";
import { t } from "../core/i18n";
import { fitOf, radiusOf, type FullHoop } from "./model";
import "./texts";

export function cornerIssues(doc: StitchDocument, plan: PlanData | null): Issue[] {
  const h = doc.hoop as FullHoop;
  if (!plan || !radiusOf(h)) return [];
  return fitOf(doc, plan, h).out.flatMap(({ id, corner }) => {
    const o = doc.objects.find((x) => x.id === id);
    const b = o?.visible ? objectBounds(o) : null;
    if (!corner || !b) return [];
    return [{ id: `q.corner:${id}`, objId: id, level: "error" as const, title: t("q.f.issue.corner"), detail: t("q.f.issue.corner.detail", { r: radiusOf(h) }), at: [b.x + b.w / 2, b.y + b.h / 2] as [number, number] }];
  });
}
