// NOVAstitch (module p, board P19–P22): «Cucitura — come esce dalla macchina», the exit check's part of the
// «Problemi del font» window (uscitaRun.ts), and the red circle on the open letter after a click on a row.

import { useEffect, useRef, useState, type CSSProperties } from "react";
import "./texts";
import { getLanguage, t } from "../core/i18n";
import { redrawCanvas, type CanvasLayerEntry, type LayerInfo } from "../core/registry";
import type { Vec2 } from "../../types";
import { cellFrame } from "./cell";
import { glyphOf, type FontProject } from "./model";
import { appEngine } from "./engine";
import { goTappa, openCell, session } from "./session";
import { CHARS } from "./charset";
import { exitCheck, notLookedAt, type ExitLevel, type ExitReport, type ExitRow } from "./uscitaRun";

// --- the red circle ------------------------------------------------------------------------------------------------
let mark: { ch: string; at: Vec2 } | null = null;

/** Opens the row's letter and circles the spot in red. */
export function goToExitRow(r: ExitRow): void {
  if (!r.ch) return;
  mark = r.at ? { ch: r.ch, at: r.at } : null;
  goTappa("letters");
  if (session().editing !== r.ch) openCell(r.ch);
  redrawCanvas();
}

export const exitLayer: Omit<CanvasLayerEntry, "id" | "module"> = {
  z: "over",
  visible: () => !!mark && session().editing === mark.ch,
  draw: (ctx: CanvasRenderingContext2D, info: LayerInfo) => {
    const s = session();
    if (!mark || s.editing !== mark.ch) return;
    const c = cellFrame(s.font);
    const px = 1 / (info.scale || 1);
    ctx.save();
    ctx.strokeStyle = "#d61f1f";
    ctx.lineWidth = 2.5 * px;
    ctx.beginPath();
    ctx.arc(c.ox + mark.at[0], c.oy + mark.at[1], Math.max(14 * px, 1.2), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },
};

// --- the section ---------------------------------------------------------------------------------------------------
const LOOK: Record<ExitLevel, CSSProperties> = {
  defect: { borderLeft: "4px solid #d61f1f", fontWeight: 600 },
  warning: { borderLeft: "4px solid #e0a106" },
  unseen: { borderLeft: "4px dashed var(--border)", opacity: 0.8 },
};
const TAG: Record<ExitLevel, CSSProperties> = {
  defect: { color: "#fff", background: "#d61f1f" },
  warning: { color: "#000", background: "#f2c14e" },
  unseen: { color: "inherit", background: "transparent", border: "1px solid var(--border)" },
};

const mm = (v: number) => (getLanguage() === "it" ? String(Math.round(v * 10) / 10).replace(".", ",") : String(Math.round(v * 10) / 10));

export function ExitSection({ f }: { f: FontProject }) {
  const [report, setReport] = useState<ExitReport | null>(null);
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [cannot, setCannot] = useState<string | null>(null);
  const stop = useRef(false);
  const font = useRef(f);
  useEffect(() => {
    stop.current = false;
    let alive = true;
    void (async () => {
      try {
        const r = await exitCheck(font.current, await appEngine(), async (done, total) => {
          if (alive) setProgress([done, total]);
          await new Promise((ok) => setTimeout(ok, 0));
          return alive && !stop.current;
        });
        if (alive) setReport(r);
      } catch (e) {
        if (alive) setCannot(String((e as Error)?.message ?? e));
      } finally {
        if (alive) setProgress(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  const fills = notLookedAt(f);
  const running = CHARS.filter((ch) => {
    const O = glyphOf(f, ch).objects;
    return O.length && O.every((o) => o.stitch.type === "running");
  });
  return (
    <div style={{ marginTop: 8, padding: 8, border: "2px solid var(--border)", borderRadius: "var(--r-sm, 4px)" }} data-nova-anchor="p.exit">
      <p>
        <b>{t("k.exitCheck.title")}</b>
      </p>
      {report && <p className="hint">{t("k.exitCheck.what", { min: mm(report.sizes[0]), max: mm(report.sizes.at(-1)!) })}</p>}
      {cannot && <p className="hint">{t("k.exitCheck.cannot", { why: cannot })}</p>}
      {progress && (
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <progress max={progress[1]} value={progress[0]} style={{ flex: 1 }} />
          <span className="hint">{t("k.exitCheck.busy", { done: progress[0], total: progress[1] })}</span>
          <button className="btn sm ghost" onClick={() => (stop.current = true)}>
            {t("k.exitCheck.stop")}
          </button>
        </div>
      )}
      {report && (
        <>
          {report.stopped && <p className="hint">{t("k.exitCheck.stopped")}</p>}
          {report.rows.length ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              {report.rows.map((r, i) => (
                <button key={i} className="btn sm ghost" disabled={!r.ch} style={{ ...LOOK[r.level], textAlign: "left", whiteSpace: "normal", height: "auto", justifyContent: "flex-start", gap: 6 }} onClick={() => goToExitRow(r)}>
                  <span style={{ ...TAG[r.level], fontSize: "0.8em", padding: "0 4px", borderRadius: 3, flex: "none" }}>{t(`k.exitCheck.${r.level}`)}</span>
                  <span>{r.text}</span>
                </button>
              ))}
            </div>
          ) : (
            // only a check gone to the end says there is nothing: stopped, it was looked at only so far
            !report.stopped && <p className="hint">{t("k.exitCheck.none")}</p>
          )}
          {!report.stopped && report.rows.length > 0 && <p>{t("k.exitCheck.clean", { n: report.clean, all: report.letters })}</p>}
          {fills.length > 0 && <p className="hint">{t("k.exitCheck.notLooked", { list: fills.join(" ") })}</p>}
          {running.length > 0 && <p className="hint">{t("k.exitCheck.running", { list: running.join(" ") })}</p>}
        </>
      )}
    </div>
  );
}
