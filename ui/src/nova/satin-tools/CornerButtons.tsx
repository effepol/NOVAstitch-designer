// Module m: the satin's corners in the place of Filum's «Angoli» button
// (SatinGuides.tsx, Architect's exception of 02/12): Normale, Mitred, Capped, Overlap (03/12).
// Angoli come campo (rev 2205): the buttons act on the corner chosen by its dot on the canvas or, with
// none chosen, on every corner that is not "free"; «Rendi modificabile» makes the corner's lines
// ordinary ones (Node.corner "free"). Marked data-nova="m".

import { runCommand } from "../core/commands";
import { t, useLanguage } from "../core/i18n";
import { useStore } from "../../store";
import type { StitchDocument } from "../../types";
import { cornerCount, cornerStyleOf, cornerTypes, type CornerKind, type CornerStyle } from "./corners";
import { splitGroupOf } from "./group";
import { pickedCorner, useCornerPick } from "./cornerPick";
import "./texts";

const STYLES: CornerStyle[] = ["normal", "mitred", "capped", "overlap"];

/**
 * A corner button pressed on satin `id` (exported for the tests): the style on the corner chosen, or on
 * every corner not "free"; the group made stays selected, one object with its start and end to drag,
 * as «Dividi e dirigi» (04/12).
 */
export function chooseCorner(id: string, style: CornerStyle, corner: number | null = pickedCorner(useStore.getState().doc, id)): void {
  const doc = useStore.getState().doc;
  if (!cornerCount(doc, id)) {
    useStore.getState().toast(t("m.corners.none"));
    return;
  }
  const g = splitGroupOf(doc, id);
  runCommand("m.corners.apply", corner === null ? { id, style } : { id, style, corner });
  const now = useStore.getState().doc;
  const made = (now.nova?.splitGroups ?? []).find((x) => (g ? x.id === g.id : x.source.id === id && x.pieceIds.every((p) => !doc.objects.some((o) => o.id === p))));
  if (made && now !== doc) {
    useStore.getState().select([...made.pieceIds, ...made.linkIds]);
    // the choice of the corner follows the satin into its new group
    if (corner !== null && !g) useCornerPick.getState().pick(made.id, corner);
  }
}

/** «Rendi modificabile» on satin `id`: the corner chosen, or every corner with a type, becomes "free". */
export function freeCorner(id: string, corner: number | null = pickedCorner(useStore.getState().doc, id)): void {
  runCommand("m.corners.free", corner === null ? { id } : { id, corner });
}

/** What the buttons show for satin `id` (exported for the tests): which corners they act on, the type lit, «Rendi modificabile» on or off. */
export function cornerChoice(doc: StitchDocument, id: string): { which: string; now: CornerKind | null; canFree: boolean; count: number } {
  const types = cornerTypes(doc, id);
  const corner = pickedCorner(doc, id);
  const chosen = corner === null ? null : (types[corner] ?? null);
  return {
    which: chosen ? t("m.corners.one", { n: chosen.index + 1, total: types.length }) + (chosen.kind === "free" ? ` · ${t("m.corners.isFree")}` : "") : t("m.corners.all"),
    now: chosen ? chosen.kind : cornerStyleOf(doc, id),
    // «Rendi modificabile»: there is a corner with a type to free
    canFree: chosen ? !!chosen.kind && chosen.kind !== "free" : types.some((x) => x.kind && x.kind !== "free"),
    count: types.length,
  };
}

export function CornerButtons({ id }: { id: string }) {
  useLanguage();
  const doc = useStore((s) => s.doc);
  useCornerPick((s) => s.index);
  const { which, now, canFree, count } = cornerChoice(doc, id);
  return (
    <>
      {count > 0 && (
        <span className="stat" data-nova="m" data-nova-anchor="m.corners.which">
          {which}
        </span>
      )}
      {STYLES.map((style) => (
        <button
          key={style}
          className={`btn sm ghost${now === style ? " on" : ""}`}
          data-nova="m"
          data-nova-anchor={`m.corners.${style}`}
          title={t(`m.corners.${style}.title`)}
          onClick={() => chooseCorner(id, style)}
        >
          {t(`m.corners.${style}`)}
        </button>
      ))}
      <button className="btn sm ghost" data-nova="m" data-nova-anchor="m.corners.free" title={t("m.corners.free.title")} disabled={!canFree} onClick={() => freeCorner(id)}>
        {t("m.corners.free")}
      </button>
    </>
  );
}
