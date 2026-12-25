// Module m (B27–B29, decision rev 2434 and after): the brother's route depends on the design only, not on how fast the
// computer is. With a slow clock (a fake one: a minute goes by at every reading) the brother and module r's groupRoute
// give the same route, point by point, with the same engine calls, as with the real clock:
//   st.1 the brother (fratello.ts, brotherDoc): no time ceiling, the route is taken however long it took (it was
//        thrown away beyond 1 s, 8 s on more than 10 columns: the tribals sewn as today on a loaded computer);
//   st.2 groupRoute (optimizer/gruppo.ts): a big group's maps all tried, not the second skipped when the time for big
//        groups (8 s) looked short (05-tribale-destra with a short search: its second map changes the route).
// The limits are the fixed counts: rounds, tries, candidates, visits a column, maps.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";
import { emptyDoc } from "../../store";
import type { DesignObject, StitchDocument } from "../../types";
import { readProject } from "../format/read";
import { groupRoute } from "../optimizer/gruppo";
import { planWith, type StradaAEngine } from "../optimizer/stradaAEngine";
import { brotherDoc } from "./fratello";
import { groupPlan } from "./group";
import { applySplit, type Line } from "./split";
import tribal from "./tribal.json";
import lettere from "./fratello-lettere.json";
import "./texts";

initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const engine = optimizerEngine();

// --- the clocks and the engine's calls counted -----------------------------------------------------------------
const realNow = Date.now;
/** `f` with a slow clock: every reading of Date.now a minute later than the one before. */
const slow = <T>(f: () => T): T => {
  let c = realNow();
  Date.now = () => (c += 60_000);
  try {
    return f();
  } finally {
    Date.now = realNow;
  }
};
/** The engine with its calls counted. */
const counted = () => {
  let n = 0;
  const e: Record<string, unknown> = {};
  for (const k of [...Object.getOwnPropertyNames(Object.getPrototypeOf(engine)), "visitStarts"]) {
    const f = (engine as unknown as Record<string, unknown>)[k];
    if (typeof f === "function" && k !== "constructor") e[k] = (...a: unknown[]) => (n++, (f as (...x: unknown[]) => unknown).apply(engine, a));
  }
  return { eng: e as unknown as StradaAEngine, calls: () => n };
};

// --- the groups (as fratello.test's bench) -----------------------------------------------------------------------
type Lines = { cuts: Line[]; directions: Line[] };
const T = tribal as unknown as { paths: DesignObject["paths"]; sinistra: Lines; destra: Lines };
const tribalDoc = (name: "sinistra" | "destra"): StitchDocument => {
  const shape: DesignObject = {
    id: "tri", name: "Tribale", thread: "T1", visible: true, locked: false, paths: T.paths, trimAfter: false, stopAfter: false,
    stitch: { type: "fill", method: "tatami", angle: 0, rowSpacing: 0.4, maxStitchLength: 3, underlay: true } as DesignObject["stitch"],
  };
  const base: StitchDocument = { ...emptyDoc(), threads: [{ id: "T1", name: "Nero", color: "#060606", brand: "", code: "" }], objects: [shape] };
  return applySplit(base, { id: "tri", cuts: T[name].cuts, directions: T[name].directions });
};
const angoli = (f: string) => readProject(f, readFileSync(path.join(process.cwd(), "src", "nova", "satin-tools", "angoli-banco", f))).doc;
const made = (d: StitchDocument) => groupPlan(d, d.nova!.splitGroups![0])!.doc;
const groupOf = (d: StitchDocument) => d.nova!.splitGroups![0];
const alone = (d: StitchDocument) => d.objects.filter((o) => o.group === groupOf(d).id);
/** The group's needle points on the engine's real plan, in order. */
const points = (d: StitchDocument, objects: DesignObject[]) => Array.from(planWith(engine, { ...d, objects }).coords).join(",");

// --- st.1 the brother ------------------------------------------------------------------------------------------
for (const [name, doc] of [
  ["06-lettera-a", (lettere as unknown as Record<string, StitchDocument>)["06-lettera-a"]],
  ["angoli-cappuccio", angoli("angoli-cappuccio.nsd")],
  ["04-tribale-sinistra", tribalDoc("sinistra")],
] as const) {
  const today = made(doc);
  const a = counted(), b = counted();
  const fast = brotherDoc(today, groupOf(today).id, a.eng);
  const late = slow(() => brotherDoc(today, groupOf(today).id, b.eng));
  check(!!fast && points(today, alone(today)) !== points(fast, alone(fast)), `st.1 ${name}: the brother's route is not today's (the case proves something)`);
  check(!!late, `st.1 ${name}: with a slow clock the brother's route is still taken`);
  check(!!fast && !!late && points(fast, alone(fast)) === points(late, alone(late)), `st.1 ${name}: with a slow clock the same route, point by point`);
  check(a.calls() === b.calls(), `st.1 ${name}: the same engine calls (${a.calls()}, ${b.calls()})`);
}

// --- st.2 groupRoute's maps ------------------------------------------------------------------------------------
{
  const d = made(tribalDoc("destra"));
  const ids = alone(d).filter((o) => o.stitch.type === "satin").map((o) => o.id);
  const short = { rounds: 2, tries: 2, candidates: 1, always: true };
  const a = counted(), b = counted();
  const fast = groupRoute(d, ids, a.eng, short);
  const late = slow(() => groupRoute(d, ids, b.eng, short));
  check(!!fast && !!late && points(d, fast.objects) === points(d, late.objects), "st.2 05-tribale-destra, short search: with a slow clock the same route, point by point");
  check(a.calls() === b.calls(), `st.2 05-tribale-destra: the same engine calls, every map tried (${a.calls()}, ${b.calls()})`);
}

done("Fratello senza limite di tempo (B29)");
