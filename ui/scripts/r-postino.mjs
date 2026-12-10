// Module r: run src/nova/optimizer/postman.run.ts in Node (see there for the arguments).
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(
  mkdtempSync(path.join(tmpdir(), "r-postino-")),
  "run.cjs",
);
await build({
  entryPoints: [path.resolve(here, "../src/nova/optimizer/postman.run.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: out,
  logLevel: "error",
  define: { "import.meta.url": JSON.stringify("file:///") },
});
execFileSync(process.execPath, [out, ...process.argv.slice(2)], {
  stdio: "inherit",
  cwd: path.resolve(here, ".."),
});
