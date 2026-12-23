// Module r: run src/nova/optimizer/giudiceMetro.run.ts in Node (the judge against the metro, rev 2304 point 2).
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tempDir } from "./temp-dir.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(
  tempDir("r-giudice-metro-"),
  "run.cjs",
);
const bundle = await build({
  write: false, // written here (an interrupt could else see esbuild recreate the removed folder)
 
  entryPoints: [path.resolve(here, "../src/nova/optimizer/giudiceMetro.run.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: out,
  logLevel: "error",
  define: { "import.meta.url": JSON.stringify("file:///") },
});
writeFileSync(out, bundle.outputFiles[0].contents);
execFileSync(process.execPath, [out, ...process.argv.slice(2)], {
  stdio: "inherit",
  cwd: path.resolve(here, ".."),
});
