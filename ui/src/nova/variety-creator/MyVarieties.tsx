// Module q: the person's varieties in the object's «Varietà» list (module n's
// panel), and the button that opens the Varietà Creator on what the object has.

import { useSyncExternalStore } from "react";
import type { DesignObject } from "../../types";
import { runCommand } from "../core/commands";
import { t, useLanguage } from "../core/i18n";
import { mineVersion, myPresets, onMine } from "../preset-creator/mine";
import { canonical } from "../preset-files/identity";
import { nameIn, type Preset } from "../preset-files/types";
import { APPLY_COMMAND, withVariety, type ApplyParams } from "./apply";
import { kindOfData, kindOfStitch } from "./model";
import { openVarietyCreator, startFromObject } from "./session";
import { Thumb } from "./Thumb";
import "./texts";

/** The object has this variety: putting it on again would change no value. */
export const hasVariety = (o: DesignObject, p: Preset): boolean => canonical(withVariety({ ...o, locked: false }, p.data).stitch) === canonical(o.stitch);
export const myVarietiesFor = (o: DesignObject): Preset[] => myPresets("variety").filter((p) => kindOfData(p.data) === kindOfStitch(o.stitch));
export const isMyVariety = (o: DesignObject): boolean => myVarietiesFor(o).some((p) => hasVariety(o, p));

export function MyVarieties({ o, targets }: { o: DesignObject; targets: string[] }) {
  const lang = useLanguage();
  useSyncExternalStore(onMine, mineVersion, mineVersion);
  const mine = myVarietiesFor(o);
  return (
    <div data-nova="q" data-q-mine style={{ marginTop: 6 }}>
      {mine.length > 0 && (
        <>
          <span className="hint">{t("q.v.mine")}</span>
          <div role="listbox" aria-label={t("q.v.mine")} style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {mine.map((p) => {
              const on = hasVariety(o, p);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="option"
                  aria-selected={on}
                  className={`btn sm${on ? "" : " ghost"}`}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, height: "auto", padding: 4, maxWidth: 120, whiteSpace: "normal", outline: on ? "2px solid var(--accent)" : undefined }}
                  onClick={() => runCommand(APPLY_COMMAND, { ids: targets, data: p.data, ref: { id: p.id, rev: p.rev } } satisfies ApplyParams)}
                >
                  <Thumb p={p} />
                  <span>{nameIn(p, lang)}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
      <button
        type="button"
        className="btn sm"
        style={{ marginTop: 4 }}
        title={t("q.v.create.title")}
        data-q-create
        onClick={() => {
          openVarietyCreator();
          startFromObject(o);
        }}
      >
        {t("q.v.create")}
      </button>
    </div>
  );
}
