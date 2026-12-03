// The GitHub checks (.github/workflows/test.yml) run `npm test`, with the
// wasm-bindgen CLI of the same version as the crate in Cargo.lock.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), "..");
const workflow = readFileSync(path.join(root, ".github/workflows/test.yml"), "utf8");
const lock = readFileSync(path.join(root, "Cargo.lock"), "utf8");

const crate = lock.match(/name = "wasm-bindgen"\nversion = "([^"]+)"/)?.[1];
const cli = workflow.match(/wasm-bindgen-cli@([0-9.]+)/)?.[1];
check(!!crate && crate === cli, `the workflow's wasm-bindgen-cli matches Cargo.lock (cli ${cli}, crate ${crate})`);
check(/on:\s*\n\s*pull_request:/.test(workflow), "the checks run on every pull request");
check(/run: npm run wasm/.test(workflow) && /run: npm test/.test(workflow), "they build the engine to WebAssembly, then run npm test");

// a pull request that changes only the wiki (03/12): only the wiki check; everything else as before
const on = workflow.slice(workflow.indexOf("\non:"), workflow.indexOf("\nconcurrency:"));
check(!/paths(-ignore)?:/.test(on), "no paths / paths-ignore on the trigger: the job always starts (main is protected)");
check(/fetch-depth: 0/.test(workflow) && /BASE: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/.test(workflow) && /git diff --name-only "\$BASE\.\.\.\$HEAD"/.test(workflow), "it looks at the files the pull request changes against its base");
check(/grep -qvE '\^\(docs\/wiki\/\|scripts\/wiki\/\)'/.test(workflow) && /"\$\{\{ github\.event_name \}\}" = "pull_request"/.test(workflow), "wiki only: a pull request whose every file is under docs/wiki/ or scripts/wiki/ (never a push on main)");
const steps = workflow.split(/\n      - /).slice(1);
const heavy = steps.filter((st) => /Rust \(stable|Swatinem\/rust-cache|wasm-bindgen-cli|JavaScript dependencies|npm run wasm|run: npm test|playwright install|giro\.mjs|upload-artifact/.test(st));
check(heavy.length === 9 && heavy.every((st) => /if: (always\(\) && )?steps\.scope\.outputs\.wiki_only != 'true'/.test(st)), `Rust, WebAssembly, npm test and the interface tour are skipped for the wiki only (${heavy.length} steps)`);
const wiki = steps.find((st) => st.startsWith("name: Wiki check")) ?? "";
check(/if: steps\.scope\.outputs\.wiki_only == 'true'/.test(wiki) && /if \[ -f scripts\/wiki\/check\.mjs \]; then node scripts\/wiki\/check\.mjs; else echo/.test(wiki), "the wiki check runs module w's script; until it is there, the job ends green");

// wiki only, in this order (module w, 03/12): checkout, Node 22, the UI's dependencies, the check
const names = steps.map((st) => (st.match(/^(?:name: (.+)|uses: (\S+))/) ?? [])[1] ?? (st.match(/^uses: (\S+)/) ?? [])[1] ?? "");
const at = (n: string) => names.findIndex((x) => x.startsWith(n));
const setup = steps[at("actions/setup-node")] ?? "";
check(at("actions/checkout") < at("actions/setup-node") && at("actions/setup-node") < at("Wiki dependencies") && at("Wiki dependencies") < at("Wiki check"), `wiki only: checkout, setup-node, npm --prefix ui ci, then the check (${names.join(" → ")})`);
check(/node-version: 22/.test(setup) && !/if:/.test(setup), "setup-node with Node 22, for every pull request");
check(/if: steps\.scope\.outputs\.wiki_only == 'true'\s*\n\s*run: npm --prefix ui ci/.test(workflow), "the wiki's dependencies: npm --prefix ui ci (pdf-lib…), only for the wiki");

done("CI");
