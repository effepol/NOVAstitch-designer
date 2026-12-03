// Module k (Font Creator): the panel. On top the font's commands (new, open,
// save, zip, the FONT folder) and the open cell; below three tabs: the grid of
// the characters (one cell each, its character's label top right, its state),
// the font's information (name, licence… and «Avanzate» already set and
// explained in a line) and the guides (the font height and the guides it moves).

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "./texts";
import { t, useLanguage } from "../core/i18n";
import { useStore } from "../../store";
import { Num, Toggle } from "../../components/ui";
import { GROUPS, MASTER_LETTERS, groupLabel } from "./charset";
import { cellFrame } from "./cell";
import { BASE_GUIDES, FIXED_GUIDES, GUIDE_IDS, guideLabel, guideValue, resetGuide, setCapHeight, setGuide, type GuideId } from "./guides";
import { PX, r3 } from "./glyphs";
import { glyphOf, newFont, type FontProject, type GlyphStatus } from "./model";
import { changeFont, closeCell, exportZip, openCell, openFolder, openSaved, refreshCell, saveCurrent, savedFonts, setStatus, startFont, useSession } from "./session";
import type { SubPath } from "../../types";

const BOX: CSSProperties = { padding: 12, boxSizing: "border-box" };
const BAR: CSSProperties = { display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" };

/** SVG path data of sub-paths (handles are absolute points). */
const pathD = (sps: SubPath[]) =>
  sps
    .map((sp) => {
      const n = sp.nodes;
      if (!n.length) return "";
      let d = `M${n[0].p[0]} ${n[0].p[1]}`;
      const segs = sp.closed ? n.length : n.length - 1;
      for (let i = 0; i < segs; i++) {
        const a = n[i];
        const b = n[(i + 1) % n.length];
        d += a.o || b.i ? `C${(a.o ?? a.p).join(" ")} ${(b.i ?? b.p).join(" ")} ${b.p.join(" ")}` : `L${b.p.join(" ")}`;
      }
      return sp.closed ? d + "Z" : d;
    })
    .join("");

const STATUS_COLOR: Record<GlyphStatus, string> = { todo: "var(--border)", doing: "var(--warning, var(--accent))", done: "var(--success, var(--accent))" };

function Cell({ f, ch, open }: { f: FontProject; ch: string; open: boolean }) {
  const g = glyphOf(f, ch);
  const c = cellFrame(f);
  return (
    <button
      className="btn ghost"
      title={`${ch} · ${t(`k.status.${g.status}`)}`}
      aria-label={`${ch} · ${t(`k.status.${g.status}`)}`}
      aria-pressed={open}
      onClick={() => openCell(ch)}
      style={{ position: "relative", width: 52, height: 60, padding: 2, border: `2px solid ${open ? "var(--accent)" : STATUS_COLOR[g.status]}` }}
    >
      <svg viewBox={`0 0 ${c.w} ${c.h}`} width="44" height="52" aria-hidden="true">
        <g transform={`translate(${c.ox} ${c.oy})`}>
          {g.reference.map((d, i) => (
            <path key={`r${i}`} d={d} fill="none" stroke="var(--muted)" strokeWidth={0.4} strokeDasharray="1 0.6" />
          ))}
          {g.objects.map((o) => (
            <path key={o.id} d={pathD(o.paths)} fill={o.stitch.type === "fill" ? "var(--text, currentColor)" : "none"} stroke="currentColor" strokeWidth={0.5} />
          ))}
        </g>
      </svg>
      {/* the cell's label: its character, top right; not part of the glyph (k.1, k.2) */}
      <span style={{ position: "absolute", top: 1, right: 3, fontSize: "var(--fs-xs)", fontWeight: "var(--fw-bold)" as CSSProperties["fontWeight"], color: "var(--muted)" }}>{ch}</span>
    </button>
  );
}

function Grid({ f, editing }: { f: FontProject; editing: string | null }) {
  const row = (chars: readonly string[]) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
      {chars.map((ch) => (
        <Cell key={ch} f={f} ch={ch} open={editing === ch} />
      ))}
    </div>
  );
  const done = GROUPS.flatMap((g) => g.chars).filter((c) => glyphOf(f, c).status === "done").length;
  return (
    <div>
      <p className="hint">{t("k.grid.count", { done, all: GROUPS.reduce((s, g) => s + g.chars.length, 0) })}</p>
      <p>
        <b>{t("k.grid.masters")}</b>
      </p>
      <p className="hint">{t("k.grid.mastersHint")}</p>
      {row(MASTER_LETTERS)}
      {GROUPS.map((g) => (
        <div key={g.id}>
          <p>
            <b>{groupLabel(g.id)}</b>
          </p>
          {row(g.chars)}
        </div>
      ))}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label style={{ display: "block", margin: "6px 0" }}>
      <span style={{ display: "block" }}>{label}</span>
      {children}
      {hint && <span className="hint" style={{ display: "block" }}>{hint}</span>}
    </label>
  );
}

const LICENCES = ["SIL Open Font License v1.1", "CC0 1.0", "CC BY 4.0", "CC BY-SA 4.0", "Public Domain"];

function Info({ f }: { f: FontProject }) {
  const info = f.info;
  const put = (patch: Record<string, unknown>) => changeFont((x) => ({ ...x, info: { ...x.info, ...patch } }));
  const str = (k: string) => String(info[k] ?? "");
  const input = (k: string, required = false) => (
    <input style={{ width: "100%" }} value={str(k)} required={required} aria-invalid={required && !str(k).trim()} onChange={(e) => put({ [k]: e.target.value })} />
  );
  return (
    <div>
      <Field label={t("k.info.name")}>{input("name", true)}</Field>
      <Field label={t("k.info.description")}>
        <textarea style={{ width: "100%" }} rows={2} value={str("description")} onChange={(e) => put({ description: e.target.value })} />
      </Field>
      <Field label={t("k.info.license")} hint={f.notAuthor ? t("k.info.licenseNotAuthor") : t("k.info.licenseHint")}>
        <input style={{ width: "100%" }} list="k-licences" value={str("font_license")} required aria-invalid={!str("font_license").trim()} onChange={(e) => put({ font_license: e.target.value })} />
        <datalist id="k-licences">
          {LICENCES.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      </Field>
      <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "6px 0" }}>
        <Toggle on={f.notAuthor} onChange={(v) => changeFont((x) => ({ ...x, notAuthor: v }))} />
        <span>{t("k.info.notAuthor")}</span>
      </label>
      <Field label={t("k.info.originalFont")}>{input("original_font", f.notAuthor)}</Field>
      <Field label={t("k.info.originalUrl")}>{input("original_font_url")}</Field>
      <Field label={t("k.info.keywords")} hint={t("k.info.keywordsHint")}>
        <input
          style={{ width: "100%" }}
          value={(info.keywords ?? []).join(", ")}
          onChange={(e) =>
            put({
              keywords: e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
        />
      </Field>
      <details>
        <summary>
          <b>{t("k.info.advanced")}</b>
        </summary>
        <Field label={t("k.adv.leading")} hint={t("k.adv.leadingHint")}>
          <Num value={r3(Number(info.leading) * PX)} unit="mm" min={1} onChange={(v) => put({ leading: r3(v / PX) })} />
        </Field>
        <Field label={t("k.adv.space")} hint={t("k.adv.spaceHint")}>
          <Num value={r3(Number(info.horiz_adv_x_space) * PX)} unit="mm" min={0} onChange={(v) => put({ horiz_adv_x_space: r3(v / PX) })} />
        </Field>
        <Field label={t("k.adv.letterCase")} hint={t("k.adv.letterCaseHint")}>
          <select value={str("letter_case")} onChange={(e) => put({ letter_case: e.target.value })}>
            <option value="">{t("k.adv.caseAsTyped")}</option>
            <option value="upper">{t("k.adv.caseUpper")}</option>
            <option value="lower">{t("k.adv.caseLower")}</option>
          </select>
        </Field>
        <Field label={t("k.adv.defaultGlyph")} hint={t("k.adv.defaultGlyphHint")}>
          <input style={{ width: 60 }} value={str("default_glyph")} onChange={(e) => put({ default_glyph: e.target.value })} />
        </Field>
        <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "6px 0" }}>
          <Toggle on={info.reversible !== false} onChange={(v) => put({ reversible: v })} />
          <span>
            {t("k.adv.reversible")}
            <span className="hint" style={{ display: "block" }}>
              {t("k.adv.reversibleHint")}
            </span>
          </span>
        </label>
        <p className="hint">{t("k.adv.scaleHint", { min: String(info.min_scale ?? 1), max: String(info.max_scale ?? 1) })}</p>
      </details>
    </div>
  );
}

function Guides({ f }: { f: FontProject }) {
  const put = (fn: (g: FontProject["guides"]) => FontProject["guides"]) => {
    changeFont((x) => ({ ...x, guides: fn(x.guides) }));
    refreshCell();
  };
  const rows = GUIDE_IDS.filter((id) => id !== "capHeight");
  return (
    <div>
      <Field label={t("k.guides.height")} hint={t("k.guides.heightHint")}>
        <Num value={f.guides.capHeight} unit="mm" min={1} max={200} digits={1} onChange={(v) => put((g) => setCapHeight(g, v))} />
      </Field>
      <p className="hint">{t("k.guides.listHint")}</p>
      {rows.map((id: GuideId) => {
        const manual = f.guides.manual[id] !== undefined;
        const fixed = FIXED_GUIDES.has(id);
        return (
          <div key={id} className="row" title={fixed ? t("k.guides.fixed") : undefined}>
            <label>
              {guideLabel(id)}
              {manual ? " ✎" : ""}
            </label>
            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
              {fixed ? (
                <span>{`${guideValue(f.guides, id).toFixed(1)} mm`}</span>
              ) : (
                <Num value={r3(guideValue(f.guides, id))} unit="mm" digits={2} onChange={(v) => put((g) => setGuide(g, id, v))} />
              )}
              {manual && (
                <button className="btn sm ghost" title={t("k.guides.resetTitle", { v: String(r3((BASE_GUIDES[id] * f.guides.capHeight) / 15)) })} onClick={() => put((g) => resetGuide(g, id))}>
                  {t("k.guides.reset")}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

type Tab = "grid" | "info" | "guides";

/** The panel, drawn again when the language or the session change. */
export function FontCreatorPanel() {
  useLanguage();
  const s = useSession();
  useStore((x) => x.doc);
  const [tab, setTab] = useState<Tab>("grid");
  const [saved, setSaved] = useState<string[]>([]);
  const pick = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    void savedFonts().then(setSaved);
  }, [s.dir]);
  const f = s.font;
  const name = String(f.info.name || "").trim();
  const g = s.editing ? glyphOf(f, s.editing) : null;
  const ask = (q: string) => !s.dirty || confirm(q);
  return (
    <div className="props" style={BOX} data-nova-anchor="k.panel">
      <p>
        <b>{name || t("k.untitled")}</b>
        {s.dirty ? <span className="hint"> · {t("k.unsaved")}</span> : null}
      </p>
      <div style={BAR}>
        <button className="btn sm" onClick={() => ask(t("k.confirmNew")) && startFont(newFont())}>
          {t("k.new")}
        </button>
        <select
          ref={pick}
          className="btn sm"
          aria-label={t("k.open")}
          value=""
          onChange={(e) => {
            const v = e.target.value;
            if (v && ask(t("k.confirmNew"))) void openSaved(v);
            e.target.value = "";
          }}
        >
          <option value="">{t("k.open")}</option>
          {saved.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <button className="btn sm primary" disabled={s.busy} onClick={() => void saveCurrent()} data-nova-anchor="k.save">
          {t("k.save")}
        </button>
        <button className="btn sm" disabled={s.busy} onClick={() => void exportZip()}>
          {t("k.zip")}
        </button>
        <button className="btn sm ghost" onClick={() => void openFolder()}>
          {t("k.folder")}
        </button>
      </div>
      {s.message && (
        <p className={`hint ${s.message.kind === "error" ? "warn" : ""}`} role="status">
          {s.message.text}
        </p>
      )}
      {s.editing && g && (
        <div style={{ margin: "8px 0", padding: 8, border: "1px solid var(--border)", borderRadius: "var(--r-sm, 4px)" }}>
          <p>
            <b>{t("k.cell.title", { ch: s.editing })}</b>
          </p>
          <p className="hint">{t(g.reference.length ? "k.cell.digitizeReference" : "k.cell.digitize")}</p>
          <div className="seg" role="group" aria-label={t("k.status.label")}>
            {(["todo", "doing", "done"] as GlyphStatus[]).map((st) => (
              <button key={st} className={g.status === st ? "on" : ""} onClick={() => setStatus(s.editing!, st)}>
                {t(`k.status.${st}`)}
              </button>
            ))}
          </div>
          <div style={{ ...BAR, marginTop: 6 }}>
            <button className="btn sm" onClick={() => closeCell()}>
              {t("k.cell.back")}
            </button>
          </div>
        </div>
      )}
      <div className="seg" role="tablist" style={{ margin: "8px 0" }}>
        {(["grid", "info", "guides"] as Tab[]).map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} className={tab === x ? "on" : ""} onClick={() => setTab(x)}>
            {t(`k.tab.${x}`)}
          </button>
        ))}
      </div>
      {tab === "grid" && <Grid f={f} editing={s.editing} />}
      {tab === "info" && <Info f={f} />}
      {tab === "guides" && <Guides f={f} />}
    </div>
  );
}
