// Module p: the «Assistito» tab of Preferences (the human decision-maker, 05/12), in module 0's "settings" space
// (nova/core/slots.ts). The switch (off at the start), what the ASSISTENTE folder holds, and how to
// connect Claude: «Copia la configurazione per Claude» and the line for Claude Code. Phase 4: the models of
// the program's own chat (ChatModels.tsx). All texts are
// module p's (keys p.settings.*); nothing of Filum's changes.

import { useEffect, useState } from "react";
import { t, useLanguage } from "../core/i18n";
import { Row, Toggle } from "../../components/ui";
import { claudeCodeLine, claudeDesktopConfig, PLACEHOLDER } from "./config";
import { ASSISTANT_DIR, FILES, presentFiles, README, type DataFolder } from "./folder";
import { setSwitch, useSwitch, type SwitchSide } from "./switch";
import { ChatModelsSection } from "./ChatModels";
import type { ChatSide } from "./chatConnections";
import "./texts";

/** What the tab reaches (the desktop's in install.ts; the tests give their own). */
export interface SettingsSide {
  switchSide: SwitchSide;
  folder: DataFolder;
  cliPath(): Promise<string | null>;
  copy(text: string): Promise<void>;
  /** Phase 4: the models of the program's own chat (none: the part is not shown). */
  chat?: ChatSide;
}

// styles.css is Filum's: the line's few rules stay here
const LINE = { whiteSpace: "pre-wrap", wordBreak: "break-all", userSelect: "text", margin: "6px 0" } as const;

type Files = Record<(typeof FILES)[number], boolean>;

export function AssistantSettings({ side }: { side: SettingsSide }) {
  useLanguage();
  const sw = useSwitch();
  const [files, setFiles] = useState<Files | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [copied, setCopied] = useState<"config" | "line" | "failed" | null>(null);

  useEffect(() => {
    let live = true;
    presentFiles(side.folder).then((f) => live && setFiles(f), () => {});
    side.cliPath().then((p) => live && setPath(p), () => {});
    return () => {
      live = false;
    };
  }, [side]);

  const copy = (what: "config" | "line", text: string) =>
    side.copy(text).then(
      () => setCopied(what),
      () => setCopied("failed"),
    );
  const line = claudeCodeLine(path);

  return (
    <>
      <section className="st-sec">
        <h4>{t("p.settings.title")}</h4>
        <Row label={t("p.settings.switch")}>
          <Toggle on={sw.on} onChange={(v) => void setSwitch(v, side.switchSide)} />
        </Row>
        <p className="hint">{t(sw.on ? "p.settings.on" : "p.settings.off")}</p>
        {sw.error && <p className="hint warn">{t("p.settings.error", { reason: sw.error })}</p>}
        <p className="hint">{t("p.settings.hint")}</p>
      </section>

      {side.chat && <ChatModelsSection side={side.chat} />}

      <section className="st-sec">
        <h4>{t("p.settings.folder")}</h4>
        {FILES.map((f) => (
          <Row key={f} label={f}>
            <span className="stat">{files ? t(files[f] ? "p.settings.present" : "p.settings.missing") : "…"}</span>
          </Row>
        ))}
        {side.folder.reveal && (
          <button className="btn sm" onClick={() => void side.folder.reveal?.(`${ASSISTANT_DIR}/${README}`).catch(() => {})}>
            {t("p.settings.open_folder")}
          </button>
        )}
        <p className="hint">{t("p.settings.folder_hint")}</p>
      </section>

      <section className="st-sec">
        <h4>{t("p.settings.claude")}</h4>
        <button className="btn sm" onClick={() => void copy("config", claudeDesktopConfig(path))}>
          {t("p.settings.copy_config")}
        </button>
        <p className="hint">{t("p.settings.copy_config_hint")}</p>
        <p className="hint">{t("p.settings.code_line")}</p>
        <pre className="stat" style={LINE}>{line}</pre>
        <button className="btn sm" onClick={() => void copy("line", line)}>
          {t("p.settings.copy_line")}
        </button>
        {path === null && <p className="hint warn">{t("p.settings.placeholder", { placeholder: PLACEHOLDER })}</p>}
        {copied && <p className={copied === "failed" ? "hint warn" : "hint"}>{t(copied === "failed" ? "p.settings.copy_failed" : "p.settings.copied")}</p>}
      </section>
    </>
  );
}
