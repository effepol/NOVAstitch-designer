// The Font Creator 3B hooks measured on the real window, inside npm test: runs agganci3b.mjs (Chromium,
// Vite). Like the giro it needs the engine built (npm run wasm) and Chromium; it is left out with
// NOVA_SALTA_GIRO=1 (on GitHub it runs in its own step, after the giro: test.yml).

import { check, done } from "./testkit";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const proc = (globalThis as unknown as { process: { env: Record<string, string | undefined>; execPath: string } }).process;

check(/run: node ui\/src\/nova\/core\/agganci3b\.mjs/.test(readFileSync(path.resolve(process.cwd(), "../.github/workflows/test.yml"), "utf8")), "GitHub runs agganci3b.mjs in its own step");
if (proc.env.NOVA_SALTA_GIRO === "1") {
  console.log("—   Font Creator 3B sulla finestra: saltato (NOVA_SALTA_GIRO=1)");
} else {
  const script = path.resolve(process.cwd(), "src/nova/core/agganci3b.mjs");
  let ok = true;
  try {
    console.log(execFileSync(proc.execPath, [script], { encoding: "utf8", stdio: "pipe" }).trimEnd());
  } catch (e) {
    console.log(String((e as { stdout?: string }).stdout ?? e).trimEnd());
    ok = false;
  }
  check(ok, "Font Creator 3B on the real window (agganci3b.mjs)");
}
done("Font Creator 3B hooks on the window");
