// Module m: the brother's worker gives the judge the engine's visitStarts (rev 2326 point c), as strada A's worker
// does (optimizer/stradaA.worker.ts): the free function of the wasm next to the engine's methods. Without it the
// judge works as before.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const src = (f: string) => readFileSync(path.resolve(process.cwd(), f), "utf8").replace(/\/\/.*$/gm, "");
const brother = src("src/nova/satin-tools/fratello.worker.ts");
const stradaA = src("src/nova/optimizer/stradaA.worker.ts");
const imports = /import init, \{[^}]*\bvisitStarts\b[^}]*\} from "\.\.\/\.\.\/wasm\/pkg\/filum_wasm\.js"/;
const given = /Object\.assign\(new StitchEngine\(\) as unknown as StradaAEngine, \{ visitStarts \}\)/;
check(imports.test(stradaA) && given.test(stradaA), "strada A's worker gives visitStarts (the reference)");
check(imports.test(brother), "fv.1 the brother's worker imports visitStarts from the wasm");
check(given.test(brother), "fv.2 the brother's engine has visitStarts next to its methods, as strada A's");
check(/rev 2326/.test(readFileSync(path.resolve(process.cwd(), "src/nova/satin-tools/fratello.worker.ts"), "utf8")), "fv.3 marked (rev 2326)");
done("fratello: visitStarts per il giudice");
