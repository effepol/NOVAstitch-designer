// Module p, phase 4, block 1: the «Chat nel programma» part of Preferences ▸ Assistito, with a fake
// desktop side. 1 the saved settings read whatever the file holds; 2 opening: Claude with no key reads
// nothing, with a key the models; 3 the key saved (never kept by the window), forgotten, refused empty;
// 4 Ollama: the address, the models with what each can do, the first that uses tools chosen; 5 «Prova»
// and the errors in words (Ollama off, a wrong key); 6 the page drawn, in Italian and English, and in the
// tab only when the desktop gives it; nothing of the design changes. 1–6 with Ollama's switch on (as before
// rev 2241). 7 the switch off (the 1.0 build): nothing of Ollama in the tab, in Italian and English; Ollama
// saved before is read as Claude, its own settings kept; it cannot be chosen; on again: all as before.

import { check, done } from "../core/testkit";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useStore } from "../../store";
import { SettingsDialog } from "../../components/SettingsDialog";
import { setLanguage } from "../core/i18n";
import { installSettings } from "./install";
import { ChatModelsSection } from "./ChatModels";
import { ChatModels, CLAUDE_DEFAULT_MODEL, DEFAULT_CHAT, errorText, modelNote, OLLAMA_DEFAULT_URL, ollamaEnabled, providers, readChatSettings, setOllamaEnabled, type ChatSettings, type ChatSide, type Connection, type ModelInfo } from "./chatConnections";
import type { SettingsSide } from "./Settings";

const CLAUDE_MODELS: ModelInfo[] = [
  { id: "claude-opus-5-5", name: "Claude Opus 5.5", vision: true, tools: true },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", vision: true, tools: true },
];
const OLLAMA_MODELS: ModelInfo[] = [
  { id: "gemma3:4b", name: "gemma3:4b", vision: true, tools: false },
  { id: "qwen3-vl:8b", name: "qwen3-vl:8b", vision: true, tools: true },
  { id: "llama3.2:3b", name: "llama3.2:3b", vision: false, tools: true },
];

/** A fake desktop: a keychain of one entry, Ollama on or off, the calls written down. */
function fakeSide(saved: unknown = undefined) {
  const calls: string[] = [];
  const keychain = new Map<string, string>();
  let stored: unknown = saved;
  let ollamaOn = true;
  const side: ChatSide = {
    load: async () => stored,
    save: async (s: ChatSettings) => void (stored = JSON.parse(JSON.stringify(s))),
    keyHas: async (p) => keychain.has(p),
    keySet: async (p, k) => void (calls.push(`keySet ${p}`), keychain.set(p, k.trim())),
    keyForget: async (p) => void (calls.push(`keyForget ${p}`), keychain.delete(p)),
    async models(c: Connection) {
      calls.push(`models ${c.provider} ${c.base_url}`);
      if (c.provider === "claude") {
        if (!keychain.has("claude")) throw { code: "no_key" };
        if (keychain.get("claude") === "sbagliata") throw { code: "bad_key", status: 401, detail: "invalid x-api-key" };
        return CLAUDE_MODELS;
      }
      if (!ollamaOn) throw { code: "unreachable", detail: "Connection refused" };
      return OLLAMA_MODELS;
    },
    async tryIt(c: Connection) {
      calls.push(`try ${c.provider} ${c.model}`);
      if (c.provider === "ollama" && !ollamaOn) throw { code: "unreachable", detail: "Connection refused" };
      return { model: c.model ?? CLAUDE_DEFAULT_MODEL, reply: "ok", ms: 1234 };
    },
  };
  return { side, calls, keychain, stored: () => stored, setOllama: (on: boolean) => void (ollamaOn = on) };
}

async function main() {
  setLanguage("it");
  check(!ollamaEnabled() && providers().join() === "claude", "0 the 1.0 build: Ollama switched off, only Claude offered (rev 2241)");
  setOllamaEnabled(true);

  // 1 the saved settings
  check(JSON.stringify(readChatSettings(undefined)) === JSON.stringify(DEFAULT_CHAT), "1 nothing saved: Claude, the recommended model, Ollama at its usual address");
  const odd = readChatSettings({ provider: "gpt", claude: { model: 7 }, ollama: { url: "  ", model: " qwen3:8b " } });
  check(odd.provider === "claude" && odd.claude.model === CLAUDE_DEFAULT_MODEL && odd.ollama.url === OLLAMA_DEFAULT_URL && odd.ollama.model === "qwen3:8b", "  a damaged entry: the defaults where it is wrong, the rest kept");
  check(readChatSettings({ provider: "ollama" }).provider === "ollama", "  Ollama chosen, read back");

  // 2 opening the tab: Claude with no key
  const f = fakeSide();
  const ctl = new ChatModels(f.side);
  await ctl.open();
  check(ctl.state.keyHas === false && ctl.state.models.claude === null && !f.calls.some((c) => c.startsWith("models")), "2 Claude with no key: nothing asked to Anthropic");
  check(ctl.state.message === null, "  and no message on opening");

  // 3 the key
  check(!(await ctl.saveKey("   ")) && ctl.state.message?.ok === false && ctl.state.message.text.includes("Manca la chiave") && !f.calls.includes("keySet claude"), "3 an empty key: refused, nothing saved");
  check(await ctl.saveKey(" sk-ant-prova "), "  a key saved");
  check(f.keychain.get("claude") === "sk-ant-prova" && ctl.state.keyHas === true, "  in the keychain (the fake one), the window knows only that there is one");
  check(!JSON.stringify(ctl.state).includes("sk-ant") && !JSON.stringify(f.stored() ?? {}).includes("sk-ant"), "  the key is neither in the tab's state nor in the settings file");
  check(ctl.state.models.claude?.length === 2 && ctl.state.message?.text === "Chiave salvata nel portachiavi del sistema.", "  then the models read");
  await ctl.forgetKey();
  check(!f.keychain.has("claude") && ctl.state.keyHas === false && ctl.state.models.claude === null, "  forgotten: out of the keychain, the list gone");
  f.keychain.set("claude", "sbagliata");
  await ctl.open();
  await ctl.loadModels();
  check(ctl.state.message?.ok === false && ctl.state.message.text === "La chiave API non è valida o non ha il permesso. (invalid x-api-key)", "  a wrong key: said in words, with Anthropic's message");
  f.keychain.set("claude", "sk-ant-buona");

  // 4 Ollama
  await ctl.setProvider("ollama");
  check(!!f.stored() && (f.stored() as ChatSettings).provider === "ollama", "4 Ollama chosen: saved");
  check(f.calls.includes(`models ollama ${OLLAMA_DEFAULT_URL}`) && ctl.state.models.ollama?.length === 3, "  its models read at the usual address");
  check(ctl.state.settings.ollama.model === "qwen3-vl:8b", "  no model chosen: the first that uses tools");
  check(modelNote(OLLAMA_MODELS[0]).includes("non usa gli strumenti") && modelNote(OLLAMA_MODELS[2]).includes("non vede le immagini") && modelNote(OLLAMA_MODELS[1]) === "", "  what a model cannot do, in words");
  check(modelNote({ id: "x", name: "x", vision: null, tools: null }).includes("non dice"), "  an older Ollama that does not say");
  await ctl.setOllamaUrl(" http://192.168.1.20:11434 ");
  check((f.stored() as ChatSettings).ollama.url === "http://192.168.1.20:11434" && ctl.state.models.ollama === null, "  another address: saved, the list to read again");
  await ctl.setOllamaUrl("");
  check(ctl.state.settings.ollama.url === OLLAMA_DEFAULT_URL, "  an empty address: the usual one");

  // 5 «Prova» and errors
  await ctl.tryIt();
  check(f.calls.includes("try ollama qwen3-vl:8b") && ctl.state.message?.ok === true && ctl.state.message.text === "Funziona: qwen3-vl:8b ha risposto in 1,2 s («ok»).", "5 Prova: the model, the time, the answer");
  f.setOllama(false);
  await ctl.tryIt();
  check(ctl.state.message?.ok === false && ctl.state.message.text === "Ollama non risponde a questo indirizzo: è acceso? (Connection refused)", "  Ollama off: said in words");
  const before = ctl.state.message;
  await ctl.loadModels(true);
  check(ctl.state.message === before, "  reading the list quietly (on opening) says nothing new");
  check(errorText({ code: "unreachable" }, "claude").includes("internet") && errorText({ code: "http", status: 500 }, "claude") === "Errore del servizio 500." && errorText({ code: "boh" }, "claude") === "Qualcosa non ha funzionato.", "  the other errors (Anthropic unreachable, a status, an unknown code)");
  f.setOllama(true);
  await ctl.setProvider("claude");
  await ctl.setModel("claude-haiku-5-5");
  await ctl.tryIt();
  check(f.calls.includes("try claude claude-haiku-5-5") && (f.stored() as ChatSettings).claude.model === "claude-haiku-5-5", "  Claude with the model chosen");

  // 6 the page
  const page = (start: typeof ctl.state) => renderToStaticMarkup(createElement(ChatModelsSection, { side: f.side, start }));
  let html = page({ ...ctl.state, settings: { ...DEFAULT_CHAT }, keyHas: false, models: { claude: null, ollama: null }, message: null });
  check(html.includes("Chat nel programma") && html.includes('type="password"') && html.includes("nessuna chiave") && html.includes("Salva la chiave"), "6 Claude with no key: the field for the key");
  check(!html.includes("Dimentica la chiave") && /<button[^>]*disabled=""[^>]*>Prova</.test(html), "  nothing to forget; Prova off");
  check(html.includes(`<option value="${CLAUDE_DEFAULT_MODEL}" selected="">${CLAUDE_DEFAULT_MODEL}</option>`) && html.includes("Il modello consigliato."), "  the recommended model, before the list is read");
  html = page({ ...ctl.state, keyHas: true, models: { claude: CLAUDE_MODELS, ollama: null }, message: { ok: true, text: "Modelli letti: 2." } });
  check(html.includes("salvata nel portachiavi del sistema") && html.includes("Dimentica la chiave") && html.includes("Claude Haiku 5.5 (claude-haiku-5-5)") && html.includes("Modelli letti: 2."), "  with a key: the list and the message");
  check(!html.includes("sk-ant-"), "  never the key in the page");
  html = page({ ...ctl.state, settings: { ...ctl.state.settings, provider: "ollama", ollama: { url: OLLAMA_DEFAULT_URL, model: "gemma3:4b" } }, models: { claude: null, ollama: OLLAMA_MODELS } });
  check(html.includes(`value="${OLLAMA_DEFAULT_URL}"`) && !html.includes('type="password"') && html.includes("non usa gli strumenti"), "  Ollama: the address, no key, the note on the chosen model");
  setLanguage("en");
  html = page({ ...ctl.state, settings: { ...DEFAULT_CHAT }, keyHas: false });
  check(html.includes("Chat in the program") && html.includes("Save the key") && html.includes("Claude (Anthropic, on the internet)"), "  in English");
  setLanguage("it");

  // in the tab only when the desktop gives it
  const serve = (settingsTab: string) => {
    useStore.setState({ settingsTab });
    Object.assign(useStore.getInitialState(), { settingsTab });
  };
  const base: SettingsSide = {
    switchSide: { save: async () => {}, open: async () => {}, close: async () => {} },
    folder: { ensureDir: async () => {}, exists: async () => false, write: async () => {} },
    cliPath: async () => null,
    copy: async () => {},
  };
  const docBefore = JSON.stringify(useStore.getState().doc);
  serve("p.assistito");
  let off = installSettings(base);
  check(!renderToStaticMarkup(createElement(SettingsDialog, { onClose: () => {} })).includes("Chat nel programma"), "  the tab without the desktop's chat: no part «Chat nel programma»");
  off();
  off = installSettings({ ...base, chat: fakeSide().side });
  check(renderToStaticMarkup(createElement(SettingsDialog, { onClose: () => {} })).includes("Chat nel programma"), "  with it: the part, after the switch");
  off();
  check(JSON.stringify(useStore.getState().doc) === docBefore && useStore.getState().past.length === 0, "  nothing of the design changed, no Undo step");

  // 7 Ollama switched off (the 1.0 build)
  setOllamaEnabled(false);
  const saved = { provider: "ollama", claude: { model: "claude-haiku-5-5" }, ollama: { url: "http://192.168.1.20:11434", model: "qwen3:8b" }, log: false };
  const read = readChatSettings(saved);
  check(read.provider === "claude" && read.claude.model === "claude-haiku-5-5" && read.ollama.url === "http://192.168.1.20:11434" && read.ollama.model === "qwen3:8b", "7 off: Ollama saved before is read as Claude, Ollama's settings kept for 1.5");
  const g = fakeSide();
  const ctl2 = new ChatModels(g.side);
  await ctl2.open();
  const calls = g.calls.length;
  await ctl2.setProvider("ollama");
  check(ctl2.state.settings.provider === "claude" && g.calls.length === calls && !g.calls.some((c) => c.includes("ollama")), "  Ollama cannot be chosen: nothing saved, nothing asked of Ollama");
  const noOllama = (html: string) => !/ollama/i.test(html) && !html.includes("11434") && !html.includes("su questo computer") && !html.includes("on this computer");
  for (const lang of ["it", "en"] as const) {
    setLanguage(lang);
    for (const st of [
      { ...ctl2.state, settings: read, keyHas: false, models: { claude: null, ollama: null }, message: null },
      { ...ctl2.state, settings: read, keyHas: true, models: { claude: CLAUDE_MODELS, ollama: OLLAMA_MODELS }, message: null },
    ]) {
      html = page(st);
      const options = [...html.matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]);
      check(noOllama(html) && !options.includes("ollama") && options.includes("claude"), `  ${lang}, key ${st.keyHas ? "saved" : "missing"}: no Ollama in the part, only Claude to choose (${options.join(" ")})`);
    }
    serve("p.assistito");
    off = installSettings({ ...base, chat: fakeSide().side });
    const tab = renderToStaticMarkup(createElement(SettingsDialog, { onClose: () => {} }));
    off();
    check(tab.includes(lang === "it" ? "Chat nel programma" : "Chat in the program") && noOllama(tab), `  ${lang}: the whole «Assistito» tab without a word of Ollama`);
  }
  setLanguage("it");
  // on again: as today
  setOllamaEnabled(true);
  check(readChatSettings(saved).provider === "ollama" && providers().join() === "claude,ollama", "  switched on again: Ollama read back and offered");
  await ctl2.setProvider("ollama");
  html = page({ ...ctl2.state, models: { claude: null, ollama: OLLAMA_MODELS } });
  check(ctl2.state.settings.provider === "ollama" && /ollama/i.test(html) && html.includes(`value="${OLLAMA_DEFAULT_URL}"`), "  switched on: Ollama chosen, its address in the part, as before");

  done("assistente/modelli");
}
void main();
