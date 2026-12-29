// NOVAstitch (module m, B114, B158–B160): «Guide dell'attacco» in the open cell of a lowercase letter: turn them on
// for the font, the three marks with their numbers (the same for every letter), «a brush script», the neighbours in
// transparency and whether the marks show. What this letter's stroke does at its sides is written under them.

import { HIGH_KEY } from "../../lib/fonts";
import "./texts";
import { t } from "../core/i18n";
import { decimal } from "../core/numbers";
import { Num, Toggle } from "../../components/ui";
import { useStore } from "../../store";
import { CHARS } from "./charset";
import { guideValue } from "./guides";
import { arriveMark, highExitOf, isLowercase, joinsOf, unreadableJoins, leaveMark, sideStroke, START_JOINS, withJoins, type JoinMark, type Joins } from "./joinGuides";
import { setJoinsView, useJoinsView } from "./joinGuidesView";
import { glyphOf, type FontProject } from "./model";
import { cellFrame } from "./cell";
import { changeFont } from "./session";
import { redrawCanvas } from "../core/registry";

const put = (j: Joins | null) => {
  changeFont((f) => ({ ...f, info: withJoins(f.info, j) }));
  redrawCanvas();
};

const GRID = { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4, alignItems: "center" } as const;

function MarkRow({ label, m, onChange }: { label: string; m: JoinMark; onChange: (m: JoinMark) => void }) {
  return (
    <>
      <span style={{ gridColumn: "1 / -1", marginTop: 4 }}>{label}</span>
      <span title={t("k.joins.heightTitle")}>
        <Num value={m.height} min={0} max={2} step={0.01} digits={2} onChange={(v) => onChange({ ...m, height: v })} />
      </span>
      <span title={t("k.joins.widthTitle")}>
        <Num value={m.width} min={0.01} max={1} step={0.01} digits={2} onChange={(v) => onChange({ ...m, width: v })} />
      </span>
      <span title={t("k.joins.angleTitle")}>
        <Num value={m.angle} unit="°" min={-90} max={90} step={1} digits={0} onChange={(v) => onChange({ ...m, angle: v })} />
      </span>
    </>
  );
}

export function JoinGuidesSection({ f, ch }: { f: FontProject; ch: string }) {
  const v = useJoinsView();
  const objects = useStore((s) => s.doc.objects);
  const { letters: high, suffix } = highExitOf(f.info);
  if (!isLowercase(ch, suffix)) return null;
  const j = joinsOf(f.info);
  const unreadable = unreadableJoins(f.info[HIGH_KEY]);
  const drawn = [...CHARS, ...Object.keys(f.glyphs).filter((c) => !CHARS.includes(c)).sort()].filter((c) => isLowercase(c, suffix) && !(suffix && c.endsWith(suffix)) && glyphOf(f, c).objects.length);
  return (
    <div data-nova-anchor="k.joins" style={{ marginTop: 8, paddingTop: 6, borderTop: "1px solid var(--border)" }}>
      <div className="row">
        <label>
          <b>{t("k.joins.title")}</b>
        </label>
        <Toggle on={!!j} title={t(j ? "k.joins.off" : "k.joins.on")} onChange={(on) => put(on ? START_JOINS : null)} />
      </div>
      {!j ? (
        <p className="hint">{t(unreadable ? "k.joins.unreadable" : "k.joins.none")}</p>
      ) : (
        <>
          <p className="hint">{t("k.joins.units")}</p>
          <div style={GRID}>
            <span className="hint">{t("k.joins.colHeight")}</span>
            <span className="hint">{t("k.joins.colWidth")}</span>
            <span className="hint">{t("k.joins.colAngle")}</span>
            <MarkRow label={t("k.joins.arrive")} m={j.arrive} onChange={(m) => put({ ...j, arrive: m })} />
            <MarkRow label={t("k.joins.leave")} m={j.leave} onChange={(m) => put({ ...j, leave: m })} />
            {j.high && <MarkRow label={t("k.joins.high")} m={j.high} onChange={(m) => put({ ...j, high: m })} />}
          </div>
          {!j.high && (
            <button className="btn sm ghost" onClick={() => put({ ...j, high: START_JOINS.high })}>
              {t("k.joins.addHigh")}
            </button>
          )}
          <p className="hint">{high.size ? t("k.joins.highLetters", { list: [...high].join(" ") }) : t("k.joins.noHighLetters")}</p>
          <label className="row" style={{ alignItems: "center" }}>
            <span>{t("k.joins.brush")}</span>
            <Toggle on={!!j.arriveIsHint} onChange={(on) => put({ ...j, arriveIsHint: on || undefined })} />
          </label>
          <p className="hint">{t("k.joins.brushHint")}</p>
          <div className="row" style={{ flexWrap: "wrap", gap: 4 }}>
            <label>{t("k.joins.neighbours")}</label>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              <select className="select" value={v.prev} aria-label={t("k.joins.prev")} onChange={(e) => setJoinsView({ prev: e.target.value })}>
                <option value="">{t("k.joins.prev")}: —</option>
                {drawn.map((c) => (
                  <option key={c} value={c}>{`${t("k.joins.prev")}: ${c}`}</option>
                ))}
              </select>
              <select className="select" value={v.next} aria-label={t("k.joins.next")} onChange={(e) => setJoinsView({ next: e.target.value })}>
                <option value="">{t("k.joins.next")}: —</option>
                {drawn.map((c) => (
                  <option key={c} value={c}>{`${t("k.joins.next")}: ${c}`}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="row">
            <label>{t("k.joins.show")}</label>
            <Toggle on={v.show} onChange={(on) => setJoinsView({ show: on })} />
          </div>
          <Measured f={f} ch={ch} j={j} high={high} objects={objects} />
        </>
      )}
    </div>
  );
}

/** What this letter's stroke does where it touches, beside the marks. */
function Measured({ f, ch, j, high, objects }: { f: FontProject; ch: string; j: Joins; high: Set<string>; objects: import("../../types").DesignObject[] }) {
  const x = guideValue(f.guides, "xHeight");
  const oy = cellFrame(f).oy;
  const a = sideStroke(objects, "arrive", x, oy);
  const l = sideStroke(objects, "leave", x, oy);
  const lm = leaveMark(j, ch, high);
  const am = arriveMark(j, ch, highExitOf(f.info).suffix);
  if (!a && !l) return <p className="hint">{t("k.joins.nothing")}</p>;
  const line = (key: string, s: typeof a, m: JoinMark) =>
    s && <p className="hint">{t(key, { h: decimal(s.height), w: decimal(s.width), a: String(Math.round(s.angle)), mh: decimal(m.height), ma: String(Math.round(m.angle)) })}</p>;
  return (
    <>
      {line(j.arriveIsHint ? "k.joins.measuredArriveHint" : am.side === "high" ? "k.joins.measuredArriveHigh" : "k.joins.measuredArrive", a, am.mark)}
      {line(lm.side === "high" ? "k.joins.measuredHigh" : "k.joins.measuredLeave", l, lm.mark)}
    </>
  );
}
