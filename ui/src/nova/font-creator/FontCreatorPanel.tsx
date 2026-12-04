// Module k (Font Creator): the panel, in steps (k-10, interface 3B approved
// 04/12). Step 0 «Apertura»: a new font, or one saved in FONT. Then, in the row
// of steps (a click opens any): 1 «Imposta» (the font's information and its
// guides), 2 «Contorni» (outlines to trace), 3 «Lettere» (the grid of the
// characters and the open cell), 4 «Spazio e prova» (spacing, trying, the test
// sheet), 5 «Controlla e salva» (the check, save, zip, right-to-left, the FONT
// folder). Each step: a title, a line on what to do, «?» (the manual), «Indietro»
// and «Avanti». Every command of the panel before the steps is in one of them.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "./texts";
import { t, useLanguage } from "../core/i18n";
import { useStore } from "../../store";
import { Num, Toggle } from "../../components/ui";
import { CHARS, GROUPS, MASTER_LETTERS, groupLabel } from "./charset";
import { cellFrame } from "./cell";
import { BASE_GUIDES, FIXED_GUIDES, GUIDE_IDS, guideLabel, guideText as guideTextOf, guideValue, resetGuide, setCapHeight, setGuide, type GuideId } from "./guides";
import { pathD, PX, r3 } from "./glyphs";
import { glyphOf, newFont, type FontProject, type GlyphStatus } from "./model";
import { kerningRows } from "../../lib/letteringTools";
import { SPACING_SAMPLE, TRY_SAMPLE, pairDistance, pairsOf, setLines, setPairDistance, shapesOf } from "./spacing";
import { inkBounds } from "./glyphs";
import { accentOf, APPLY_GROUPS, pieceEnds, type ApplyGroup } from "./tools";
import { applyAll, composeAccentCell, createRtl, exportSheet, trimOpenCell } from "./session";
import { testSheet } from "./sheet";
import { nextTappa, OPTIONAL_TAPPE, prevTappa, ROW, tappaNumber, tappeDone, type Tappa } from "./steps";
import { openHelp } from "./help";
import { presetHoops } from "../hoops/hoops";
import { fontIssues, scaleLimits, type FontIssue } from "./checks";
import { assignOutline, goToIssue, loadFontChars, loadOutlines, OUTLINE_EXTENSIONS, type PendingFont } from "./session";
import { answerClose, changeFont, closeCell, closeFontCreator, exportZip, goTappa, openCell, openFolder, openSaved, refreshCell, saveCurrent, savedFonts, setStatus, startFont, useSession } from "./session";

const BOX: CSSProperties = { padding: 12, boxSizing: "border-box" };
const BAR: CSSProperties = { display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" };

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
function Checks({ issues, onClose }: { issues: FontIssue[]; onClose: () => void }) {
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

/** Step 0 «Apertura»: a new font, or one of the fonts saved in FONT. */
function Opening({ saved, ask }: { saved: string[]; ask: (q: string) => boolean }) {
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
        <button className="btn sm ghost" onClick={() => void openFolder()}>
          {t("k.folder")}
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
      <CellTools f={f} ch={ch} variant={variant} />
      <div style={{ ...BAR, marginTop: 6 }}>
        <button className="btn sm" onClick={() => closeCell()}>
          {t("k.cell.back")}
        </button>
      </div>
    </div>
  );
}

/** Step 5 «Controlla e salva». */
function SaveStep({ f, busy, checked, setChecked }: { f: FontProject; busy: boolean; checked: FontIssue[] | null; setChecked: (x: FontIssue[] | null) => void }) {
  return (
    <div>
      <div style={BAR}>
        <button className="btn sm" onClick={() => setChecked(fontIssues(f))} data-nova-anchor="k.check">
          {t("k.check.run")}
        </button>
      </div>
      {checked && <Checks issues={checked} onClose={() => setChecked(null)} />}
      <div style={{ ...BAR, marginTop: 8 }}>
        <button className="btn sm primary" disabled={busy} onClick={() => void saveCurrent()} data-nova-anchor="k.save">
          {t("k.save")}
        </button>
        <button className="btn sm" disabled={busy} onClick={() => void exportZip()}>
          {t("k.zip")}
        </button>
        <button className="btn sm ghost" title={t("k.rtl.hint")} onClick={() => (!f.rtl || confirm(t("k.rtl.again"))) && createRtl()} data-nova-anchor="k.rtl">
          {t("k.rtl.create")}
        </button>
        <button className="btn sm ghost" onClick={() => void openFolder()}>
          {t("k.folder")}
        </button>
      </div>
    </div>
  );
}

/** The row of steps 1–5: the one shown marked, a tick on those the font shows done. */
function Row({ f, tappa, saved }: { f: FontProject; tappa: Tappa; saved: boolean }) {
  const done = tappeDone(f, saved);
  return (
    <div className="seg" role="tablist" aria-label={t("k.tappe.label")} style={{ margin: "8px 0", display: "flex", flexWrap: "wrap", height: "auto" }} data-nova-anchor="k.tappe">
      {ROW.map((x) => {
        const d = done[x as Exclude<Tappa, "open">];
        return (
          <button key={x} role="tab" aria-selected={tappa === x} className={tappa === x ? "on" : ""} data-tappa={x} data-done={d ? "1" : "0"} title={OPTIONAL_TAPPE.has(x) ? t("k.tappa.optional") : undefined} onClick={() => goTappa(x)}>
            {`${tappaNumber(x)} ${t(`k.tappa.${x}`)}${d ? " ✓" : ""}`}
          </button>
        );
      })}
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
  const prev = prevTappa(tappa);
  const next = nextTappa(tappa);
  return (
    <div className="props" style={BOX} data-nova="k" data-nova-anchor="k.panel" data-tappa={tappa}>
      <div style={BAR}>
        <b style={{ flex: 1 }}>
          {s.started ? name || t("k.untitled") : t("k.panel.title")}
          {s.started && s.dirty ? <span className="hint"> · {t("k.unsaved")}</span> : null}
        </b>
        <button className="btn sm" title={t("k.close.title")} onClick={() => closeFontCreator()} data-nova-anchor="k.close">
          {t("k.close")}
        </button>
      </div>
      {s.closing && (
        <div role="alertdialog" aria-label={t("k.close")} style={{ margin: "6px 0", padding: 8, border: "1px solid var(--border)", borderRadius: "var(--r-sm, 4px)" }}>
          <p>{t("k.close.ask")}</p>
          <div style={BAR}>
            <button className="btn sm primary" disabled={s.busy} onClick={() => void answerClose("save")}>
              {t("k.close.save")}
            </button>
            <button className="btn sm" onClick={() => void answerClose("discard")}>
              {t("k.close.discard")}
            </button>
            <button className="btn sm ghost" onClick={() => void answerClose("cancel")}>
              {t("k.close.cancel")}
            </button>
          </div>
        </div>
      )}
      {s.started && <Row f={f} tappa={tappa} saved={!!s.dir && !s.dirty} />}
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
          {s.editing && <OpenCell f={f} ch={s.editing} variant={s.variant} />}
          <Grid f={f} editing={s.editing} />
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
