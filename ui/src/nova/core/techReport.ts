// The technical report after «Optimise design» (module 0, Architect rev 2018–2019), technical builds only.
// r's worker always prepares one object (NovaTechReport, names agreed with r); r calls openTechReport in all the
// cases (applied, left as it is, red). In a technical build (`draft` with `windows_exe_only` in build.yml, VITE_NOVA_TECH=1) a
// «Technical report» window opens once r's message and «Apply anyway» are done, with «Copy»: the
// whole text to the clipboard. In a release openTechReport does nothing and the window's code is not in the
// build (__NOVA_TECH__ is false there, see vite.config.ts).
// 0 fills in what the worker cannot see: the processor's model and the real memory, from the app's main
// process (src-tauri nova_machine.rs), else the browser's; and the build's version and commit.

import type { NetSide, NetVerdict } from "../optimizer/maiPeggio";

declare const __NOVA_TECH__: boolean | undefined;
declare const __NOVA_BUILD__: { version: string; commit: string } | undefined;

/** A technical build: set by vite.config.ts; absent (the Node tests): false. */
export const TECH_BUILD: boolean = typeof __NOVA_TECH__ !== "undefined" && __NOVA_TECH__ === true;
/** The build's version and commit, injected by vite.config.ts. */
export const BUILD_INFO: { version: string; commit: string } =
  typeof __NOVA_BUILD__ !== "undefined" && __NOVA_BUILD__ ? __NOVA_BUILD__ : { version: "", commit: "" };

/** The single object from r's worker (names agreed with r and decided by the Architect, rev 2018–2019). */
export interface NovaTechReport {
  v: 1;
  machine: { cpu?: string; logicalCores: number; usedCores: number; memoryGB?: number; os: string };
  build: { version: string; commit: string };
  design: { name: string; objects: number; columns: number; threads: number; stitchesBefore: number; stitchesAfter: number };
  params: {
    rounds: number;
    tries: number;
    stall: number;
    candidates: number;
    sewThrough: number;
    trimOver: number;
    thresholds: { overMax: number; sightMax: number; touch: number; nodeTol: number };
  };
  timing: {
    graphMs: number;
    postmanMs: number;
    rounds: number;
    bestRound: number;
    candidatesMs: number;
    planMeasureMs: number;
    totalMs: number;
    engineCalls?: number;
    netMs?: number;
    outside?: Record<string, { n: number; ms: number }>;
    [more: string]: unknown;
  };
  before: NetSide & { yellows: number; reds: number };
  after: NetSide & { yellows: number; reds: number };
  verdict: NetVerdict & { winner: "stradaA" | "net" };
  /** r's fields beyond these: shown as they come. */
  [extra: string]: unknown;
}

/** What the app's main process reads (nova_machine_info); either may be missing. */
export interface MachineReal {
  cpu?: string | null;
  memoryGB?: number | null;
}
/** What the browser gives. */
export interface BrowserMachine {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  userAgent?: string;
}

/** The report with 0's part: the main process's processor and memory first, else what r sent, else the
 *  browser's; the build's version and commit always. */
export function completeReport(
  tech: NovaTechReport,
  real: MachineReal | null,
  browser: BrowserMachine,
  build: { version: string; commit: string } = BUILD_INFO,
): NovaTechReport {
  const m = tech.machine ?? ({} as NovaTechReport["machine"]);
  const machine: NovaTechReport["machine"] = {
    cpu: real?.cpu || m.cpu,
    ...m,
    logicalCores: m.logicalCores ?? browser.hardwareConcurrency,
    usedCores: m.usedCores ?? 1,
    memoryGB: real?.memoryGB ?? m.memoryGB ?? browser.deviceMemory,
    os: m.os || browser.userAgent || "",
  };
  machine.cpu = real?.cpu || m.cpu;
  return { ...tech, machine, build: { version: build.version || tech.build?.version || "", commit: build.commit || tech.build?.commit || "" } };
}

/** The order of the sections; r's extra fields follow, in the order they come. */
const ORDER = ["v", "build", "machine", "design", "params", "timing", "before", "after", "verdict"];

/** A value on one line: numbers as they come, short lists of plain values on one line. */
const plain = (v: unknown): string => (v === undefined ? "–" : v === null ? "null" : typeof v === "string" ? v : String(v));
const isPlain = (v: unknown) => v === null || typeof v !== "object";

/** The rows of one value: «a.b.c: value». */
function rows(prefix: string, v: unknown, out: string[]): void {
  if (Array.isArray(v) && v.every(isPlain) && v.length <= 20) out.push(`${prefix}: ${v.length ? v.map(plain).join(", ") : "–"}`);
  else if (Array.isArray(v)) v.forEach((x, i) => rows(`${prefix}.${i}`, x, out));
  else if (v && typeof v === "object") {
    const keys = Object.keys(v);
    if (!keys.length) out.push(`${prefix}: –`);
    for (const k of keys) rows(prefix ? `${prefix}.${k}` : k, (v as Record<string, unknown>)[k], out);
  } else out.push(`${prefix}: ${plain(v)}`);
}

/** The whole report as text (the window shows it; «Copy» puts it on the clipboard): a title, then one
 *  section per top-level field, its values as «a.b.c: value». */
export function techReportText(tech: NovaTechReport, title = "NOVAstitch Designer"): string {
  const keys = [...ORDER.filter((k) => k in tech), ...Object.keys(tech).filter((k) => !ORDER.includes(k))];
  const head = [title, tech.build?.version, tech.build?.commit ? `(${tech.build.commit})` : ""].filter(Boolean).join(" ");
  const out: string[] = [head];
  for (const k of keys) {
    const v = tech[k];
    if (isPlain(v) || Array.isArray(v)) {
      const r: string[] = [];
      rows(k, v, r);
      out.push("", ...r);
      continue;
    }
    const r: string[] = [];
    rows("", v, r);
    out.push("", `[${k}]`, ...r);
  }
  return out.join("\n") + "\n";
}

type Opener = (tech: NovaTechReport) => void | Promise<void>;
let opener: Opener | null = null;
/** Tests: receive the completed report instead of the window (null: the window again). */
export function setTechReportOpener(o: Opener | null): void {
  opener = o;
}

/** The processor and memory from the app's main process; null outside the app or if it cannot say. */
async function machineReal(): Promise<MachineReal | null> {
  if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return null;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    return await invoke<MachineReal>("nova_machine_info");
  } catch {
    return null;
  }
}

const browserMachine = (): BrowserMachine => {
  if (typeof navigator === "undefined") return {};
  const n = navigator as Navigator & { deviceMemory?: number };
  return { hardwareConcurrency: n.hardwareConcurrency, deviceMemory: n.deviceMemory, userAgent: n.userAgent };
};

/** r: after «Optimise design», in every case. Technical builds only: in a release nothing happens, and the
 *  window's code is left out of the build (the dynamic import below is unreachable when TECH_BUILD is false). */
export async function openTechReport(tech: NovaTechReport): Promise<void> {
  if (opener) return opener(completeReport(tech, await machineReal(), browserMachine()));
  if (!TECH_BUILD || typeof document === "undefined") return;
  const full = completeReport(tech, await machineReal(), browserMachine());
  const { showTechReport } = await import("./techReportWindow");
  await showTechReport(full);
}
