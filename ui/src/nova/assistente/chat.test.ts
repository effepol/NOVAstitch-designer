// Module p, phase 4, block 2: the loop of the program's chat, with a fake model (a script of answers) and
// the program's real tools. 1 a message, a tool, the final answer: one Undo step, the result back to the
// model; 2 a refusal goes back to the model in words, nothing changed; 3 «Ferma» while the model answers
// (its answer thrown away) and between two tools (the second not done, and the model told so); 4 at most
// 30 rounds; 5 the switch off: nothing sent; no consent asked, the external app's consent untouched;
// 6 the instructions (the two files, a missing one said), the tools (look_at_design only to a model that
// sees images); 7 errors in words; 8 «Nuova chat»; Undo all the way: the design as it was;
// 9 (15/12) the rules for the models in the program's chat and in `novastitch mcp` (rev 2172–2173); the line for
// Ollama's first answer (rev 2171), once per model, not for Claude; the log for the trials: off, nothing; on, every
// answer as it came, and a call written in the text instead of made (the Qwen case) marked.

import { check, done } from "../core/testkit";
import { emptyDoc, useStore } from "../../store";
import type { StitchDocument } from "../../types";
import { installFilumCommands } from "../core/filumCommands";
import { setLanguage } from "../core/i18n";
import { consentState, handleRequest, type Gate } from "./bridge";
import { installTools } from "./install";
import { DEFAULT_CHAT, type ChatSettings, type Connection, type ModelInfo } from "./chatConnections";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Chat, CHAT_INSTRUCTIONS, MODEL_RULES, callInText, LOOK_TOOL, MAX_ROUNDS, resultOf, systemPrompt, toolSpecs, type Answer, type ChatDeps, type Turn } from "./chat";

const end = (text: string): Answer => ({ text, calls: [], stop: "end", model: "fake", raw: [{ type: "text", text }] });
const ask = (text: string, ...calls: [string, Record<string, unknown> | unknown][]): Answer => ({
  text,
  calls: calls.map(([name, args], i) => ({ id: `c${i}-${Math.random().toString(36).slice(2, 7)}`, name, args })),
  stop: "tools",
  model: "fake",
  raw: { calls },
});

async function main() {
  setLanguage("it");
  installFilumCommands();
  installTools();
  const S = () => useStore.getState();
  const d0 = { ...emptyDoc(), threads: [{ id: "t1", name: "Rosso", color: "#cc0000", brand: "", code: "" }] } as StitchDocument;
  S().setDoc(d0, { history: false });
  S().set({ past: [], future: [], selection: [] });
  const first = JSON.stringify(S().doc);

  let on = true;
  let asked = 0;
  const gate: Gate = { switchOn: () => on, askConsent: async () => (asked++, true), dragging: () => false, inProgram: true };
  let settings: ChatSettings = { ...DEFAULT_CHAT };
  let script: ((turn: Turn) => Answer | Promise<Answer>)[] = [];
  const turns: { conn: Connection; turn: Turn }[] = [];
  let models: ModelInfo[] = [{ id: "claude-opus-5-5", name: "Claude Opus 5.5", vision: true, tools: true }];
  const files: Record<string, string> = { "ASSISTENTE/manuale-modelli.md": "# Manuale\nUsa i millimetri." };
  const deps: ChatDeps = {
    settings: async () => settings,
    async turn(conn, turn) {
      // a copy: the chat goes on adding to its history
      turns.push({ conn, turn: JSON.parse(JSON.stringify(turn)) });
      const next = script.shift();
      if (!next) throw new Error("the fake model has no more answers");
      return next(turn);
    },
    models: async () => models,
    readFile: async (f) => files[f] ?? null,
    gate,
  };
  const chat = new Chat(deps);

  // 1 a message, a tool, the final answer
  script = [() => ask("Aggiungo un quadrato.", ["add_shape", { kind: "rect", center: [50, 50], w: 20, h: 20, stitch: "fill" }]), () => end("Fatto: un quadrato di 20 mm.")];
  await chat.send("  Fammi un quadrato di 2 cm  ");
  check(S().doc.objects.length === 1 && S().past.length === 1, "1 the model's tool done: one object, one Undo step");
  check(turns.length === 2 && turns[0].turn.messages.length === 1 && turns[0].turn.messages[0].role === "user", "  two turns: the message, then the tool's result");
  const back = turns[1].turn.messages;
  check(back.length === 3 && back[1].role === "assistant" && back[2].role === "tool", "  the second turn: message, the model's answer, the tool's result");
  const res = back[2].role === "tool" ? back[2].results[0] : null;
  check(!!res && res.ok && res.name === "add_shape" && JSON.parse(res.text).id === S().doc.objects[0].id, "  the tool's result (the new object) back to the model");
  check(back[1].role === "assistant" && JSON.stringify(back[1].raw).includes("add_shape"), "  the model's own message sent back as it was (raw)");
  const kinds = chat.state.entries.map((e) => e.kind).join(",");
  check(kinds === "user,assistant,tool,assistant", `  shown: the message, the model's words, the tool, the answer (${kinds})`);
  const tool = chat.state.entries[2];
  check(tool.kind === "tool" && tool.ok && tool.title === "Aggiungi forma" && chat.state.entries[0].kind === "user" && chat.state.entries[0].text === "Fammi un quadrato di 2 cm", "  the tool by its title; the message trimmed");
  check(chat.state.status === "idle" && turns[0].conn.provider === "claude" && turns[0].conn.model === "claude-opus-5-5", "  idle again; Claude, the recommended model");
  check(asked === 0 && consentState() === "ask", "  no consent asked, the external app's consent untouched");

  // 2 a refusal: back to the model in words, nothing changed
  const id = S().doc.objects[0].id;
  S().setDoc({ ...S().doc, objects: S().doc.objects.map((o) => ({ ...o, locked: true })) }, { history: false });
  const locked = JSON.stringify(S().doc);
  script = [() => ask("", ["delete_objects", { ids: [id] }]), () => end("È bloccato: sbloccalo e riprova.")];
  await chat.send("Cancellalo");
  const refusal = turns.at(-1)!.turn.messages.at(-1)!;
  check(refusal.role === "tool" && !refusal.results[0].ok && /^Rifiutato \/ Refused \[locked/.test(refusal.results[0].text) && refusal.results[0].text.includes("Niente è stato cambiato"), "2 a locked object: refused, the model told why");
  check(JSON.stringify(S().doc) === locked && S().past.length === 1, "  nothing changed, no step");
  const shown = chat.state.entries.filter((e) => e.kind === "tool").at(-1)!;
  check(shown.kind === "tool" && !shown.ok && !!shown.reason, "  shown as refused, with the reason");
  S().setDoc({ ...S().doc, objects: S().doc.objects.map((o) => ({ ...o, locked: false })) }, { history: false });

  // 3 «Ferma» while the model answers: its answer is thrown away
  const before = JSON.stringify(S().doc);
  let n = turns.length;
  script = [
    async () => {
      chat.stop();
      return ask("", ["add_shape", { kind: "ellipse", center: [80, 80], w: 10, h: 10, stitch: "fill" }]);
    },
  ];
  await chat.send("Aggiungi un cerchio");
  check(JSON.stringify(S().doc) === before && chat.history.at(-1)!.role === "user" && turns.length === n + 1, "3 Ferma while the model answers: its tool not done, its answer not kept");
  check(chat.state.entries.at(-1)!.kind === "note" && (chat.state.entries.at(-1) as { text: string }).text === "Fermato." && !chat.state.stopping, "  «Fermato.»");
  // between two tools: the first done, the second not, and the model told so in the next turn
  script = [
    () => ({ ...ask("", ["select_objects", { ids: [id] }], ["delete_objects", { ids: [id] }]) }),
    () => end("Va bene."),
  ];
  const sub = useStore.subscribe(() => {
    if (S().selection.length === 1) chat.stop();
  });
  n = turns.length;
  await chat.send("Seleziona e cancella");
  sub();
  const lastTool = chat.history.at(-1)!;
  check(S().doc.objects.length === 1 && lastTool.role === "tool" && lastTool.results[0].ok && !lastTool.results[1].ok && lastTool.results[1].text.includes("Ferma"), "  Ferma during a tool: it ends, the next not done (told as not done)");
  check(turns.length === n + 1, "  no further turn after «Ferma»");
  // the next message goes on from there: the not-done result is in the history
  script = [() => end("Ok.")];
  await chat.send("Lascia stare");
  const msgs = turns.at(-1)!.turn.messages;
  check(msgs.at(-2)!.role === "tool" && msgs.at(-1)!.role === "user", "  the next message: after the results, the history stays valid");

  // 4 at most 30 rounds
  script = Array.from({ length: MAX_ROUNDS + 5 }, () => () => ask("", ["select_objects", { ids: [id] }]));
  n = turns.length;
  await chat.send("Continua all'infinito");
  check(turns.length === n + MAX_ROUNDS, `4 at most ${MAX_ROUNDS} rounds per message`);
  const limit = chat.state.entries.at(-1)!;
  check(limit.kind === "note" && limit.warn && limit.text.includes("30 giri") && chat.history.at(-1)!.role === "tool", "  said, the history ends with the last results");
  check(S().past.length === 1, "  selecting is not a change: no step");

  // 5 the switch off: nothing sent
  on = false;
  n = turns.length;
  const h = chat.history.length;
  await chat.send("Ci sei?");
  check(turns.length === n && chat.history.length === h, "5 the switch off: nothing sent to the model");
  check(chat.state.entries.at(-1)!.kind === "note" && (chat.state.entries.at(-1) as { text: string }).text.includes("Preferenze ▸ Assistito"), "  the chat says how to switch it on");
  on = true;
  // the external app still asks (its gate has no inProgram)
  const external: Gate = { switchOn: () => true, askConsent: async () => (asked++, false), dragging: () => false };
  const r = await handleRequest({ id: 999, tool: "read_design", args: {} }, external);
  check(asked === 1 && !r.ok && r.code === "consent", "  the external app is still asked, and refused when the user says no");

  // 6 the instructions and the tools
  const sys = await systemPrompt(deps.readFile);
  check(sys.startsWith(CHAT_INSTRUCTIONS) && sys.includes("=== manuale-modelli.md ===\n# Manuale\nUsa i millimetri."), "6 the instructions: the rules, then the manual as it is");
  check(sys.includes("=== regole-digitalizzatore.md ===\n(regole-digitalizzatore.md is not in the ASSISTENTE folder"), "  a missing file: said to the model");
  check(turns[0].turn.system === sys, "  the same instructions sent with the turn");
  const all = toolSpecs(true);
  check(all.some((x) => x.name === LOOK_TOOL) && !all.some((x) => x.name === "read_instructions") && all.every((x) => x.input_schema && x.description), "  the program's tools (not read_instructions: the files are already there)");
  check(!toolSpecs(false).some((x) => x.name === LOOK_TOOL) && toolSpecs(false).length === all.length - 1, "  without images: no look_at_design");
  check(turns[0].turn.tools.some((x) => x.name === LOOK_TOOL), "  Claude: look_at_design offered");
  settings = { ...DEFAULT_CHAT, provider: "ollama", ollama: { url: "http://localhost:11434", model: "llama3.2:3b" } };
  models = [{ id: "llama3.2:3b", name: "llama3.2:3b", vision: false, tools: true }];
  script = [() => end("Ciao."), () => end("Ciao.")];
  await chat.send("Ciao");
  check(!turns.at(-1)!.turn.tools.some((x) => x.name === LOOK_TOOL) && turns.at(-1)!.conn.provider === "ollama", "  Ollama without images: look_at_design not offered");
  check(chat.state.entries.some((e) => e.kind === "note" && e.text.includes("llama3.2:3b non vede le immagini")), "  and the chat says so");
  await chat.send("Ancora");
  check(chat.state.entries.filter((e) => e.kind === "note" && e.text.includes("non vede le immagini")).length === 1, "  once, not at every message");
  const img = resultOf({ id: "x", name: LOOK_TOOL, args: {} }, { ok: true, result: { width: 10, image: { mime_type: "image/png", data: "iVBOR" } } });
  check(img.ok && img.image?.data === "iVBOR" && JSON.parse(img.text).width === 10 && !img.text.includes("iVBOR"), "  a picture: apart from the text (an image for the model)");

  // 7 errors in words
  script = [
    () => {
      throw { code: "unreachable", detail: "Connection refused" };
    },
  ];
  await chat.send("Sei acceso?");
  const err = chat.state.entries.at(-1)!;
  check(err.kind === "note" && err.warn && err.text === "Ollama non risponde a questo indirizzo: è acceso? (Connection refused)" && chat.state.status === "idle", "7 Ollama off: said in words, the chat ready again");
  settings = { ...DEFAULT_CHAT };
  script = [() => ({ ...end("Ecco una risposta lun"), stop: "max_tokens" as const })];
  await chat.send("Raccontami tutto");
  check(chat.state.entries.at(-1)!.kind === "note" && (chat.state.entries.at(-1) as { text: string }).text.includes("tagliata"), "  an answer cut: said");
  script = [() => ask("", ["add_shape", "non un oggetto"]), () => end("Scusa.")];
  await chat.send("Prova strana");
  const bad = chat.history.at(-2)!;
  check(bad.role === "tool" && !bad.results[0].ok && bad.results[0].text.includes("bad_argument"), "  arguments that are no object: refused to the model");

  // 8 «Nuova chat», Undo
  check(chat.reset() && chat.history.length === 0 && chat.state.entries.length === 0, "8 Nuova chat: empty");
  await handleRequest({ id: 1000, tool: "undo", args: {} }, gate);
  check(JSON.stringify(S().doc) === first && S().past.length === 0, "  Undo all the way: the design as it was");
  // 9 the rules
  check(CHAT_INSTRUCTIONS.includes(MODEL_RULES) && (await systemPrompt(deps.readFile)).includes("no emoji"), "9 the rules in the program's chat: no emoji, no apologies, no flattery, ask on a value that looks wrong");
  const mcp = readFileSync(path.resolve(process.cwd(), "../crates/cli/src/mcp.rs"), "utf8");
  check(mcp.includes(MODEL_RULES), "  the same rules in novastitch mcp's instructions");
  // the line for Ollama
  const notes = (c: Chat) => c.state.entries.filter((e) => e.kind === "note" && e.text.includes("un paio di minuti")).length;
  const fresh = new Chat(deps);
  settings = { ...DEFAULT_CHAT };
  script = [() => end("Ciao.")];
  await fresh.send("Ciao");
  check(notes(fresh) === 0, "  Claude: no line about loading");
  settings = { ...DEFAULT_CHAT, provider: "ollama", ollama: { url: "http://localhost:11434", model: "qwen2.5:7b" } };
  models = [{ id: "qwen2.5:7b", name: "qwen2.5:7b", vision: false, tools: true }];
  script = [() => end("Ciao."), () => end("Ancora.")];
  await fresh.send("Ciao");
  const line = fresh.state.entries.find((e) => e.kind === "note" && e.text.includes("un paio di minuti"));
  check(notes(fresh) === 1 && line?.kind === "note" && line.text === "Con Ollama la prima risposta può metterci fino a un paio di minuti: Ollama carica il modello in memoria.", "  Ollama: the line before the first answer");
  await fresh.send("Ancora");
  check(notes(fresh) === 1, "  once per model, not at every message");
  // the log
  const lines: string[] = [];
  const logged = new Chat({ ...deps, appendLog: async (l) => void lines.push(l) });
  script = [() => end("Ciao.")];
  await logged.send("Ciao");
  check(lines.length === 0, "  the log off: nothing written");
  settings = { ...settings, log: true };
  const written = '<tool_call>{"name": "add_shape", "arguments": {"kind": "rect", "w": 20, "h": 10}}</tool_call> Ecco il suo rettangolo.';
  script = [() => ({ ...end(written), raw: { role: "assistant", content: written } })];
  await logged.send("Fammi un rettangolo");
  const rows = lines.map((l) => JSON.parse(l));
  check(rows.length === 2 && rows[0].message === "Fammi un rettangolo" && rows[0].provider === "ollama" && typeof rows[0].time === "string", `  the log on: the message (${lines[0]})`);
  check(rows[1].text === written && rows[1].calls.length === 0 && rows[1].call_in_text === true && rows[1].raw.content === written, "  the answer as it came, the call written in the text marked");
  lines.length = 0;
  script = [() => ask("Lo aggiungo.", ["add_shape", { kind: "rect", center: [50, 50], w: 20, h: 10, stitch: "fill" }]), () => end("Fatto.")];
  await logged.send("Fammi un rettangolo");
  const rows2 = lines.map((l) => JSON.parse(l));
  check(rows2.length === 4 && rows2[1].calls[0].name === "add_shape" && rows2[1].call_in_text === false && rows2[2].results[0].name === "add_shape" && rows2[2].results[0].ok === true, "  a real call: the call, then its result");
  check(callInText('{"name": "set_order", "arguments": {}}') && !callInText('Il "name" è "Rosso"') && !callInText("Fatto: un rettangolo di 20 mm."), "  a call in the text: a tool's name in JSON, or <tool_call>; ordinary words are not");
  done("assistente/chat");
}
void main();
