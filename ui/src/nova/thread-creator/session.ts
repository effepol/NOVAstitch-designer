// Module q, Filati Creator: its work (preset-creator/session.ts) and its ways
// to begin. A chart's name is the brand its threads have in a design, so a
// copy starts without one: «… (copy)» would be a brand.

import { chartThreads } from "../thread-charts/read";
import { loadChart, loadChartIndex, myThreads, type ChartMeta } from "../../lib/threads";
import { paletteBrand } from "../../lib/threadTools";
import { rgbToHex } from "../../lib/colorMath";
import { engine } from "../../engine/client";
import { useStore } from "../../store";
import { BASE_ID } from "../base-presets/base";
import { t } from "../core/i18n";
import { openPanel } from "../core/openPanels";
import { createSession } from "../preset-creator/session";
import { copyOf, newId } from "../preset-files/identity";
import type { Data, Preset } from "../preset-files/types";
import { colour, newData } from "./model";
import "./texts";

export const THREAD_PANEL = "q.threads";
export const threadSession = createSession("threadChart");
export const openThreadCreator = (): void => openPanel(THREAD_PANEL);

const fresh = (data: Data, name = ""): Preset => ({ type: "threadChart", id: newId(), rev: 1, name, data });
const begin = (p: Preset): void => threadSession.leave(() => threadSession.start(p));

export const startNew = (): void => begin(fresh(newData()));

// ---- the charts of the program

/** The id the program's chart has in its file. */
export const includedId = (chart: string): string => `${BASE_ID}threads.${chart.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
let included: ChartMeta[] = [];
export const includedCharts = (): ChartMeta[] => included;
/** The program's charts by name and id, as base presets: their names are taken. Their colours are read only when one is copied. */
export const includedPresets = (): Preset[] => included.map((c) => ({ type: "threadChart", id: includedId(c.id), rev: 1, name: c.name, data: { brand: c.brand, included: true } }));
export async function readIncluded(): Promise<void> {
  included = (await loadChartIndex()).filter((c) => !c.download && c.source !== "mine" && c.source !== "custom");
}

/** A copy is the person's own; author and licence come along, and it keeps saying which chart of the program it comes from. */
export function copied(p: Preset): Preset {
  const c = copyOf(p, "");
  return p.origin?.startsWith(BASE_ID) ? { ...c, origin: p.origin } : c;
}
export const startCopy = (p: Preset): void => begin(copied(p));

export async function startCopyOfIncluded(chart: string): Promise<void> {
  try {
    const r = await fetch(`/palettes/${chart}.nsd`);
    const text = r.ok ? await r.text() : "";
    chartThreads(text); // says when it is not a chart
    startCopy((JSON.parse(text) as { presets: Preset[] }).presets.find((x) => x.type === "threadChart")!);
  } catch (e) {
    console.error("nova: thread chart", e);
    threadSession.say("error", t("q.t.copy.failed"));
  }
}
/** A palette (.gpl) the person installed. */
export async function startCopyOfPalette(c: ChartMeta): Promise<void> {
  const list = await loadChart(c.id);
  begin(fresh(newData(list.map((e) => colour(e.name, e.code, e.color)), c.name)));
}

// ---- from the threads one has

/** The brands of «My threads», with how many spools each. */
export function myBrands(): { brand: string; n: number }[] {
  const by = new Map<string, number>();
  for (const s of myThreads()) by.set(s.brand, (by.get(s.brand) ?? 0) + 1);
  return [...by].map(([brand, n]) => ({ brand, n })).sort((a, b) => a.brand.localeCompare(b.brand));
}
export const startFromMine = (brand: string): void => begin(fresh(newData(myThreads().filter((s) => s.brand === brand).map((s) => colour(s.name, s.code, s.color)), brand)));

export function startFromDesign(): void {
  const list = useStore.getState().doc.threads;
  if (!list.length) return threadSession.say("error", t("q.t.design.none"));
  const brands = new Set(list.map((x) => x.brand));
  begin(fresh(newData(list.map((x) => colour(x.name, x.code, x.color)), brands.size === 1 ? list[0].brand : "")));
}

/** A .gpl file: its name is the chart's. */
export async function readGpl(file: string, bytes: Uint8Array): Promise<Preset> {
  const pal = await engine.parsePalette(new TextDecoder().decode(bytes));
  if (!pal.entries.length) throw new Error(t("q.t.gpl.none", { name: file }));
  const name = paletteBrand(pal.name || file);
  return fresh(newData(pal.entries.map((e) => colour(e.name, e.code, rgbToHex(e.rgb))), name), name);
}
