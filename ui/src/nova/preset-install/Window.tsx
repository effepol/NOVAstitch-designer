// Module q: the window that asks before presets are installed: a list with
// ticks, what each one is and whose, what to do with those the program has in
// another form; one confirmation for all.

import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Dialog } from "../../components/ui";
import { getLanguage, t } from "../core/i18n";
import type { PresetFolder } from "../preset-files/folder";
import { sameName } from "../preset-files/identity";
import { nameIn, type Preset } from "../preset-files/types";
import { detailOf, install, replaceable, wrongName, type Has, type Plan, type Row } from "./plan";

const LINE = { margin: "2px 0 0" } as const;
const canTick = (r: Row) => r.kind !== "no" && r.kind !== "same";

function licenceOf(p: Preset): string {
  const l = p.license;
  return l ? t("q.i.licence", { name: l.spdx ?? l.text ?? "" }) : t("q.i.licence.none");
}

/** One of two, in words. */
function Two({ name, first, second, isFirst, onPick }: { name: string; first: string; second: string; isFirst: boolean; onPick: (first: boolean) => void }) {
  return (
    <div role="radiogroup" style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 4 }}>
      {[true, false].map((v) => (
        <label key={String(v)} style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <input type="radio" name={name} checked={isFirst === v} onChange={() => onPick(v)} />
          {v ? first : second}
        </label>
      ))}
    </div>
  );
}

function RowView({ r, rows, has, files, set }: { r: Row; rows: Row[]; has: Has; files: boolean; set: (p: Partial<Row>) => void }) {
  const over = replaceable(r, has);
  const wrong = wrongName(r, rows, has);
  const shown = nameIn(r.preset, getLanguage());
  // asked when the name is taken, or was changed because it is
  const otherName = r.on && !r.replace && (r.kind === "base" || r.name !== r.preset.name || !!wrong);
  const note =
    r.kind === "same" ? t(r.found && has.base.includes(r.found) ? "q.i.same.base" : "q.i.same")
    : r.kind === "copy" ? t("q.i.copy", { name: r.found!.name })
    : r.kind === "version" ? t("q.i.version", { mine: r.found!.rev, rev: r.preset.rev })
    : r.kind === "base" ? t("q.i.base")
    : r.kind === "no" ? r.why
    : over ? t("q.i.taken", { name: over.name })
    : has.base.some((b) => sameName(b, r.preset)) ? t("q.i.baseName", { name: r.preset.name })
    : null;
  return (
    <li data-q-row={r.kind} style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "8px 0", borderTop: "1px solid var(--border)", opacity: canTick(r) ? 1 : 0.75 }}>
      <input type="checkbox" checked={r.on} disabled={!canTick(r)} aria-label={shown} onChange={(e) => set({ on: e.target.checked })} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div>
          <b>{shown}</b> <span className="hint">{[t(`q.type.${r.preset.type}`) === `q.type.${r.preset.type}` ? r.preset.type : t(`q.type.${r.preset.type}`), r.kind === "no" ? "" : detailOf(r.preset)].filter(Boolean).join(" · ")}</span>
        </div>
        <p className="hint" style={LINE}>
          {[r.preset.author && t("q.i.author", { name: r.preset.author }), licenceOf(r.preset), files && t("q.i.file", { name: r.file })].filter(Boolean).join(" · ")}
        </p>
        {note && <p style={LINE}>{note}</p>}
        {r.kind === "version" && <Two name={`v${r.key}`} first={t("q.i.version.update")} second={t("q.i.version.keep")} isFirst={r.on} onPick={(on) => set({ on })} />}
        {r.on && over && <Two name={`n${r.key}`} first={t("q.i.taken.rename")} second={t("q.i.taken.replace")} isFirst={!r.replace} onPick={(first) => set({ replace: !first })} />}
        {otherName && (
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4 }}>
            {t("q.i.name")}
            <input className="input" style={{ flex: 1 }} value={r.name} onChange={(e) => set({ name: e.target.value })} />
          </label>
        )}
        {wrong && (
          <p className="hint warn" role="alert" style={LINE}>
            {wrong}
          </p>
        )}
      </div>
    </li>
  );
}

export type Done = { installed: Preset[]; failed: string[] } | null;

export function InstallWindow({ plan, has, folder, onDone }: { plan: Plan; has: Has; folder: PresetFolder; onDone: (d: Done) => void }) {
  const [rows, setRows] = useState(plan.rows);
  const [busy, setBusy] = useState(false);
  const can = rows.filter(canTick);
  const on = rows.filter((r) => r.on);
  const files = new Set(rows.map((r) => r.file)).size > 1;
  const all = (v: boolean) => setRows((rs) => rs.map((r) => (canTick(r) ? { ...r, on: v } : r)));
  const go = async () => {
    setBusy(true);
    onDone(await install(folder, rows, has));
  };
  return (
    <Dialog
      title={t("q.i.title")}
      nova="q"
      wide
      onClose={() => !busy && onDone(null)}
      footer={
        can.length ? (
          <>
            <button type="button" className="btn" disabled={busy} onClick={() => onDone(null)}>
              {t("q.i.cancel")}
            </button>
            <button type="button" className="btn primary" autoFocus data-q-install disabled={busy || !on.length || on.some((r) => wrongName(r, rows, has))} onClick={() => void go()}>
              {t(busy ? "q.i.busy" : "q.i.go")}
            </button>
          </>
        ) : (
          <button type="button" className="btn primary" autoFocus onClick={() => onDone(null)}>
            {t("q.i.close")}
          </button>
        )
      }
    >
      <p className="hint" style={{ marginTop: 0 }}>{t("q.i.intro")}</p>
      {can.length > 1 && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
          <button type="button" className="btn sm" onClick={() => all(true)}>
            {t("q.i.all")}
          </button>
          <button type="button" className="btn sm" onClick={() => all(false)}>
            {t("q.i.none")}
          </button>
          <span className="hint">{t("q.i.count", { n: on.length, of: can.length })}</span>
        </div>
      )}
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {rows.map((r, i) => (
          <RowView key={r.key} r={r} rows={rows} has={has} files={files} set={(p) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, ...p } : x)))} />
        ))}
      </ul>
      {plan.problems.length > 0 && (
        <>
          <p style={{ margin: "10px 0 2px" }}>{t("q.i.problems")}</p>
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {plan.problems.map((p, i) => (
              <li key={i} className="hint warn">
                {p}
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  );
}

/** The window over the program; null: cancelled, or nothing to install. */
export function askInstall(plan: Plan, has: Has, folder: PresetFolder): Promise<Done> {
  const host = document.createElement("div");
  host.dataset.nova = "q";
  document.body.appendChild(host);
  const root = createRoot(host);
  return new Promise((resolve) => {
    const done = (d: Done) => {
      // after the click that closed it has finished
      setTimeout(() => {
        root.unmount();
        host.remove();
      }, 0);
      resolve(d);
    };
    root.render(<InstallWindow plan={plan} has={has} folder={folder} onDone={done} />);
  });
}
