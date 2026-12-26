// NOVAstitch (module 0, rev 2557): «Distanza fra le lettere» in the lettering's properties: by the font, or the same between
// every two letters.

import { Num, Row } from "../../components/ui";
import type { TextSpec } from "../../lib/text";
import { textSpec, updateText } from "../../lib/textOps";
import { t, useLanguage } from "./i18n";
import { chooseEqual, GAP_MAX, withGap } from "./letterGapChoice";

export function LetterGapRow({ group, spec }: { group: string; spec: TextSpec }) {
  useLanguage();
  const gap = spec.nova?.letterGap;
  const straight = Math.abs(spec.arc) < 0.5 && !(spec.path && spec.path.length > 1);
  const set = (v: number | undefined) => void updateText(group, { nova: withGap(textSpec(group)?.nova ?? spec.nova, v) });
  return (
    <Row label={t("core.lettergap.title")} title={straight ? t("core.lettergap.title_tip") : t("core.lettergap.straight")}>
      <div className="seg" data-nova="letterGap">
        <button className={gap === undefined ? "on" : ""} disabled={!straight} onClick={() => gap !== undefined && set(undefined)}>
          {t("core.lettergap.font")}
        </button>
        <button className={gap !== undefined ? "on" : ""} disabled={!straight} onClick={() => gap === undefined && void chooseEqual(group)}>
          {t("core.lettergap.equal")}
        </button>
      </div>
      {gap !== undefined && straight && <Num value={gap} unit="mm" step={0.1} min={0} max={GAP_MAX} onChange={set} />}
    </Row>
  );
}
