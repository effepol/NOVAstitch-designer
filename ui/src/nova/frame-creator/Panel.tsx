// Module q: the Frame Creator's panel. Step «Disegna»: the sewing area, its
// corners, the outer size, with a drawing to scale. Step «Prova»: the hoop over
// the design, which objects stick out, and «Use in this design».

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeftRight } from "lucide-react";
import { Num, Toggle } from "../../components/ui";
import { useStore } from "../../store";
import { baseOf } from "../base-presets/base";
import { runCommand } from "../core/commands";
import { getLanguage, t } from "../core/i18n";
import { BAR, Choice, CreatorShell, Field, NOTE, NUM, OpenStep, PresetButtons, SaveStep, Text } from "../preset-creator/Shell";
import type { Data, Preset } from "../preset-files/types";
import { nameIn } from "../preset-files/types";
import { APPLY_HOOP, type HoopParams } from "./apply";
import { tryHoop } from "./canvas";
import { fitOf, hoopOfData, kindOfData, radiusOf, sameArea, SIZE, withField } from "./model";
import { hoopSession as session, rename, startCopy, startFromDesign, startNew } from "./session";
import "./texts";

const put = (k: string, v: unknown) => session.changeData((d) => withField(d, k, v));

function Head({ children }: { children: ReactNode }) {
  return (
    <p style={{ margin: "12px 0 4px" }}>
      <b>{children}</b>
    </p>
  );
}

/** The hoop to scale: the area, the outer size dashed, and the two measures when there is room. */
export function HoopDrawing({ d, size, measures = false }: { d: Data; size: number; measures?: boolean }) {
  const h = hoopOfData(d);
  const [w, g] = [Math.max(h.width, h.outer?.width ?? 0), Math.max(h.height, h.outer?.height ?? 0)];
  if (!(w > 0 && g > 0)) return null;
  const side = Math.max(w, g);
  const pad = measures ? side * 0.13 : side * 0.04;
  const line = side / size;
  const at = (x: number, y: number) => ({ x: -x / 2, y: -y / 2, width: x, height: y });
  const text = { fill: "currentColor", stroke: "none", fontSize: side * 0.055, textAnchor: "middle" as const };
  return (
    <svg viewBox={`${-w / 2 - pad} ${-g / 2 - pad} ${w + 2 * pad} ${g + 2 * pad}`} style={{ display: "block", width: size, maxWidth: "100%", height: measures ? undefined : size, maxHeight: size, color: "var(--text)", flex: "none" }} fill="none" stroke="currentColor" strokeWidth={line * 1.5} {...(measures ? { role: "img", "aria-label": t("q.f.drawing", { w: h.width, h: h.height }) } : { "aria-hidden": true })} data-q-hoop>
      {h.outer && <rect {...at(h.outer.width, h.outer.height)} strokeDasharray={`${line * 5} ${line * 4}`} opacity={0.55} />}
      {h.shape === "oval" ? <ellipse rx={h.width / 2} ry={h.height / 2} fill="var(--accent-soft, none)" /> : <rect {...at(h.width, h.height)} rx={radiusOf(h)} fill="var(--accent-soft, none)" />}
      {measures && (
        <>
          <text {...text} y={h.height / 2 - side * 0.03}>{h.width} mm</text>
          <text {...text} transform={`translate(${-h.width / 2 + side * 0.07} 0) rotate(-90)`}>{h.height} mm</text>
        </>
      )}
    </svg>
  );
}
const picture = (p: Preset) => <HoopDrawing d={p.data} size={34} />;

// ---- 0 Apri

function Open() {
  const [find, setFind] = useState("");
  const base = baseOf("hoop");
  const words = find.toLowerCase().split(/\s+/).filter(Boolean);
  const found = base.filter((p) => words.every((w) => nameIn(p, getLanguage()).toLowerCase().includes(w)));
  const brands = [...new Set(found.map((p) => String(p.data.brand)))];
  return (
    <OpenStep session={session} picture={picture}>
      <div style={BAR}>
        <button type="button" className="btn sm primary" onClick={startNew}>
          {t("q.f.new")}
        </button>
        <button type="button" className="btn sm" onClick={startFromDesign}>
          {t("q.f.design")}
        </button>
      </div>
      <details style={{ marginTop: 10 }}>
        <summary>{t("q.f.base")}</summary>
        <input className="input" type="search" style={{ marginTop: 6 }} placeholder={t("q.f.search")} aria-label={t("q.f.search")} value={find} onChange={(e) => setFind(e.target.value)} />
        {!found.length && <p className="hint" style={NOTE}>{t("q.f.search.none")}</p>}
        {brands.map((b) => (
          <details key={b} open={words.length > 0} style={{ margin: "4px 0 0 8px" }}>
            <summary>{b}</summary>
            <PresetButtons presets={found.filter((p) => p.data.brand === b)} picture={picture} onPick={startCopy} />
          </details>
        ))}
      </details>
    </OpenStep>
  );
}

// ---- 1 Disegna

function Size({ label, value, onChange, min = SIZE.min, max = SIZE.max, step = SIZE.step }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number }) {
  return (
    <label style={{ ...BAR, justifyContent: "space-between", margin: "3px 0" }}>
      <span>{label}</span>
      <span style={NUM}>
        <Num value={value} unit="mm" step={step} digits={1} min={min} max={max} onChange={onChange} />
      </span>
    </label>
  );
}

function Make({ d }: { d: Data }) {
  const [w, h] = [d.width as number, d.height as number];
  const oval = d.shape === "oval";
  const outer = d.outer as { width: number; height: number } | undefined;
  const half = Math.min(w, h) / 2;
  // both at once, one Undo step; the outer size turns with the area
  const swap = () => session.changeData((x) => ({ ...x, width: h, height: w, ...(outer ? { outer: { ...outer, width: outer.height, height: outer.width } } : {}) }));
  return (
    <>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <HoopDrawing d={d} size={230} measures />
      </div>
      <Head>{t("q.f.shape")}</Head>
      <Choice label={t("q.f.shape")} value={oval ? "oval" : "rect"} options={(["rect", "oval"] as const).map((v) => ({ value: v, label: t(`q.f.shape.${v}`) }))} onPick={(v) => put("shape", v)} />
      <Head>{t("q.f.area")}</Head>
      <Size label={t("q.f.width")} value={w} onChange={(v) => put("width", v)} />
      <Size label={t("q.f.height")} value={h} onChange={(v) => put("height", v)} />
      {!oval && <Size label={t("q.f.radius")} value={Math.min((d.cornerRadius as number) ?? 0, half)} min={0} max={half} step={1} onChange={(v) => put("cornerRadius", v)} />}
      <div style={{ ...BAR, marginTop: 4 }}>
        <button type="button" className="btn sm" disabled={w === h} onClick={swap} data-q-swap>
          <ArrowLeftRight size={14} /> {t("q.f.swap")}
        </button>
      </div>
      <p className="hint" style={NOTE}>{t("q.f.area.hint")}</p>
      <Head>{t("q.f.outer")}</Head>
      <label style={BAR}>
        <Toggle on={!!outer} onChange={(on) => put("outer", on ? { width: w + 40, height: h + 40 } : undefined)} title={t("q.f.outer.on")} />
        <span>{t("q.f.outer.on")}</span>
      </label>
      {outer && (
        <>
          <Size label={t("q.f.width")} value={outer.width} onChange={(v) => put("outer", { ...outer, width: v })} />
          <Size label={t("q.f.height")} value={outer.height} onChange={(v) => put("outer", { ...outer, height: v })} />
        </>
      )}
      <p className="hint" style={NOTE}>{t("q.f.outer.hint")}</p>
      <Head>{t("q.f.kind")}</Head>
      <Choice label={t("q.f.kind")} value={kindOfData(d)} options={(["flat", "cap"] as const).map((v) => ({ value: v, label: t(`q.f.kind.${v}`) }))} onPick={(v) => put("kind", v)} />
      <details open={!!(d.brand || d.code)} style={{ marginTop: 10 }}>
        <summary>{t("q.f.maker")}</summary>
        <Field label={t("q.f.brand")}>
          <Text value={String(d.brand ?? "")} onChange={(v) => put("brand", v)} />
        </Field>
        <Field label={t("q.f.code")}>
          <Text value={String(d.code ?? "")} onChange={(v) => put("code", v)} />
        </Field>
      </details>
    </>
  );
}

// ---- 2 Prova

const SHOWN = 8;

function Try({ p }: { p: Preset }) {
  const doc = useStore((s) => s.doc);
  const plan = useStore((s) => s.plan);
  const planning = useStore((s) => s.planning);
  const right = session.findings().every((f) => f.level !== "error" || f.field === "name");
  const sig = JSON.stringify(p.data);
  useEffect(() => {
    tryHoop(right ? p.data : null);
    return () => tryHoop(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, right]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fit = useMemo(() => (right && plan && !planning ? fitOf(doc, plan, hoopOfData(p.data)) : null), [doc, plan, planning, sig, right]);
  const use = () => {
    const before = useStore.getState().doc;
    const saved = session.get().saved;
    runCommand(APPLY_HOOP, { data: p.data, ref: saved && !session.dirty() ? { id: saved.id, name: saved.name, rev: saved.rev } : null } satisfies HoopParams);
    session.say("info", t(useStore.getState().doc === before ? "q.f.try.same" : "q.f.try.done"));
  };
  return (
    <>
      <p className="hint" style={NOTE}>{t("q.f.try.what")}</p>
      {!right ? (
        <p className="hint warn" style={NOTE}>{t("q.f.try.wrong")}</p>
      ) : !doc.objects.length ? (
        <p>{t("q.f.try.empty")}</p>
      ) : !fit ? (
        <p>{t("q.f.try.wait")}</p>
      ) : !fit.out.length ? (
        <p data-q-fit="yes">✓ {t(fit.points ? "q.f.try.fits" : "q.f.try.empty")}</p>
      ) : (
        <div data-q-fit="no">
          <p className="hint warn" style={NOTE}>{t("q.f.try.out", { n: fit.out.length })}</p>
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {fit.out.slice(0, SHOWN).map((o) => (
              <li key={o.id}>{o.corner ? t("q.f.try.corner", { name: o.name }) : o.name}</li>
            ))}
          </ul>
          {fit.out.length > SHOWN && <p className="hint" style={NOTE}>{t("q.f.try.more", { n: fit.out.length - SHOWN })}</p>}
          {fit.centred && <p className="hint" style={NOTE}>{t("q.f.try.centred")}</p>}
        </div>
      )}
      <button type="button" className="btn primary" style={{ marginTop: 8 }} disabled={!right} onClick={use} data-q-use>
        {t("q.f.try.use")}
      </button>
    </>
  );
}

export function FrameCreatorPanel() {
  const { draft, mine } = session.use();
  const same = draft && sameArea(draft, mine);
  return (
    <CreatorShell
      session={session}
      untitled={t("q.f.untitled")}
      steps={{
        open: <Open />,
        make: draft && <Make key={draft.id} d={draft.data} />,
        try: draft && <Try p={draft} />,
        save: draft && <SaveStep session={session} rename={rename} extra={same ? [t("q.f.warn.same", { name: nameIn(same, getLanguage()) })] : []} />,
      }}
    />
  );
}
