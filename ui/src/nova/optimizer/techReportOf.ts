// Module r: the technical report's object (Architect rev 2018–2019, names agreed with 0: core/techReport.ts), made by r's
// worker at the end of every «Ottimizza disegno», whatever the verdict. Only numbers strada A and the net already have:
// it changes nothing in the route or the design. 0 shows it in technical builds and fills in what a worker cannot see
// (the processor's model, the real memory, the build's version and commit).

import type { PlanData, StitchDocument } from "../../types";
import { FLAG } from "../../types";
import type { NovaTechReport } from "../core/techReport";
import type { DesignA, StradaAParams } from "./stradaA";
import { CANDIDATES_BASE, NODE_TOL, ROUNDS_BASE, STALL_BASE, TRIES_BASE } from "./stradaA";
import type { NetSide, NetVerdict } from "./maiPeggio";
import { machineOf } from "./doc";

/** The needle points of a plan (commands left out). */
const stitches = (p: PlanData): number => {
  let n = 0;
  for (let i = 0; i < p.flags.length; i++) if (!(p.flags[i] & FLAG.COMMANDS)) n++;
  return n;
};

/** What the worker knows of the machine (navigator; in Node, Node's). */
function machine(): NovaTechReport["machine"] {
  const n = (globalThis as { navigator?: { hardwareConcurrency?: number; deviceMemory?: number; userAgent?: string } }).navigator;
  return {
    logicalCores: n?.hardwareConcurrency ?? 0,
    // strada A runs on one worker
    usedCores: 1,
    ...(typeof n?.deviceMemory === "number" ? { memoryGB: n.deviceMemory } : {}),
    os: n?.userAgent ?? "",
  };
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * The report. Phases (Architect rev 2018, 0's names):
 * - graphMs: the map of every thread (nodes, moves, rail moves);
 * - postmanMs: the postman's rounds of every thread; rounds and bestRound of the thread with the most rounds;
 * - candidatesMs: the candidates checked on the engine (visits made, the engine's plan and b's metro, each);
 * - planMeasureMs: the real plan before and after and the metro of the net «mai peggio di oggi»;
 * - totalMs: strada A and the net.
 * Before and after: the net's measures, with the columns not sewn again after (red) and with one point lost (yellow).
 */
export function techReportOf(x: {
  doc: StitchDocument;
  params: StradaAParams;
  a: DesignA;
  planBefore: PlanData;
  planAfter: PlanData;
  before: NetSide;
  after: NetSide;
  verdict: NetVerdict;
  unsewn: { missing: boolean }[];
  overMax: number;
  netMs: number;
}): NovaTechReport {
  const { doc, params: p, a } = x;
  const m = machineOf(doc);
  const t = doc.nova?.optimizer?.thresholds as { sightMax?: number; touch?: number; nodeTol?: number } | undefined;
  const timing = (k: string) => a.threads.map((th) => th.timing[k] ?? 0);
  const busiest = a.threads.reduce<DesignA["threads"][number] | null>((b, th) => (!b || (th.timing.rounds ?? 0) > (b.timing.rounds ?? 0) ? th : b), null);
  const reds = x.unsewn.filter((u) => u.missing).length;
  const yellows = x.unsewn.length - reds;
  return {
    v: 1,
    machine: machine(),
    // 0 injects them at the build
    build: { version: "", commit: "" },
    design: {
      name: doc.name ?? "",
      objects: doc.objects.length,
      columns: doc.objects.filter((o) => o.stitch.type === "satin").length,
      threads: new Set(doc.objects.map((o) => o.thread)).size,
      stitchesBefore: stitches(x.planBefore),
      stitchesAfter: stitches(x.planAfter),
    },
    params: {
      rounds: p.rounds ?? ROUNDS_BASE,
      tries: p.tries ?? TRIES_BASE,
      stall: p.stall ?? STALL_BASE,
      candidates: p.candidates ?? CANDIDATES_BASE,
      sewThrough: m.sewThrough,
      trimOver: m.trimDistance,
      // overMax: the one the route and the net used; nodeTol: strada A's own when the design has none; sightMax and
      // touch are not used by strada A: the design's, else NaN («–» would hide that they are not set)
      thresholds: { overMax: x.overMax, sightMax: t?.sightMax ?? NaN, touch: t?.touch ?? NaN, nodeTol: t?.nodeTol ?? NODE_TOL },
    },
    timing: {
      graphMs: sum(timing("map")) + sum(timing("moves")),
      postmanMs: sum(timing("solve")),
      rounds: busiest?.timing.rounds ?? 0,
      bestRound: busiest?.timing.bestRound ?? 0,
      candidatesMs: a.outside.stretches.ms + a.outside.plan.ms + a.outside.measure.ms,
      planMeasureMs: x.netMs,
      totalMs: a.ms + x.netMs,
      engineCalls: a.engineCalls + 2,
      netMs: x.netMs,
      outside: a.outside,
      threads: a.threads.map((th) => ({ thread: th.thread, columns: th.columns, nodes: th.nodes, ...th.timing })),
    },
    before: { ...x.before, yellows: 0, reds: 0 },
    after: { ...x.after, yellows, reds },
    verdict: { ...x.verdict, winner: x.verdict.keep === "after" ? "stradaA" : "net" },
  };
}
