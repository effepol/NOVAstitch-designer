// Commands (contract, section 3, common rules): an undoable action of a module.
// A command is a pure function of the document; it runs only through
// runCommand, which calls store.commit once: one command = one undo step.

import { t } from "./i18n";
import { finishFirst, unfinished } from "./pendingWork";
import { useStore } from "../../store";
import type { StitchDocument } from "../../types";
import { emit } from "./events";
import { withRunning } from "./running";
import { changesHeld } from "./optimizedLock";
import { refuseReorder } from "./orderLocked";

export interface Command<P = unknown, R = unknown> {
  /** "<module>.<name>", e.g. "b.reorder". */
  id: string;
  label: { it: string; en: string };
  /** Applied by the program (fabric preset, Assisted rules): not a manual edit. */
  system?: boolean;
  /**
   * NOVAstitch (06/12): work that takes time (a font loading, letters laid out), done before the step,
   * on the design as it is then; what it gives is apply's third argument. Pure as apply is: no effect
   * on the design or the store. A command with prepare runs only through runCommandAsync.
   */
  prepare?(doc: StitchDocument, params: P, ctx?: CommandContext): Promise<unknown>;
  /** Pure: no effect outside the document it returns. */
  apply(doc: StitchDocument, params: P, prepared?: unknown): StitchDocument;
  /** NOVAstitch (module m, rev 2357): what runCommandAsync gives back, from the design before and after the step
   *  (e.g. the new objects' ids). It may tell the person (toasts), it changes no design. Without it runCommandAsync gives undefined. */
  result?(before: StitchDocument, after: StitchDocument, prepared: unknown): R;
}

/**
 * A request a command cannot do (module 0, 05/12): `code` for programs (the assistant's bridge, the
 * tests), `field` when one value is at fault, the message already in the current language. Thrown by
 * apply, it goes through runCommand and the design is not changed.
 */
/**
 * NOVAstitch (module 0, contract rev 2038): where a command run with runCommandAsync comes from. Without it
 * (no ctx) the command comes from the menu. With a source, prepare refuses with a CommandError (code
 * "cancelled" | "expired" | "not_optimized" | "running") instead of only showing a message.
 */
export type CommandSource = "assistant" | "bridge";
export interface CommandContext {
  source: CommandSource;
}

export class CommandError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = "CommandError";
  }
}

const commands = new Map<string, Command<never>>();

/** The command whose commit is running, if any (read by the manual-edit record and the bus). */
export { runningCommand } from "./running";

/** Register a command; returns a function that removes it. */
export function registerCommand<P, R = unknown>(cmd: Command<P, R>): () => void {
  if (!/^[a-z0-9]+\.[A-Za-z0-9_.-]+$/.test(cmd.id)) throw new Error(`Command id "${cmd.id}" is not "<module>.<name>"`);
  if (commands.has(cmd.id)) throw new Error(`Command "${cmd.id}" is already registered`);
  commands.set(cmd.id, cmd as unknown as Command<never>);
  return () => {
    if (commands.get(cmd.id) === (cmd as unknown)) commands.delete(cmd.id);
  };
}

export const getCommand = (id: string): Command<unknown> | undefined => commands.get(id) as Command<unknown> | undefined;

/** Run a registered command as one undo step. A command that changes nothing leaves no step. */
export function runCommand<P>(id: string, params: P): void {
  const cmd = commands.get(id) as Command<P> | undefined;
  if (!cmd) throw new Error(`Unknown command "${id}"`);
  if (cmd.prepare) throw new Error(`Command "${id}" prepares its work first: run it with runCommandAsync`);
  step(cmd, params, undefined);
}

/** NOVAstitch (module m, B137, 0 on #710): runCommand from a panel, a menu, a tool of the canvas — whoever has no
 *  one to tell: a refusal for what Ottimizza holds ends here, its notice already on its way; any other error goes on.
 *  True: run; false: refused that way (the caller says nothing more). */
export function runFromPanel<P>(id: string, params: P): boolean {
  try {
    runCommand(id, params);
    return true;
  } catch (e) {
    if (!(e instanceof CommandError && e.code === "optimized")) throw e;
    // false: refused, the notice says why (no other message, 0 on #710)
    return false;
  }
}

/** NOVAstitch (module q, data, Architect, B71): what is being written, finished; an error when it can't be, so whoever asked knows. */
export async function finishOrRefuse(): Promise<void> {
  if (!(await finishFirst())) throw new CommandError("not_ready", t("core.work.refused"));
}

/**
 * NOVAstitch (06/12): run a registered command whose work takes time. prepare runs first, on the design
 * as it is then; the step itself is one commit, as runCommand's, on the design as it is when prepare
 * ends (apply refuses with a CommandError if what it prepared no longer fits). Any command runs here.
 */
export async function runCommandAsync<P, R = unknown>(id: string, params: P, opts?: { source?: CommandSource }): Promise<R | undefined> {
  const cmd = commands.get(id) as Command<P, R> | undefined;
  if (!cmd) throw new Error(`Unknown command "${id}"`);
  // NOVAstitch (module q, data, Architect, B69): a lettering being edited is finished first
  if (unfinished()) await finishOrRefuse();
  // NOVAstitch (rev 2038): the caller's source reaches prepare; none = the menu (prepare gets no ctx)
  const ctx: CommandContext | undefined = opts?.source ? { source: opts.source } : undefined;
  const prepared = cmd.prepare ? await (ctx ? cmd.prepare(useStore.getState().doc, params, ctx) : cmd.prepare(useStore.getState().doc, params)) : undefined;
  // NOVAstitch (module m, rev 2357): the command's result, from the design before and after its step
  const before = useStore.getState().doc;
  step(cmd, params, prepared);
  return cmd.result?.(before, useStore.getState().doc, prepared);
}

function step<P, R>(cmd: Command<P, R>, params: P, prepared: unknown): void {
  const store = useStore.getState();
  const next = cmd.apply(store.doc, params, prepared);
  // NOVAstitch (module m, B137): what Ottimizza holds is not changed — the caller (menu, panel, Assisted mode, bridge)
  // gets «optimized», the user the Sequence's notice
  if (changesHeld(store.doc, next)) throw refuseReorder();
  if (next !== store.doc) withRunning({ id: cmd.id, system: !!cmd.system }, () => store.commit(() => next));
  emit("command.executed", { id: cmd.id, params });
}
