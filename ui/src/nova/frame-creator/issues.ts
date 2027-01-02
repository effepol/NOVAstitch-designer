// Module q: in the Issues list, the objects sewn in the corners that a hoop's
// rounding cuts away; and the same among the checks of the export dialog. What
// is out of width × height is the program's own issue, and its own check.

import { objectBounds } from "../../lib/geometry";
import type { Issue } from "../../lib/issues";
import type { ExportCheck } from "../../lib/machines";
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

/** Names said in the export's warning; the others are a number. */
const NAMED = 3;

/** The export dialog's line: the same rule and the same objects as the Issues list. A warning, the file is written all the same. */
export function cornerExportChecks(doc: StitchDocument, plan: PlanData | null): ExportCheck[] {
  const ids = cornerIssues(doc, plan).map((i) => i.objId);
  if (!ids.length) return [];
  const names = ids.slice(0, NAMED).map((id) => doc.objects.find((o) => o.id === id)?.name ?? "?").join(", ");
  const key = ids.length > NAMED ? "q.f.export.corner.more" : "q.f.export.corner";
  return [{ id: "q.corner", level: "warn", title: t("q.f.issue.corner"), detail: t(key, { names, n: ids.length - NAMED, r: radiusOf(doc.hoop as FullHoop) }) }];
}
