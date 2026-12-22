// Comando «importa SVG» per l'Assistito (rev 2357): m.file.importSvg, asynchronous.
//   ic.1 runCommandAsync returns the command's result (Command.result): the new objects' ids; a command without
//        result returns undefined (contract: callers that ignore the value do not change);
//   ic.2 it opens the program's window with the SVG filter only (the picker, no path argument: a path in the
//        params is ignored), imports as File ▸ Importa: tracciatiOf (not-digitized elements become tracciati);
//   ic.3 one Undo step; Undo takes the import away;
//   ic.4 the same SVG from File ▸ Importa and from the command gives the same design (new ids aside);
//   ic.5 cancelled: with a source (the Assistant, the bridge) a CommandError "cancelled", nothing changed, no step;
//        from the menu (no source) no error, nothing changed, no step (rev 2038).

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { importSvg, initSync } from "../../wasm/pkg/filum_wasm";
import { engine } from "../../engine/client";
import { useStore, emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { CommandError, registerCommand, runCommandAsync } from "../core/commands";
import { openDroppedFile } from "../../lib/actions";
import { registerImportSvgCommand, setSvgPicker } from "./importaSvg";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
(engine as unknown as { importSvg: (t: string) => Promise<unknown> }).importSvg = async (text: string) => JSON.parse(importSvg(text));

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkstitch="http://inkstitch.org/namespace" width="100mm" height="100mm" viewBox="0 0 100 100">
  <rect id="quadro" inkstitch:fill_method="tatami_fill" x="10" y="10" width="30" height="20" fill="#ff0000"/>
  <path id="foglia" d="M 20 50 C 35 25 65 25 80 50 C 65 75 35 75 20 50 Z" fill="#2e8b57"/>
  <path id="linea" d="M 10 80 L 80 80" fill="none" stroke="#0000ff" stroke-width="0.5"/>
</svg>`;
const bytes = new TextEncoder().encode(SVG);

async function main() {
  registerImportSvgCommand();
  const asked: unknown[][] = [];
  let answer: { name: string; path: string | null; bytes: Uint8Array } | null = { name: "prova.svg", path: null, bytes };
  setSvgPicker(async (filters) => {
    asked.push(filters);
    return answer;
  });
  const reset = () => useStore.setState({ doc: emptyDoc(), past: [], future: [], selection: [] } as never);

  // ic.1
  registerCommand({ id: "test.noResult", label: { it: "Prova", en: "Test" }, prepare: async () => null, apply: (d) => ({ ...d, name: `${d.name}+` }) });
  check((await runCommandAsync("test.noResult", {})) === undefined, "ic.1 a command without result: undefined");
  reset();
  const before = useStore.getState().doc;
  const ids = await runCommandAsync<{ path?: string }, string[] | "cancelled">("m.file.importSvg", { path: "/etc/altro.svg" } as never, { source: "assistant" });
  const after = useStore.getState().doc;
  check(Array.isArray(ids) && ids.length === 3 && ids.every((id) => after.objects.some((o) => o.id === id)) && !ids.some((id) => before.objects.some((o) => o.id === id)), `ic.1 the result: the new objects' ids (${JSON.stringify(ids)})`);

  // ic.2
  check(asked.length === 1 && JSON.stringify((asked[0] as { extensions: string[] }[]).map((f) => f.extensions)) === JSON.stringify([["svg"]]), `ic.2 the window with the SVG filter only, the path in the params ignored (${JSON.stringify(asked[0])})`);
  const kinds = after.objects.map((o) => `${o.name}:${o.stitch.type}`).join(" ");
  check(/quadro:fill/.test(kinds) && /foglia:none/.test(kinds) && /linea:none/.test(kinds), `ic.2 as File ▸ Importa, through tracciatiOf (${kinds})`);

  // ic.3
  check(useStore.getState().past.length === 1, `ic.3 one Undo step (${useStore.getState().past.length})`);
  useStore.getState().undo();
  check(useStore.getState().doc.objects.length === before.objects.length, "ic.3 Undo takes the import away");

  // ic.4
  reset();
  await openDroppedFile(new File([bytes], "prova.svg"));
  const viaMenu = useStore.getState().doc;
  reset();
  await runCommandAsync("m.file.importSvg", {}, { source: "assistant" });
  const viaCmd = useStore.getState().doc;
  const norm = (d: StitchDocument) => {
    const idOf = new Map<string, string>();
    d.objects.forEach((o, i) => idOf.set(o.id, `o${i}`));
    return JSON.stringify({ ...d, objects: d.objects.map((o: DesignObject) => ({ ...o, id: idOf.get(o.id) })) });
  };
  check(viaMenu.objects.length === 3 && norm(viaMenu) === norm(viaCmd), "ic.4 File ▸ Importa and the command: the same design (new ids aside)");

  // ic.5
  answer = null;
  reset();
  const doc0 = useStore.getState().doc;
  let code = "";
  try {
    await runCommandAsync("m.file.importSvg", {}, { source: "assistant" });
  } catch (e) {
    code = e instanceof CommandError ? e.code : `other ${e}`;
  }
  check(code === "cancelled" && useStore.getState().doc === doc0 && useStore.getState().past.length === 0, `ic.5 cancelled from the Assistant: CommandError "cancelled", nothing changed (${code})`);
  let thrown = false;
  let res: unknown = "x";
  try {
    res = await runCommandAsync("m.file.importSvg", {});
  } catch {
    thrown = true;
  }
  check(!thrown && res === "cancelled" && useStore.getState().doc === doc0 && useStore.getState().past.length === 0, `ic.5 cancelled from the menu: no error, nothing changed, «cancelled» (${String(res)})`);

  // ic.7 (0's review): File ▸ Importa merging into a design merges into the design as it is at the commit, not as it
  // was before the awaits (reading in the engine, the minimum jump's question): what changed meanwhile stays
  reset();
  await openDroppedFile(new File([bytes], "prova.svg"));
  const eng = engine as unknown as { importSvg: (t: string) => Promise<unknown> };
  const read = eng.importSvg;
  eng.importSvg = async (text: string) => {
    const s = useStore.getState();
    s.commit((d) => ({ ...d, objects: [...d.objects, { ...d.objects[0], id: "intruso", name: "intruso" }] }));
    return read(text);
  };
  await openDroppedFile(new File([bytes], "prova.svg"));
  eng.importSvg = read;
  const merged = useStore.getState().doc;
  check(merged.objects.some((o) => o.id === "intruso") && merged.objects.length === 7, `ic.7 merged into the design as it is at the commit: what changed meanwhile stays (${merged.objects.length} objects)`);

  // ic.8 (the decisore, 22/12): the reading's warnings shown as from File ▸ Importa
  const eng8 = engine as unknown as { importSvg: (t: string) => Promise<{ warnings: string[] }> };
  const read8 = eng8.importSvg;
  eng8.importSvg = async (text: string) => {
    const r = await read8(text);
    return { ...r, warnings: [...(r.warnings ?? []), "Avviso di prova"] };
  };
  const shown = () => useStore.getState().toasts.filter((x) => x.text === "Avviso di prova").map((x) => x.kind);
  reset();
  useStore.setState({ toasts: [] } as never);
  answer = { name: "prova.svg", path: null, bytes };
  await openDroppedFile(new File([bytes], "prova.svg"));
  const viaMenuToasts = shown();
  useStore.setState({ toasts: [] } as never);
  reset();
  await runCommandAsync("m.file.importSvg", {}, { source: "assistant" });
  const viaCmdToasts = shown();
  eng8.importSvg = read8;
  check(viaMenuToasts.length === 1 && JSON.stringify(viaCmdToasts) === JSON.stringify(viaMenuToasts), `ic.8 the reading's warnings shown as from File ▸ Importa (${JSON.stringify(viaMenuToasts)} ${JSON.stringify(viaCmdToasts)})`);

  // the program's window: actions.ts and importaSvg.ts import each other (through the modules' install), so
  // lib/actions is read only when the command runs: a value read while modules load is not there yet
  const src = readFileSync(path.resolve(process.cwd(), "src/nova/satin-tools/importaSvg.ts"), "utf8").replace(/\/\/.*$/gm, "");
  check(!/^(?:let|const|var)\s[^\n]*=\s*(?:pickFileForImport|readSvgImport|mergeImported)\b/m.test(src), "ic.6 lib/actions is not read while modules load (the window opens)");
  done("comando importa SVG");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
