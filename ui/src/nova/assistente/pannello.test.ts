// Module p, phase 4, blocks 3-4: the chat's panel. 1 registered in the left column (from the View menu) with
// its button in the rail's corner (block 4), which opens and closes it; removed: gone; 2 empty: the hint, «Invia» off until
// something is written; 3 a conversation: the user's message, the model's words, the tools used (✓, ✗ with
// the reason), the notes; the model's name; 4 while it works: «Ferma» in place of «Invia», what it is doing,
// «Nuova chat» off; 5 in English. (The window's check, chat-finestra.mjs, types and sends for real.)

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { setLanguage } from "../core/i18n";
import { menuItems, panels, railCorner, registerRailCorner, toolbarButtons } from "../core/registry";
import { isPanelOpen } from "../core/openPanels";
import { CHAT_PANEL, installChatPanel } from "./install";
import { ChatPanel } from "./ChatPanel";
import { Chat, type ChatDeps, type ChatState } from "./chat";
import { DEFAULT_CHAT } from "./chatConnections";

async function main() {
  setLanguage("it");
  const deps: ChatDeps = {
    settings: async () => DEFAULT_CHAT,
    turn: async () => ({ text: "ok", calls: [], stop: "end", model: "x", raw: [] }),
    models: async () => [],
    readFile: async () => null,
    gate: { switchOn: () => true, askConsent: async () => true, dragging: () => false, inProgram: true },
  };
  const chat = new Chat(deps);

  // 1 the panel and its button
  const off = installChatPanel(chat);
  const panel = panels().find((p) => p.id === CHAT_PANEL);
  const button = railCorner().find((b) => b.id === CHAT_PANEL);
  check(!!panel && panel.module === "p" && !panel.fixed && !!panel.icon, "1 the chat's panel, module p, not fixed (opened from View)");
  check(menuItems().some((m) => m.id === `${CHAT_PANEL}.open` && m.menu === "View"), "  in the View menu");
  check(!!button && button.module === "p" && button.label === "p.bar.chat" && button.icon === panel!.icon, "  its button in the rail's corner, the chat's icon");
  const offT = registerRailCorner({ id: "k.fontCreator", module: "k", label: "p.bar.chat", icon: panel!.icon!, order: 10, run: () => {} });
  const ids = railCorner().map((b) => b.id);
  check(ids.indexOf(CHAT_PANEL) < ids.indexOf("k.fontCreator"), "  above the Font Creator's T (order 10)");
  offT();
  check(!toolbarButtons().some((b) => b.id === CHAT_PANEL), "  no longer in the top bar");
  button!.run();
  check(isPanelOpen(CHAT_PANEL) && button!.active!(), "  the button opens it");
  button!.run();
  check(!isPanelOpen(CHAT_PANEL) && !button!.active!(), "  and closes it");
  off();
  check(!panels().some((p) => p.id === CHAT_PANEL) && !railCorner().some((b) => b.id === CHAT_PANEL), "  removed: gone");

  const draw = (state?: Partial<ChatState>) => {
    const c = new Chat(deps);
    if (state) c.state = { ...c.state, ...state };
    return renderToStaticMarkup(createElement(ChatPanel, { chat: c }));
  };

  // 2 empty
  let html = draw();
  check(html.includes('data-nova="p" data-nova-chat="panel"') && html.includes("Scrivi cosa vuoi fare con il disegno"), "2 empty: the panel, marked data-nova, with a hint");
  check(/<button[^>]*disabled=""[^>]*data-nova-chat="send"[^>]*>Invia</.test(html) && /disabled=""[^>]*data-nova-chat="new"/.test(html), "  «Invia» and «Nuova chat» off");
  check(html.includes("Scrivi un messaggio…") && html.includes("Invio per mandare") && !html.includes('data-nova-chat="stop"'), "  the box, no «Ferma»");

  // 3 a conversation
  html = draw({
    model: { provider: "claude", name: "claude-opus-5-5" },
    entries: [
      { kind: "user", text: "Fai un quadrato" },
      { kind: "assistant", text: "Ecco il quadrato." },
      { kind: "tool", id: "1", name: "add_shape", title: "Aggiungi forma", ok: true },
      { kind: "tool", id: "2", name: "delete_objects", title: "Elimina oggetti", ok: false, reason: "L'oggetto è bloccato." },
      { kind: "note", text: "Fermato.", warn: false },
    ],
  });
  check(html.includes('data-nova-chat-entry="user">Fai un quadrato<') && html.includes('data-nova-chat-entry="assistant">Ecco il quadrato.<'), "3 the user's message and the model's words");
  check(html.includes("✓ Aggiungi forma") && html.includes("✗ Elimina oggetti: L&#x27;oggetto è bloccato."), "  the tools in short: done, refused with the reason");
  check(html.includes('data-nova-chat-entry="note">Fermato.<'), "  the notes");
  check(html.includes("Claude (Anthropic, su internet) · claude-opus-5-5"), "  the model in use");
  check(!/disabled=""[^>]*data-nova-chat="new"/.test(html), "  «Nuova chat» on");

  // 4 working
  html = draw({ status: "tool", tool: "Aggiungi forma", entries: [{ kind: "user", text: "Fai" }] });
  check(html.includes('data-nova-chat="stop"') && !html.includes('data-nova-chat="send"') && html.includes("Sto usando: Aggiungi forma…"), "4 working: «Ferma», and the tool in use");
  check(/disabled=""[^>]*data-nova-chat="new"/.test(html), "  «Nuova chat» off while it works");
  html = draw({ status: "model", stopping: true, entries: [{ kind: "user", text: "Fai" }] });
  check(html.includes("Mi fermo dopo lo strumento in corso") && /disabled=""[^>]*data-nova-chat="stop"/.test(html), "  «Ferma» pressed: said, the button off");

  // 5 English
  setLanguage("en");
  html = draw({ entries: [{ kind: "tool", id: "1", name: "add_shape", title: "Aggiungi forma", ok: true }] });
  check(html.includes(">Send<") && html.includes(">New chat<") && html.includes("✓ add shape"), "5 in English (the tool by its name)");
  setLanguage("it");
  done("assistente/pannello");
}
void main();
