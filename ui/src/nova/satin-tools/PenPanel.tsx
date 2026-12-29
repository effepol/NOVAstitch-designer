// NOVAstitch (module m, B115 / B138: the sketch the human decision-maker said yes to): the pen's panel. While drawing:
// the width of the node chosen and of every node, the two ends (round or flat), the sharp corner at the node chosen,
// and where the line bends tighter than half its width. A column of the pen selected: the button to open it again
// (as the double-click).

import { useStore } from "../../store";
import { Num, Row } from "../../components/ui";
import { t, useLanguage } from "../core/i18n";
import { decimal } from "../core/numbers";
import type { PenCap } from "./pen";
import { penRecordOf } from "./penRecord";
import { penDraft, penRedraw, setPenSession, usePenSession } from "./penSession";
import { reopenPen } from "./penDraw";
import "./texts";

function Caps({ value, onChange, anchor }: { value: PenCap; onChange: (c: PenCap) => void; anchor: string }) {
  return (
    <div className="seg" role="group" data-nova-anchor={anchor}>
      {(["round", "flat"] as PenCap[]).map((c) => (
        <button key={c} className={value === c ? "on" : ""} onClick={() => onChange(c)}>
          {t(`m.pen.cap.${c}`)}
        </button>
      ))}
    </div>
  );
}

export function PenPanel() {
  useLanguage();
  const ps = usePenSession();
  const doc = useStore((s) => s.doc);
  const selection = useStore((s) => s.selection);
  const d = penDraft();
  if (!d) {
    const o = selection.length === 1 ? doc.objects.find((x) => x.id === selection[0]) : undefined;
    const rec = o ? penRecordOf(o) : null;
    return (
      <div className="props" data-nova-anchor="m.pen.panel">
        <p className="hint">{t("m.pen.panel.howto")}</p>
        {o && rec && (
          <button className="btn ghost" data-nova-anchor="m.pen.reopen" onClick={() => reopenPen(o)}>
            {t("m.pen.panel.reopen")}
          </button>
        )}
      </div>
    );
  }
  const n = d.nodes.length;
  const node = ps.node !== null && ps.node < n ? ps.node : null;
  const setWidth = (i: number | null, w: number) => {
    if (i === null) d.widths = d.widths.map(() => w);
    else d.widths[i] = w;
    penRedraw();
  };
  const all = d.widths.length && d.widths.every((w) => Math.abs(w - d.widths[0]) < 1e-9) ? d.widths[0] : null;
  const inner = node !== null && node > 0 && node < n - 1;
  return (
    <div className="props" data-nova-anchor="m.pen.panel">
      <p className="hint">{t("m.pen.panel.title", { n })}</p>
      <p className="hint" style={{ marginBottom: 0 }}>
        <strong>{t("m.pen.panel.width")}</strong>
      </p>
      <Row label={node === null ? t("m.pen.panel.noNode") : t("m.pen.panel.node", { n: node + 1 })}>
        {node !== null && (
          <span data-nova-anchor="m.pen.nodeWidth">
            <Num value={d.widths[node]} unit="mm" step={0.1} min={0.3} max={15} digits={2} onChange={(v) => setWidth(node, v)} />
          </span>
        )}
      </Row>
      <Row label={t("m.pen.panel.all")}>
        <span data-nova-anchor="m.pen.allWidths">
          <Num value={all ?? NaN} unit="mm" step={0.1} min={0.3} max={15} digits={2} onChange={(v) => setWidth(null, v)} />
        </span>
      </Row>
      <p className="hint">{t("m.pen.panel.smooth")}</p>
      <p className="hint" style={{ marginBottom: 0 }}>
        <strong>{t("m.pen.panel.ends")}</strong>
      </p>
      <Row label={t("m.pen.panel.start")}>
        <Caps value={ps.start} anchor="m.pen.start" onChange={(c) => (setPenSession({ start: c }), penRedraw())} />
      </Row>
      <Row label={t("m.pen.panel.end")}>
        <Caps value={ps.end} anchor="m.pen.end" onChange={(c) => (setPenSession({ end: c }), penRedraw())} />
      </Row>
      <p className="hint">{t("m.pen.panel.flatHint")}</p>
      {inner && (
        <>
          <p className="hint" style={{ marginBottom: 0 }}>
        <strong>{t("m.pen.panel.nodeTitle")}</strong>
      </p>
          <Row label={t("m.pen.panel.sharp")}>
            <div className="seg" role="group" data-nova-anchor="m.pen.sharp">
              {[true, false].map((on) => (
                <button
                  key={String(on)}
                  className={ps.sharp.includes(node!) === on ? "on" : ""}
                  onClick={() => (setPenSession({ sharp: on ? [...new Set([...ps.sharp, node!])] : ps.sharp.filter((i) => i !== node) }), penRedraw())}
                >
                  {t(on ? "m.pen.panel.yes" : "m.pen.panel.no")}
                </button>
              ))}
            </div>
          </Row>
        </>
      )}
      {ps.tight.map((x) => (
        <p key={x.node} className="hint warn" data-nova-anchor="m.pen.tight">
          {t("m.pen.panel.tight", { n: x.node + 1, r: decimal(x.radius), h: decimal(x.half) })}
        </p>
      ))}
      <p className="hint">{t("m.pen.panel.after")}</p>
    </div>
  );
}
