// Module q (rev 2782): the row «Saved settings» over the optimizer's rows: choose one, save these with a name, delete one.

import { useState, useSyncExternalStore } from "react";
import { Row } from "../../components/ui";
import { useStore } from "../../store";
import { getLanguage, t, useLanguage } from "../core/i18n";
import { mineVersion, myPresets, onMine } from "../preset-creator/mine";
import { nameIn } from "../preset-files/types";
import { applySettings, forgetSettings, keepSettings, sameSettings, settingsIn } from "./saved";
import "../preset-creator/texts";
import "./texts";

export function SavedSettings() {
  useLanguage();
  useSyncExternalStore(onMine, mineVersion, mineVersion);
  const o = useStore((s) => s.doc.nova?.optimizer);
  const [name, setName] = useState<string | null>(null);
  const mine = myPresets("optimizer");
  const now = mine.find((p) => sameSettings(settingsIn(p), o));
  const base = !now && sameSettings(settingsIn(null), o);
  const fail = (e: unknown) => useStore.getState().toast((e as Error).message, "error");
  const save = () => {
    if (!name?.trim()) return;
    keepSettings(name).then(() => setName(null), fail);
  };
  return (
    <div data-nova="q" style={{ display: "contents" }}>
      <Row label={t("q.os.saved")} title={t("q.os.saved.title")}>
        <select className="select" value={now?.id ?? (base ? "base" : "")} onChange={(e) => applySettings(mine.find((p) => p.id === e.target.value) ?? null)}>
          {!now && !base && <option value="">{t("q.os.changed")}</option>}
          <option value="base">{t("q.os.base")}</option>
          {mine.map((p) => (
            <option key={p.id} value={p.id}>
              {nameIn(p, getLanguage())}
            </option>
          ))}
        </select>
      </Row>
      <Row label="">
        {name === null ? (
          <>
            <button className="btn sm" onClick={() => setName("")}>
              {t("q.os.save")}
            </button>
            {now && (
              <button className="btn sm" onClick={() => confirm(t("q.c.delete.ask", { name: nameIn(now, getLanguage()) })) && void forgetSettings(now.id).catch(fail)}>
                {t("q.os.delete")}
              </button>
            )}
          </>
        ) : (
          <>
            <input
              className="input"
              autoFocus
              value={name}
              placeholder={t("q.os.name")}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") save();
                if (e.key === "Escape") setName(null);
              }}
            />
            <button className="btn sm" disabled={!name.trim()} onClick={save}>
              {t("q.os.ok")}
            </button>
          </>
        )}
      </Row>
    </div>
  );
}
