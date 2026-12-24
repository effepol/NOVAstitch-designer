// Module r: one engine for «Ottimizza disegno» everywhere (board B67, rev 2465): the program's workers, the bench and the
// tests take it from optimizerEngine.ts. An engine made by hand has no visitStarts: the judge guesses the visits, and the
// test measures another optimizer than the program's (found on the tests of r and m and on the bench of b).
// mu.1 no file that runs the optimizer makes its engine by hand (fineVisita.test.ts does: it tests an engine without);
// mu.2 no file hands optimizeDesignA the columns' centres without where the visits begin: engineCalls gives them all
//      (not looked at: stradaA.ts, where they are declared, and commands.ts, a study without the engine used by one test);
// mu.3 the bench script and the two workers take the one engine.

import { check, done } from "../core/testkit";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), "src/nova");
const under = (d: string): string[] => readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) => { const f = d ? `${d}/${e.name}` : e.name; return e.isDirectory() ? under(f) : f.endsWith(".ts") ? [f] : []; });
const files = under("").sort();
const code = (f: string) => readFileSync(path.join(root, f), "utf8").replace(/^\s*\/\/.*$/gm, "");
const runs = /\b(optimizeDesignA|optimizeDesignAWith|stradaAAnswer|groupRoute|brotherDoc)\(|\bStradaAEngine\b/;
const EXCEPT = new Set(["optimizer/optimizerEngine.ts", "optimizer/fineVisita.test.ts", "optimizer/motoreUnico.test.ts"]);

const used = files.filter((f) => !EXCEPT.has(f) && runs.test(code(f)));
check(used.length > 40, `the files that run the optimizer are found (${used.length})`);
const byHand = used.filter((f) => /new StitchEngine\(/.test(code(f)));
check(!byHand.length, `mu.1 none makes its engine by hand (${byHand.join(", ")})`);
const half = used.filter((f) => /optimizeDesignA\([^;]*\bcentreOf\b/.test(code(f)) && !/\/(commands|stradaA)\.ts$/.test(f));
check(!half.length, `mu.2 none gives the centres alone (${half.join(", ")})`);
for (const f of ["optimizer/stradaA.worker.ts", "satin-tools/fratello.worker.ts", "optimizer/stradaA.run.ts"]) check(/optimizerEngine\(\)/.test(code(f)), `mu.3 ${f} takes the one engine`);
done("r one engine for the optimizer");
