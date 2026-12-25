// Module q: the variety in the object's properties: the one in use with its
// picture, «Choose…», the favourites and the last used at one click.

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { DesignObject } from "../../types";
import { t, useLanguage } from "../core/i18n";
import { mineVersion, onMine } from "../preset-creator/mine";
import { VARIETY_FIELDS } from "../preset-files/check";
import { openVarietyCreator, startFromObject } from "../variety-creator/session";
import { reloadVarieties } from "../varieties/load";
import { kindOf, onVarietyList, randomOn, varietyVersion, type Patch } from "../varieties/varieties";
import { choose, inUse, itemsFor, offered, type Item } from "./items";
import { keptNow, onKept, quick, used } from "./kept";
import { Picture } from "./Picture";
import { VarietyWindow } from "./Window";
import { isSet } from "../varieties/absent";
import "../varieties/texts";
import "../variety-creator/texts";
import "./texts";

/** The pattern the object has, whatever it is, for its picture. */
function ownData(o: DesignObject): Patch {
  const st = o.stitch as unknown as Patch;
  const fill = o.stitch.type === "fill";
  const keys = [...Object.values(VARIETY_FIELDS[fill ? "fill" : "satin"]), ...(fill ? ["maxStitchLength", "seed"] : ["randomSeed"])];
  return Object.fromEntries(keys.filter((k) => isSet(st[k])).map((k) => [k, st[k]]));
}

export function VarietyChoice({ o, targets }: { o: DesignObject; targets: string[] }) {
  const lang = useLanguage();
  const v = useSyncExternalStore(onVarietyList, varietyVersion, varietyVersion);
  const m = useSyncExternalStore(onMine, mineVersion, mineVersion);
  const kept = useSyncExternalStore(onKept, keptNow, keptNow);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    // a file added to the user's folder becomes an entry
    void reloadVarieties();
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const items = useMemo(() => itemsFor(o, lang), [o, lang, v, m]);
  const kind = kindOf(o.stitch);
  if (!kind) return null;
  const now = inUse(o, items);
  const pick = (i: Item) => {
    used(kind, i.key);
    choose(i, targets);
  };
  const some = offered(items, kept.starred);
  const row = quick(some, kind, kept);
  const [w, h] = kind === "tatami" ? [104, 70] : [104, 32];
  return (
    <div data-nova="q" data-q-variety ref={box} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <Picture kind={kind} data={now?.data ?? ownData(o)} width={w} height={h} />
        <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
          {/* its name is a text of the varieties' module */}
          <b data-nova="n" data-q-now style={{ overflowWrap: "anywhere" }}>
            {now?.name ?? t(randomOn(o.stitch, kind) ? "n.random" : "n.custom")}
          </b>
          <button type="button" className="btn sm primary" data-nova-anchor="n.list" title={t("q.w.choose.title")} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
            {t("q.w.choose")}
          </button>
        </div>
      </div>
      {now?.warning && (
        <p className="hint" data-q-warning style={{ margin: 0 }}>
          ⚠ {now.warning}
        </p>
      )}
      {row.length > 0 && (
        <div role="group" aria-label={t("q.w.quick")} data-q-quick>
          <span className="hint">{t("q.w.quick")}</span>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 4 }}>
            {row.map((i) => (
              <button
                key={i.key}
                type="button"
                title={i.name}
                aria-label={i.name}
                aria-pressed={i.on}
                onClick={() => pick(i)}
                style={{ padding: 0, border: 0, background: "none", cursor: "pointer", borderRadius: "var(--r-sm)", outline: i.on ? "2px solid var(--accent)" : undefined }}
              >
                <Picture kind={kind} data={i.data} width={42} height={kind === "tatami" ? 42 : 20} />
              </button>
            ))}
          </div>
        </div>
      )}
      <button
        type="button"
        className="btn sm"
        style={{ alignSelf: "flex-start" }}
        title={t("q.v.create.title")}
        data-q-create
        onClick={() => {
          openVarietyCreator();
          startFromObject(o);
        }}
      >
        {t("q.v.create")}
      </button>
      {open && <VarietyWindow kind={kind} items={some} targets={targets} objectId={o.id} beside={box.current?.closest(".side-panel") ?? box.current} onPick={pick} onClose={() => setOpen(false)} />}
    </div>
  );
}
