// Module p, phase 4, block 2 (Architect, 07/12): the loop of the program's own chat.
//
// The user writes; the model gets the message, the conversation so far, the instructions (the two files of
// the ASSISTENTE folder) and the program's tools; it answers with text, or asks for tools. Each tool runs
// in the window through the same bridge as `novastitch mcp` (handleRequest): one Undo step each, refusals
// with their reason, locked objects refused. Its result goes back to the model, until the final answer.
//
// - «Ferma»: the loop stops after the tool in progress; an answer of the model still on its way is thrown
//   away (it changed nothing), the tools it asked for and not done are told to it as not done.
// - At most 30 rounds (model calls) per message.
// - The switch of Preferences ▸ Assistito holds for the chat too; no consent question (the user writes
//   here), and the external app's consent is left as it is (Gate.inProgram).
// - With an Ollama model that does not see images, look_at_design is not offered, and the chat says so.
// - The conversation lives in memory: it is lost when the program closes (Architect, 07/12).
//
// The model's calls go through the desktop side (nova_chat_turn), which adds the key.

import { t } from "../core/i18n";
import { handleRequest, type Gate, type WindowReply } from "./bridge";
import { TOOLS, toolEntry } from "./catalogue";
import { connectionOf, errorText, type ChatSettings, type Connection, type ModelInfo, type Provider } from "./chatConnections";
import { ASSISTANT_DIR, FILES } from "./folder";
import "./texts";

export const MAX_ROUNDS = 30;
export const LOOK_TOOL = "look_at_design";

export interface Image {
  mime_type: string;
  data: string;
}
export type Part = { type: "text"; text: string } | ({ type: "image" } & Image);
export interface Call {
  id: string;
  name: string;
  args: unknown;
}
export interface ToolResult {
  id: string;
  name: string;
  ok: boolean;
  text: string;
  image?: Image;
}
export type Msg = { role: "user"; content: Part[] } | { role: "assistant"; text: string; calls: Call[]; raw?: unknown } | { role: "tool"; results: ToolResult[] };
export interface ToolSpec {
  name: string;
  description: string;
  input_schema: unknown;
}
export interface Turn {
  system: string;
  tools: ToolSpec[];
  messages: Msg[];
}
export interface Answer {
  text: string;
  calls: Call[];
  stop: "end" | "tools" | "max_tokens";
  model: string;
  raw: unknown;
}

/** What the chat shows (block 3 draws it). */
export type Entry =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string }
  | { kind: "tool"; id: string; name: string; title: string; ok: boolean; reason?: string }
  | { kind: "note"; text: string; warn: boolean };

export type ChatStatus = "idle" | "model" | "tool";

export interface ChatState {
  entries: Entry[];
  status: ChatStatus;
  /** «Ferma» pressed: the loop ends after the tool in progress. */
  stopping: boolean;
  /** The model of the last message (provider and name), for the panel. */
  model?: { provider: Provider; name: string };
  /** The tool in progress (its title). */
  tool?: string;
}

/** What the chat reaches: the desktop's in desktopChatDeps; the tests give their own. */
export interface ChatDeps {
  settings(): Promise<ChatSettings>;
  turn(c: Connection, turn: Turn): Promise<Answer>;
  models(c: Connection): Promise<ModelInfo[]>;
  /** The text of a file of the ASSISTENTE folder; null: not there. */
  readFile(file: string): Promise<string | null>;
  gate: Gate;
  /** Adds one line to ASSISTENTE/registro-chat.jsonl (the log for the trials); left out: no log. */
  appendLog?(line: string): Promise<void>;
}

export const LOG_FILE = "registro-chat.jsonl";

/** Rules on how to write (contracts rev 2172–2173), the same for `novastitch mcp` (crates/cli/src/mcp.rs). */
export const MODEL_RULES =
  "Write plain text: no emoji. Do not apologize and do not comment on the user's feelings (no «I understand your frustration»); do not flatter the user or praise their requests. " +
  "If a value looks wrong for the design, even when it is within the limits (a 5000 mm rectangle on a 100 mm hoop, a density far from the usual), ask the user before you use it.";

/** A tool call the model wrote in its text instead of making it (seen with some local models): nothing was done. */
export function callInText(text: string): boolean {
  if (/<\/?tool_call>|<\|tool_call|\[TOOL_CALLS\]/i.test(text)) return true;
  for (const m of text.matchAll(/"name"\s*:\s*"([a-z_]+)"/g)) if (toolEntry(m[1])) return true;
  return false;
}

/** What the model is told before the user's files (the same rules as `novastitch mcp`). */
export const CHAT_INSTRUCTIONS =
  "You are the assistant inside NOVAstitch Designer, an embroidery digitizing program. The user writes to you in the program's own chat; " +
  "answer in the user's language, briefly. You work on the design open in the program through these tools. The user decides; you carry out " +
  "what they ask. Every change you make is one step the user can undo (Ctrl Z). A refused action changed nothing; its reason says why. " +
  MODEL_RULES +
  " " +
  "What follows are the files of the user's ASSISTENTE folder (the manual for models, the digitizer's rules): follow them.";

export async function systemPrompt(readFile: ChatDeps["readFile"]): Promise<string> {
  const parts = await Promise.all(
    FILES.map(async (f) => {
      const text = await readFile(`${ASSISTANT_DIR}/${f}`).catch(() => null);
      return `=== ${f} ===\n${text ?? `(${f} is not in the ASSISTENTE folder: work without it, and tell the user once.)`}`;
    }),
  );
  return [CHAT_INSTRUCTIONS, ...parts].join("\n\n");
}

/** The program's tools for the model; without look_at_design when the model does not see images. */
export function toolSpecs(vision: boolean): ToolSpec[] {
  return TOOLS.filter((e) => e.where === "program" && (vision || e.name !== LOOK_TOOL)).map((e) => ({ name: e.name, description: e.description, input_schema: e.inputSchema }));
}

/** A tool's reply as the model reads it (refusals worded as `novastitch mcp` words them). */
export function resultOf(call: Call, reply: WindowReply): ToolResult {
  if (!reply.ok) {
    const field = reply.field ? `, campo / field «${reply.field}»` : "";
    return { id: call.id, name: call.name, ok: false, text: `Rifiutato / Refused [${reply.code}${field}]: ${reply.reason}\nNiente è stato cambiato. / Nothing was changed.` };
  }
  const r = reply.result;
  if (r && typeof r === "object" && !Array.isArray(r) && "image" in r) {
    const { image, ...rest } = r as { image?: Image } & Record<string, unknown>;
    if (image && typeof image.data === "string" && typeof image.mime_type === "string") {
      return { id: call.id, name: call.name, ok: true, text: JSON.stringify(rest), image: { mime_type: image.mime_type, data: image.data } };
    }
  }
  return { id: call.id, name: call.name, ok: true, text: JSON.stringify(r ?? null) };
}

const notDone = (call: Call, why: string): ToolResult => ({ id: call.id, name: call.name, ok: false, text: why });
const NOT_DONE_STOPPED = "Non eseguito: l'utente ha premuto «Ferma». / Not done: the user pressed «Stop».";
const NOT_DONE_ARGS = "Rifiutato / Refused [bad_argument]: gli argomenti non sono un oggetto. / the arguments are not an object.\nNiente è stato cambiato. / Nothing was changed.";

export class Chat {
  state: ChatState = { entries: [], status: "idle", stopping: false };
  /** The conversation as the model reads it. */
  history: Msg[] = [];
  private listeners = new Set<() => void>();
  private nextId = 1;
  /** What the chat said once about a model (no images, no tools), so it is not said at every message. */
  private told = new Set<string>();
  /** What each model can do, asked once per chat (provider, address, model). */
  private caps = new Map<string, { vision: boolean; tools: boolean | null }>();

  constructor(private deps: ChatDeps) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  snapshot = () => this.state;

  private set(patch: Partial<ChatState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of [...this.listeners]) fn();
  }
  private show(e: Entry) {
    this.set({ entries: [...this.state.entries, e] });
  }
  private note(text: string, warn = false) {
    this.show({ kind: "note", text, warn });
  }

  /** «Ferma»: the loop ends after the tool in progress. */
  stop(): void {
    if (this.state.status !== "idle") this.set({ stopping: true });
  }

  /** «Nuova chat»: only when the chat is not working. */
  reset(): boolean {
    if (this.state.status !== "idle") return false;
    this.history = [];
    this.told.clear();
    this.caps.clear();
    this.set({ entries: [], stopping: false });
    return true;
  }

  /** What the model can do: whether it sees images (Claude: yes, unless its list says no). */
  private async capabilities(conn: Connection, provider: Provider): Promise<{ vision: boolean; tools: boolean | null }> {
    const key = `${provider} ${conn.base_url} ${conn.model}`;
    const known = this.caps.get(key);
    if (known) return known;
    const list = await this.deps.models(conn).catch(() => null);
    const m = list?.find((x) => x.id === conn.model);
    const caps = provider === "claude" ? { vision: m?.vision !== false, tools: true } : { vision: m?.vision === true, tools: m ? m.tools : null };
    // a list that could not be read is asked again next time
    if (list) this.caps.set(key, caps);
    return caps;
  }

  /** The user's message, and the loop until the model's final answer (or «Ferma», the limit, an error). */
  async send(input: string): Promise<void> {
    const text = input.trim();
    if (!text || this.state.status !== "idle") return;
    this.show({ kind: "user", text });
    if (!this.deps.gate.switchOn()) {
      this.note(t("p.chat.switch_off"), true);
      return;
    }
    this.set({ status: "model", stopping: false });
    try {
      const settings = await this.deps.settings();
      const provider = settings.provider;
      const conn = connectionOf(settings);
      this.set({ model: { provider, name: conn.model ?? "" } });
      const caps = await this.capabilities(conn, provider);
      const key = `${provider} ${conn.model}`;
      if (!caps.vision && !this.told.has(`vision ${key}`)) {
        this.told.add(`vision ${key}`);
        this.note(t("p.chat.no_vision", { model: conn.model ?? "" }));
      }
      if (caps.tools === false && !this.told.has(`tools ${key}`)) {
        this.told.add(`tools ${key}`);
        this.note(t("p.chat.no_tools", { model: conn.model ?? "" }), true);
      }
      // Ollama loads the model in memory at its first answer (rev 2171): said once per model
      if (provider === "ollama" && !this.told.has(`loading ${key}`)) {
        this.told.add(`loading ${key}`);
        this.note(t("p.chat.ollama_loading"));
      }
      const turn = { system: await systemPrompt(this.deps.readFile), tools: toolSpecs(caps.vision) };
      this.history.push({ role: "user", content: [{ type: "text", text }] });
      const log = settings.log && this.deps.appendLog ? this.deps.appendLog : null;
      await this.log(log, { message: text, provider, model: conn.model });
      await this.loop(conn, provider, turn, log);
    } finally {
      this.set({ status: "idle", stopping: false, tool: undefined });
    }
  }

  /** One line of the log (when it is on); a log that cannot be written does not stop the chat. */
  private async log(log: ChatDeps["appendLog"] | null, entry: Record<string, unknown>): Promise<void> {
    if (!log) return;
    await log(JSON.stringify({ time: new Date().toISOString(), ...entry })).catch((e) => console.warn("nova p: the chat log could not be written", e));
  }

  private async loop(conn: Connection, provider: Provider, turn: Omit<Turn, "messages">, log: ChatDeps["appendLog"] | null = null): Promise<void> {
    for (let round = 1; ; round++) {
      if (this.state.stopping) return this.note(t("p.chat.stopped"));
      if (round > MAX_ROUNDS) return this.note(t("p.chat.limit", { n: String(MAX_ROUNDS) }), true);
      this.set({ status: "model" });
      let a: Answer;
      try {
        a = await this.deps.turn(conn, { ...turn, messages: this.history });
      } catch (e) {
        return this.note(errorText(e, provider), true);
      }
      // «Ferma» while the model was answering: its answer is thrown away (it changed nothing)
      if (this.state.stopping) return this.note(t("p.chat.stopped"));
      this.history.push({ role: "assistant", text: a.text, calls: a.calls, raw: a.raw });
      // the answer as it came: the text, the calls as the model sent them, and whether a call is written in the text
      await this.log(log, { round, provider, model: a.model, stop: a.stop, text: a.text, calls: a.calls, call_in_text: !a.calls.length && callInText(a.text), raw: a.raw });
      if (a.text) this.show({ kind: "assistant", text: a.text });
      if (a.stop === "max_tokens") this.note(t("p.chat.max_tokens"), true);
      if (!a.calls.length) return;

      const results: ToolResult[] = [];
      for (const call of a.calls) {
        if (this.state.stopping) {
          results.push(notDone(call, NOT_DONE_STOPPED));
          continue;
        }
        const entry = toolEntry(call.name);
        const title = entry?.title ?? call.name;
        if (!call.args || typeof call.args !== "object" || Array.isArray(call.args)) {
          results.push(notDone(call, NOT_DONE_ARGS));
          this.show({ kind: "tool", id: call.id, name: call.name, title, ok: false, reason: "bad_argument" });
          continue;
        }
        this.set({ status: "tool", tool: title });
        const reply = await handleRequest({ id: this.nextId++, tool: call.name, args: call.args as Record<string, unknown> }, this.deps.gate);
        results.push(resultOf(call, reply));
        this.show({ kind: "tool", id: call.id, name: call.name, title, ok: reply.ok, ...(reply.ok ? {} : { reason: reply.reason }) });
      }
      this.history.push({ role: "tool", results });
      await this.log(log, { round, results: results.map((r) => ({ name: r.name, ok: r.ok, text: r.text })) });
    }
  }
}

const invoke = async <T>(cmd: string, args?: Record<string, unknown>): Promise<T> => (await import("@tauri-apps/api/core")).invoke<T>(cmd, args);

/** The desktop's side of the chat: the model's turns through nova_chat.rs, the files of ASSISTENTE. */
export function desktopChatDeps(o: { settings(): Promise<ChatSettings>; readFile(file: string): Promise<string | null>; appendLog?(line: string): Promise<void>; gate: Gate }): ChatDeps {
  return {
    settings: o.settings,
    readFile: o.readFile,
    appendLog: o.appendLog,
    gate: o.gate,
    turn: (connection, turn) => invoke<Answer>("nova_chat_turn", { connection, turn }),
    models: (connection) => invoke<ModelInfo[]>("nova_chat_models", { connection }),
  };
}
