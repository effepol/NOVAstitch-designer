// NOVAstitch (module 0, PR 5, rev 2208): a locked object is seen and sewn; it is not picked on the canvas, not moved,
// changed or deleted (it is picked only from the Sequence), it is not dragged in the Sequence, and Ottimizza leaves
// its place in the order, its start and its end as they are (module r already does).
import type { StitchDocument } from "../../types";
import { CommandError } from "./commands";
import { t } from "./i18n";

/** True when b.reorder would move a locked object (`ids` moved so that the first lands at `toIndex`). */
export function lockedMoved(doc: StitchDocument, ids: readonly string[], toIndex: number): boolean {
  const set = new Set(ids);
  const moving = doc.objects.filter((o) => set.has(o.id));
  if (!moving.some((o) => o.locked)) return false;
  const rest = doc.objects.filter((o) => !set.has(o.id));
  const at = Math.max(0, Math.min(rest.length, Math.round(toIndex)));
  const objects = [...rest.slice(0, at), ...moving, ...rest.slice(at)];
  return objects.some((o, i) => o !== doc.objects[i]);
}

/** b.reorder's refusal for a locked object. */
export const refuseLocked = (): CommandError => new CommandError("locked", t("core.lock.title"));
