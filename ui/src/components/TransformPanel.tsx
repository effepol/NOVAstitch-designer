// The Transform panel for the selection: a 9-point reference
// point, X / Y / W / H (with a proportion lock), rotate, skew and flip.

import { t } from "../nova/i18n/filum";
import { FlipHorizontal2, FlipVertical2, Link2, Link2Off, RotateCcw, RotateCw } from "lucide-react";
import { useState } from "react";
import { mirrorSelection } from "../lib/arrange";
import { objectBounds, rotateAbout, scaleAbout, transformObject, translateMat, unionBoxes } from "../lib/geometry";
import { skewAbout } from "../canvas/transform";
import { useStore } from "../store";
import type { DesignObject, StitchDocument, Vec2 } from "../types";
import { Num } from "./ui";
import { safeSetItem } from "../lib/storage";

const REF_KEY = "filum.refPoint";
const LOCK_KEY = "filum.lockRatio";

/** A matrix applied to objects (mirrored or sheared lettering becomes shapes); locked ones stay. NOVAstitch (05/12): exported for the named commands. */
export function transformObjects(d: StitchDocument, ids: string[], m: number[], rot = 0): StitchDocument {
  const det = m[0] * m[3] - m[1] * m[2];
  const similarity = Math.abs(m[0] - m[3]) < 1e-9 && Math.abs(m[1] + m[2]) < 1e-9;
  return {
    ...d,
    objects: d.objects.map((o) => {
      if (!ids.includes(o.id) || o.locked) return o;
      const c = transformObject(o, m as never, rot);
      return o.text && (det < 0 || !similarity) ? { ...c, text: undefined } : c;
    }),
  };
}

/** Apply a matrix to the selection (mirrored or sheared lettering becomes shapes). */
function applyToSelection(ids: string[], m: number[], rot = 0) {
  useStore.getState().commit((d) => transformObjects(d, ids, m, rot));
}

export function TransformPanel({ objects }: { objects: DesignObject[] }) {
  const doc = useStore((s) => s.doc);
  const [ref, setRef] = useState<[number, number]>(() => {
    try {
      return JSON.parse(localStorage.getItem(REF_KEY) ?? "[0.5,0.5]");
    } catch {
      return [0.5, 0.5];
    }
  });
  const [lock, setLock] = useState(() => localStorage.getItem(LOCK_KEY) !== "0");
  const b = unionBoxes(objects.map(objectBounds));
  if (!b) return null;
  const ids = objects.map((o) => o.id);
  const locked = objects.some((o) => o.locked);
  const rp: Vec2 = [b.x + b.w * ref[0], b.y + b.h * ref[1]];
  // positions relative to the hoop centre (the machine's origin)
  const cx = doc.hoop.width / 2;
  const cy = doc.hoop.height / 2;
  const apply = (m: number[], rot = 0) => applyToSelection(ids, m, rot);
  const setW = (w: number) => {
    const k = w / (b.w || 1);
    apply(scaleAbout(k, lock ? k : 1, rp[0], rp[1]));
  };
  const setH = (h: number) => {
    const k = h / (b.h || 1);
    apply(scaleAbout(lock ? k : 1, k, rp[0], rp[1]));
  };
  const pickRef = (r: [number, number]) => {
    setRef(r);
    safeSetItem(REF_KEY, JSON.stringify(r));
  };
  return (
    <div className={`transform-panel ${locked ? "disabled" : ""}`}>
      <div className="tp-top">
        <div className="refgrid" role="group" aria-label={t("filum.pannelli.reference_point")} title={t("filum.pannelli.reference_point_for_position_size")}>
          {[0, 0.5, 1].map((y) =>
            [0, 0.5, 1].map((x) => (
              <button key={`${x}${y}`} className={ref[0] === x && ref[1] === y ? "on" : ""} onClick={() => pickRef([x, y])} aria-label={t("filum.pannelli.reference_x_y", { x, y })} />
            )),
          )}
        </div>
        <div className="tp-fields">
          <label className="tp-field">
            <span>X</span>
            <Num value={rp[0] - cx} unit="mm" onChange={(v) => apply(translateMat(v - (rp[0] - cx), 0))} />
          </label>
          <label className="tp-field">
            <span>Y</span>
            <Num value={rp[1] - cy} unit="mm" onChange={(v) => apply(translateMat(0, v - (rp[1] - cy)))} />
          </label>
          <label className="tp-field">
            <span>W</span>
            <Num value={b.w} unit="mm" min={0.1} onChange={setW} />
          </label>
          <label className="tp-field">
            <span>H</span>
            <Num value={b.h} unit="mm" min={0.1} onChange={setH} />
          </label>
        </div>
        <button
          className={`icon-btn tp-lock ${lock ? "on" : ""}`}
          title={lock ? t("filum.pannelli.proportions_locked") : t("filum.pannelli.proportions_free")}
          onClick={() => {
            setLock(!lock);
            safeSetItem(LOCK_KEY, lock ? "0" : "1");
          }}
        >
          {lock ? <Link2 size={14} /> : <Link2Off size={14} />}
        </button>
      </div>
      <div className="tp-row">
        <label className="tp-field" title={t("filum.pannelli.rotate_by_around_the_reference")}>
          <span>⟲</span>
          <Num value={0} unit="°" step={15} onChange={(v) => v && apply(rotateAbout(v, rp[0], rp[1]), v)} />
        </label>
        <button className="icon-btn" title={t("filum.pannelli.rotate_90_left")} onClick={() => apply(rotateAbout(-90, rp[0], rp[1]), -90)}>
          <RotateCcw size={14} />
        </button>
        <button className="icon-btn" title={t("filum.pannelli.rotate_90_right")} onClick={() => apply(rotateAbout(90, rp[0], rp[1]), 90)}>
          <RotateCw size={14} />
        </button>
        <span className="tp-sep" />
        <button className="icon-btn" title={t("filum.pannelli.mirror_horizontally")} onClick={() => mirrorSelection("h")}>
          <FlipHorizontal2 size={14} />
        </button>
        <button className="icon-btn" title={t("filum.pannelli.mirror_vertically")} onClick={() => mirrorSelection("v")}>
          <FlipVertical2 size={14} />
        </button>
      </div>
      <div className="tp-row">
        <label className="tp-field" title={t("filum.pannelli.skew_horizontally_by_around_the")}>
          <span>{t("filum.pannelli.h")}</span>
          <Num value={0} unit="°" step={5} onChange={(v) => v && Math.abs(v) < 80 && apply(skewAbout(Math.tan((v * Math.PI) / 180), 0, rp[0], rp[1]))} />
        </label>
        <label className="tp-field" title={t("filum.pannelli.skew_vertically_by_around_the")}>
          <span>{t("filum.pannelli.v")}</span>
          <Num value={0} unit="°" step={5} onChange={(v) => v && Math.abs(v) < 80 && apply(skewAbout(0, Math.tan((v * Math.PI) / 180), rp[0], rp[1]))} />
        </label>
      </div>
    </div>
  );
}
