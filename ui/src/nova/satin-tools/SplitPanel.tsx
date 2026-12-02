// Module m: the «Dividi e dirigi» panel (a tab of the layers panel, from module
// 0's registry). With a «Dividi e dirigi» group selected: its pieces and
// links, a warning when a single piece was changed by hand (lost when the group
// is made again), and «Scollega» (plain satins, no more lines).

import { runCommand } from "../core/commands";
import { t, useLanguage } from "../core/i18n";
import { useStore } from "../../store";
import { groupOffers, splitGroupOf, splitGroupState } from "./group";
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
      <button className="btn ghost" data-nova-anchor="m.split.unlink" onClick={() => runCommand("m.split.unlink", { group: g.id })}>
        {t("m.split.panel.unlink")}
      </button>
    </div>
  );
}
