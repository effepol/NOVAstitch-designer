// Module m: the «Dividi e dirigi» panel (a tab of the layers panel, from module
// 0's registry). With a «Dividi e dirigi» group selected: its pieces and
// links, a warning when a single piece was changed by hand (lost when the group
// is made again), its overlap («Sormonto», 02/12), «Modifica linee» (the tool on
// the group) and «Scollega» (plain satins, no more lines).

import { runFromPanel } from "../core/commands";
import { t, useLanguage } from "../core/i18n";
import { useStore } from "../../store";
import { groupOffers, splitGroupOf, splitGroupState } from "./group";
import { overlapFor } from "./split";
import { changeGroup } from "./tools";
import { Num, Row } from "../../components/ui";
import "./texts";

export function SplitPanel() {
  useLanguage();
  const doc = useStore((s) => s.doc);
  const selection = useStore((s) => s.selection);
  const g = selection.length ? splitGroupOf(doc, selection[0]) : undefined;
  if (!g) {
    return (
      <div className="props" data-nova-anchor="m.split.panel">
        <p className="hint">{t("m.split.panel.none")}</p>
      </div>
    );
  }
  const st = splitGroupState(doc, g);
  const pieces = g.pieceIds.filter((id) => doc.objects.some((o) => o.id === id)).length;
  const links = g.linkIds.filter((id) => doc.objects.some((o) => o.id === id)).length;
  return (
    <div className="props" data-nova-anchor="m.split.panel">
      <p className="hint">{t("m.split.panel.group", { pieces, links })}</p>
      <p className="hint">{t("m.split.panel.howto")}</p>
      {st.pieceEdited && <p className="hint">{t("m.split.panel.pieceEdited")}</p>}
      {st.state === "broken" && <p className="hint">{t("m.split.panel.broken")}</p>}
      {st.state === "ok" && groupOffers(doc, g).uncovered > 0 && <p className="hint">{t("m.split.uncovered")}</p>}
      <Row label={t("m.split.panel.overlap")} title={t("m.split.panel.overlapHint")}>
        <span data-nova-anchor="m.split.overlap">
          <Num value={g.overlap ?? overlapFor(doc)} step={0.05} min={0} max={5} digits={6} onChange={(v) => changeGroup(g.id, { overlap: v })} />
        </span>
      </Row>
      <button className="btn ghost" data-nova-anchor="m.split.editLines" onClick={() => editLines(g.pieceIds[0])}>
        {t("m.split.panel.editLines")}
      </button>
      <button className="btn ghost" data-nova-anchor="m.split.unlink" onClick={() => runFromPanel("m.split.unlink", { group: g.id })}>
        {t("m.split.panel.unlink")}
      </button>
    </div>
  );
}

/**
 * «Modifica linee»: the group selected and the «Dividi e dirigi» tool on it, its
 * lines to move (also by double click on the group, through module 0's hook).
 */
export function editLines(pieceId: string | undefined): void {
  const s = useStore.getState();
  if (pieceId && !s.selection.includes(pieceId)) s.select([pieceId]);
  s.setTool("m.split" as never);
}
