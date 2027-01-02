// Module m: the brother's worker gives the judge the engine's visitStarts (rev 2326 point c), as strada A's worker
// does. Since board B67 (rev 2465, module r) both take the engine from one function, optimizer/optimizerEngine.ts,
// checked by optimizer/motoreUnico.test.ts for the bench and the tests too.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { initSync, StitchEngine } from "../../wasm/pkg/filum_wasm";
import { optimizerEngine } from "../optimizer/optimizerEngine";

const src = (f: string) => readFileSync(path.resolve(process.cwd(), f), "utf8").replace(/\/\/.*$/gm, "");
const brother = src("src/nova/satin-tools/fratello.worker.ts");
const stradaA = src("src/nova/optimizer/stradaA.worker.ts");
const taken = (s: string) => /eng = optimizerEngine\(\)/.test(s) && !/new StitchEngine/.test(s);
check(taken(stradaA), "strada A's worker takes the one engine (the reference)");
check(taken(brother), "fv.1 the brother's worker takes the same engine");
initSync({ module: readFileSync(path.join(process.cwd(), "src", "wasm", "pkg", "filum_wasm_bg.wasm")) });
const eng = optimizerEngine();
check(eng instanceof StitchEngine && typeof eng.visitStarts === "function" && typeof eng.satinCentre === "function", "fv.2 that engine has visitStarts next to its methods");
check(/rev 2326/.test(readFileSync(path.resolve(process.cwd(), "src/nova/satin-tools/fratello.worker.ts"), "utf8")), "fv.3 marked (rev 2326)");
done("fratello: visitStarts per il giudice");
