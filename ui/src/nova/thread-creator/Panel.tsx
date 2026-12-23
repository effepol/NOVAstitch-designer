// Module q: the Filati Creator's panel. Step «Colori»: the chart's name, brand
// and series, its colours in a list, the chosen one below, the paste from a
// spreadsheet. Step «Prova»: the threads of the open design beside the nearest
// colours of the chart; one thread takes its colour with one Undo step.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { normHex } from "../../lib/colorMath";
import { saveFile } from "../../lib/platform";
import { assignChart, deltaLabel, nearest, useCharts, type ChartEntry } from "../../lib/threads";
import { lab } from "../../lib/colorMath";
import { useStore } from "../../store";
import { t } from "../core/i18n";
import { BAR, CreatorShell, Field, NOTE, OpenStep, SaveStep, Text, type Issue } from "../preset-creator/Shell";
import { basePresets, isDesktop } from "../preset-creator/store";
import type { Finding } from "../preset-files/check";
import { fileNameOf } from "../preset-files/folder";
import { sameName } from "../preset-files/identity";
import { BASE_ID } from "../base-presets/base";
import type { Data, Preset } from "../preset-files/types";
import { ColourList } from "./List";
import { codesAsNames, coloursOf, doubleCodes, editAt, found, gplOf, insertAt, moved, nameless, removeAt, repeated, sorted, withoutRepeated, withText, type Colour, type Order } from "./model";
import { pasted } from "./paste";
import { includedCharts, myBrands, readGpl, startCopy, startCopyOfIncluded, startCopyOfPalette, startFromDesign, startFromMine, startNew, threadSession as session } from "./session";

const change = (fn: (d: Data) => Data) => session.changeData(fn);
const setName = (p: Preset, name: string): Preset => ({ ...p, name });

function Head({ children }: { children: ReactNode }) {
  return (
    <p style={{ margin: "12px 0 4px" }}>
      <b>{children}</b>
    </p>
  );
}

// ---- 1 Apri

function Open() {
  const { mine } = session.use();
  const charts = useCharts();
  const palettes = charts.filter((c) => c.source === "custom" && c.id.startsWith("custom/"));
  const [brands, setBrands] = useState<ReturnType<typeof myBrands> | null>(null);
  const copy = (v: string) => {
    const [from, id] = [v.slice(0, 1), v.slice(1)];
    if (from === "p") void startCopyOfIncluded(id);
    else if (from === "m") startCopy(mine.find((p) => p.id === id)!);
    else void startCopyOfPalette(palettes.find((c) => c.id === id)!);
  };
  const fromMine = () => {
    const list = myBrands();
    if (!list.length) session.say("error", t("q.t.mine.none"));
    else if (list.length === 1) startFromMine(list[0].brand);
    else setBrands(list);
  };
  return (
    <OpenStep session={session} title={t("q.t.mine")} none={t("q.t.mine.empty")} detail={(p) => String(coloursOf(p.data).length)} other={{ extension: ".gpl", read: readGpl }}>
      <button type="button" className="btn sm primary" onClick={startNew}>
        {t("q.t.new")}
      </button>
      <Head>{t("q.t.from")}</Head>
      <select className="select" style={{ width: "100%", boxSizing: "border-box" }} value="" aria-label={t("q.t.copy")} data-q-copy onChange={(e) => e.target.value && copy(e.target.value)}>
        <option value="">{t("q.t.copy")}</option>
        {mine.length > 0 && (
          <optgroup label={t("q.t.mine")}>
            {mine.map((p) => (
              <option key={p.id} value={`m${p.id}`}>
                {p.name}
              </option>
            ))}
          </optgroup>
        )}
        {palettes.length > 0 && (
          <optgroup label={t("q.t.palettes")}>
            {palettes.map((c) => (
              <option key={c.id} value={`i${c.id}`}>
                {c.name}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label={t("q.t.included")}>
          {[...includedCharts()].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
            <option key={c.id} value={`p${c.id}`}>
              {c.name}
            </option>
          ))}
        </optgroup>
      </select>
      <div style={{ ...BAR, marginTop: 6 }}>
        <button type="button" className="btn sm" onClick={fromMine}>
          {t("q.t.fromMine")}
        </button>
        <button type="button" className="btn sm" onClick={startFromDesign}>
          {t("q.t.fromDesign")}
        </button>
      </div>
      {brands && (
        <div data-q-brands style={{ marginTop: 6 }}>
          <p className="hint" style={NOTE}>{t("q.t.fromMine.which")}</p>
          <div style={BAR}>
            {brands.map((b) => (
              <button key={b.brand} type="button" className="btn sm" onClick={() => startFromMine(b.brand)}>
                {b.brand || t("q.t.noBrand")} · {b.n}
              </button>
            ))}
          </div>
        </div>
      )}
    </OpenStep>
  );
}

// ---- 2 Colori

/** The colour to choose, kept between the steps so that a finding can lead to it. */
let chosen = 0;

const ORDERS: Order[] = ["code", "name", "hue"];

function Paste({ at, onDone }: { at: number; onDone: (n: number) => void }) {
  const [text, setText] = useState("");
  const read = useMemo(() => pasted(text), [text]);
  const n = read.colours.length;
  return (
    <div style={{ marginTop: 8, padding: 8, border: "1px solid var(--border)", borderRadius: "var(--r-md)" }} data-q-paste>
      <p className="hint" style={NOTE}>{t("q.t.paste.hint")}</p>
      <textarea className="input" autoFocus rows={5} value={text} aria-label={t("q.t.paste")} onChange={(e) => setText(e.target.value)} style={{ width: "100%", boxSizing: "border-box", height: "auto", resize: "vertical", whiteSpace: "pre", fontFamily: "var(--font-mono, monospace)" }} />
      {n > 0 && (
        <div style={{ margin: "6px 0" }}>
          {read.colours.slice(0, 3).map((c, i) => (
            <div key={i} style={{ ...BAR, flexWrap: "nowrap", margin: "2px 0" }}>
              <span style={{ width: 16, height: 16, flex: "none", borderRadius: 4, background: c.color, border: "1px solid var(--border)" }} />
              <span data-dato>{[c.code, c.name].filter(Boolean).join(" · ") || c.color}</span>
            </div>
          ))}
          {n > 3 && <p className="hint" style={NOTE}>{t("q.t.more", { n: n - 3 })}</p>}
        </div>
      )}
      {read.skipped.length > 0 && <p className="hint warn" style={NOTE}>{skippedText(read.skipped)}</p>}
      <div style={{ ...BAR, marginTop: 6 }}>
        <button
          type="button"
          className="btn sm primary"
          disabled={!n}
          onClick={() => {
            change((d) => insertAt(d, at, read.colours));
            onDone(n);
          }}
        >
          {n ? t("q.t.paste.add", { n }) : t("q.t.paste.none")}
        </button>
        <button type="button" className="btn sm ghost" onClick={() => onDone(0)}>
          {t("q.c.ask.cancel")}
        </button>
      </div>
    </div>
  );
}

const some = (xs: string[], n = 5): string => (xs.length > n ? `${xs.slice(0, n).join(", ")} ${t("q.t.more", { n: xs.length - n })}` : xs.join(", "));
const nameOf = (c: Colour): string => c.name || c.color.toUpperCase();

/** The colour picker of the system: one change when it is closed, not one for each colour it passes over. */
function Picker({ color, onPick }: { color: string; onPick: (hex: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    const el = ref.current!;
    const done = () => pick.current(el.value);
    el.addEventListener("change", done);
    return () => el.removeEventListener("change", done);
  }, []);
  useEffect(() => {
    ref.current!.value = color.toLowerCase();
  }, [color]);
  return <input ref={ref} type="color" defaultValue={color.toLowerCase()} aria-label={t("q.t.colour.pick")} title={t("q.t.colour.pick")} style={{ width: 34, height: 28, padding: 0, border: 0, background: "none", flex: "none" }} />;
}

function One({ c, at, list }: { c: Colour; at: number; list: Colour[] }) {
  const [bad, setBad] = useState(false);
  const put = (p: Partial<Colour>) => change((d) => editAt(d, at, p));
  const twins = c.code ? list.filter((x) => x.code === c.code) : [];
  return (
    <div data-q-one={at}>
      <Head>{t("q.t.one")}</Head>
      <Field label={t("q.field.code")}>
        <Text value={c.code ?? ""} onChange={(code) => put({ code })} />
      </Field>
      <Field label={t("q.field.name")}>
        <Text value={c.name} autoFocus={!c.name} onChange={(name) => put({ name })} />
      </Field>
      <Field label={t("q.t.colour")}>
        <span style={{ display: "flex", gap: 6 }}>
          <Picker color={c.color} onPick={(color) => put({ color })} />
          <span style={{ flex: 1, display: "grid", gridTemplateColumns: "minmax(0, 1fr)" }}>
          <Text
            value={c.color}
            onChange={(v) => {
              const hex = normHex(v);
              setBad(!hex);
              if (hex) put({ color: hex });
            }}
          />
          </span>
        </span>
      </Field>
      {bad && <p className="hint warn" role="alert" style={NOTE}>{t("q.t.colour.wrong")}</p>}
      {twins.length > 1 && <p className="hint warn" style={NOTE}>{t("q.t.warn.code", { code: c.code!, names: some(twins.map(nameOf)) })}</p>}
    </div>
  );
}

function Make({ p }: { p: Preset }) {
  const list = coloursOf(p.data);
  const [at, setAt] = useState(chosen);
  const [text, setText] = useState("");
  const [paste, setPaste] = useState(false);
  const rows = useMemo(() => found(list, text), [list, text]);
  const now = Math.min(at, list.length - 1);
  const go = (i: number) => setAt((chosen = Math.max(0, i)));
  const after = Math.min(now + 1, list.length);
  const add = (c: Colour) => {
    setText("");
    change((d) => insertAt(d, after, [c]));
    go(after);
  };
  return (
    <>
      <Field label={t("q.c.name")} hint={t("q.t.name.hint")}>
        <Text value={p.name} autoFocus={!p.name} onChange={(name) => session.change((x) => setName(x, name))} />
      </Field>
      <Field label={t("q.field.brand")}>
        <Text value={String(p.data.brand ?? "")} onChange={(v) => change((d) => withText(d, "brand", v))} />
      </Field>
      <Field label={t("q.field.series")}>
        <Text value={String(p.data.series ?? "")} onChange={(v) => change((d) => withText(d, "series", v))} />
      </Field>
      <div style={{ ...BAR, flexWrap: "nowrap", margin: "10px 0 4px" }}>
        <input className="input" type="search" style={{ flex: 1, minWidth: 0 }} value={text} placeholder={t("q.t.search")} aria-label={t("q.t.search")} onChange={(e) => setText(e.target.value)} />
        <span className="hint" data-q-count>
          {text ? `${rows.length} / ${list.length}` : list.length}
        </span>
      </div>
      {list.length ? <ColourList list={list} rows={rows} at={now} onAt={go} onMove={text ? null : (from, to) => (change((d) => moved(d, from, to)), go(to))} /> : <p className="hint" style={NOTE}>{t("q.t.empty")}</p>}
      {list.length > 0 && !rows.length && <p className="hint" style={NOTE}>{t("q.t.search.none")}</p>}
      <div style={{ ...BAR, marginTop: 6 }}>
        <button type="button" className="btn sm" onClick={() => add({ name: "", color: "#808080" })}>
          {t("q.t.add")}
        </button>
        <button type="button" className="btn sm" disabled={!list.length} onClick={() => add({ ...list[now] })}>
          {t("q.t.duplicate")}
        </button>
        <button type="button" className="btn sm" disabled={!list.length} onClick={() => (change((d) => removeAt(d, now)), go(Math.min(now, list.length - 2)))}>
          {t("q.t.remove")}
        </button>
        <select className="select" style={{ width: "auto" }} value="" disabled={list.length < 2} aria-label={t("q.t.sort")} data-q-sort onChange={(e) => (change((d) => sorted(d, e.target.value as Order)), go(0))}>
          <option value="">{t("q.t.sort")}</option>
          {ORDERS.map((o) => (
            <option key={o} value={o}>
              {t(`q.t.sort.${o}`)}
            </option>
          ))}
        </select>
        <button type="button" className={`btn sm${list.length ? "" : " primary"}`} aria-expanded={paste} onClick={() => setPaste(!paste)}>
          {t("q.t.paste")}
        </button>
      </div>
      {paste && (
        <Paste
          at={after}
          onDone={(n) => {
            setPaste(false);
            if (n) {
              setText("");
              go(after);
              session.say("info", t("q.t.paste.done", { n }));
            }
          }}
        />
      )}
      {list[now] && !paste && <One key={now} c={list[now]} at={now} list={list} />}
    </>
  );
}

// ---- 3 Prova

function Try({ p }: { p: Preset }) {
  const threads = useStore((s) => s.doc.threads);
  const [on, setOn] = useState<string | null>(null);
  const entries = useMemo((): ChartEntry[] => coloursOf(p.data).map((c) => ({ name: c.name || c.code || "", code: c.code ?? "", color: c.color, lab: lab(c.color), brand: p.name })), [p]);
  const rows = useMemo(() => threads.map((th) => ({ th, near: nearest(entries, th.color, 1)[0] })), [threads, entries]);
  const at = rows.find((r) => r.th.id === on) ?? rows[0];
  if (!threads.length) return <p className="hint" style={NOTE}>{t("q.t.design.none")}</p>;
  if (!entries.length) return <p className="hint" style={NOTE}>{t("q.t.empty")}</p>;
  const has = at.th.brand === p.name && at.th.code === at.near.code && at.th.color.toLowerCase() === at.near.color.toLowerCase();
  const chip = (c: string) => <span style={{ width: 20, height: 20, flex: "none", borderRadius: 4, background: c, border: "1px solid var(--border)" }} />;
  return (
    <>
      <p className="hint" style={NOTE}>{t("q.t.try.what")}</p>
      <div role="listbox" aria-label={t("q.t.try.what")} style={{ maxHeight: 340, overflowY: "auto" }}>
        {rows.map(({ th, near }) => (
          <button key={th.id} type="button" role="option" aria-selected={th === at.th} className="btn sm ghost" data-q-thread={th.id} title={th.name} style={{ display: "flex", width: "100%", gap: 6, height: "auto", minHeight: 30, justifyContent: "flex-start", background: th === at.th ? "color-mix(in srgb, var(--accent) 16%, transparent)" : undefined }} onClick={() => setOn(th.id)}>
            {chip(th.color)} → {chip(near.color)}
            <span style={{ flex: 1, minWidth: 0, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} data-dato>
              {[near.code, near.name].filter(Boolean).join(" ")}
            </span>
            <span className="hint">{deltaLabel(near.d)}</span>
          </button>
        ))}
      </div>
      <div style={{ marginTop: 8 }}>
        <button
          type="button"
          className="btn primary"
          disabled={!p.name || has}
          data-q-use
          onClick={() => {
            assignChart(at.th.id, at.near);
            session.say("info", t("q.t.try.done"));
          }}
        >
          {t("q.t.try.use")}
        </button>
      </div>
      <p className="hint" style={NOTE}>{t(p.name ? "q.t.try.hint" : "q.t.try.name")}</p>
    </>
  );
}

// ---- 4 Salva

const goTo = (i: number) => {
  chosen = i;
  session.go("make");
};

/** What there is to say of the chart, more than the standard's check. */
/** The lines of a paste that were left out, by number: «Line 7», «Lines 7 and 9», «Lines 1, 2, 3, 4, 5 and 12 more». */
export function skippedText(lines: number[]): string {
  if (lines.length === 1) return t("q.t.paste.line", { n: lines[0] });
  const [list, last] = lines.length > 6 ? [lines.slice(0, 5), t("q.t.paste.more", { n: lines.length - 5 })] : [lines.slice(0, -1), lines[lines.length - 1]];
  return t("q.t.paste.lines", { list: list.join(", "), last });
}

export function issuesOf(p: Preset, own: readonly Preset[], palettes: readonly string[], saved: Preset | null): Issue[] {
  const list = coloursOf(p.data);
  const out: Issue[] = [];
  const none = nameless(list);
  if (none.length) out.push({ level: "error", text: t("q.t.error.name", { n: none.length }), go: () => goTo(none[0]), fix: { label: t("q.t.fix.names"), run: () => change(codesAsNames) } });
  if (p.name) {
    if (basePresets("threadChart").some((b) => sameName(b, p))) out.push({ level: "error", text: t("q.save.baseName", { name: p.name }) });
    else if (own.some((x) => x.id !== p.id && sameName(x, p))) out.push({ level: "error", text: t("q.save.name", { name: p.name }) });
    if (palettes.some((n) => n.trim().toLowerCase() === p.name.trim().toLowerCase())) out.push({ level: "warning", text: t("q.t.warn.palette") });
  }
  if (saved && saved.name !== p.name) out.push({ level: "warning", text: t("q.t.warn.rename", { name: saved.name }) });
  const twice = repeated(list);
  if (twice.length) out.push({ level: "warning", text: t("q.t.warn.repeated", { n: twice.length }), go: () => goTo(twice[0]), fix: { label: t("q.t.fix.repeated"), run: () => change(withoutRepeated) } });
  // equal rows are said above: here the same code on different colours
  const gone = new Set(twice);
  const codes = doubleCodes(list).map((x) => ({ ...x, at: x.at.filter((i) => !gone.has(i)) })).filter((x) => x.at.length > 1);
  for (const { code, at } of codes.slice(0, 5)) out.push({ level: "warning", text: t("q.t.warn.code", { code, names: some(at.map((i) => nameOf(list[i]))) }), go: () => goTo(at[1]) });
  if (codes.length > 5) out.push({ level: "warning", text: t("q.t.warn.codes", { n: codes.length - 5 }), go: () => goTo(codes[5].at[1]) });
  const bare = list.flatMap((c, i) => (c.code ? [] : [i]));
  if (bare.length) out.push({ level: "warning", text: t("q.t.warn.noCode", { n: bare.length, names: some(bare.map((i) => nameOf(list[i]))) }), go: () => goTo(bare[0]) });
  return out;
}

/** The common check says only «not valid» of a colour with no name: said better here. */
const covers = (list: Colour[]) => (f: Finding) => f.code === "wrong" && f.field === "threads" && nameless(list).length > 0;

function credits(p: Preset): string | undefined {
  if (!p.origin?.startsWith(BASE_ID)) return undefined;
  const lic = p.license?.spdx ?? p.license?.text;
  return [p.author && `${t("q.c.author")}: ${p.author}`, lic && `${t("q.c.licence")}: ${lic}`, t("q.t.credits.locked")].filter(Boolean).join("\n");
}

async function exportGpl(p: Preset): Promise<void> {
  try {
    const path = await saveFile(`${fileNameOf(p.name)}.gpl`, new TextEncoder().encode(gplOf(p)), [{ name: t("q.t.gpl.filter"), extensions: ["gpl"] }]);
    if (path) session.say("info", t("q.c.saveCopy.done", { name: path.split(/[\\/]/).pop() ?? path }));
  } catch (e) {
    session.say("error", (e as Error)?.message ?? String(e));
  }
}

function Save({ p }: { p: Preset }) {
  const { mine, saved } = session.use();
  const palettes = useCharts().filter((c) => c.id.startsWith("custom/")).map((c) => c.name);
  const list = coloursOf(p.data);
  return (
    <SaveStep
      session={session}
      oneName
      nameHint={t("q.t.name.hint")}
      issues={issuesOf(p, mine, palettes, saved)}
      covers={covers(list)}
      lockedCredits={credits(p)}
      actions={isDesktop() && (
        <button type="button" className="btn" disabled={!list.length || !p.name} title={t("q.t.gpl.title")} onClick={() => void exportGpl(p)}>
          {t("q.t.gpl")}
        </button>
      )}
    />
  );
}

export function ThreadCreatorPanel() {
  const { draft } = session.use();
  const id = draft?.id;
  // another chart begins from its first colour
  const last = useRef(id);
  if (last.current !== id) [last.current, chosen] = [id, 0];
  return (
    <CreatorShell
      session={session}
      untitled={t("q.t.untitled")}
      making={t("q.t.step")}
      steps={{
        open: <Open />,
        make: draft && <Make key={draft.id} p={draft} />,
        try: draft && <Try p={draft} />,
        save: draft && <Save p={draft} />,
      }}
    />
  );
}
