// Module p, phase 4, block 1 (Architect, 07/12): the models of the program's own chat, in Preferences ▸
// Assistito. Claude (Anthropic's API, the user's key) or Ollama (on the computer; off in 1.0, rev 2241). The window keeps only
// what is not secret (the provider, the model, Ollama's address: settings key "p.chat"); the key goes
// straight to the system's keychain on the desktop side (src-tauri/src/nova_chat.rs) and never comes
// back: the window can only save it, forget it and ask whether there is one.
//
// ChatModels is the tab's logic, outside React so the tests can drive it; ChatModels.tsx draws it.

import { t } from "../core/i18n";
import "./texts";

export type Provider = "claude" | "ollama";
/** Every provider the code has; the ones offered are providers() (Ollama behind its switch). */
export const PROVIDERS: readonly Provider[] = ["claude", "ollama"];

// Rev 2241: in 1.0 the Assisted uses only Claude; Ollama (with OpenAI and Google) goes to 1.5. Its code stays,
// switched off: nothing of Ollama in the interface. Building with VITE_NOVA_OLLAMA=1 turns it on, as before.
const BUILT_WITH_OLLAMA = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_NOVA_OLLAMA === "1";
let ollamaOn = BUILT_WITH_OLLAMA;
/** Whether Ollama is offered (off in 1.0). */
export const ollamaEnabled = (): boolean => ollamaOn;
/** The switch, for the tests (the build sets it with VITE_NOVA_OLLAMA). */
export function setOllamaEnabled(on: boolean): void {
  ollamaOn = on;
}
/** The providers offered in the window. */
export const providers = (): Provider[] => PROVIDERS.filter((p) => p !== "ollama" || ollamaOn);

export const CHAT_PREF = "p.chat";
export const CLAUDE_DEFAULT_MODEL = "claude-opus-5-5";
export const OLLAMA_DEFAULT_URL = "http://localhost:11434";

export interface ChatSettings {
  provider: Provider;
  claude: { model: string };
  ollama: { url: string; model: string };
  /** For the trials (Architect, 15/12): every answer of the model as it came, in ASSISTENTE/registro-chat.jsonl. */
  log: boolean;
}

export const DEFAULT_CHAT: ChatSettings = {
  provider: "claude",
  claude: { model: CLAUDE_DEFAULT_MODEL },
  ollama: { url: OLLAMA_DEFAULT_URL, model: "" },
  log: false,
};

/** A connection as the desktop side reads it (crates/nova-chat: Connection). */
export interface Connection {
  provider: Provider;
  base_url: string | null;
  model: string | null;
}

export interface ModelInfo {
  id: string;
  name: string;
  /** Whether it sees images and uses tools; null: the provider did not say. */
  vision: boolean | null;
  tools: boolean | null;
}

export interface Tried {
  model: string;
  reply: string;
  ms: number;
}

/** An error of the desktop side: crates/nova-chat's ChatError. */
export interface ChatError {
  code: string;
  status?: number;
  detail?: string;
}

/** What the tab reaches: the desktop's in desktopChat; the tests give their own. */
export interface ChatSide {
  load(): Promise<unknown>;
  save(s: ChatSettings): Promise<void>;
  keyHas(p: Provider): Promise<boolean>;
  keySet(p: Provider, key: string): Promise<void>;
  keyForget(p: Provider): Promise<void>;
  models(c: Connection): Promise<ModelInfo[]>;
  tryIt(c: Connection): Promise<Tried>;
}

const text = (v: unknown, fallback: string) => (typeof v === "string" ? v.trim() : fallback);

/** The saved settings, whatever the file holds: what is missing or wrong takes the default. */
export function readChatSettings(raw: unknown): ChatSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  // Ollama saved when it is switched off: Claude is used, Ollama's own settings are kept for when it comes back
  const provider = providers().includes(r.provider) ? (r.provider as Provider) : DEFAULT_CHAT.provider;
  const claudeModel = text(r.claude?.model, "") || CLAUDE_DEFAULT_MODEL;
  const url = text(r.ollama?.url, "") || OLLAMA_DEFAULT_URL;
  return { provider, claude: { model: claudeModel }, ollama: { url, model: text(r.ollama?.model, "") }, log: r.log === true };
}

/** The connection of a provider (the chosen one if none is named). */
export function connectionOf(s: ChatSettings, provider: Provider = s.provider): Connection {
  return provider === "claude"
    ? { provider, base_url: null, model: s.claude.model || null }
    : { provider, base_url: s.ollama.url || null, model: s.ollama.model || null };
}

export const needsKey = (p: Provider) => p === "claude";

const ERROR_CODES = ["no_key", "bad_key", "bad_address", "unreachable", "timeout", "no_model", "no_model_chosen", "busy", "no_credit", "refused", "bad_answer", "http", "keychain"];

/** An error of the desktop side in the user's language, with the provider's message if there is one. */
export function errorText(e: unknown, provider: Provider): string {
  const err = (e && typeof e === "object" ? e : { code: "", detail: String(e) }) as ChatError;
  const code = ERROR_CODES.includes(err.code) ? err.code : "other";
  // unreachable and no_model say different things for Claude and for Ollama
  const key = (code === "unreachable" || code === "no_model") ? `p.chat.err.${code}.${provider}` : `p.chat.err.${code}`;
  const main = t(key, { status: String(err.status ?? "") });
  return err.detail ? `${main} (${err.detail})` : main;
}

/** What a model can do, in words: empty when it does all the chat needs. */
export function modelNote(m: ModelInfo | undefined): string {
  if (!m) return "";
  if (m.tools === false) return t("p.chat.note.no_tools");
  if (m.vision === false) return t("p.chat.note.no_vision");
  if (m.tools === null || m.vision === null) return t("p.chat.note.unknown");
  return "";
}

export interface ChatModelsState {
  settings: ChatSettings;
  /** Whether a key is saved for Claude (null: not known yet). */
  keyHas: boolean | null;
  models: Record<Provider, ModelInfo[] | null>;
  busy: "key" | "models" | "try" | null;
  /** The last outcome, for the line under the buttons. */
  message: { ok: boolean; text: string } | null;
}

export class ChatModels {
  state: ChatModelsState = { settings: DEFAULT_CHAT, keyHas: null, models: { claude: null, ollama: null }, busy: null, message: null };
  private listeners = new Set<() => void>();

  constructor(private side: ChatSide) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  snapshot = () => this.state;

  private set(patch: Partial<ChatModelsState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of [...this.listeners]) fn();
  }

  private async saveSettings(settings: ChatSettings) {
    this.set({ settings });
    await this.side.save(settings).catch((e) => this.set({ message: { ok: false, text: t("p.chat.save_failed", { reason: String(e?.message ?? e) }) } }));
  }

  /** Opening the tab: the settings, whether there is a key, and (quietly) the models of the chosen provider. */
  async open(): Promise<void> {
    const settings = readChatSettings(await this.side.load().catch(() => null));
    this.set({ settings });
    const keyHas = await this.side.keyHas("claude").catch(() => null);
    this.set({ keyHas });
    if (!needsKey(settings.provider) || keyHas) await this.loadModels(true);
  }

  async setProvider(provider: Provider): Promise<void> {
    if (provider === this.state.settings.provider || !providers().includes(provider)) return;
    await this.saveSettings({ ...this.state.settings, provider });
    this.set({ message: null });
    if (!this.state.models[provider] && (!needsKey(provider) || this.state.keyHas)) await this.loadModels(true);
  }

  async setModel(model: string): Promise<void> {
    const s = this.state.settings;
    await this.saveSettings(s.provider === "claude" ? { ...s, claude: { model } } : { ...s, ollama: { ...s.ollama, model } });
    this.set({ message: null });
  }

  /** The log of the model's answers, for the trials: on or off. */
  async setLog(log: boolean): Promise<void> {
    if (log === this.state.settings.log) return;
    await this.saveSettings({ ...this.state.settings, log });
  }

  /** Ollama's address: saved as written (empty: the usual one); the list read again. */
  async setOllamaUrl(url: string): Promise<void> {
    const s = this.state.settings;
    const next = url.trim() || OLLAMA_DEFAULT_URL;
    if (next === s.ollama.url) return;
    await this.saveSettings({ ...s, ollama: { ...s.ollama, url: next } });
    this.set({ models: { ...this.state.models, ollama: null }, message: null });
  }

  async saveKey(key: string): Promise<boolean> {
    if (!key.trim()) {
      this.set({ message: { ok: false, text: t("p.chat.err.no_key") } });
      return false;
    }
    this.set({ busy: "key", message: null });
    try {
      await this.side.keySet("claude", key);
      this.set({ keyHas: true, busy: null, message: { ok: true, text: t("p.chat.key_saved") } });
    } catch (e) {
      this.set({ busy: null, message: { ok: false, text: errorText(e, "claude") } });
      return false;
    }
    await this.loadModels(true);
    return true;
  }

  async forgetKey(): Promise<void> {
    this.set({ busy: "key", message: null });
    try {
      await this.side.keyForget("claude");
      this.set({ keyHas: false, busy: null, models: { ...this.state.models, claude: null }, message: { ok: true, text: t("p.chat.key_forgotten") } });
    } catch (e) {
      this.set({ busy: null, message: { ok: false, text: errorText(e, "claude") } });
    }
  }

  /** The models of the chosen provider. Quiet: no message (opening the tab with Ollama off says nothing). */
  async loadModels(quiet = false): Promise<void> {
    const s = this.state.settings;
    const provider = s.provider;
    this.set({ busy: "models", ...(quiet ? {} : { message: null }) });
    try {
      const list = await this.side.models(connectionOf(s, provider));
      this.set({ busy: null, models: { ...this.state.models, [provider]: list } });
      // Ollama with no model chosen: the first that uses tools (or the first)
      if (provider === "ollama" && !s.ollama.model && list.length) {
        const pick = list.find((m) => m.tools !== false) ?? list[0];
        await this.setModel(pick.id);
      }
      if (!quiet) this.set({ message: { ok: true, text: list.length ? t("p.chat.models_read", { n: String(list.length) }) : t(`p.chat.no_models.${provider}`) } });
    } catch (e) {
      this.set({ busy: null, ...(quiet ? {} : { message: { ok: false, text: errorText(e, provider) } }) });
    }
  }

  /** «Prova»: a very short question to the chosen model. */
  async tryIt(): Promise<void> {
    const provider = this.state.settings.provider;
    this.set({ busy: "try", message: null });
    try {
      const r = await this.side.tryIt(connectionOf(this.state.settings));
      const seconds = (r.ms / 1000).toFixed(1).replace(".", t("p.chat.decimal"));
      this.set({ busy: null, message: { ok: true, text: t("p.chat.tried", { model: r.model, seconds, reply: r.reply || "…" }) } });
    } catch (e) {
      this.set({ busy: null, message: { ok: false, text: errorText(e, provider) } });
    }
  }
}

const invoke = async <T>(cmd: string, args?: Record<string, unknown>): Promise<T> => (await import("@tauri-apps/api/core")).invoke<T>(cmd, args);

/** The desktop's side: the settings in the program's settings file, the rest through nova_chat.rs. */
export function desktopChat(prefs: () => Promise<{ get<T>(k: string): T | undefined; set(k: string, v: unknown): Promise<void> }>): ChatSide {
  return {
    load: async () => (await prefs()).get(CHAT_PREF),
    save: async (s) => (await prefs()).set(CHAT_PREF, s),
    keyHas: (provider) => invoke<boolean>("nova_chat_key_has", { provider }),
    keySet: (provider, key) => invoke("nova_chat_key_set", { provider, key }),
    keyForget: (provider) => invoke("nova_chat_key_forget", { provider }),
    models: (connection) => invoke<ModelInfo[]>("nova_chat_models", { connection }),
    tryIt: (connection) => invoke<Tried>("nova_chat_try", { connection }),
  };
}
