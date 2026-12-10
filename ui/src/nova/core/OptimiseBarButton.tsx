// The bar's «Optimise» button (Filum's), or «De-optimise» on an optimised design (module 0, rev 2034): see optimizeButton.ts.

import { useSyncExternalStore, type ReactNode } from "react";
import { SewOrder } from "../../icons/stitch";
import { useStore } from "../../store";
import { t } from "./i18n";
import { deoptimizeFor, deoptimizeVersion, onDeoptimizeChange } from "./optimizeButton";

/** children: Filum's «Optimise» button, shown as it is when the design is not optimised. */
export function OptimiseBarButton({ children }: { children: ReactNode }) {
  useSyncExternalStore(onDeoptimizeChange, deoptimizeVersion, deoptimizeVersion);
  const doc = useStore((s) => s.doc);
  const de = deoptimizeFor(doc);
  if (!de) return <>{children}</>;
  return (
    <button
      className="btn ghost"
      data-nova="core"
      data-nova-anchor="core.deoptimize.button"
      onClick={() => void de.run().catch((e) => console.error("nova: De-optimise failed", e))}
      title={t("core.deoptimize.button_title")}
      style={{ color: "var(--warning-text)", background: "color-mix(in srgb, var(--warning-text) 14%, transparent)" }}
    >
      <SewOrder size={14} />
      {t("core.deoptimize.button")}
    </button>
  );
}
