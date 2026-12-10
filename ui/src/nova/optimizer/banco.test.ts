// Module r: the measure of the plan against module b's test bench (contract rev 1902). The bench's
// designs and numbers live in the private repository (studi/percorsi-ottimizzati/banco/): set
// NOVA_BANCO to that folder to run this test; without it, nothing is checked.
//
// - b.1 planMeasure gives, on the engine's plan of each design as opened, the numbers of
//   codice/misure.jsonl («main»), to the tenth of a millimetre (b's metro rev 1965, misure.jsonl d400a3f).

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { check, done } from "../core/testkit";
import { planOf } from "../font-creator/fontkit";
import { readProject } from "../format/read";
import { benchNumbers, measurePlan } from "./planMeasure";

const env = (
  globalThis as unknown as {
    process: { env: Record<string, string | undefined> };
  }
).process.env;
const dir = env.NOVA_BANCO;
if (!dir || !existsSync(`${dir}/codice/misure.jsonl`)) {
  console.log("ok   banco: NOVA_BANCO not set, the bench is not checked");
} else {
  const expected = new Map(
    readFileSync(`${dir}/codice/misure.jsonl`, "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l) as { d: string; main: Record<string, unknown> })
      .map((r) => [r.d, r.main]),
  );
  for (const f of readdirSync(dir)
    .filter((x) => x.endsWith(".nsd"))
    .sort()) {
    const name = f.replace(/\.nsd$/, "");
    const doc = readProject(f, readFileSync(`${dir}/${f}`)).doc;
    const got = benchNumbers(measurePlan(doc.objects, planOf(doc)));
    const want = expected.get(name);
    check(
      JSON.stringify(got) === JSON.stringify(want),
      `b.1 ${name}: the bench's measure (${JSON.stringify(got)})${JSON.stringify(got) === JSON.stringify(want) ? "" : ` ≠ ${JSON.stringify(want)}`}`,
    );
  }
}
done("r on the bench");
