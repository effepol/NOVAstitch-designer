// Run the UI logic checks (src/lib/*.test.ts) in Node: thread matching, node operations.
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tempDir } from "./temp-dir.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const lib = path.resolve(here, "../src/lib");
// NOVAstitch: the modules' tests live under src/nova (any depth)
const nova = path.resolve(here, "../src/nova");
const novaTests = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? novaTests(path.join(dir, e.name)) : e.name.endsWith(".test.ts") ? [path.join(dir, e.name)] : [],
  );
const tests = [
  ...readdirSync(lib).filter((x) => x.endsWith(".test.ts")).map((f) => path.join(lib, f)),
  ...(existsSync(nova) ? novaTests(nova) : []),
];
// optional filter: node scripts/test-match.mjs nova/core
const only = process.argv[2];
// the bundles go in a folder removed at the end, whatever the outcome (temp-dir.mjs); each bundle removed after its test
const dir = tempDir("filum-test-");
for (const file of tests.filter((f) => !only || f.includes(only))) {
  const f = path.relative(path.resolve(here, "../src"), file);
  const out = path.join(dir, f.replace(/[\\/]/g, "_").replace(/\.ts$/, ".cjs"));
  // import.meta.url: the engine client builds its worker URL from it when the store loads
  // write: false, the bundle written here: esbuild writing it itself could recreate the folder after an interrupt removed it
  const b = await build({ entryPoints: [file], bundle: true, platform: "node", format: "cjs", outfile: out, write: false, logLevel: "error", define: { "import.meta.url": JSON.stringify("file:///") } });
  writeFileSync(out, b.outputFiles[0].contents);
  console.log(`— ${f}`);
  try {
    execFileSync(process.execPath, [out], { stdio: "inherit" });
  } finally {
    rmSync(out, { force: true });
  }
}
