// Module m: the satin's corners in the place of Filum's «Angoli» button
// (SatinGuides.tsx, Architect's exception of 02/12): Normale, Mitred, Capped, Overlap (03/12), for
// every sharp corner of the selected satin together. Marked data-nova="m".

import { runCommand } from "../core/commands";
import { t, useLanguage } from "../core/i18n";
import { useStore } from "../../store";
import { cornerCount, cornerStyleOf, type CornerStyle } from "./corners";
import "./texts";

const STYLES: CornerStyle[] = ["normal", "mitred", "capped", "overlap"];

export function CornerButtons({ id }: { id: string }) {
  useLanguage();
  const doc = useStore((s) => s.doc);
  const now = cornerStyleOf(doc, id);
  const choose = (style: CornerStyle) => {
    if (!cornerCount(useStore.getState().doc, id)) useStore.getState().toast(t("m.corners.none"));
    else runCommand("m.corners.apply", { id, style });
  };
  return (
    <>
      {STYLES.map((style) => (
        <button
          key={style}
          className={`btn sm ghost${now === style ? " on" : ""}`}
          data-nova="m"
          data-nova-anchor={`m.corners.${style}`}
          title={t(`m.corners.${style}.title`)}
          onClick={() => choose(style)}
        >
          {t(`m.corners.${style}`)}
        </button>
      ))}
    </>
  );
}
