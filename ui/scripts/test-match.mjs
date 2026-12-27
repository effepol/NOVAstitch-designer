// Run the UI logic checks (src/lib/*.test.ts) in Node: thread matching, node operations.
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { existsSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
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
// NOVAstitch (module 0, B223, rev 2830): several at a time, 4 at most (NOVA_PROVE=1: one after the other, as Filum's). Each
// test's text comes out whole when it ends; one that fails does not stop the others, and the failed are named at the end.
const many = Math.max(1, Number(process.env.NOVA_PROVE) || Math.min(4, availableParallelism()));
// the longest first, with their seconds when alone (GitHub, 27/12), not left alone at the end; the others count 2 s each.
// Only the order and the parts depend on it: a name no longer here changes nothing
const LONG = { fratello: 380, "invio-libero": 117, "capi-worker": 112, divide: 108, ricetta: 108, "forme-ottimizza": 72, "tagli-agganciati": 64, "modifica-libera": 45, "linea-nuova": 41, rado: 29, "senza-tempo": 28 };
const secs = (f) => LONG[path.basename(f, ".test.ts")] ?? 2;
let queue = tests.filter((f) => !only || f.includes(only)).sort((a, b) => secs(b) - secs(a) || (a < b ? -1 : 1));
// NOVA_PARTE=2/3: only the second of three parts, each file in exactly one (test.yml: one machine for each part)
const part = /^(\d+)\/(\d+)$/.exec(process.env.NOVA_PARTE ?? "");
if (process.env.NOVA_PARTE && !(part && part[1] >= 1 && +part[1] <= +part[2])) throw new Error(`NOVA_PARTE=${process.env.NOVA_PARTE}: not a part, such as 2/3`);
if (part) {
  const parts = Array.from({ length: +part[2] }, () => ({ s: 0, files: [] }));
  for (const f of queue) {
    const least = parts.reduce((x, y) => (y.s < x.s ? y : x));
    least.s += secs(f);
    least.files.push(f);
  }
  queue = parts[part[1] - 1].files;
}
if (process.env.NOVA_ELENCO === "1") {
  // only the names, nothing run
  console.log(queue.map((f) => path.relative(path.resolve(here, "../src"), f)).join("\n"));
  process.exit(0);
}
// the bundles go in a folder removed at the end, whatever the outcome (temp-dir.mjs); each bundle removed after its test
const dir = tempDir("filum-test-");
const running = new Set();
for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.prependListener(sig, () => running.forEach((c) => c.kill(sig)));
const failed = [];
const run = (out) =>
  new Promise((done) => {
    const c = spawn(process.execPath, [out], { stdio: ["ignore", "pipe", "pipe"] });
    const text = [];
    running.add(c);
    for (const s of [c.stdout, c.stderr]) s.on("data", (x) => text.push(x));
    c.on("error", (e) => text.push(Buffer.from(String(e))));
    c.on("close", (code, signal) => {
      running.delete(c);
      done({ ok: code === 0, text: Buffer.concat(text).toString(), how: signal ?? `exit code ${code}` });
    });
  });
async function one(file) {
  const f = path.relative(path.resolve(here, "../src"), file);
  const out = path.join(dir, f.replace(/[\\/]/g, "_").replace(/\.ts$/, ".cjs"));
  const t0 = Date.now();
  let r;
  try {
    // import.meta.url: the engine client builds its worker URL from it when the store loads
    // write: false, the bundle written here: esbuild writing it itself could recreate the folder after an interrupt removed it
    const b = await build({ entryPoints: [file], bundle: true, platform: "node", format: "cjs", outfile: out, write: false, logLevel: "error", define: { "import.meta.url": JSON.stringify("file:///") } });
    writeFileSync(out, b.outputFiles[0].contents);
    r = await run(out);
  } catch (e) {
    r = { ok: false, text: String(e), how: "not built" };
  } finally {
    rmSync(out, { force: true });
  }
  if (!r.ok) failed.push(`${f} (${r.how})`);
  process.stdout.write(`— ${f} (${((Date.now() - t0) / 1000).toFixed(1)} s)\n${r.text}${r.text && !r.text.endsWith("\n") ? "\n" : ""}`);
}
const next = async () => {
  for (let f = queue.shift(); f; f = queue.shift()) await one(f);
};
const all = queue.length;
if (!all) {
  console.log(`no test file has «${only}» in its path`);
  process.exit(1);
}
await Promise.all(Array.from({ length: Math.min(many, all) }, next));
console.log(failed.length ? `FAILED ${failed.length} of ${all}:\n${failed.map((x) => `  ${x}`).join("\n")}` : `test files: ${all}, all green`);
if (failed.length) process.exit(1);
