// NOVAstitch (module 0, rev 2553): «Trim over» in the lettering's properties: as the design, or a length of its own.

import { Num, Row } from "../../components/ui";
import type { TextSpec } from "../../lib/text";
import { textSpec, updateText } from "../../lib/textOps";
import { useStore } from "../../store";
import { t, useLanguage } from "./i18n";
import { TRIM_OVER_MAX, withTrimOver } from "./trimOver";

export function TrimOverRow({ group, spec }: { group: string; spec: TextSpec }) {
  useLanguage();
  const design = useStore((s) => s.doc.machine.sewThrough ?? 3);
  const own = spec.nova?.trimOver;
  const rests = own !== undefined && !!spec.nova?.trimOverRests;
  const set = (v: number | undefined) => void updateText(group, { nova: withTrimOver(textSpec(group)?.nova ?? spec.nova, v) });
  return (
    <>
      <Row label={t("core.trimover.title")} title={t("core.trimover.title_tip")}>
        <div className="seg" data-nova="trimOver">
          <button className={own === undefined ? "on" : ""} title={t("core.trimover.auto_tip")} onClick={() => own !== undefined && set(undefined)}>
            {t("core.trimover.auto")}
          </button>
          <button className={own !== undefined ? "on" : ""} onClick={() => own === undefined && set(design)}>
            {t("core.trimover.own")}
          </button>
        </div>
        {own !== undefined && <Num value={own} unit="mm" step={0.5} min={0} max={TRIM_OVER_MAX} onChange={set} />}
      </Row>
      {rests && (
        <p className="hint" data-nova="trimOverRests">
          {t("core.trimover.rests")}
        </p>
      )}
    </>
  );
}
