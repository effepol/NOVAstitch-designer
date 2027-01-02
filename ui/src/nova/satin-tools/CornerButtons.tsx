// Module m: the satin's corners in the place of Filum's «Angoli» button
// (SatinGuides.tsx, Architect's exception of 02/12): Normale, Mitred, Capped, Overlap (03/12).
// Rev 2267: the buttons act on all the corners (one corner at a time is the tool «Angoli», key L, which a button
// here opens; the dot in «Direzioni» is gone); «Rendi modificabile» makes every corner's lines ordinary ones.
// Marked data-nova="m".

import { useMemo } from "react";
import { runFromPanel } from "../core/commands";
import { t, useLanguage } from "../core/i18n";
import { useStore } from "../../store";
import type { StitchDocument } from "../../types";
import { cornerStyleOf, cornerTypes, type CornerKind, type CornerStyle } from "./corners";
import { applyStyle, CORNER_TOOL } from "./cornerTool";
import { CornerIcon } from "./icons";
import "./texts";

const STYLES: CornerStyle[] = ["normal", "mitred", "capped", "overlap"];

/** A corner button pressed on satin `id` (exported for the tests): the style on every corner not "free", or on corner `corner`. */
export function chooseCorner(id: string, style: CornerStyle, corner: number | null = null): void {
  applyStyle(id, style, corner);
}

/** «Rendi modificabile» on satin `id`: every corner with a type (or corner `corner`) becomes "free". */
export function freeCorner(id: string, corner: number | null = null): void {
  runFromPanel("m.corners.free", corner === null ? { id } : { id, corner });
}

/** What the buttons show for satin `id` (exported for the tests): the type lit, «Rendi modificabile» on or off. */
export function cornerChoice(doc: StitchDocument, id: string): { which: string; now: CornerKind | null; canFree: boolean; count: number } {
  const types = cornerTypes(doc, id);
  return {
    which: t("m.corners.all"),
    now: cornerStyleOf(doc, id),
    // «Rendi modificabile»: there is a corner with a type to free
    canFree: types.some((x) => x.kind && x.kind !== "free"),
    count: types.length,
  };
}

export function CornerButtons({ id }: { id: string }) {
  const lang = useLanguage();
  const doc = useStore((s) => s.doc);
  // B40: worked out once per design (the panel is drawn again at every message, selection, language: after a split
  // its corners were worked out again each time, the program stopped up to seconds)
  const { which, now, canFree, count } = useMemo(() => cornerChoice(doc, id), [doc, id, lang]);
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
      <button className="btn sm ghost" data-nova="m" data-nova-anchor="m.corners.tool" title={t("m.corners.tool.title")} disabled={!count} onClick={() => useStore.getState().setTool(CORNER_TOOL as never)}>
        <CornerIcon size={12} />
        {t("m.corners.tool")}
      </button>
    </>
  );
}
