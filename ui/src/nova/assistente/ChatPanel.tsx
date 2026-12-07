// Module p, phase 4, block 3: the chat's panel, in the left column (module 0's registerPanel), opened from
// a button of the bar (registerToolbarButton) and from the View menu. It draws the Chat (chat.ts): the
// messages, the tools used in short («✓ Aggiungi forma», «✗ Elimina oggetti: …»), the box to write in,
// «Invia», «Ferma» while it works, «Nuova chat». Texts: keys p.chat.*; nothing of Filum's changes
// (styles.css is Filum's: the panel's few rules stay here).

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { getLanguage, t, useLanguage } from "../core/i18n";
import type { Chat, Entry } from "./chat";
import "./texts";

const COLUMN: CSSProperties = { display: "flex", flexDirection: "column", height: "100%", minHeight: 0, gap: 6, padding: 6 };
const LIST: CSSProperties = { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 };
const BUBBLE: CSSProperties = { whiteSpace: "pre-wrap", wordBreak: "break-word", userSelect: "text", padding: "6px 8px", borderRadius: 6, lineHeight: 1.4 };
const USER: CSSProperties = { ...BUBBLE, alignSelf: "flex-end", maxWidth: "90%", background: "var(--accent-soft, rgba(127,127,127,0.18))" };
const MODEL: CSSProperties = { ...BUBBLE, alignSelf: "flex-start", maxWidth: "100%", background: "var(--panel-2, rgba(127,127,127,0.08))" };
const TOOL: CSSProperties = { fontSize: "0.85em", opacity: 0.85, padding: "0 4px", wordBreak: "break-word" };
const ROW: CSSProperties = { display: "flex", gap: 6, alignItems: "center" };

/** A tool's name for the user: its Italian title in Italian, its name in words in English. */
const toolName = (e: Extract<Entry, { kind: "tool" }>) => (getLanguage() === "it" ? e.title : e.name.replace(/_/g, " "));

function EntryView({ e }: { e: Entry }) {
  switch (e.kind) {
    case "user":
      return <div style={USER} data-nova-chat-entry="user">{e.text}</div>;
    case "assistant":
      return <div style={MODEL} data-nova-chat-entry="assistant">{e.text}</div>;
    case "tool":
      return (
        <div style={TOOL} data-nova-chat-entry={e.ok ? "tool" : "tool-refused"}>
          {e.ok ? "✓ " : "✗ "}
          {toolName(e)}
          {!e.ok && e.reason ? `: ${e.reason}` : ""}
        </div>
      );
    case "note":
      return (
        <p className={e.warn ? "hint warn" : "hint"} style={{ margin: 0 }} data-nova-chat-entry="note">
          {e.text}
        </p>
      );
  }
}

export function ChatPanel({ chat }: { chat: Chat }) {
  useLanguage();
  const s = useSyncExternalStore(chat.subscribe, chat.snapshot, chat.snapshot);
  const [text, setText] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const busy = s.status !== "idle";

  // the newest message in view
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [s.entries.length, s.status]);

  const send = () => {
    if (busy || !text.trim()) return;
    const msg = text;
    setText("");
    void chat.send(msg);
  };

  const status = s.stopping ? t("p.chat.stopping") : s.status === "model" ? t("p.chat.thinking") : s.status === "tool" ? t("p.chat.working", { tool: s.tool ?? "" }) : "";

  return (
    <div style={COLUMN} data-nova="p" data-nova-chat="panel">
      {s.model && (
        <div className="hint" style={{ margin: 0 }} data-nova-chat="model">
          {t(`p.chat.provider.${s.model.provider}`)}
          {s.model.name ? ` · ${s.model.name}` : ""}
        </div>
      )}
      <div style={LIST} ref={list} data-nova-chat="messages">
        {s.entries.length === 0 && <p className="hint" style={{ margin: 0 }}>{t("p.chat.empty")}</p>}
        {s.entries.map((e, i) => (
          <EntryView key={i} e={e} />
        ))}
      </div>
      {status && (
        <div className="hint" style={{ margin: 0 }} data-nova-chat="status">
          {status}
        </div>
      )}
      <textarea
        className="input"
        rows={3}
        value={text}
        placeholder={t("p.chat.placeholder")}
        title={t("p.chat.enter_hint")}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // Enter sends, Shift+Enter goes to a new line; the program's shortcuts stay out of the box
          e.stopPropagation();
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
        style={{ resize: "vertical", width: "100%", boxSizing: "border-box" }}
        data-nova-chat="input"
      />
      <div style={ROW}>
        {busy ? (
          <button className="btn sm" disabled={s.stopping} onClick={() => chat.stop()} data-nova-chat="stop">
            {t("p.chat.stop")}
          </button>
        ) : (
          <button className="btn sm primary" disabled={!text.trim()} onClick={send} data-nova-chat="send">
            {t("p.chat.send")}
          </button>
        )}
        <span style={{ flex: 1 }} />
        <button className="btn sm" disabled={busy || s.entries.length === 0} onClick={() => chat.reset()} data-nova-chat="new">
          {t("p.chat.new")}
        </button>
      </div>
    </div>
  );
}
