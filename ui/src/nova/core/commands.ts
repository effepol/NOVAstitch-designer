// Commands (contract, section 3, common rules): an undoable action of a module.
// A command is a pure function of the document; it runs only through
// runCommand, which calls store.commit once: one command = one undo step.

import { useStore } from "../../store";
import type { StitchDocument } from "../../types";
import { emit } from "./events";
import { withRunning } from "./running";

export interface Command<P = unknown> {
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
  prepare?(doc: StitchDocument, params: P): Promise<unknown>;
  /** Pure: no effect outside the document it returns. */
  apply(doc: StitchDocument, params: P, prepared?: unknown): StitchDocument;
}

/**
 * A request a command cannot do (module 0, 05/12): `code` for programs (the assistant's bridge, the
 * tests), `field` when one value is at fault, the message already in the current language. Thrown by
 * apply, it goes through runCommand and the design is not changed.
 */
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
export function registerCommand<P>(cmd: Command<P>): () => void {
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

/**
 * NOVAstitch (06/12): run a registered command whose work takes time. prepare runs first, on the design
 * as it is then; the step itself is one commit, as runCommand's, on the design as it is when prepare
 * ends (apply refuses with a CommandError if what it prepared no longer fits). Any command runs here.
 */
export async function runCommandAsync<P>(id: string, params: P): Promise<void> {
  const cmd = commands.get(id) as Command<P> | undefined;
  if (!cmd) throw new Error(`Unknown command "${id}"`);
  const prepared = cmd.prepare ? await cmd.prepare(useStore.getState().doc, params) : undefined;
  step(cmd, params, prepared);
}

function step<P>(cmd: Command<P>, params: P, prepared: unknown): void {
  const store = useStore.getState();
  const next = cmd.apply(store.doc, params, prepared);
  if (next !== store.doc) withRunning({ id: cmd.id, system: !!cmd.system }, () => store.commit(() => next));
  emit("command.executed", { id: cmd.id, params });
}
