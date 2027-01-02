// The GitHub checks (.github/workflows/test.yml) run the parts of `npm test`, with the
// wasm-bindgen CLI of the same version as the crate in Cargo.lock.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), "..");
const workflow = readFileSync(path.join(root, ".github/workflows/test.yml"), "utf8");
const engine = readFileSync(path.join(root, ".github/actions/engine/action.yml"), "utf8");
/** One job's text in the workflow. */
const job = (name: string) => workflow.slice(workflow.indexOf("\njobs:")).split(/\n  (?=[a-z]+:\n)/).find((x) => x.startsWith(`${name}:`)) ?? "";
const lock = readFileSync(path.join(root, "Cargo.lock"), "utf8");

const crate = lock.match(/name = "wasm-bindgen"\nversion = "([^"]+)"/)?.[1];
const cli = engine.match(/wasm-bindgen-cli@([0-9.]+)/)?.[1];
check(!!crate && crate === cli, `the workflow's wasm-bindgen-cli matches Cargo.lock (cli ${cli}, crate ${crate})`);
check(/on:\s*\n\s*pull_request:/.test(workflow), "the checks run on every pull request");
const scripts = (JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { scripts: Record<string, string> }).scripts;
check(/run: npm run wasm/.test(engine) && /run: npm run test:engine\n/.test(job("engine")) && /run: npm run test:pages\n/.test(job("interface")) && /run: npm --prefix ui run test:match\n/.test(job("interface")) && /giro\.mjs/.test(job("tour")), "they build the engine to WebAssembly, then the parts of npm test, each in its job");
check(scripts.test === "npm run test:engine && npm run test:pages && npm --prefix ui run test:match && node ui/src/nova/i18n/filum/giro.mjs", "npm test is those same parts, one after the other");

// a pull request that changes only the wiki (03/12): only the wiki check; everything else as before
const on = workflow.slice(workflow.indexOf("\non:"), workflow.indexOf("\nconcurrency:"));
check(!/paths(-ignore)?:/.test(on), "no paths / paths-ignore on the trigger: the job always starts (main is protected)");
check(/fetch-depth: 0/.test(workflow) && /BASE: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/.test(workflow) && /git diff --name-only "\$BASE\.\.\.\$HEAD"/.test(workflow), "it looks at the files the pull request changes against its base");
check(/grep -qvE '\^\(docs\/wiki\/\|scripts\/wiki\/\)'/.test(workflow) && /"\$\{\{ github\.event_name \}\}" = "pull_request"/.test(workflow), "wiki only: a pull request whose every file is under docs/wiki/ or scripts/wiki/ (never a push on main)");
const parts = ["engine", "interface", "desktop", "tour"];
check(parts.every((n) => /\n    needs: scope\n    if: needs\.scope\.outputs\.wiki_only != 'true'\n/.test(job(n)) && /uses: \.\/\.github\/actions\/engine/.test(job(n))), `Rust, WebAssembly, the tests and the interface tour are skipped for the wiki only (${parts.join(", ")})`);
// the interface tests in parts: every part of the split has its machine, or some files would never run
const split = /part: \[([\d, ]+)\]/.exec(job("interface"))?.[1].split(", ") ?? [];
check(split.length > 1 && split.every((n, i) => +n === i + 1) && job("interface").includes(`NOVA_PARTE: \${{ matrix.part }}/${split.length}\n`) && job("interface").includes(`if: matrix.part == ${split.length}\n`), `the interface tests in ${split.length} parts, all of them run`);
// one name for the whole, green only when every part is (B223): a part left out of it would not stop a merge
const all = job("test");
check(all.includes(`needs: [scope, wiki, ${parts.join(", ")}]`) && /\n    if: always\(\)\n/.test(all) && /success\|skipped\) ;; \*\) exit 1/.test(all), "the job «test» waits for every part and is red when one is not green");

// wiki only, in this order (module w, 03/12): checkout, Node 22, the UI's dependencies, the check
const wiki = job("wiki");
const order = ["actions/checkout", "actions/setup-node", "run: npm --prefix ui ci", "name: Wiki check"].map((x) => wiki.indexOf(x));
check(/if: needs\.scope\.outputs\.wiki_only == 'true'/.test(wiki) && order.every((x, i) => x > (order[i - 1] ?? 0)), "wiki only: checkout, setup-node, npm --prefix ui ci, then the check");
check(/if \[ -f scripts\/wiki\/check\.mjs \]; then node scripts\/wiki\/check\.mjs; else echo/.test(wiki), "the wiki check runs module w's script; until it is there, the job ends green");
check(/node-version: 22/.test(wiki) && /node-version: 22/.test(engine), "Node 22 everywhere");

// #777: «echo "$files" | grep -q» breaks on a long list and says «wiki only»; the list goes to grep without a pipe
check(/! grep -qvE '[^']+' <<<"\$files"; then wiki=true/.test(workflow) && !/echo "\$files" \| *grep/.test(workflow), "the list of changed files is read by grep without a pipe");

done("CI");
