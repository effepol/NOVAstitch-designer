// Module m: the satin's corners in the place of Filum's «Angoli» button
// (SatinGuides.tsx, Architect's exception of 02/12): Normale, Mitred, Capped, Overlap (03/12), for
// every sharp corner of the selected satin together. Marked data-nova="m".

import { runCommand } from "../core/commands";
import { t, useLanguage } from "../core/i18n";
import { useStore } from "../../store";
import { cornerCount, cornerStyleOf, type CornerStyle } from "./corners";
import { splitGroupOf } from "./group";
import "./texts";

const STYLES: CornerStyle[] = ["normal", "mitred", "capped", "overlap"];

/**
 * A corner button pressed on satin `id` (exported for the tests): the style on every
 * sharp corner; the group made stays selected, one object with its start and end to
 * drag, as «Dividi e dirigi» (04/12).
 */
export function chooseCorner(id: string, style: CornerStyle): void {
  const doc = useStore.getState().doc;
  if (!cornerCount(doc, id)) {
    useStore.getState().toast(t("m.corners.none"));
    return;
  }
  const g = splitGroupOf(doc, id);
  runCommand("m.corners.apply", { id, style });
  const now = useStore.getState().doc;
  const made = (now.nova?.splitGroups ?? []).find((x) => (g ? x.id === g.id : x.source.id === id && x.pieceIds.every((p) => !doc.objects.some((o) => o.id === p))));
  if (made && now !== doc) useStore.getState().select([...made.pieceIds, ...made.linkIds]);
}

export function CornerButtons({ id }: { id: string }) {
  useLanguage();
  const doc = useStore((s) => s.doc);
  const now = cornerStyleOf(doc, id);
  const choose = (style: CornerStyle) => chooseCorner(id, style);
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
