// Module q: the Varietà Creator's panel. Step «Disegna»: the lengths along the
// rows, the rows to drag, or a carving; the sample sewn by the engine beside
// them. Step «Prova»: on the objects selected in the design, one Undo step.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Plus, X } from "lucide-react";
import { Num, Toggle } from "../../components/ui";
import { engine } from "../../engine/client";
import { useStore } from "../../store";
import { runFromPanel } from "../core/commands";
import { t } from "../core/i18n";
import { BAR, Choice, CreatorShell, Field, NOTE, NUM, OpenStep, PresetButtons, SaveStep } from "../preset-creator/Shell";
import { RETIRED, BASE_ID } from "../base-presets/base";
import { basePresets } from "../preset-creator/store";
import { VARIETY_LIMITS } from "../preset-files/check";
import type { Data, Preset } from "../preset-files/types";
import { planSvg } from "../varieties/thumbs";
import { CARVINGS } from "../varieties/varieties";
import { FAMILIES, familyOf } from "../variety-window/families";
import { search, wordsOfPreset } from "../variety-window/items";
import "../variety-window/texts";
import { APPLY_COMMAND, takes, type ApplyParams } from "./apply";
import { Grid } from "./Grid";
import { Thumb } from "./Thumb";
import {
  CARVE_SIZE, carveOf, drawnLengths, editRows, kindOfData, lengthRangeOf, lengthsOf, lengthWay, shiftRangeOf, shiftsOf, shiftWay, warningsOf,
  withCarve, withCarveSize, withLengthRange, withLengths, withLengthWay, withShiftRange, withShifts, withShiftWay, type Range, type RowEdit, type Way,
} from "./model";
import { NEW_LENGTH, SAMPLES, type Sample } from "./params";
import { sampleOf } from "./sample";
import { startCopy, startFromSelection, startNew, varietySession as session } from "./session";
import { varietyFinding, warningText } from "./texts";

const WAYS: Way[] = ["object", "sequence", "random"];
const change = (fn: (d: Data) => Data) => session.changeData(fn);

function Head({ children }: { children: ReactNode }) {
  return (
    <p style={{ margin: "12px 0 4px" }}>
      <b>{children}</b>
    </p>
  );
}

// ---- 0 Apri

/** The program's varieties to copy, by family and by name; `presets` are only drawn when the list is open. */
export function BaseList({ presets, onPick }: { presets: readonly Preset[]; onPick: (p: Preset) => void }) {
  const [text, setText] = useState("");
  const [family, setFamily] = useState("");
  const all = useMemo(() => presets.map((p) => ({ p, words: wordsOfPreset(p), kind: carveOf(p.data) ? "carve" : kindOfData(p.data) })), [presets]);
  const found = search(all.filter(({ p }) => !family || p.family === family), text);
  return (
    <>
      <div style={{ ...BAR, marginTop: 6 }}>
        <input className="input" type="search" style={{ flex: "1 1 140px", minWidth: 0 }} value={text} placeholder={t("q.w.search")} aria-label={t("q.w.search")} data-q-base-search onChange={(e) => setText(e.target.value)} />
        <select className="select" style={{ flex: "1 1 120px", minWidth: 0 }} value={family} aria-label={t("q.w.families")} data-q-base-family onChange={(e) => setFamily(e.target.value)}>
          <option value="">{t("q.w.all")}</option>
          {FAMILIES.filter((f) => presets.some((p) => p.family === f)).map((f) => (
            <option key={f} value={f}>
              {t(`q.w.family.${f}`)}
            </option>
          ))}
        </select>
      </div>
      <div data-q-base-list style={{ maxHeight: 420, overflowY: "auto", marginTop: 4 }}>
        {(["fill", "carve", "satin"] as const).map((k) => {
          const some = found.filter((x) => x.kind === k).map((x) => x.p);
          return (
            some.length > 0 && (
              <div key={k}>
                <p className="hint" style={NOTE}>{t(`q.v.base.${k}`)}</p>
                <PresetButtons presets={some} picture={(p) => <Thumb p={p} />} onPick={onPick} />
              </div>
            )
          );
        })}
        {found.length === 0 && <p className="hint">{family ? t("q.w.none.here", { name: t(`q.w.family.${family}`) }) : t("q.w.none")}</p>}
      </div>
    </>
  );
}

function Open() {
  const [open, setOpen] = useState(false);
  const base = useMemo(() => basePresets("variety").filter((p) => !RETIRED.has(p.id.slice(`${BASE_ID}variety.`.length))), []);
  return (
    <OpenStep session={session} picture={(p) => <Thumb p={p} />}>
      <div style={BAR}>
        <button type="button" className="btn sm primary" onClick={() => startNew("fill")}>
          {t("q.v.new.fill")}
        </button>
        <button type="button" className="btn sm primary" onClick={() => startNew("satin")}>
          {t("q.v.new.satin")}
        </button>
        <button type="button" className="btn sm" onClick={startFromSelection}>
          {t("q.v.selection")}
        </button>
      </div>
      <details style={{ marginTop: 10 }} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>{t("q.v.base")}</summary>
        {open && <BaseList presets={base} onPick={startCopy} />}
      </details>
    </OpenStep>
  );
}

// ---- 1 Disegna

function FromTo({ value, limits, unit, scale = 1, step, digits, onChange }: { value: Range; limits: readonly [number, number]; unit: string; scale?: number; step: number; digits: number; onChange: (r: Range) => void }) {
  const num = (i: 0 | 1, label: string) => (
    <label style={{ ...BAR, gap: 4 }}>
      <span className="hint">{label}</span>
      <span style={NUM}>
      <Num
        value={value[i] * scale}
        unit={unit}
        step={step}
        digits={digits}
        min={limits[0] * scale}
        max={limits[1] * scale}
        onChange={(v) => {
          const x = v / scale;
          onChange(i === 0 ? [x, Math.max(x, value[1])] : [Math.min(x, value[0]), x]);
        }}
      />
      </span>
    </label>
  );
  return (
    <div style={{ ...BAR, marginTop: 6 }}>
      {num(0, t("q.v.from"))}
      {num(1, t("q.v.to"))}
    </div>
  );
}

function Lengths({ d }: { d: Data }) {
  const way = lengthWay(d);
  const list = lengthsOf(d);
  const range = lengthRangeOf(d);
  return (
    <>
      <Head>{t("q.v.lengths")}</Head>
      <Choice label={t("q.v.lengths")} value={way} options={WAYS.map((w) => ({ value: w, label: t(`q.v.way.${w}`) }))} onPick={(w) => change((x) => withLengthWay(x, w))} />
      {way === "sequence" && list && (
        <>
          <div style={{ ...BAR, marginTop: 6 }}>
            {list.map((l, i) => (
              <span key={i} style={{ display: "inline-flex", alignItems: "center" }} data-q-length={i}>
                <span style={NUM}><Num value={l} unit="mm" step={0.1} digits={2} min={VARIETY_LIMITS.length[0]} max={VARIETY_LIMITS.length[1]} onChange={(v) => change((x) => withLengths(x, list.map((o, j) => (j === i ? v : o))))} /></span>
                {list.length > 1 && (
                  <button type="button" className="btn sm ghost" title={t("q.v.lengths.remove", { n: i + 1 })} aria-label={t("q.v.lengths.remove", { n: i + 1 })} onClick={() => change((x) => withLengths(x, list.filter((_, j) => j !== i)))}>
                    <X size={12} />
                  </button>
                )}
              </span>
            ))}
            <button type="button" className="btn sm" title={t("q.v.lengths.add")} aria-label={t("q.v.lengths.add")} disabled={list.length >= VARIETY_LIMITS.rows} onClick={() => change((x) => withLengths(x, [...list, list[list.length - 1]]))}>
              <Plus size={14} />
            </button>
          </div>
          <p className="hint" style={NOTE}>{t("q.v.lengths.hint")}</p>
        </>
      )}
      {way === "random" && range && <FromTo value={range} limits={VARIETY_LIMITS.length} unit="mm" step={0.1} digits={2} onChange={(r) => change((x) => withLengthRange(x, r))} />}
    </>
  );
}

const EDITS: RowEdit[] = ["add", "duplicate", "delete", "up", "down", "mirror"];

function Shifts({ d }: { d: Data }) {
  const way = shiftWay(d);
  const rows = shiftsOf(d);
  const range = shiftRangeOf(d);
  const [on, setOn] = useState(0);
  const at = Math.min(on, (rows?.length ?? 1) - 1);
  const edit = (what: RowEdit) => {
    if (!rows) return;
    const n = editRows(rows, at, what);
    change((x) => withShifts(x, n.rows));
    setOn(n.at);
  };
  return (
    <>
      <Head>{t("q.v.shifts")}</Head>
      <Choice label={t("q.v.shifts")} value={way} options={WAYS.map((w) => ({ value: w, label: t(`q.v.way.${w}`) }))} onPick={(w) => change((x) => withShiftWay(x, w))} />
      {way === "sequence" && rows && (
        <div style={{ marginTop: 6 }}>
          <Grid lengths={drawnLengths(d, NEW_LENGTH)} rows={rows} at={at} onAt={setOn} onRows={(r) => change((x) => withShifts(x, r))} onEdit={edit} />
          <div style={{ ...BAR, marginTop: 6 }}>
            <span>{t("q.v.row.shift", { n: at + 1 })}</span>
            <span style={NUM} data-q-shift>
              <Num value={rows[at] * 100} unit="%" step={5} digits={2} min={0} max={100} onChange={(v) => change((x) => withShifts(x, rows.map((s, i) => (i === at ? v / 100 : s))))} />
            </span>
          </div>
          <div style={{ ...BAR, marginTop: 6 }}>
            {EDITS.map((e) => (
              <button key={e} type="button" className="btn sm" title={e === "mirror" ? t("q.v.row.mirror.title") : undefined} disabled={editRows(rows, at, e).rows === rows} data-q-edit={e} onClick={() => edit(e)}>
                {t(`q.v.row.${e}`)}
              </button>
            ))}
          </div>
          <p className="hint" style={NOTE}>{t("q.v.rows.hint")}</p>
        </div>
      )}
      {way === "random" && range && <FromTo value={range} limits={VARIETY_LIMITS.offset} unit="%" scale={100} step={5} digits={0} onChange={(r) => change((x) => withShiftRange(x, r))} />}
    </>
  );
}

function Carve({ d }: { d: Data }) {
  const carve = carveOf(d)!;
  const size = typeof d.carveSize === "number" ? d.carveSize : null;
  return (
    <>
      <Head>{t("q.v.carve.motif")}</Head>
      <div style={BAR} role="group" aria-label={t("q.v.carve.motif")}>
        {CARVINGS.map((c) => (
          <button key={c} type="button" className={`btn sm${c === carve ? " primary" : ""}`} aria-pressed={c === carve} onClick={() => change((x) => withCarve(x, c))}>
            {t(`n.carve.${c}`)}
          </button>
        ))}
      </div>
      <Head>{t("q.v.carve.size")}</Head>
      <label style={BAR}>
        <Toggle on={size === null} onChange={(v) => change((x) => withCarveSize(x, v ? null : CARVE_SIZE.default))} title={t("q.v.carve.size.own")} />
        <span>{t("q.v.carve.size.own")}</span>
      </label>
      {size !== null && <span style={NUM}><Num value={size} unit="mm" step={CARVE_SIZE.step} min={CARVE_SIZE.min} max={CARVE_SIZE.max} onChange={(v) => change((x) => withCarveSize(x, v))} /></span>}
    </>
  );
}

/** The sample's values, kept while the program is open; the preset does not hold them. */
const samples = { ...SAMPLES };

function SampleView({ d }: { d: Data }) {
  const kind = kindOfData(d);
  const [s, setS] = useState<Sample>(samples[kind]);
  const [svg, setSvg] = useState<string | null>(null);
  const [bad, setBad] = useState(false);
  const last = useRef(0);
  const sig = JSON.stringify([d, s]);
  const ok = session.findings().every((f) => f.level !== "error" || f.field === "name");
  useEffect(() => {
    if (!ok) return;
    const n = ++last.current;
    // the engine sews it after the last of quick changes; an answer to an older one is dropped
    const wait = setTimeout(() => {
      engine.exportPlan(sampleOf(d, s)).then(
        (plan) => {
          if (n !== last.current) return;
          setSvg(planSvg(plan));
          setBad(false);
        },
        () => n === last.current && setBad(true),
      );
    }, 80);
    return () => clearTimeout(wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, ok]);
  useEffect(() => () => void last.current++, []);
  const put = (p: Partial<Sample>) => {
    samples[kind] = { ...s, ...p };
    setS(samples[kind]);
  };
  const num = (k: keyof Sample, label: string, unit: string, step: number, min: number, max: number) => (
    <label style={{ ...BAR, justifyContent: "space-between", margin: "3px 0" }}>
      <span>{label}</span>
      <span style={NUM}>
        <Num value={s[k]} unit={unit} step={step} min={min} max={max} onChange={(v) => put({ [k]: v })} />
      </span>
    </label>
  );
  return (
    <>
      <Head>{t("q.v.sample")}</Head>
      {bad && <p className="hint warn" style={NOTE}>{t("q.v.sample.failed")}</p>}
      <div style={{ color: "var(--text)", border: "1px solid var(--border)", borderRadius: 4, aspectRatio: `${s.width + 1} / ${s.height + 1}`, opacity: ok && !bad ? 1 : 0.4 }} data-q-sample dangerouslySetInnerHTML={{ __html: svg ?? "" }} />
      <details style={{ marginTop: 4 }}>
        <summary>{t("q.v.sample.size")}</summary>
        <p className="hint" style={NOTE}>
          {t("q.v.sample.hint")}
        </p>
        {num("width", t(kind === "fill" ? "q.v.sample.width" : "q.v.sample.length"), "mm", 1, 5, 100)}
        {num("height", t(kind === "fill" ? "q.v.sample.height" : "q.v.sample.columnWidth"), "mm", 1, 3, 100)}
        {num("spacing", t("q.v.sample.spacing"), "mm", 0.1, 0.2, 3)}
        {kind === "fill" && num("angle", t("q.v.sample.angle"), "°", 5, -180, 180)}
      </details>
    </>
  );
}

function Make({ d }: { d: Data }) {
  const carving = carveOf(d) !== null;
  return (
    <>
      {kindOfData(d) === "fill" && (
        <>
          <Head>{t("q.v.points")}</Head>
          <Choice
            label={t("q.v.points")}
            value={carving ? "carve" : "rows"}
            options={[
              { value: "rows", label: t("q.v.points.rows") },
              { value: "carve", label: t("q.v.points.carve") },
            ]}
            onPick={(v) => change((x) => (v === "carve" ? withCarve(x, carveOf(x) ?? CARVINGS[0]) : withCarve(x, null)))}
          />
        </>
      )}
      {carving ? (
        <Carve d={d} />
      ) : (
        <>
          <Lengths d={d} />
          <Shifts d={d} />
        </>
      )}
      <SampleView key={kindOfData(d)} d={d} />
    </>
  );
}

// ---- 2 Prova

function Try({ p }: { p: Preset }) {
  const objects = useStore((s) => s.doc.objects);
  const selection = useStore((s) => s.selection);
  const chosen = objects.filter((o) => selection.includes(o.id));
  const ids = chosen.filter((o) => takes(o, p.data)).map((o) => o.id);
  const others = chosen.length - ids.length;
  const values = session.findings().every((f) => f.level !== "error" || f.field === "name");
  const apply = () => {
    const before = useStore.getState().doc;
    const saved = session.get().saved;
    const ref = saved && !session.dirty() ? { id: saved.id, rev: saved.rev } : undefined;
    runFromPanel(APPLY_COMMAND, { ids, data: p.data, ref } satisfies ApplyParams);
    session.say("info", t(useStore.getState().doc === before ? "q.v.try.same" : "q.v.try.done"));
  };
  return (
    <>
      <p className="hint" style={NOTE}>{t("q.v.try.what")}</p>
      <p data-q-count={ids.length}>{t(`q.v.try.count.${kindOfData(p.data)}`, { n: ids.length })}</p>
      {others > 0 && <p className="hint" style={NOTE}>{t("q.v.try.skipped", { n: others })}</p>}
      {!values && <p className="hint warn" style={NOTE}>{t("q.v.try.wrong")}</p>}
      <button type="button" className="btn primary" disabled={!ids.length || !values} onClick={apply} data-q-apply>
        {t("q.v.try.apply")}
      </button>
      <SampleView d={p.data} />
    </>
  );
}

// ---- 3 Salva

/** Where the window to choose finds it. One this program does not know stays as it is in the file. */
function FamilyField({ p }: { p: Preset }) {
  const own = typeof p.family === "string" ? p.family : "";
  const pick = (v: string) => session.change(({ family: _old, ...x }) => (v ? { ...x, family: v } : x) as Preset);
  return (
    <Field label={t("q.v.family")} hint={t("q.v.family.hint")}>
      <select className="select" value={own} onChange={(e) => pick(e.target.value)} data-q-family>
        <option value="">{t("q.v.family.none")}</option>
        {FAMILIES.map((f) => (
          <option key={f} value={f}>
            {t(`q.w.family.${f}`)}
          </option>
        ))}
        {own && !familyOf(own) && <option value={own}>{t("q.v.family.other", { name: own })}</option>}
      </select>
    </Field>
  );
}

/** A copy of one of the program's keeps its licence: shown, not changed. */
export function creditsOf(p: Preset): string | undefined {
  const from = basePresets("variety").find((b) => b.id === p.origin);
  if (!from?.license?.spdx || p.license?.spdx !== from.license.spdx) return undefined;
  return [`${t("q.c.licence")}: ${p.license.spdx}`, t("q.v.credits.locked")].join("\n");
}

export function VarietyCreatorPanel() {
  const { draft } = session.use();
  return (
    <CreatorShell
      session={session}
      untitled={t("q.v.untitled")}
      steps={{
        open: <Open />,
        make: draft && <Make key={draft.id} d={draft.data} />,
        try: draft && <Try p={draft} />,
        save: draft && <SaveStep session={session} lockedCredits={creditsOf(draft)} fields={<FamilyField p={draft} />} textOf={varietyFinding} extra={warningsOf(draft.data).map(warningText)} />,
      }}
    />
  );
}
