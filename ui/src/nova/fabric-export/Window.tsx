// Module m, B106–B109, B114, B116 (the human decision-maker, rev 2783, 2799, 2801, 2849): the window of «Esporta per
// tessuti», as in the approved sketch 2: the fabrics (a search box, the last choice remembered, no «Tutti / Nessuno»),
// the formats, «Ottimizza ogni tessuto», the folder; then the progress with «Interrompi» and the table at the end.
// It does not cover the program: no backdrop, it can be moved, and the program can be used while it works.

import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMovable } from "../../components/ui";
import { useStore } from "../../store";
import type { StitchDocument } from "../../types";
import { t } from "../core/i18n";
import type { FabricPreset } from "../presets/preset";
import { filesThere, optimizeRefusal, plannedFiles, runFabricExport, type FabricExportChoice, type FabricExportIo, type FabricExportRow, type FabricExportStep } from "./run";
import "./texts";

const KEY = "nova.m.fabricExport";

/** The last choice (B108, B109): the fabrics, the formats, the box (on the first time), the folder. */
export function lastChoice(): FabricExportChoice {
  const none: FabricExportChoice = { fabrics: [], formats: ["dst"], optimize: true, folder: "" };
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    const v = raw ? (JSON.parse(raw) as Partial<FabricExportChoice>) : {};
    return {
      fabrics: Array.isArray(v.fabrics) ? v.fabrics.filter((x) => typeof x === "string") : none.fabrics,
      formats: Array.isArray(v.formats) ? v.formats.filter((x) => typeof x === "string") : none.formats,
      optimize: typeof v.optimize === "boolean" ? v.optimize : none.optimize,
      folder: typeof v.folder === "string" ? v.folder : none.folder,
    };
  } catch {
    return none;
  }
}

export function keepChoice(c: FabricExportChoice): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // a browser without storage: the choice is not kept, nothing else changes
  }
}

/** What the window needs from outside (the program's, or a test's). */
export interface FabricExportHost {
  io: FabricExportIo;
  formats: () => Promise<string[]>;
  pickFolder: () => Promise<string | null>;
  showInFolder: (path: string) => Promise<void>;
}

type Stage = { at: "choose" } | { at: "ask"; files: string[] } | { at: "run"; step: FabricExportStep | null } | { at: "done"; rows: FabricExportRow[]; stopped: boolean };

const label = { color: "var(--text-dim, #777)", fontWeight: 600, fontSize: 11.5, letterSpacing: 0.4, textTransform: "uppercase" as const, margin: "12px 0 6px" };

export function FabricExportWindow({ doc, host, onClose }: { doc: StitchDocument; host: FabricExportHost; onClose: () => void }) {
  const mv = useMovable("m.fabricExport");
  const presets: FabricPreset[] = useMemo(() => host.io.presets(), [host]);
  const lang = host.io.lang();
  const [choice, setChoice] = useState<FabricExportChoice>(() => {
    const c = lastChoice();
    const known = new Set(presets.map((p) => p.id));
    const fabrics = c.fabrics.filter((id) => known.has(id));
    // the first time: the design's own fabric ticked
    return { ...c, fabrics: fabrics.length || c.fabrics.length ? fabrics : [doc.nova?.fabricPreset?.id ?? ""].filter((id) => known.has(id)) };
  });
  const [formats, setFormats] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<Stage>({ at: "choose" });
  const stop = useRef<AbortController | null>(null);
  const running = stage.at === "run";

  useEffect(() => {
    void host.formats().then(setFormats);
  }, [host]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && !running && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose, running]);

  const set = (c: FabricExportChoice) => {
    setChoice(c);
    keepChoice(c);
  };
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const design = doc.name || "design";
  const planned = plannedFiles(design, choice, host.io);
  const shown = presets.filter((p) => !q.trim() || p.name[lang].toLowerCase().includes(q.trim().toLowerCase()));
  const ready = planned.length > 0 && !!choice.folder;

  const run = async () => {
    stop.current = new AbortController();
    setStage({ at: "run", step: null });
    const out = await runFabricExport(doc, choice, host.io, stop.current.signal, (step) => setStage({ at: "run", step }));
    setStage({ at: "done", ...out });
    const n = out.rows.reduce((s, r) => s + r.files.length, 0);
    useStore.getState().toast(t("m.fx.toast_done", { n, folder: choice.folder }), out.rows.some((r) => r.error) ? "info" : "success");
  };
  const start = async () => {
    const no = optimizeRefusal(doc, choice.optimize);
    if (no) {
      useStore.getState().toast(no, "error");
      return;
    }
    const there = await filesThere(design, choice, host.io);
    if (there.length) setStage({ at: "ask", files: there });
    else await run();
  };

  const step = stage.at === "run" ? stage.step : null;
  const firstFile = stage.at === "done" ? planned.find((f) => stage.rows.some((r) => r.files.includes(f.file))) : undefined;

  return createPortal(
    <div
      className="dialog"
      role="dialog"
      aria-label={t("m.fx.title")}
      data-nova="m"
      data-movable
      onKeyDown={(e) => e.stopPropagation()}
      style={{
        position: "fixed",
        zIndex: "var(--z-dialog)",
        top: "10vh",
        left: "calc(50% - 210px)",
        width: 420,
        maxHeight: "80vh",
        display: "flex",
        flexDirection: "column",
        ...(mv.moved ? { transform: `translate(${mv.off[0]}px, ${mv.off[1]}px)` } : {}),
      }}
    >
      <div className="dialog-head" {...mv.grip}>
        <h2>{t("m.fx.title")}</h2>
        <button className="icon-btn dialog-close" onClick={() => !running && onClose()} disabled={running} aria-label={t("m.fx.close")}>
          <X size={16} />
        </button>
      </div>
      <div className="dialog-body" style={{ overflowY: "auto" }}>
        {stage.at === "choose" || stage.at === "ask" ? (
          <>
            <div className="hint">{t("m.fx.design", { name: design })}</div>
            <div style={label}>{t("m.fx.fabrics")}</div>
            <input className="input" type="search" autoFocus value={q} placeholder={t("m.fx.search")} onChange={(e) => setQ(e.target.value)} style={{ width: "100%" }} />
            <div data-m-fx-fabrics style={{ maxHeight: 190, overflowY: "auto", margin: "6px 0" }}>
              {shown.map((p) => (
                <label key={p.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "3px 0" }}>
                  <input type="checkbox" checked={choice.fabrics.includes(p.id)} onChange={() => set({ ...choice, fabrics: toggle(choice.fabrics, p.id) })} />
                  {p.name[lang]}
                </label>
              ))}
              {!shown.length && <div className="hint">{t("m.fx.none_found", { q })}</div>}
            </div>
            <div style={label}>{t("m.fx.formats")}</div>
            <div data-m-fx-formats style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "4px 6px" }}>
              {formats.map((f) => (
                <label key={f} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input type="checkbox" checked={choice.formats.includes(f)} onChange={() => set({ ...choice, formats: toggle(choice.formats, f) })} />
                  {f.toUpperCase()}
                </label>
              ))}
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 14 }}>
              <input type="checkbox" data-m-fx-optimize checked={choice.optimize} onChange={(e) => set({ ...choice, optimize: e.target.checked })} />
              {t("m.fx.optimize")}
            </label>
            <div className="hint">{t("m.fx.optimize_hint")}</div>
            <div style={label}>{t("m.fx.folder")}</div>
            <div style={{ display: "flex", gap: 6 }}>
              <div className="input" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={choice.folder}>
                {choice.folder || t("m.fx.folder_none")}
              </div>
              <button className="btn" onClick={() => void host.pickFolder().then((d) => d && set({ ...choice, folder: d }))}>
                {t("m.fx.folder_pick")}
              </button>
            </div>
            {planned.length > 0 && <div className="hint" style={{ marginTop: 6 }}>{t("m.fx.names", { example: planned.slice(0, 2).map((f) => f.file).join(", ") + (planned.length > 2 ? "…" : "") })}</div>}
            <div className="hint" style={{ marginTop: 4 }}>{t("m.fx.kept")}</div>
            {stage.at === "ask" && (
              <div role="alert" ref={(el) => el?.scrollIntoView({ block: "nearest" })} style={{ marginTop: 12 }}>
                <p style={{ margin: "0 0 8px" }}>{t(stage.files.length === 1 ? "m.fx.there_one" : "m.fx.there", { n: stage.files.length, files: stage.files.slice(0, 3).join(", ") + (stage.files.length > 3 ? "…" : "") })}</p>
                <div style={{ display: "flex", gap: 8 }}>
                  <button className="btn primary" onClick={() => void run()}>
                    {t("m.fx.replace_all")}
                  </button>
                  <button className="btn" onClick={() => setStage({ at: "choose" })}>
                    {t("m.fx.cancel")}
                  </button>
                </div>
              </div>
            )}
            {stage.at === "choose" && (
              <>
                <button className="btn primary" style={{ width: "100%", marginTop: 14, padding: "10px 0" }} disabled={!ready} onClick={() => void start()}>
                  {planned.length === 1 ? t("m.fx.go_one") : t("m.fx.go", { n: planned.length })}
                </button>
                {!ready && <div className="hint">{t("m.fx.need")}</div>}
              </>
            )}
          </>
        ) : stage.at === "run" ? (
          <>
            <div style={{ display: "flex", gap: 16, fontWeight: 600 }}>
              <span>{step ? t(`m.fx.doing.${step.doing}`, { name: step.name }) : "…"}</span>
              {step && <span>{t("m.fx.count", { i: step.index + 1, n: step.total })}</span>}
            </div>
            <div style={{ height: 10, background: "var(--bg-3, #e8e6e0)", borderRadius: 5, margin: "10px 0" }}>
              <div style={{ height: "100%", borderRadius: 5, background: "var(--accent, #c81e28)", width: `${step ? Math.round(((step.index + (step.doing === "save" ? 0.9 : step.doing === "optimize" ? 0.3 : 0.05)) / step.total) * 100) : 2}%` }} />
            </div>
            <div className="hint">{t("m.fx.usable")}</div>
            <button className="btn" style={{ marginTop: 10 }} onClick={() => stop.current?.abort()}>
              {t("m.fx.stop")}
            </button>
            <div className="hint">{t("m.fx.stop_hint")}</div>
          </>
        ) : (
          <>
            <div style={label}>{t("m.fx.done")}</div>
            {stage.stopped && <div className="hint">{t("m.fx.stopped")}</div>}
            <table data-m-fx-table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", fontSize: 12.5 }}>
              <colgroup>
                <col style={{ width: "27%" }} />
                <col style={{ width: "17%" }} />
                <col style={{ width: "15%" }} />
                <col style={{ width: "41%" }} />
              </colgroup>
              <thead>
                <tr>
                  {["fabric", "stitches", "trims", "file"].map((c) => (
                    <th key={c} style={{ textAlign: "left", padding: "4px 3px", borderBottom: "1px solid var(--line, #ddd)" }}>
                      {t(`m.fx.col.${c}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stage.rows.map((r) => (
                  <tr key={r.fabric}>
                    <td style={{ padding: "5px 3px", verticalAlign: "top", overflowWrap: "anywhere" }}>{r.name}</td>
                    <td style={{ padding: "5px 3px", verticalAlign: "top" }}>{r.stitches === null ? "—" : r.stitches.toLocaleString(lang)}</td>
                    <td style={{ padding: "5px 3px", verticalAlign: "top" }}>{r.trims ?? "—"}</td>
                    {/* the file's name goes to a new line inside its column, never past the border (B107) */}
                    <td style={{ padding: "5px 3px", verticalAlign: "top", overflowWrap: "anywhere" }}>{r.error ? t("m.fx.failed", { message: r.error }) : r.files.map((f) => <div key={f}>{f}</div>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {firstFile && (
              <button className="btn" style={{ width: "100%", marginTop: 12, padding: "9px 0", justifyContent: "center" }} onClick={() => void host.showInFolder(firstFile.path)}>
                {t("m.fx.open_folder")}
              </button>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
