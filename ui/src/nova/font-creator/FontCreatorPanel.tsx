// Module k (Font Creator): the panel, in steps (k-10, interface 3B approved
// 04/12). Step 0 «Apertura»: a new font, or one saved in FONT. Then, in the row
// of steps (a click opens any): 1 «Imposta» (the font's information and its
// guides), 2 «Contorni» (outlines to trace), 3 «Lettere» (the grid of the
// characters and the open cell), 4 «Spazio e prova» (spacing, trying, the test
// sheet), 5 «Controlla e salva» (the check, save, zip, right-to-left, the FONT
// folder). Each step: a title, a line on what to do, «?» (the manual), «Indietro»
// and «Avanti». Every command of the panel before the steps is in one of them.
// The row of steps and «Esci» are in the red bar of the mode (RedBar.tsx, k-11).

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "./texts";
import { t, useLanguage } from "../core/i18n";
import { useStore } from "../../store";
import { Num, Toggle } from "../../components/ui";
import { lowercaseIn, withLowercase } from "./LowercaseNote";
import { CHARS } from "./charset";
import { cellFrame } from "./cell";
import { BASE_GUIDES, FIXED_GUIDES, GUIDE_IDS, guideLabel, guideText as guideTextOf, guideValue, resetGuide, setCapHeight, setGuide, type GuideId } from "./guides";
import { PX, r3 } from "./glyphs";
import { glyphOf, LETTER_SIDES, newFont, type FontProject, type GlyphEntry, type GlyphStatus } from "./model";
import { notOptimized } from "./noOptimize"; // NOVAstitch (module q, data, Architect, B132)
import { pointSet } from "./recipe/hand";
import { kerningRows } from "../../lib/letteringTools";
import { SPACING_SAMPLE, TRY_SAMPLE, closeUpFont, closeUpRefusal, handPairs, pairDistance, pairsOf, setLines, setPairDistance, shapesOf, type CloseUpReport } from "./spacing";
import { inkBounds } from "./glyphs";
import { accentOf, APPLY_GROUPS, pieceEnds, type ApplyGroup } from "./tools";
import { applyAll, composeAccentCell, createRtl, exportSheet, inclineFont, trimOpenCell } from "./session";
import { testSheet } from "./sheet";
import { nextTappa, prevTappa, tappaNumber, type Tappa } from "./steps";
import { openHelp } from "./help";
import { presetHoops } from "../hoops/hoops";
import { fontIssues, scaleLimits, type FontIssue } from "./checks";
import { ExitSection } from "./UscitaSezione"; // NOVAstitch (module p, P19–P22)
import { JoinGuidesSection } from "./JoinGuidesSection"; // NOVAstitch (module m, B114, B158–B160)
import { assignOutline, goToIssue, loadFontChars, loadOutlines, OUTLINE_EXTENSIONS, type PendingFont } from "./session";
import { fontIdentity } from "./workFile";
import { inclinaName, type LookAt } from "./inclina";
import { changeFont, fontStore, closeCell, copyAs, enterFontCreator, exportNsd, exportZip, goTappa, session, openCell, openFolder, openFromFolder, openSaved, refreshCell, saveCurrent, savedFonts, setFreeEnds, setStatus, startFont, useSession } from "./session";

const BOX: CSSProperties = { padding: 12, boxSizing: "border-box" };
const FRAME: CSSProperties = { margin: "8px 0", padding: 8, border: "1px solid var(--border)", borderRadius: "var(--r-sm, 4px)" };
const BAR: CSSProperties = { display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" };

/** «Carica contorni»: the files, «non sono l'autore», a TTF's characters to tick, the groups to assign. */
function Load({ f }: { f: FontProject }) {
  const input = useRef<HTMLInputElement>(null);
  const [notAuthor, setNotAuthor] = useState(false);
  const [pending, setPending] = useState<PendingFont | null>(null);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const c = cellFrame(f);
  const take = async (list: FileList | null) => {
    if (!list?.length) return;
    const files = await Promise.all([...list].map(async (x) => ({ name: x.name, bytes: new Uint8Array(await x.arrayBuffer()) })));
    const p = await loadOutlines(files, notAuthor);
    setPending(p);
    setTicked(new Set(p ? p.chars.filter((ch) => !glyphOf(f, ch).reference.length && !glyphOf(f, ch).objects.length) : []));
  };
  const flip = (ch: string) =>
    setTicked((x) => {
      const n = new Set(x);
      if (n.has(ch)) n.delete(ch);
      else n.add(ch);
      return n;
    });
  return (
    <div style={{ margin: "0 0 8px" }} data-nova-anchor="k.load">
      <div style={BAR}>
        <button className="btn sm" onClick={() => input.current?.click()}>
          {t("k.load")}
        </button>
        <input ref={input} type="file" multiple hidden accept={OUTLINE_EXTENSIONS.map((e) => `.${e}`).join(",")} onChange={(e) => void take(e.target.files).then(() => (e.target.value = ""))} />
        <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <Toggle on={notAuthor} onChange={setNotAuthor} />
          <span>{t("k.load.notAuthor")}</span>
        </label>
      </div>
      <p className="hint">{t("k.load.hint")}</p>
      {pending && (
        <div style={{ padding: 8, border: "1px solid var(--border)", borderRadius: "var(--r-sm, 4px)" }}>
          <p>
            <b>{t("k.load.ttfTitle", { name: pending.family || pending.fileName })}</b>
          </p>
          <div style={BAR}>
            <button className="btn sm ghost" onClick={() => setTicked(new Set(pending.chars))}>
              {t("k.load.all")}
            </button>
            <button className="btn sm ghost" onClick={() => setTicked(new Set())}>
              {t("k.load.none")}
            </button>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 2, margin: "6px 0" }}>
            {pending.chars.map((ch) => (
              <label key={ch} style={{ display: "inline-flex", alignItems: "center", gap: 2, minWidth: 34 }}>
                <input type="checkbox" checked={ticked.has(ch)} onChange={() => flip(ch)} />
                {ch}
              </label>
            ))}
          </div>
          <div style={BAR}>
            <button
              className="btn sm primary"
              disabled={!ticked.size}
              onClick={() => {
                loadFontChars(pending, [...ticked]);
                setPending(null);
              }}
            >
              {t("k.load.take")}
            </button>
            <button className="btn sm ghost" onClick={() => setPending(null)}>
              {t("k.load.cancel")}
            </button>
          </div>
        </div>
      )}
      {f.unassigned.length > 0 && (
        <div>
          <p>
            <b>{t("k.unassigned.title")}</b>
          </p>
          {f.unassigned.map((u) => (
            <div key={u.id} style={{ ...BAR, margin: "4px 0" }}>
              <svg viewBox={`0 0 ${c.w} ${c.h}`} width="44" height="52" aria-hidden="true" style={{ border: "1px solid var(--border)" }}>
                <g transform={`translate(${c.ox} ${c.oy})`}>
                  {u.reference.map((d, i) => (
                    <path key={i} d={d} fill="var(--muted)" fillOpacity={0.4} stroke="currentColor" strokeWidth={0.4} />
                  ))}
                </g>
              </svg>
              <span>{u.label || u.id}</span>
              <select className="btn sm" aria-label={t("k.unassigned.pick")} value="" onChange={(e) => e.target.value && assignOutline(u.id, e.target.value)}>
                <option value="">{t("k.unassigned.pick")}</option>
                {CHARS.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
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
  const noOptimize = useMemo(() => notOptimized(f), [f.glyphs, f.noOptimize]);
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
      {/* NOVAstitch (module q, data, Architect, B166) */}
      <Field label={t("k.info.lowercase")} hint={t("k.info.lowercaseHint")}>
        <input style={{ width: "100%" }} value={lowercaseIn(info)} onChange={(e) => changeFont((x) => ({ ...x, info: withLowercase(x.info, e.target.value) }))} data-nova-anchor="k.info.lowercase" />
      </Field>
      {/* NOVAstitch (module q, data, Architect, B94) */}
      <Field label={t("k.info.author")} hint={t("k.info.authorHint")}>
        <input style={{ width: "100%" }} value={f.author ?? ""} onChange={(e) => changeFont((x) => ({ ...x, author: e.target.value }))} data-nova-anchor="k.author" />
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
      {/* NOVAstitch (module q, data, Architect, B132, B133) */}
      <div style={{ margin: "10px 0" }} data-nova-anchor="k.noOptimize">
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Toggle on={noOptimize} onChange={(v) => changeFont((x) => ({ ...x, noOptimize: v }))} />
          <span>{t("k.info.noOptimize")}</span>
        </label>
        <p className="hint">{t("k.info.noOptimizeHint")}</p>
      </div>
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
        <p className="hint">{t("k.adv.scaleHint", { min: String(scaleLimits(f).min_scale), max: String(scaleLimits(f).max_scale) })}</p>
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

/** «Controlla il font»: every warning, a click goes to it (they never stop a save). */
function Checks({ f, issues, onClose }: { f: FontProject; issues: FontIssue[]; onClose: () => void }) {
  return (
    <div style={{ margin: "8px 0", padding: 8, border: "1px solid var(--border)", borderRadius: "var(--r-sm, 4px)" }} data-nova-anchor="k.checks">
      <p>
        <b>{t("k.check.title")}</b>
      </p>
      {issues.length ? (
        <>
          <p className="hint">{t("k.check.goHint")}</p>
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {issues.map((i) => (
              <li key={i.id} style={{ margin: "2px 0" }}>
                {i.ch ? (
                  <button className="btn sm ghost" style={{ textAlign: "left", whiteSpace: "normal", height: "auto" }} onClick={() => goToIssue(i)}>
                    {i.text}
                  </button>
                ) : (
                  <span>{i.text}</span>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="hint">{t("k.check.none")}</p>
      )}
      {/* NOVAstitch (module p, P19–P22): how it comes out of the machine */}
      <ExitSection f={f} />
      <div style={{ ...BAR, marginTop: 6 }}>
        <button className="btn sm ghost" onClick={onClose}>
          {t("k.check.close")}
        </button>
      </div>
    </div>
  );
}

/** A text set with the font, drawn as its shapes (satin columns, fills, lines). */
function TextView({ f, text }: { f: FontProject; text: string }) {
  const objs = setLines(f, text);
  const b = inkBounds(objs);
  if (!b) return <p className="hint">{t("k.try.nothing")}</p>;
  const pad = 2;
  return (
    <svg viewBox={`${b.x - pad} ${b.y - pad} ${b.w + 2 * pad} ${b.h + 2 * pad}`} style={{ width: "100%", maxHeight: 220, background: "var(--surface, transparent)", border: "1px solid var(--border)" }} role="img" aria-label={text}>
      {shapesOf(objs).map((x, i) => (
        <path key={i} d={x.d} fill={x.fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={x.fill ? 0 : 0.3} />
      ))}
    </svg>
  );
}

const mm = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + guideTextOf(Math.abs(v));

/**
 * NOVAstitch (module p, board P19/P20): «Avvicina le lettere», the widths and pairs of the whole font by module v's rule
 * (avvicina.ts). The user's pairs stay unless asked; the result says what was done and the pairs left wide; «Annulla»
 * goes back to the font as it was, in one step.
 */
function CloseUp({ f, onPair }: { f: FontProject; onPair: (p: [string, string]) => void }) {
  const [redo, setRedo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ report: CloseUpReport; before: FontProject; after: FontProject } | null>(null);
  // a medallion is known by its id, in the saved file (v, V110)
  const dir = useSession().dir;
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const store = fontStore();
    let alive = true;
    if (store && dir) void fontIdentity(store, dir).then((w) => alive && setId(w?.id ?? null));
    else setId(null);
    return () => {
      alive = false;
    };
  }, [dir]);
  const refusal = closeUpRefusal(f, id);
  const hand = handPairs(f).length;
  const run = () => {
    setBusy(true);
    // the font is worked out after the hint is drawn (a few seconds on a whole font)
    setTimeout(() => {
      try {
        const { font, report } = closeUpFont(f, redo);
        changeFont(() => font);
        setDone({ report, before: f, after: font });
      } finally {
        setBusy(false);
      }
    }, 30);
  };
  const undo = () => {
    if (!done) return;
    changeFont(() => done.before);
    setDone(null);
  };
  const r = done && done.after === f ? done.report : null;
  return (
    <div data-nova-anchor="k.closeUp" style={{ border: "1px solid var(--border, #ccc)", borderRadius: 4, padding: 8, margin: "8px 0" }}>
      <p>
        <b>{t("k.closeUp.title")}</b>
      </p>
      <p className="hint">{t("k.closeUp.what")}</p>
      {refusal ? (
        <p className="hint">{t(`k.closeUp.refused.${refusal}`)}</p>
      ) : (
        <>
          <div style={BAR}>
            <button className="btn sm primary" disabled={busy} onClick={run}>
              {t("k.closeUp.run")}
            </button>
            {busy && <span className="hint">{t("k.closeUp.busy")}</span>}
          </div>
          {hand > 0 && (
            <label style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}>
              <input type="checkbox" checked={redo} onChange={(e) => setRedo(e.target.checked)} />
              {t("k.closeUp.redoHand", { n: hand })}
            </label>
          )}
        </>
      )}
      {r && (
        <div style={{ marginTop: 8 }}>
          <p>{t("k.closeUp.done", { widths: r.widths, pairs: r.pairs })}</p>
          {r.kept > 0 && <p>{t("k.closeUp.kept", { n: r.kept })}</p>}
          {r.joined && <p className="hint">{t("k.closeUp.joined")}</p>}
          {r.wide.length > 0 && (
            <>
              <p>
                <b>{t("k.closeUp.wide")}</b>
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
                {r.wide.map(([a, b]) => (
                  <button key={a + b} className="btn sm ghost" onClick={() => onPair([a, b])}>
                    {a}
                    {b}
                  </button>
                ))}
              </div>
            </>
          )}
          <div style={{ ...BAR, marginTop: 6 }}>
            <button className="btn sm ghost" onClick={undo}>
              {t("k.closeUp.undo")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** NOVAstitch (module p, P30): «Inclina il font»: a new font, slanted; the list of letters to look at after it. */
function Incline({ f }: { f: FontProject }) {
  const s = useSession();
  const [name, setName] = useState(() => inclinaName(String(f.info.name || ""), t("k.incline.word")));
  const [deg, setDeg] = useState(12);
  const done = s.inclined && s.inclined.dir === s.dir ? s.inclined : null;
  const what = (w: LookAt) => (w.kind === "thickness" ? t("k.incline.thickness", { mm: w.mm.toFixed(2).replace(".", t("k.incline.comma")) }) : w.kind === "apart" ? t("k.incline.apart") : w.kind === "unchecked" ? t("k.incline.unchecked") : t("k.incline.bare", { p: Math.round(w.share * 100) }));
  return (
    <div data-nova-anchor="p.incline" style={{ border: "1px solid var(--border, #ccc)", borderRadius: 4, padding: 8, margin: "8px 0" }}>
      <p>
        <b>{t("k.incline.title")}</b>
      </p>
      <p className="hint">{t("k.incline.what")}</p>
      <label style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}>
        {t("k.incline.name")}
        <input className="input" style={{ flex: 1 }} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}>
        {t("k.incline.degrees")}
        <Num value={deg} min={5} max={20} step={1} digits={0} onChange={(v) => setDeg(Math.min(20, Math.max(5, Math.round(v))))} />
        <span className="hint">{t("k.incline.range")}</span>
      </label>
      <div style={{ ...BAR, marginTop: 6 }}>
        <button className="btn sm primary" disabled={s.busy || !name.trim()} onClick={() => void inclineFont(name, deg)}>
          {t("k.incline.run")}
        </button>
        {s.busy && <span className="hint">{t("k.incline.busy")}</span>}
      </div>
      <p className="hint">{t("k.incline.after")}</p>
      {done && (
        <div style={{ marginTop: 8 }}>
          <p>{t("k.incline.done", { name: done.name, n: done.report.letters, upright: done.upright })}</p>
          {done.refusal && <p className="hint">{t("k.incline.notSpaced", { why: t(`k.closeUp.refused.${done.refusal}`) })}</p>}
          {f.rtl && <p className="hint">{t("k.incline.rtl")}</p>}
          <p>
            <b>{done.report.look.length ? t("k.incline.look") : t("k.incline.none")}</b>
          </p>
          {done.report.look.map((r) => (
            <div key={r.ch} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 2 }}>
              <button className="btn sm ghost" onClick={() => openCell(r.ch)}>
                {r.ch}
              </button>
              <span>{r.what.map(what).join(" · ")}</span>
            </div>
          ))}
          <div style={{ border: "2px solid #c62828", borderRadius: 4, padding: 8, marginTop: 8 }}>
            <p>
              <b>{t("k.incline.serif.title")}</b>
            </p>
            <p className="hint">{t("k.incline.serif.why")}</p>
            <div style={{ display: "flex", gap: 4 }}>
              {["S", "R", "a"].filter((c) => glyphOf(f, c).objects.length).map((c) => (
                <button key={c} className="btn sm ghost" onClick={() => openCell(c)}>
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** «Spaziatura»: a sample text, its pairs moved closer or farther (kerning). */
function Spacing({ f }: { f: FontProject }) {
  const [text, setText] = useState(SPACING_SAMPLE);
  const [pair, setPair] = useState<[string, string] | null>(null);
  const has = (c: string) => glyphOf(f, c).objects.length > 0;
  const list = pairsOf(text).filter(([a, b]) => has(a) && has(b));
  const cur = pair ?? list[0] ?? null;
  const d = cur ? pairDistance(f, cur[0], cur[1]) : 0;
  const put = (v: number) => cur && changeFont((x) => setPairDistance(x, cur[0], cur[1], Math.max(-10, Math.min(10, v))));
  return (
    <div data-nova-anchor="k.spacing">
      <p className="hint">{t("k.spacing.marginsHint")}</p>
      <Incline f={f} />
      <CloseUp f={f} onPair={setPair} />
      <Field label={t("k.spacing.text")}>
        <input style={{ width: "100%" }} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <TextView f={f} text={text} />
      <p>
        <b>{t("k.spacing.pairs")}</b>
      </p>
      {list.length ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
          {list.map(([a, b]) => (
            <button key={a + b} className={`btn sm ${cur && cur[0] === a && cur[1] === b ? "primary" : "ghost"}`} onClick={() => setPair([a, b])}>
              {a}
              {b}
            </button>
          ))}
        </div>
      ) : (
        <p className="hint">{t("k.spacing.noPairs")}</p>
      )}
      {cur && (
        <div style={{ margin: "8px 0" }}>
          <p>{t("k.spacing.pair", { pair: cur.join("") })}</p>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <span className="hint">{t("k.spacing.closer")}</span>
            <input type="range" min={-5} max={5} step={0.1} value={d} aria-label={t("k.spacing.pair", { pair: cur.join("") })} onChange={(e) => put(Number(e.target.value))} style={{ flex: 1 }} />
            <span className="hint">{t("k.spacing.farther")}</span>
          </div>
          <div style={{ ...BAR, marginTop: 4 }}>
            <Num value={d} unit="mm" digits={1} min={-10} max={10} onChange={put} />
            <button className="btn sm ghost" disabled={!d} onClick={() => put(0)}>
              {t("k.spacing.reset")}
            </button>
          </div>
        </div>
      )}
      {kerningRows((f.info.kerning_pairs ?? {}) as Record<string, number>).length > 0 && (
        <>
          <p>
            <b>{t("k.spacing.changed")}</b>
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>
            {kerningRows((f.info.kerning_pairs ?? {}) as Record<string, number>).map((r) => (
              <button key={r.key} className="btn sm ghost" onClick={() => setPair([r.left, r.right])}>
                {`${r.left}${r.right} ${mm(pairDistance(f, r.left, r.right))} mm`}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const SHEET_FORMATS = ["dst", "pes", "jef", "exp", "vp3", "xxx"];

/** «Foglio di prova»: the hoop, its parts, the format, the export. */
function Sheet({ f, busy }: { f: FontProject; busy: boolean }) {
  const hoops = presetHoops().filter((h) => h.kind === "flat");
  const [hoopId, setHoopId] = useState(hoops.find((h) => h.hoop.width === 100 && h.hoop.height === 100)?.id ?? hoops[0]?.id ?? "");
  const [format, setFormat] = useState("dst");
  const [formats, setFormats] = useState<string[]>(SHEET_FORMATS);
  useEffect(() => {
    void import("../../engine/client")
      .then(({ engine }) => engine.formats())
      .then((list) => {
        const w = list.filter((x) => x.canWrite && !["filum", "json", "svg"].includes(x.extension)).map((x) => x.extension);
        if (w.length) setFormats([...SHEET_FORMATS.filter((e) => w.includes(e)), ...w.filter((e) => !SHEET_FORMATS.includes(e))]);
      })
      .catch(() => {});
  }, []);
  const hoop = hoops.find((h) => h.id === hoopId)?.hoop;
  const sheet = hoop ? testSheet(f, hoop) : { parts: [], tooBig: [] };
  return (
    <div style={{ marginTop: 12 }} data-nova-anchor="k.sheet">
      <p>
        <b>{t("k.sheet.title")}</b>
      </p>
      <p className="hint">{t("k.sheet.hint")}</p>
      <Field label={t("k.sheet.hoop")}>
        <select style={{ width: "100%" }} value={hoopId} onChange={(e) => setHoopId(e.target.value)}>
          {hoops.map((h) => (
            <option key={h.id} value={h.id}>
              {h.hoop.name}
            </option>
          ))}
        </select>
      </Field>
      {hoop && sheet.parts.length > 0 && (
        <>
          <p className="hint">{sheet.parts.length === 1 ? t("k.sheet.onePart") : t("k.sheet.parts", { n: sheet.parts.length })}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {sheet.parts.map((p, i) => (
              <figure key={i} style={{ margin: 0, width: 120 }}>
                <svg viewBox={`${-hoop.width / 2} ${-hoop.height / 2} ${hoop.width} ${hoop.height}`} width="120" height={(120 * hoop.height) / hoop.width} aria-hidden="true">
                  {hoop.shape === "oval" ? <ellipse rx={hoop.width / 2} ry={hoop.height / 2} fill="none" stroke="var(--border)" /> : <rect x={-hoop.width / 2} y={-hoop.height / 2} width={hoop.width} height={hoop.height} fill="none" stroke="var(--border)" />}
                  {shapesOf(p.doc.objects).map((x, j) => (
                    <path key={j} d={x.d} fill={x.fill ? "currentColor" : "none"} stroke="currentColor" strokeWidth={x.fill ? 0 : 0.5} />
                  ))}
                </svg>
                <figcaption className="hint">{t("k.sheet.partOf", { i: i + 1, n: sheet.parts.length, chars: p.chars.join(" ") })}</figcaption>
              </figure>
            ))}
          </div>
        </>
      )}
      {sheet.tooBig.length > 0 && <p className="hint warn">{t(sheet.parts.length ? "k.sheet.tooBig" : "k.sheet.allTooBig", { chars: sheet.tooBig.join(" ") })}</p>}
      <div style={{ ...BAR, marginTop: 6 }}>
        <label>
          {t("k.sheet.format")}{" "}
          <select value={format} onChange={(e) => setFormat(e.target.value)}>
            {formats.map((x) => (
              <option key={x} value={x}>
                {x.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <button className="btn sm primary" disabled={busy || !hoop || !sheet.parts.length} onClick={() => hoop && void exportSheet(hoop, format)}>
          {t("k.sheet.export")}
        </button>
      </div>
    </div>
  );
}

/** «Prova»: free text, as the lettering will sew it. */
function Try({ f, busy }: { f: FontProject; busy: boolean }) {
  const [text, setText] = useState(TRY_SAMPLE);
  return (
    <div data-nova-anchor="k.try">
      <Field label={t("k.try.text")} hint={t("k.try.hint")}>
        <textarea style={{ width: "100%" }} rows={3} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <TextView f={f} text={text} />
      <Sheet f={f} busy={busy} />
    </div>
  );
}

/** The open cell's tools: its version, the accent, the trims between pieces, «Applica a tutte». */
function CellTools({ f, ch, variant }: { f: FontProject; ch: string; variant: "ltr" | "rtl" }) {
  const objs = useStore((x) => x.doc.objects);
  const [groups, setGroups] = useState<Set<ApplyGroup>>(new Set(APPLY_GROUPS));
  const ends = pieceEnds(objs);
  const untrimmed = ends.some((i) => !objs[i].trimAfter);
  const accent = accentOf(ch);
  const g = glyphOf(f, ch);
  return (
    <>
      {f.rtl && (
        <div className="seg" role="group" aria-label={t("k.rtl.version")} style={{ marginTop: 6 }}>
          {(["ltr", "rtl"] as const).map((v) => (
            <button key={v} className={variant === v ? "on" : ""} onClick={() => variant !== v && openCell(ch, v)}>
              {t(`k.rtl.${v}`)}
            </button>
          ))}
        </div>
      )}
      {accent && variant === "ltr" && (
        <div style={{ marginTop: 6 }}>
          <button className="btn sm" disabled={!glyphOf(f, accent.base).objects.length} onClick={() => (!g.objects.length || confirm(t("k.accent.replace", { ch }))) && composeAccentCell(ch)}>
            {t("k.accent.compose", { base: accent.base })}
          </button>
          <p className="hint">{t("k.accent.hint")}</p>
        </div>
      )}
      {untrimmed && (
        <div style={{ marginTop: 6 }}>
          <p className="hint">{t("k.trim.hint", { n: ends.length + 1 })}</p>
          <button className="btn sm" onClick={() => trimOpenCell()}>
            {t("k.trim.add")}
          </button>
        </div>
      )}
      {variant === "ltr" && g.objects.length > 0 && (
        <details style={{ marginTop: 6 }} data-nova-anchor="k.apply">
          <summary>{t("k.apply.title")}</summary>
          <p className="hint">{t("k.apply.hint", { ch })}</p>
          {APPLY_GROUPS.map((x) => (
            <label key={x} style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <input
                type="checkbox"
                checked={groups.has(x)}
                onChange={() =>
                  setGroups((s) => {
                    const n = new Set(s);
                    if (n.has(x)) n.delete(x);
                    else n.add(x);
                    return n;
                  })
                }
              />
              {t(`k.apply.${x}`)}
            </label>
          ))}
          <button className="btn sm primary" disabled={!groups.size} style={{ marginTop: 4 }} onClick={() => applyAll(APPLY_GROUPS.filter((x) => groups.has(x)))}>
            {t("k.apply.run")}
          </button>
        </details>
      )}
    </>
  );
}

/** Step 0 «Apertura»: a new font, one of the fonts saved in FONT, or a font folder from anywhere (copied into FONT). */
function Opening({ saved, ask }: { saved: string[]; ask: (q: string) => boolean }) {
  const copying = useSession().copying;
  return (
    <div data-nova-anchor="k.tappa.open.list">
      <div style={BAR}>
        <button className="btn sm primary" onClick={() => ask(t("k.confirmNew")) && startFont(newFont())} data-nova-anchor="k.new">
          {t("k.new")}
        </button>
      </div>
      <p style={{ marginTop: 8 }}>
        <b>{t("k.open")}</b>
      </p>
      {saved.length ? (
        <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none" }}>
          {saved.map((n) => (
            <li key={n} style={{ margin: "2px 0" }}>
              <button className="btn sm ghost" style={{ width: "100%", justifyContent: "flex-start" }} onClick={() => ask(t("k.confirmNew")) && void openSaved(n)}>
                {n}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">{t("k.tappa.open.none")}</p>
      )}
      <div style={{ ...BAR, marginTop: 6 }}>
        <button className="btn sm" title={t("k.other.hint")} onClick={() => ask(t("k.confirmNew")) && void openFromFolder()} data-nova-anchor="k.other">
          {t("k.other.open")}
        </button>
        <button className="btn sm ghost" onClick={() => void openFolder()}>
          {t("k.folder")}
        </button>
      </div>
      {copying && <CopyAs key={copying.suggested} name={copying.name} suggested={copying.suggested} />}
    </div>
  );
}

/** FONT already has a folder by that name: a new name for the copy (06/12 08:48). */
function CopyAs({ name, suggested }: { name: string; suggested: string }) {
  const [value, setValue] = useState(suggested);
  return (
    <div style={{ margin: "8px 0", padding: 8, border: "1px solid var(--border)", borderRadius: "var(--r-sm, 4px)" }} data-nova-anchor="k.other.name">
      <p>{t("k.other.exists", { name })}</p>
      <input className="input" style={{ width: "100%" }} value={value} aria-label={t("k.other.newName")} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void copyAs(value)} />
      <div style={{ ...BAR, marginTop: 6 }}>
        <button className="btn sm primary" disabled={!value.trim()} onClick={() => void copyAs(value)}>
          {t("k.other.copy")}
        </button>
        <button className="btn sm ghost" onClick={() => void copyAs(null)}>
          {t("k.close.cancel")}
        </button>
      </div>
    </div>
  );
}

/** The open cell: its state and its tools (step 3). */
function OpenCell({ f, ch, variant }: { f: FontProject; ch: string; variant: "ltr" | "rtl" }) {
  const g = glyphOf(f, ch);
  return (
    <div style={{ margin: "8px 0", padding: 8, border: "1px solid var(--border)", borderRadius: "var(--r-sm, 4px)" }} data-nova-anchor="k.cell">
      <p>
        <b>{t("k.cell.title", { ch })}</b>
      </p>
      <p className="hint">{t(g.reference.length ? "k.cell.digitizeReference" : "k.cell.digitize")}</p>
      <div className="seg" role="group" aria-label={t("k.status.label")}>
        {(["todo", "doing", "done"] as GlyphStatus[]).map((st) => (
          <button key={st} className={g.status === st ? "on" : ""} onClick={() => setStatus(ch, st)}>
            {t(`k.status.${st}`)}
          </button>
        ))}
      </div>
      {variant === "ltr" && g.objects.length > 0 && <Ends g={g} ch={ch} />}
      <CellTools f={f} ch={ch} variant={variant} />
      {variant === "ltr" && <JoinGuidesSection f={f} ch={ch} />}
      <div style={{ ...BAR, marginTop: 6 }}>
        <button className="btn sm" onClick={() => closeCell()}>
          {t("k.cell.close")}
        </button>
      </div>
    </div>
  );
}

/** Who chooses where the letter starts and ends: the point set on it, or the program (B55, B65). */
function Ends({ g, ch }: { g: GlyphEntry; ch: string }) {
  return (
    <div data-nova-anchor="k.ends">
      {LETTER_SIDES.map((side) => {
        const set = pointSet(g.objects, side) !== null;
        const mine = set && !g.free?.includes(side);
        return (
          <div key={side} style={{ marginTop: 6 }}>
            <p>
              <b>{t(`k.ends.${side}`)}</b>
            </p>
            <div className="seg" role="group" aria-label={t(`k.ends.${side}`)}>
              <button className={mine ? "on" : ""} disabled={!set} title={set ? undefined : t("k.ends.noPoint")} onClick={() => setFreeEnds([side], false, [ch])}>
                {t(`k.ends.${side}.mine`)}
              </button>
              <button className={mine ? "" : "on"} onClick={() => set && setFreeEnds([side], true, [ch])}>
                {t(`k.ends.${side}.auto`)}
              </button>
            </div>
          </div>
        );
      })}
      <p className="hint">{t("k.ends.what")}</p>
    </div>
  );
}

/** Step 5 «Controlla e salva». */
function SaveStep({ f, busy, checked, setChecked }: { f: FontProject; busy: boolean; checked: FontIssue[] | null; setChecked: (x: FontIssue[] | null) => void }) {
  return (
    <div>
      <Outcome f={f} />
      <div style={BAR}>
        <button className="btn sm" onClick={() => setChecked(fontIssues(f))} data-nova-anchor="k.check">
          {t("k.check.run")}
        </button>
      </div>
      {checked && <Checks f={f} issues={checked} onClose={() => setChecked(null)} />}
      <Part title={t("k.part.work")} what={t("k.part.work.what")}>
        <button className="btn sm primary" disabled={busy} onClick={() => void saveCurrent()} data-nova-anchor="k.save">
          {t("k.save")}
        </button>
        <button className="btn sm ghost" onClick={() => void openFolder()}>
          {t("k.folder")}
        </button>
      </Part>
      <AllEnds f={f} />
      <Part title={t("k.part.nsd")} what={t(handPoints(f).some(Boolean) ? "k.part.nsd.what" : "k.part.nsd.whatAuto")}>
        <button className="btn sm" disabled={busy} onClick={() => void exportNsd()} data-nova-anchor="k.nsd">
          {t("k.nsd")}
        </button>
      </Part>
      <Part title={t("k.part.zip")} what={t("k.part.zip.what")}>
        <button className="btn sm" disabled={busy} onClick={() => void exportZip()} data-nova-anchor="k.zip">
          {t("k.zip")}
        </button>
      </Part>
      <div style={{ ...BAR, marginTop: 8 }}>
        <button className="btn sm ghost" title={t("k.rtl.hint")} onClick={() => (!f.rtl || confirm(t("k.rtl.again"))) && createRtl()} data-nova-anchor="k.rtl">
          {t("k.rtl.create")}
        </button>
      </div>
    </div>
  );
}

/** The points set on the letters: which of them stay. */
const handPoints = (f: FontProject) => Object.values(f.glyphs).flatMap((g) => LETTER_SIDES.filter((side) => pointSet(g.objects, side)).map((side) => !g.free?.includes(side)));

/** Who chooses the starts and ends of all the letters, before sharing: a font already made has a point on nearly each. */
function AllEnds({ f }: { f: FontProject }) {
  const set = handPoints(f);
  if (!set.length) return null;
  const mine = set.filter(Boolean).length;
  return (
    <div style={FRAME} data-nova-anchor="k.allEnds">
      <p>
        <b>{t("k.allEnds")}</b>
      </p>
      <div className="seg" role="group" aria-label={t("k.allEnds")}>
        <button className={mine === set.length ? "on" : ""} onClick={() => setFreeEnds(LETTER_SIDES, false)}>
          {t("k.allEnds.mine")}
        </button>
        <button className={mine ? "" : "on"} onClick={() => setFreeEnds(LETTER_SIDES, true)}>
          {t("k.allEnds.auto")}
        </button>
      </div>
      <p className="hint">{mine ? t("k.allEnds.some", { n: mine }) : t("k.allEnds.none")}</p>
    </div>
  );
}

/** A framed part of the last step: its title, its buttons, what it is for. */
function Part({ title, what, children }: { title: string; what?: string; children: ReactNode }) {
  return (
    <div style={FRAME}>
      <p>
        <b>{title}</b>
      </p>
      <div style={BAR}>{children}</div>
      {what && <p className="hint">{what}</p>}
    </div>
  );
}

/** What the last export made: the letters with their way, and the ones to look at (a click opens the letter). */
function Outcome({ f }: { f: FontProject }) {
  const { exported: x } = useSession();
  if (!x || x.font !== f) return null;
  const look = (["cut", "lost", "none"] as const).filter((k) => x[k].length);
  return (
    <div style={FRAME} role="status" data-nova-anchor="k.exported">
      <p>
        <b>{t("k.exported.title")}</b>
      </p>
      <p>{t("k.exported.letters", { n: x.letters })}</p>
      {(x.fine.length > 0 || x.apart.length > 0) && (
        <p className="hint" style={{ whiteSpace: "pre-line" }}>
          {[x.fine.length && t("k.exported.fine", { chars: x.fine.join(" ") }), x.apart.length && t("k.exported.apart", { chars: x.apart.join(" ") })].filter(Boolean).join("\n")}
        </p>
      )}
      {look.map((k) => (
        <div key={k}>
          <p className="hint">{t(`k.exported.${k}`)}</p>
          <div style={BAR}>
            {x[k].map((ch) => (
              <button key={ch} className="btn sm" onClick={() => (goTappa("letters"), openCell(ch))}>
                {ch}
              </button>
            ))}
          </div>
        </div>
      ))}
      {(x.cut.length > 0 || x.none.length > 0) && <p className="hint">{t("k.exported.normal")}</p>}
    </div>
  );
}

/** The panel, drawn again when the language or the session change. */
export function FontCreatorPanel() {
  useLanguage();
  const s = useSession();
  useStore((x) => x.doc);
  const [checked, setChecked] = useState<FontIssue[] | null>(null);
  useEffect(() => {
    void savedFonts();
  }, [s.dir]);
  const f = s.font;
  // the list follows the font while it is open
  useEffect(() => {
    setChecked((c) => (c ? fontIssues(f) : c));
  }, [f]);
  const name = String(f.info.name || "").trim();
  const ask = (q: string) => !s.dirty || confirm(q);
  // without a font open, step 0
  const tappa: Tappa = s.started ? s.tappa : "open";
  // the panel opened from View: into the mode as from Tools › Font Creator
  useEffect(() => {
    if (!session().mode) enterFontCreator();
  }, []);
  const prev = prevTappa(tappa);
  const next = nextTappa(tappa);
  return (
    <div className="props" style={BOX} data-nova="k" data-nova-anchor="k.panel" data-tappa={tappa}>
      <p>
        <b>{s.started ? name || t("k.untitled") : t("k.panel.title")}</b>
        {s.started && s.dirty ? <span className="hint"> · {t("k.unsaved")}</span> : null}
      </p>
      <div style={{ ...BAR, marginTop: 4 }}>
        <b style={{ flex: 1 }} data-nova-anchor="k.tappa.title">{`${tappaNumber(tappa)} · ${t(`k.tappa.${tappa}`)}`}</b>
        <button className="btn sm" aria-label={t("k.tappa.help")} title={t("k.tappa.help")} onClick={() => void openHelp(tappa)} data-nova-anchor="k.tappa.help">
          ?
        </button>
      </div>
      <p className="hint">{t(`k.tappa.${tappa}.what`)}</p>
      {s.message && (
        <p className={`hint ${s.message.kind === "error" ? "warn" : ""}`} role="status" style={{ whiteSpace: "pre-line" }}>
          {s.message.text}
        </p>
      )}
      {tappa === "open" && <Opening saved={s.fonts} ask={ask} />}
      {tappa === "setup" && (
        <>
          <p>
            <b>{t("k.tab.info")}</b>
          </p>
          <Info f={f} />
          <p style={{ marginTop: 8 }}>
            <b>{t("k.tab.guides")}</b>
          </p>
          <Guides f={f} />
        </>
      )}
      {tappa === "outlines" && <Load f={f} />}
      {tappa === "letters" && (
        <>
          {/* the characters are in the cassa above the canvas, the test line below it (Banco.tsx, k-12) */}
          {s.editing ? <OpenCell f={f} ch={s.editing} variant={s.variant} /> : <p className="hint" data-nova-anchor="k.cassa.pick">{t("k.cassa.pick")}</p>}
        </>
      )}
      {tappa === "spacing" && (
        <>
          <p>
            <b>{t("k.tab.spacing")}</b>
          </p>
          <Spacing f={f} />
          <p style={{ marginTop: 8 }}>
            <b>{t("k.tab.try")}</b>
          </p>
          <Try f={f} busy={s.busy} />
        </>
      )}
      {tappa === "save" && <SaveStep f={f} busy={s.busy} checked={checked} setChecked={setChecked} />}
      {s.started && (
        <div style={{ ...BAR, marginTop: 12, justifyContent: "space-between" }}>
          {prev ? (
            <button className="btn sm" onClick={() => goTappa(prev)} data-nova-anchor="k.tappa.back">
              {`← ${t("k.tappa.back", { to: t(`k.tappa.${prev}`) })}`}
            </button>
          ) : (
            <span />
          )}
          {next && (
            <button className="btn sm primary" onClick={() => goTappa(next)} data-nova-anchor="k.tappa.next">
              {`${t("k.tappa.next", { to: t(`k.tappa.${next}`) })} →`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
