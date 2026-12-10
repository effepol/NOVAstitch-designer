// Contract rev 2038 (modules 0, r, p): where a command comes from.
// c.1 runCommandAsync(id, params) from the menu: prepare gets no ctx;
// c.2 runCommandAsync(id, params, { source }) from the Assistant or the bridge: prepare gets { source };
// c.3 a CommandError thrown by prepare reaches the caller with its code, and the design is not changed (no Undo step).

import { check, done } from "./testkit";
import { useStore } from "../../store";
import { CommandError, registerCommand, runCommandAsync, type CommandContext } from "./commands";

void (async () => {
  const seen: (CommandContext | undefined)[] = [];
  registerCommand<{ refuse?: string }>({
    id: "test.ctx",
    label: { it: "Prova", en: "Test" },
    prepare: async (_doc, p, ctx) => {
      seen.push(ctx);
      if (p.refuse && ctx) throw new CommandError(p.refuse, "refused");
      return null;
    },
    apply: (doc) => ({ ...doc, name: `${doc.name}+` }),
  });
  await runCommandAsync("test.ctx", {});
  check(seen.length === 1 && seen[0] === undefined, "c.1 from the menu: prepare gets no ctx");
  await runCommandAsync("test.ctx", {}, { source: "assistant" });
  await runCommandAsync("test.ctx", {}, { source: "bridge" });
  check(seen[1]?.source === "assistant" && seen[2]?.source === "bridge", "c.2 the Assistant and the bridge: prepare gets { source }");
  const doc = useStore.getState().doc;
  const past = useStore.getState().past.length;
  let code = "";
  try {
    await runCommandAsync("test.ctx", { refuse: "expired" }, { source: "bridge" });
  } catch (e) {
    code = e instanceof CommandError ? e.code : "other";
  }
  check(code === "expired" && useStore.getState().doc === doc && useStore.getState().past.length === past, `c.3 the CommandError reaches the caller (${code}), nothing changed`);
  done("commands ctx");
})();
