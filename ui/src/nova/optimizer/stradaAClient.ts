// Module r: strada A in its own worker (stradaA.worker.ts), for the program: the design and the report come back
// when it is done; the worker is ended after each run (a second run starts a new one).

import type { StitchDocument } from "../../types";
import { authorLettersOf } from "./lettereAutoreFont";
import type { StradaAParams, StradaAProgress } from "./stradaA";
import type { NovaTechReport } from "../core/techReport";
import { t } from "./texts";
import { getLanguage } from "../core/i18n";
import { decimal } from "../core/numbers";
import { NET_KEYS, netChanges, type NetSide, type NetVerdict } from "./maiPeggio";
import { keepAbsent } from "../../lib/docCheck";

export interface StradaAReport {
  /** On the engine's plan, measured with b's metro: the design as it was and strada A's. */
  before: NetSide;
  after: NetSide;
  /** «Mai peggio di oggi» (rev 1970): which design stays, and why. */
  verdict: NetVerdict;
  /** The limit the pieces over the sewing were judged with (mm, the design's; absent: 1). */
  overMax?: number;
  /** Rev 2066 B: the limit of the pieces over another colour's fill (mm, the design's machine.sewThrough; absent: 3). */
  fillMax?: number;
  /** The net's own time (two plans, two measures, the sewing check; ms). */
  netMs: number;
  ms: number;
  engineCalls: number;
  corners: { used: string[]; banned: string[]; checks: number };
  outside: Record<string, { n: number; ms: number }>;
  threads: { thread: string; tot: Record<string, number>; timing: Record<string, number> }[];
  /** The technical report's object (rev 2018–2019): always made; 0 shows it in technical builds only. */
  tech: NovaTechReport;
}

/** The whole design on strada A, off the main thread, with the engine's rows and the candidates on the real plan.
 *  NOVAstitch (module 0, rev 1971): `signal` aborted (Stop in the progress window) ends the worker at once. */
export async function optimizeDesignAInWorker(
  doc: StitchDocument,
  params: StradaAParams = {},
  signal?: AbortSignal,
  onProgress?: (p: StradaAProgress) => void,
): Promise<{ doc: StitchDocument; report: StradaAReport }> {
  // rev 2597: the letters as their fonts' authors made them: read here, where the fonts are
  const authors = await authorLettersOf(doc);
  const w = new Worker(new URL("./stradaA.worker.ts", import.meta.url), { type: "module" });
  // rev 2209: the callbacks stay here (a function cannot go to the worker); the progress comes back as { progress }
  const { onProgress: given, roundsDone: _rounds, ...plain } = params;
  const progress = onProgress ?? given;
  return new Promise<{ doc: StitchDocument; report: StradaAReport }>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("stopped", "AbortError"));
    signal?.addEventListener("abort", () => reject(new DOMException("stopped", "AbortError")), { once: true });
    w.onmessage = (e: MessageEvent<{ ok: true; doc: StitchDocument; report: StradaAReport } | { ok: false; error: string } | { progress: StradaAProgress }>) => {
      const m = e.data;
      if ("progress" in m) {
        progress?.(m.progress);
        return;
      }
      // NOVAstitch (module m, B14): the fields absent in the file stay absent (lib/docCheck.ts keepAbsent)
      if (m.ok) resolve({ doc: keepAbsent(doc, m.doc), report: m.report });
      else reject(new Error(m.error));
    };
    w.onerror = (e) => reject(new Error(e.message || "strada A: the worker stopped"));
    // the names of the objects it makes (« · passage») in the user's language: the worker has its own i18n
    w.postMessage({ doc, params: plain, authors, lang: getLanguage() });
  }).finally(() => w.terminate());
}

/** The limit as the message writes it: «1», «0,5» (rev 1987, 1989: the design's thresholds.overMax). */
const limitText = (v = 1) => (Number.isInteger(v) ? String(v) : decimal(v, 1));

/** One measure before → after, as the message writes it (lengths in mm with one decimal). */
const changeText = (c: { key: keyof NetSide; before: number; after: number }, n: string, m: string) => {
  const len = NET_KEYS.find((k) => k.key === c.key)!.len;
  const f = (v: number) => (len ? decimal(v, 1) : String(v));
  return t(`r.net.${c.key}`, { before: f(c.before), after: f(c.after), n, m });
};

/**
 * The message after «Ottimizza disegno» (rev 1970): what it did, before → after for every measure that changes, in
 * the order of importance; when the design is left as it is, why first.
 */
export function stradaAText(r: StradaAReport): string {
  // the length over the limit only when the number of pieces stays (it says the same thing again otherwise)
  const all = netChanges(r.before, r.after);
  const n = limitText(r.overMax), m = limitText(r.fillMax ?? 3);
  const ch = all
    .filter((c) => (c.key !== "piecesLen" || !all.some((x) => x.key === "pieces")) && (c.key !== "fillPiecesLen" || !all.some((x) => x.key === "fillPieces")))
    .map((c) => changeText(c, n, m));
  const list = ch.join(" · ");
  const first = list ? list[0].toUpperCase() + list.slice(1) : "";
  const v = r.verdict;
  if (v.order) return t("r.net.order", { changes: list || t("r.net.none") });
  if (v.letters && !v.by) return t("r.net.letters", { changes: list || t("r.net.none") });
  if (v.keep === "after") return t("r.net.applied", { changes: first });
  if (v.why === "red") return t("r.net.kept.red", { names: v.reds.join(", "), changes: list || t("r.net.none") });
  if (v.why === "worse") return t("r.net.kept.worse", { what: t(`r.net.name.${v.by}`, { n, m }), changes: list });
  return t("r.net.kept.same");
}
