// Module q: the frame of a preset creator's panel: the row of steps, the name,
// Undo and Redo of the preset, «save the changes?», Back and Next; and the two
// steps that are the same everywhere, «Apri» and «Controlla e salva». The
// design stays open beside it.

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Redo2, Trash2, Undo2 } from "lucide-react";
import { saveFile } from "../../lib/platform";
import { getLanguage, t, useLanguage } from "../core/i18n";
import type { Finding } from "../preset-files/check";
import { nameIn, type Licence, type Preset } from "../preset-files/types";
import { readPresets } from "../preset-files/read";
import { fileNameOf } from "../preset-files/folder";
import { findingText } from "../preset-files/texts";
import { docBytes, presetDoc } from "../preset-files/write";
import { checkOptions, isDesktop, revealPresetFolder } from "./store";
import { STEPS, type Session, type Step } from "./session";
import "./texts";

export const BAR: CSSProperties = { display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" };
/** A hint close to what it speaks of. */
export const NOTE: CSSProperties = { padding: "3px 0", margin: 0 };
/** A number with its unit, not as wide as the panel. */
export const NUM: CSSProperties = { display: "inline-block", width: 78 };
const BOX: CSSProperties = { padding: 10, overflowY: "auto", height: "100%", boxSizing: "border-box" };

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label style={{ display: "block", margin: "6px 0" }}>
      <span style={{ display: "block" }}>{label}</span>
      {children}
      {hint && (
        <span className="hint" style={{ display: "block" }}>
          {hint}
        </span>
      )}
    </label>
  );
}

/** Buttons of which one is on. */
export function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: { value: T; label: string; title?: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className={value === o.value ? "on" : ""} aria-pressed={value === o.value} title={o.title} onClick={() => onPick(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const stepName = (x: Step, making?: string): string => (x === "make" && making) || t(`q.c.step.${x}`);

function Steps({ s, step, has, making }: { s: Session; step: Step; has: boolean; making?: string }) {
  return (
    <div className="seg" role="tablist" aria-label={t("q.c.steps")} style={{ display: "flex" }}>
      {STEPS.map((x) => (
        <button key={x} type="button" role="tab" aria-selected={step === x} className={step === x ? "on" : ""} style={{ flex: 1, opacity: x !== "open" && !has ? 0.45 : 1 }} disabled={x !== "open" && !has} data-step={x} onClick={() => s.go(x)}>
          {stepName(x, making)}
        </button>
      ))}
    </div>
  );
}

/** The panel of a creator: `steps` are its own parts of the steps; `making`: another name for the second. */
export function CreatorShell({ session: s, untitled, steps, making }: { session: Session; untitled: string; steps: Record<Step, ReactNode>; making?: string }) {
  useLanguage();
  const st = s.use();
  useEffect(() => {
    void s.refresh();
  }, [s]);
  const step = st.draft ? st.step : "open";
  const i = STEPS.indexOf(step);
  const [prev, next] = [STEPS[i - 1], STEPS[i + 1]];
  // Ctrl+Z here is the preset's, not the design's beside it; in «Prova», where the design changes, it stays the
  // design's; in a text field it is the field's
  const keys = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || (step !== "make" && step !== "save") || (e.target as HTMLElement).matches("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if (k !== "z" && k !== "y") return;
    if (k === "y" || e.shiftKey) s.redo();
    else s.undo();
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    <div className="props" style={BOX} data-nova="q" data-step={step} onKeyDown={keys}>
      <Steps s={s} step={step} has={!!st.draft} making={making} />
      {st.draft && (
        <div style={{ ...BAR, flexWrap: "nowrap", marginTop: 8 }}>
          <b style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {nameIn(st.draft, getLanguage()) || untitled}
          </b>
          {s.dirty() && <span style={{ color: "var(--muted)" }}>{t("q.c.unsaved")}</span>}
          <button type="button" className="btn sm ghost" title={t("q.c.undo")} aria-label={t("q.c.undo")} disabled={!st.past.length} onClick={() => s.undo()}>
            <Undo2 size={14} />
          </button>
          <button type="button" className="btn sm ghost" title={t("q.c.redo")} aria-label={t("q.c.redo")} disabled={!st.future.length} onClick={() => s.redo()}>
            <Redo2 size={14} />
          </button>
        </div>
      )}
      {st.asking && (
        <div role="alertdialog" aria-label={t("q.c.ask")} style={{ ...BAR, margin: "8px 0", padding: 8, border: "1px solid var(--accent)", borderRadius: 6 }}>
          <span style={{ width: "100%" }}>{t("q.c.ask")}</span>
          <button type="button" className="btn sm primary" disabled={st.busy} onClick={() => void s.answer("save")}>
            {t("q.c.ask.save")}
          </button>
          <button type="button" className="btn sm" onClick={() => void s.answer("discard")}>
            {t("q.c.ask.discard")}
          </button>
          <button type="button" className="btn sm ghost" onClick={() => void s.answer("cancel")}>
            {t("q.c.ask.cancel")}
          </button>
        </div>
      )}
      {st.message && (
        <p className={`hint${st.message.kind === "error" ? " warn" : ""}`} role={st.message.kind === "error" ? "alert" : "status"} style={{ ...NOTE, whiteSpace: "pre-line" }}>
          {st.message.text}
        </p>
      )}
      <div style={{ marginTop: 8 }}>{steps[step]}</div>
      {st.draft && step !== "open" && (
        <div style={{ ...BAR, marginTop: 14, justifyContent: "space-between" }}>
          <button type="button" className="btn sm" onClick={() => s.go(prev)}>
            ← {stepName(prev, making)}
          </button>
          {next && (
            <button type="button" className="btn sm primary" onClick={() => s.go(next)}>
              {stepName(next, making)} →
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Another kind of file a creator can open, made into a preset. */
export interface OtherFile {
  extension: string;
  read: (name: string, bytes: Uint8Array) => Promise<Preset>;
}

/** «Apri un file…»: the presets of a .nsd from anywhere; of several, a choice. */
function OpenFile({ s, other }: { s: Session; other?: OtherFile }) {
  const input = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<Preset[]>([]);
  const pick = async (f: File) => {
    setFound([]);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      if (other && f.name.toLowerCase().endsWith(other.extension)) {
        const p = await other.read(f.name, bytes);
        return s.leave(() => s.start(p));
      }
      const read = readPresets(f.name, bytes, checkOptions());
      const ps = s.takeable(read.entries);
      if (!ps.length) s.say("error", t("q.c.file.none", { name: f.name }));
      else if (ps.length === 1) s.leave(() => s.take(ps[0]));
      else setFound(ps);
    } catch (e) {
      s.say("error", (e as Error).message);
    }
  };
  return (
    <>
      <button type="button" className="btn sm" onClick={() => input.current?.click()}>
        {t("q.c.file")}
      </button>
      <input
        ref={input}
        type="file"
        accept={other ? `.nsd,${other.extension}` : ".nsd"}
        hidden
        data-q-file
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void pick(f);
        }}
      />
      {found.length > 0 && (
        <div style={{ width: "100%" }}>
          <p className="hint" style={NOTE}>{t("q.c.file.which")}</p>
          <PresetButtons presets={found} onPick={(p) => s.leave(() => s.take(p))} />
        </div>
      )}
    </>
  );
}

export function PresetButtons({ presets, onPick, onDelete, picture, detail }: { presets: Preset[]; onPick: (p: Preset) => void; onDelete?: (p: Preset) => void; picture?: (p: Preset) => ReactNode; detail?: (p: Preset) => string }) {
  const lang = getLanguage();
  return (
    <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
      {presets.map((p) => (
        <li key={p.id} style={{ display: "flex", gap: 4, margin: "2px 0" }}>
          <button type="button" className="btn sm ghost" style={{ flex: 1, justifyContent: "flex-start", height: "auto", minHeight: 28, padding: 4, gap: 8 }} onClick={() => onPick(p)}>
            {picture?.(p)}
            <span style={{ textAlign: "left", whiteSpace: "normal", minWidth: 0, flex: detail ? 1 : undefined }}>{nameIn(p, lang)}</span>
            {detail && <span style={{ color: "var(--muted)" }}>{detail(p)}</span>}
          </button>
          {onDelete && (
            <button type="button" className="btn sm ghost" title={t("q.c.delete", { name: nameIn(p, lang) })} aria-label={t("q.c.delete", { name: nameIn(p, lang) })} onClick={() => onDelete(p)}>
              <Trash2 size={14} />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The step «Apri»: `children` are the creator's own ways to begin, then the person's presets, a file, the folder. */
export function OpenStep({ session: s, children, picture, detail, title, none, other }: { session: Session; children: ReactNode; picture?: (p: Preset) => ReactNode; detail?: (p: Preset) => string; title?: string; none?: string; other?: OtherFile }) {
  const st = s.use();
  return (
    <>
      {children}
      <p style={{ margin: "12px 0 4px" }}>
        <b>{title ?? t("q.c.mine")}</b>
      </p>
      {st.mine.length ? (
        <PresetButtons presets={st.mine} picture={picture} detail={detail} onPick={(p) => s.leave(() => s.start(p, true))} onDelete={(p) => confirm(t("q.c.delete.ask", { name: nameIn(p, getLanguage()) })) && void s.remove(p.id)} />
      ) : (
        <p className="hint" style={NOTE}>{none ?? t("q.c.mine.none")}</p>
      )}
      <div style={{ ...BAR, marginTop: 8 }}>
        <OpenFile s={s} other={other} />
        {isDesktop() && (
          <button type="button" className="btn sm ghost" onClick={() => void revealPresetFolder().catch((e) => s.say("error", (e as Error).message ?? String(e)))}>
            {t("q.c.folder")}
          </button>
        )}
        <button type="button" className="btn sm ghost" onClick={() => void s.refresh(true)}>
          {t("q.c.reload")}
        </button>
      </div>
      {st.problems.length > 0 && (
        <details style={{ marginTop: 8 }}>
          <summary className="hint warn">{t("q.c.problems", { n: st.problems.length })}</summary>
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {st.problems.map((p, i) => (
              <li key={i} className="hint">
                {p}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

/** «Salva una copia…»: the preset as it is now, in a file to give to others. */
async function saveCopy(s: Session, p: Preset): Promise<void> {
  try {
    const path = await saveFile(`${fileNameOf(p.name)}.nsd`, docBytes(presetDoc([p])), [{ name: t("q.c.saveCopy.filter"), extensions: ["nsd"] }]);
    if (path) s.say("info", t("q.c.saveCopy.done", { name: path.split(/[\\/]/).pop() ?? path }));
  } catch (e) {
    s.say("error", (e as Error)?.message ?? String(e));
  }
}

const LICENCES = ["CC0-1.0", "CC-BY-4.0", "CC-BY-SA-4.0"];

/** A text field that writes when it is left (one Undo step for a whole name). */
export function Text({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const done = () => v.trim() !== value && onChange(v.trim());
  return <input className="input" value={v} autoFocus={autoFocus} onChange={(e) => setV(e.target.value)} onBlur={done} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />;
}

/** Something to say of the preset, with where to go for it and what puts it right. */
export interface Issue {
  level: "error" | "warning";
  text: string;
  go?: () => void;
  fix?: { label: string; run: () => void };
}

interface SaveProps {
  session: Session;
  rename?: (p: Preset, name: string) => Preset;
  /** The creator's own warnings, already in words. */
  extra?: string[];
  textOf?: (f: Finding) => string;
  /** The creator's own findings; `covers` says which of the common ones they take the place of. */
  issues?: Issue[];
  covers?: (f: Finding) => boolean;
  /** Under the name; and no name in the other language, where the name is not a text of the program. */
  nameHint?: string;
  oneName?: boolean;
  /** The creator's own fields, under the names. */
  fields?: ReactNode;
  /** Author and licence came with a copy: shown, not changed. */
  lockedCredits?: string;
  /** More buttons beside «Salva». */
  actions?: ReactNode;
}

export function SaveStep({ session: s, rename, extra = [], textOf = findingText, issues = [], covers = () => false, nameHint, oneName, fields, lockedCredits, actions }: SaveProps) {
  const st = s.use();
  const p = st.draft!;
  const lang = getLanguage();
  const other = lang === "it" ? "en" : "it";
  const put = (k: keyof Preset, v: unknown) =>
    s.change((x) => {
      const { [k]: _old, ...rest } = x;
      return (v === undefined || v === "" ? rest : { ...x, [k]: v }) as Preset;
    });
  const setName = (name: string) => s.change((x) => (rename ? rename(x, name) : { ...x, name }));
  const setOther = (v: string) => {
    const { [other]: _old, ...names } = p.names ?? {};
    const next = v ? { ...names, [other]: v } : names;
    put("names", Object.keys(next).length ? next : undefined);
  };
  const lic = p.license;
  const pick = !lic ? "" : lic.spdx && LICENCES.includes(lic.spdx) && !lic.text ? lic.spdx : "other";
  const setLicence = (v: string) => put("license", v === "" ? undefined : v === "other" ? ({ text: t("q.c.licence.mine") } satisfies Licence) : ({ spdx: v } satisfies Licence));
  const found = s.findings().filter((f) => !covers(f));
  const said = (level: Issue["level"]): Issue[] => [...found.filter((f) => f.level === level).map((f) => ({ level, text: textOf(f) })), ...issues.filter((x) => x.level === level), ...(level === "warning" ? extra.map((text) => ({ level, text })) : [])];
  const errors = said("error");
  const warnings = said("warning");
  return (
    <>
      <Field label={t("q.c.name")} hint={nameHint}>
        <Text value={p.name} autoFocus={!p.name} onChange={setName} />
      </Field>
      {!oneName && (
        <Field label={t(`q.c.name.${other}`)}>
          <Text value={p.names?.[other] ?? ""} onChange={setOther} />
        </Field>
      )}
      {fields}
      <details open={!!(p.author || p.license || p.description)} style={{ margin: "8px 0" }}>
        <summary>{t("q.c.credits")}</summary>
        <Field label={t("q.c.description")}>
          <Text value={p.description ?? ""} onChange={(v) => put("description", v)} />
        </Field>
        {lockedCredits !== undefined ? <p className="hint" style={{ ...NOTE, whiteSpace: "pre-line" }} data-q-credits>{lockedCredits}</p> : <>
        <Field label={t("q.c.author")}>
          <Text value={p.author ?? ""} onChange={(v) => put("author", v)} />
        </Field>
        <Field label={t("q.c.licence")} hint={t("q.c.licence.hint")}>
          <select className="select" value={pick} onChange={(e) => setLicence(e.target.value)}>
            <option value="">{t("q.c.licence.none")}</option>
            {LICENCES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
            <option value="other">{t("q.c.licence.other")}</option>
          </select>
        </Field>
        {pick === "other" && (
          <Field label={t("q.c.licence.text")}>
            <Text value={lic?.text ?? lic?.spdx ?? ""} onChange={(v) => put("license", v ? { ...(lic?.url ? { url: lic.url } : {}), text: v } : undefined)} />
          </Field>
        )}
        </>}
      </details>
      <p>
        <b>{t("q.c.check")}</b>
      </p>
      {[...errors, ...warnings].map((x, i) => (
        <p key={i} className={`hint${x.level === "error" ? " warn" : ""}`} style={{ ...NOTE, display: "flex", gap: 6, alignItems: "baseline" }} data-q-finding={x.level}>
          <span>{x.level === "error" ? "✕" : "⚠"}</span>
          {x.go ? <button type="button" style={{ font: "inherit", color: "inherit", background: "none", border: 0, padding: 0, textAlign: "left", textDecoration: "underline", cursor: "pointer" }} onClick={x.go}>{x.text}</button> : <span>{x.text}</span>}
          {x.fix && (
            <button type="button" className="btn sm" style={{ flex: "none" }} onClick={x.fix.run}>
              {x.fix.label}
            </button>
          )}
        </p>
      ))}
      {!errors.length && !warnings.length && <p className="hint" style={NOTE}>✓ {t("q.c.check.ok")}</p>}
      <div style={{ ...BAR, marginTop: 8 }}>
        <button type="button" className="btn primary" disabled={!!errors.length || st.busy || (!!st.saved && !s.dirty())} onClick={() => void s.save()} data-q-save>
          {t("q.c.save")}
        </button>
        {isDesktop() && (
          <button type="button" className="btn" disabled={!!errors.length || st.busy} title={t("q.c.saveCopy.title")} onClick={() => void saveCopy(s, p)}>
            {t("q.c.saveCopy")}
          </button>
        )}
        {actions}
      </div>
    </>
  );
}
