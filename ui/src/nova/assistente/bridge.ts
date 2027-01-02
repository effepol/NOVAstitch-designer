// Module p: the window's side of the bridge (the human decision-maker, 05/12). Each request of `novastitch mcp`
// arrives here (window.ts hears it from the desktop app) and gets one reply:
//   1. the assistant is switched off            → refused, «switch_off»
//   2. first request since the start or since the switch was turned on: the program asks the user
//      «Un'app di chat vuole collegarsi: consenti?»; denied → refused («consent») until the next
//      start, or until the switch is turned off and on again
//   3. a tool this program does not have        → refused, «unknown_tool»
//   4. arguments that do not fit the tool's schema (strumenti.json) → refused, «bad_argument», with the field
//   5. the user is dragging something (nova/core/dragging.ts) → refused, «dragging»
//   6. the tool runs; a CommandError (nova/core/commands.ts) is refused with its code, field and reason.
// A refusal changed nothing. One request at a time (the desktop side sends them so).

import { t } from "../core/i18n";
import { finishFirst, stuck } from "../core/pendingWork";
import { checkArgs, withDefaults } from "./args";
import { toolEntry } from "./catalogue";
import "./texts";

export interface WindowRequest {
  id: number;
  tool: string;
  args?: Record<string, unknown>;
}

export type WindowReply = { ok: true; result: unknown } | { ok: false; code: string; field?: string; reason: string };

export type ToolFn = (args: Record<string, unknown>) => unknown;

/** What the bridge asks of the program (the real ones in window.ts; the tests give their own). */
export interface Gate {
  switchOn(): boolean;
  /** Asks the user once; true = allowed. */
  askConsent(): Promise<boolean>;
  dragging(): boolean;
  /** Phase 4: the program's own chat. The user writes in it, so no consent is asked, and the consent
   * of the external chat app (MCP) is neither asked nor changed. */
  inProgram?: boolean;
}

const tools = new Map<string, ToolFn>();

/** Where the request being answered comes from (rev 2038): the program's chat or the chat app (MCP). One request
 * at a time, so the tool that runs reads it here (optimize_order gives it to runCommandAsync). */
let source: "assistant" | "bridge" = "bridge";
export const requestSource = (): "assistant" | "bridge" => source;

/** A tool of the program side (named in strumenti.json with where: "program"); returns the function that removes it. */
export function registerTool(name: string, fn: ToolFn): () => void {
  const entry = toolEntry(name);
  if (!entry || entry.where !== "program") throw new Error(`Tool "${name}" is not a program tool of strumenti.json`);
  if (tools.has(name)) throw new Error(`Tool "${name}" is already registered`);
  tools.set(name, fn);
  return () => {
    if (tools.get(name) === fn) tools.delete(name);
  };
}

let consent: "ask" | "allowed" | "denied" = "ask";
let asking: Promise<boolean> | null = null;

/** The switch was turned off (or on): the next request asks again. */
export function resetConsent(): void {
  consent = "ask";
  asking = null;
}

export const consentState = () => consent;

const refuse = (code: string, reason: string, field?: string): WindowReply => ({ ok: false, code, reason, ...(field ? { field } : {}) });

export async function handleRequest(req: WindowRequest, gate: Gate): Promise<WindowReply> {
  if (!gate.switchOn()) return refuse("switch_off", t("p.refuse.switch_off"));
  if (!gate.inProgram && consent === "ask") {
    // two requests at once share the one question
    asking ??= gate.askConsent().catch(() => false);
    const allowed = await asking;
    if (consent === "ask") consent = allowed ? "allowed" : "denied";
  }
  if (!gate.inProgram && consent === "denied") return refuse("consent", t("p.refuse.consent"));
  const entry = toolEntry(req.tool);
  const fn = tools.get(req.tool);
  if (!entry || !fn) return refuse("unknown_tool", t("p.refuse.unknown_tool", { tool: req.tool }));
  const args = req.args ?? {};
  const check = checkArgs(entry.inputSchema, args);
  if (!check.ok) return refuse(check.code, check.reason, check.field);
  if (gate.dragging()) return refuse("dragging", t("p.refuse.dragging"));
  source = gate.inProgram ? "assistant" : "bridge";
  try {
    // NOVAstitch (module q, data, Architect, B69): before each tool the lettering being edited is finished; not for
    // program_status, which reads no design. One that can't be finished: the person was told once, trying again is no use
    if (req.tool !== "program_status" && (stuck() || !(await finishFirst()))) return refuse("not_ready", t(stuck() ? "p.refuse.not_ready" : "core.work.refused"));
    const result = await fn(withDefaults(entry.inputSchema, args));
    return { ok: true, result: result === undefined ? null : result };
  } catch (e) {
    const err = e as { code?: unknown; field?: unknown; message?: unknown };
    if (typeof err?.code === "string") {
      // a value out of the limits is not for the model to correct in silence (battery of 07/12): it asks
      const reason = String(err.message ?? "") + (err.code === "out_of_range" ? ` ${t("p.refuse.ask_user")}` : "");
      return refuse(err.code, reason, typeof err.field === "string" ? err.field : undefined);
    }
    return refuse("failed", t("p.refuse.failed", { message: String(err?.message ?? e) }));
  }
}
