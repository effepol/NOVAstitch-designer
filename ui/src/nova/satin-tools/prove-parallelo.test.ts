// The checks on the real window (Chromium + Vite, the *.mjs scripts) can run at the same time in two working copies
// (B2: agganci3bFinestra failed in parallel and passed alone). Two causes:
// 1. the port: the scripts ask for port 0, Vite takes 0 as «none» (5173) and vite.config.ts's strictPort applied to
//    them too: the second one stopped («Port 5173 is already in use»). Every script says strictPort: false.
// 2. Vite's cache: the working copies share ui/node_modules (a link), so node_modules/.vite too; two windows
//    optimizing it at once give «504 Outdated Optimize Dep» and the program never loads. vite.config.ts puts the
//    cache in ui/.vite, each working copy its own (not committed).

import { check, done } from "../core/testkit";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const UI = process.cwd();
const scripts: string[] = [];
const walk = (dir: string) => {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (f.endsWith(".mjs") && /createServer\(/.test(readFileSync(p, "utf8"))) scripts.push(p);
  }
};
walk(path.join(UI, "src"));
check(scripts.length >= 9, `pp.0 the scripts on the real window found (${scripts.length})`);
for (const p of scripts) {
  const calls = readFileSync(p, "utf8").split("createServer(").slice(1);
  check(calls.every((c) => /server:\s*\{[^}]*\bstrictPort:\s*false\b/.test(c.slice(0, 600))), `pp.1 ${path.relative(UI, p)}: strictPort false (another port when one is taken)`);
}
const config = readFileSync(path.join(UI, "vite.config.ts"), "utf8");
check(/\bcacheDir:\s*"\.vite"/.test(config), "pp.2 vite.config.ts: Vite's cache in ui/.vite, not in the shared node_modules");
check(/^\/ui\/\.vite\/?$/m.test(readFileSync(path.join(UI, "..", ".gitignore"), "utf8")), "pp.3 ui/.vite not committed");
check(/NOVAstitch \(module m, B2\)/.test(config), "pp.4 marked in vite.config.ts");
done("prove sulla finestra vera in parallelo");
