// Module b, part 3 — test b.27: a design without start or end sews exactly as
// before part 3 (the engine's stitches compared with b27-riferimento.json, taken
// from main on 01/12 before any change). Plan and DST (b.28 for this case).
//
// Should another module change the engine on purpose, the reference is taken again with
//   NOVA_B27_AGGIORNA=1 node scripts/test-match.mjs nova/sequence/b27
// (and the change of reference said in its PR).

import { check, done } from "../core/testkit";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { corpus, fingerprint } from "./corpus";
import { fullPlan, exportDstBytes } from "./dst";

const file = path.resolve(process.cwd(), "src/nova/sequence/b27-riferimento.json");
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const now: Record<string, { plan: string; dst: string }> = {};
for (const { name, doc } of corpus()) {
  check(doc.objects.every((o) => !o.start && !o.end), `(${name}: no start or end anywhere)`);
  const dst = exportDstBytes(doc);
  now[name] = { plan: fingerprint(fullPlan(doc)), dst: fingerprint({ coords: new Float32Array(0), flags: dst, objects: new Uint32Array(dst.length) }) };
}
if (env.NOVA_B27_AGGIORNA === "1") {
  writeFileSync(file, `${JSON.stringify(now, null, 2)}\n`);
  console.log(`b.27 reference written: ${file}`);
}
const ref = JSON.parse(readFileSync(file, "utf8")) as typeof now;
check(Object.keys(ref).sort().join() === Object.keys(now).sort().join(), "b.27 the reference has every design of the corpus");
for (const name of Object.keys(now)) {
  check(ref[name]?.plan === now[name].plan, `b.27 ${name}: the plan's stitches are the same as before (${now[name].plan})`);
  check(ref[name]?.dst === now[name].dst, `b.28 ${name}: the DST is the same as before`);
}
done("start and end: b.27");
