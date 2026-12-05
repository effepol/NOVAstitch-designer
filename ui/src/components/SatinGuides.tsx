// Satin direction guides: the actions shared by the Properties panel and the
// stitch direction tool's context bar.

import { Trash2 } from "lucide-react";
import { StitchAngle } from "../icons/stitch";
import { guidesOf, selectedSatin, setGuides } from "../lib/satinGuides";
import { useStore } from "../store";
import { t, tn } from "../nova/i18n/filum";
// NOVAstitch, module m: the satin corners Normale / Mitred / Capped in the place of «Angoli» (02/12)
import { CornerButtons } from "../nova/satin-tools/CornerButtons";
// NOVAstitch (05/12): «Edit» opens the tool in place of Stitch direction (module m's «Direzioni», when registered)
import { toolInPlaceOf, useRegistry } from "../nova/core/registry";

export function GuideActions({ compact = false }: { compact?: boolean }) {
  // re-render with the document
  useStore((s) => s.doc);
  const tool = useStore((s) => s.tool);
  useRegistry();
  const o = selectedSatin();
  if (!o) return <span className="stat">{compact ? t("filum.pannelli.choose_a_satin_column") : ""}</span>;
  const n = guidesOf(o).length;
  return (
    <div className="guide-actions">
      <span className="stat">{n ? tn("filum.pannelli.n_guides", n) : t("filum.pannelli.across_2")}</span>
      {!compact && tool !== toolInPlaceOf("guides") && (
        <button className="btn sm" title={t("filum.pannelli.edit_the_guides_on_the")} onClick={() => useStore.getState().setTool("guides")}>
          <StitchAngle size={12} />{t("filum.pannelli.edit_3")}
        </button>
      )}
      <CornerButtons id={o.id} />
      {n > 0 && (
        <button className="btn sm ghost" title={t("filum.pannelli.remove_all_guides_stitches_straight")} onClick={() => setGuides(o.id, [])}>
          <Trash2 size={12} />
        </button>
      )}
    </div>
  );
}
