// NOVAstitch (module m, board B176–B178): under the spacing of an object written for a thread (`nova.sewnFor`, a
// lettering's font), the spacing it is sewn at with the chosen thread (the engine's `sewn_scale_of`, never above the
// value written). Without the field: nothing, the panel as before. The fabric's factor is not in it. Marked data-nova.

import { useStore } from "../../store";
import type { DesignObject } from "../../types";
import { sewnScaleOf } from "./yarns";
import { t } from "./i18n";

export function SewnAt({ o, value }: { o: DesignObject; value: number }) {
  const doc = useStore((s) => s.doc);
  if (!o.nova?.sewnFor || !Number.isFinite(value)) return null;
  const mm = value * sewnScaleOf(doc, o);
  return (
    <p className="hint" data-nova="m" style={{ margin: "0 0 6px" }}>
      {t("core.sewnAt", { mm: mm.toFixed(2) })}
    </p>
  );
}
