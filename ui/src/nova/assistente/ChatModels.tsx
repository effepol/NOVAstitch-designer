// Module p, phase 4, block 1: the «Chat nel programma» part of the «Assistito» tab. It draws ChatModels
// (chatConnections.ts): which model the program's chat uses, Claude's key (saved in the system's keychain,
// never shown again), Ollama's address (Ollama off in 1.0: chatConnections.ts), the list of models, «Prova». Texts: keys p.chat.*.

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { t, useLanguage } from "../core/i18n";
import { Row } from "../../components/ui";
import { ChatModels, CLAUDE_DEFAULT_MODEL, modelNote, providers, type ChatModelsState, type ChatSide, type Provider } from "./chatConnections";
import "./texts";

export function ChatModelsSection({ side, start }: { side: ChatSide; /** the tests give a state, and nothing is read */ start?: ChatModelsState }) {
  useLanguage();
  const ctl = useMemo(() => {
    const c = new ChatModels(side);
    if (start) c.state = start;
    return c;
  }, [side, start]);
  const s = useSyncExternalStore(ctl.subscribe, ctl.snapshot, ctl.snapshot);
  const [key, setKey] = useState("");
  const [url, setUrl] = useState(s.settings.ollama.url);
  useEffect(() => {
    if (!start) void ctl.open();
  }, [ctl, start]);
  useEffect(() => setUrl(s.settings.ollama.url), [s.settings.ollama.url]);

  const p = s.settings.provider;
  const model = p === "claude" ? s.settings.claude.model : s.settings.ollama.model;
  const list = s.models[p];
  // the chosen model stays in the list even when the list does not have it (not read yet, or removed)
  const options = list ? [...list] : [];
  if (model && !options.some((m) => m.id === model)) options.unshift({ id: model, name: model, vision: null, tools: null });
  const note = modelNote(list?.find((m) => m.id === model));
  const busy = s.busy !== null;
  const canTry = !busy && (p === "ollama" ? !!model : !!s.keyHas);

  return (
    <section className="st-sec" data-nova-chat="models">
      <h4>{t("p.chat.title")}</h4>
      <p className="hint">{t("p.chat.hint")}</p>
      <Row label={t("p.chat.provider")}>
        <select className="select" value={p} onChange={(e) => void ctl.setProvider(e.target.value as Provider)}>
          {providers().map((x) => (
            <option key={x} value={x}>
              {t(`p.chat.provider.${x}`)}
            </option>
          ))}
        </select>
      </Row>

      {p === "claude" && (
        <>
          <Row label={t("p.chat.key")}>
            <span className="stat">{s.keyHas === null ? "…" : t(s.keyHas ? "p.chat.key_present" : "p.chat.key_missing")}</span>
          </Row>
          <input
            className="input"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={key}
            placeholder={t(s.keyHas ? "p.chat.key_replace" : "p.chat.key_placeholder")}
            onChange={(e) => setKey(e.target.value)}
          />
          <div style={{ display: "flex", gap: 6, margin: "6px 0" }}>
            <button className="btn sm" disabled={busy || !key.trim()} onClick={() => void ctl.saveKey(key).then((ok) => ok && setKey(""))}>
              {t("p.chat.key_save")}
            </button>
            {s.keyHas && (
              <button className="btn sm" disabled={busy} onClick={() => void ctl.forgetKey()}>
                {t("p.chat.key_forget")}
              </button>
            )}
          </div>
          <p className="hint">{t("p.chat.key_hint")}</p>
        </>
      )}

      {p === "ollama" && (
        <>
          <Row label={t("p.chat.address")}>
            <input className="input" value={url} spellCheck={false} onChange={(e) => setUrl(e.target.value)} onBlur={() => void ctl.setOllamaUrl(url)} onKeyDown={(e) => e.key === "Enter" && void ctl.setOllamaUrl(url)} />
          </Row>
          <p className="hint">{t("p.chat.ollama_hint")}</p>
        </>
      )}

      <Row label={t("p.chat.model")}>
        <select className="select" value={model} disabled={busy || options.length === 0} onChange={(e) => void ctl.setModel(e.target.value)}>
          {options.length === 0 && <option value="">{t("p.chat.no_model")}</option>}
          {options.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name === m.id ? m.id : `${m.name} (${m.id})`}
            </option>
          ))}
        </select>
      </Row>
      {note && <p className="hint warn">{note}</p>}
      {p === "claude" && model === CLAUDE_DEFAULT_MODEL && <p className="hint">{t("p.chat.claude_default")}</p>}

      <div style={{ display: "flex", gap: 6, margin: "6px 0" }}>
        <button className="btn sm" disabled={busy || (p === "claude" && !s.keyHas)} onClick={() => void ctl.loadModels()}>
          {t("p.chat.read_models")}
        </button>
        <button className="btn sm" disabled={!canTry} onClick={() => void ctl.tryIt()}>
          {t(s.busy === "try" ? "p.chat.trying" : "p.chat.try")}
        </button>
      </div>
      <label data-nova-chat="log" style={{ display: "flex", gap: 6, alignItems: "center", margin: "6px 0" }}>
        <input type="checkbox" checked={s.settings.log} onChange={(e) => void ctl.setLog(e.target.checked)} /> {t("p.chat.log")}
      </label>
      <p className="hint">{t("p.chat.log_hint")}</p>
      {s.message && <p className={s.message.ok ? "hint" : "hint warn"} data-nova-chat-message={s.message.ok ? "ok" : "error"}>{s.message.text}</p>}
    </section>
  );
}
