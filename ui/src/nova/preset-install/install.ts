// Module q: files of presets opened, dropped or double-clicked are installed
// (module 0's hook for files that are not designs); and the person's thread
// charts in the chart lists.

import { useStore } from "../../store";
import { setPresetCharts } from "../../lib/threads";
import { t } from "../core/i18n";
import { registerFileTaker, type TakenFile } from "../core/project";
import { myPresets, onMine } from "../preset-creator/mine";
import { basePresets, checkOptions, presetFolder } from "../preset-creator/store";
import { chartColours } from "../thread-charts/read";
import { isPresetBytes, planInstall } from "./plan";
import { askInstall, type Done } from "./Window";
import "./texts";

let ask: typeof askInstall = askInstall;
/** The tests answer in place of the window. */
export const setAsk = (fn: typeof askInstall | null): void => void (ask = fn ?? askInstall);

let last: Promise<unknown> = Promise.resolve();

/** Takes the files of presets, one window for all of them; gives back the others. A second lot waits for the first's answer. */
export async function takePresets<F extends TakenFile>(files: readonly F[]): Promise<F[]> {
  const mine = files.filter(isPresetBytes);
  if (mine.length) {
    const turn = last.then(() => offer(mine));
    last = turn.catch(() => {});
    await turn;
  }
  return files.filter((f) => !mine.includes(f));
}

async function offer(files: readonly TakenFile[]): Promise<void> {
  const say = useStore.getState().toast;
  let d: Done;
  try {
    const folder = await presetFolder();
    const has = { base: basePresets(), own: folder.entries().map((e) => e.preset) };
    const plan = planInstall(files, has, checkOptions());
    // nothing but damaged files: said as for a design
    if (!plan.rows.length) return say(plan.problems.join("\n"), "error");
    d = await ask(plan, has, folder);
  } catch (e) {
    return say((e as Error)?.message ?? String(e), "error");
  }
  if (!d) return;
  if (d.failed.length) say(t("q.i.failed", { what: d.failed.join(" · ") }), "error");
  if (d.installed.length) say(d.installed.length === 1 ? t("q.i.done.one", { name: d.installed[0].name }) : t("q.i.done", { n: d.installed.length }), "success");
}

const showCharts = () =>
  setPresetCharts(
    myPresets("threadChart").map((p) => ({ id: p.id, name: p.name, entries: chartColours(p) })),
    async (id) => {
      await (await presetFolder()).remove(id);
    },
  );

export function install(): () => void {
  showCharts();
  const offs = [registerFileTaker(takePresets), onMine(showCharts)];
  return () => offs.forEach((off) => off());
}
