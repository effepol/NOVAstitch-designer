// Module k (Font Creator), k-11: the red bar of the Font Creator's mode
// (interface 3B, approved 04/12), shown with module 0's showModeBar between the
// title bar and the context bar while one is in the mode: the font's name, the
// five steps (a click opens one; a tick on those the font shows done) and «Esci».
// «Esci» with unsaved changes asks first, here in the bar: Salva / Non salvare / Annulla.

import type { CSSProperties } from "react";
import "./texts";
import { t, useLanguage } from "../core/i18n";
import { ROW, OPTIONAL_TAPPE, tappaNumber, tappeDone, type Tappa } from "./steps";
import { answerClose, closeFontCreator, goTappa, useSession } from "./session";

const BAR: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  padding: "4px 12px",
  minHeight: 38,
  boxSizing: "border-box",
  background: "var(--accent)",
  color: "var(--accent-fg)",
  flexWrap: "wrap",
};
const PILL: CSSProperties = { background: "transparent", color: "inherit", border: "1px solid currentColor", borderRadius: 12, padding: "2px 10px", cursor: "pointer", font: "inherit" };
const ON: CSSProperties = { ...PILL, background: "var(--accent-fg)", color: "var(--accent)", fontWeight: 700 };
const BUTTON: CSSProperties = { ...PILL, borderRadius: 6, background: "var(--accent-fg)", color: "var(--accent)", fontWeight: 600 };

export function RedBar() {
  useLanguage();
  const s = useSession();
  const name = String(s.font.info.name || "").trim() || t("k.untitled");
  const tappa: Tappa = s.started ? s.tappa : "open";
  const done = tappeDone(s.font, !!s.dir && !s.dirty);
  return (
    <div style={BAR} data-nova-anchor="k.mode" role="toolbar" aria-label={t("k.mode.label")}>
      <b>{s.started ? name : t("k.panel.title")}</b>
      {s.started && s.dirty ? <span style={{ opacity: 0.85 }}>{t("k.unsaved")}</span> : null}
      {s.started && (
        <div role="tablist" aria-label={t("k.tappe.label")} style={{ display: "flex", gap: 6, flexWrap: "wrap" }} data-nova-anchor="k.tappe">
          {ROW.map((x) => {
            const d = done[x as Exclude<Tappa, "open">];
            return (
              <button key={x} role="tab" aria-selected={tappa === x} style={tappa === x ? ON : PILL} data-tappa={x} data-done={d ? "1" : "0"} title={OPTIONAL_TAPPE.has(x) ? t("k.tappa.optional") : undefined} onClick={() => goTappa(x)}>
                {`${tappaNumber(x)} ${t(`k.tappa.${x}`)}${d ? " ✓" : ""}`}
              </button>
            );
          })}
        </div>
      )}
      <span style={{ flex: 1 }} />
      {s.closing ? (
        <div role="alertdialog" aria-label={t("k.exit")} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <span>{t("k.close.ask")}</span>
          <button style={BUTTON} disabled={s.busy} onClick={() => void answerClose("save")}>
            {t("k.close.save")}
          </button>
          <button style={PILL} onClick={() => void answerClose("discard")}>
            {t("k.close.discard")}
          </button>
          <button style={PILL} onClick={() => void answerClose("cancel")}>
            {t("k.close.cancel")}
          </button>
        </div>
      ) : (
        <button style={BUTTON} title={t("k.exit.title")} onClick={() => closeFontCreator()} data-nova-anchor="k.exit">
          {t("k.exit")}
        </button>
      )}
    </div>
  );
}
