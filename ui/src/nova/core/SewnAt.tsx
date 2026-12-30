// NOVAstitch (module m, board B176–B181): under the spacing of an object written for a thread (`nova.sewnFor`, a
// lettering's font), the spacing it is sewn at: the engine's own number (`sewnSpacing`: fabric, thread and the
// font's thread, as the stitches use it), no table copied here. Without the field: nothing, the panel as before.
// Marked data-nova.

import { useEffect, useState } from "react";
import { useStore } from "../../store";
import { engine } from "../../engine/client";
import type { DesignObject } from "../../types";
import { t } from "./i18n";
import { decimal } from "./numbers";

export function SewnAt({ o }: { o: DesignObject }) {
  const doc = useStore((s) => s.doc);
  const plan = useStore((s) => s.plan);
  const [mm, setMm] = useState<number | null>(null);
  const on = !!o.nova?.sewnFor;
  useEffect(() => {
    if (!on) return;
    let live = true;
    const tm = setTimeout(() => {
      engine
        .sewnSpacing(doc, o.id)
        .then((v) => live && setMm(typeof v === "number" ? v : null))
        .catch(() => live && setMm(null));
    }, 150);
    return () => {
      live = false;
      clearTimeout(tm);
    };
    // the plan changes with everything that changes stitches
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, o.id, on]);
  if (!on || mm === null) return null;
  return (
    <p className="hint" data-nova="m" style={{ margin: "0 0 6px" }}>
      {t("core.sewnAt", { mm: decimal(mm, 2) })}
    </p>
  );
}
