// The font files (.nsd) that come with the program, into ui/public/nsd-fonts (module q, B205, rev 2936).
//
//   node ui/scripts/include-fonts.mjs <folder of .nsd files>
//
// Each is checked as the program checks a font it installs, then packed whole (letters, routes, tables, guides, licence).
// index.json says of each what the font window shows, so that listing them opens none. A font without the name and the
// text of its licence is refused. The folder is written anew: what is no longer among the files goes.
import { build } from "esbuild";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { tempDir } from "./temp-dir.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const [from, to = path.resolve(here, "../public/nsd-fonts")] = process.argv.slice(2);
if (!from) {
  console.error("usage: node ui/scripts/include-fonts.mjs <folder of .nsd files> [out]");
  process.exit(1);
}
// the program's own reader, as test-match.mjs packs the tests
const out = path.join(tempDir("nova-include-"), "read.cjs");
await build({
  stdin: { contents: 'import "../core/testkit"; export { includedRow, readFontFile } from "./includedRow";', resolveDir: path.resolve(here, "../src/nova/font-creator"), loader: "ts" },
  bundle: true, platform: "node", format: "cjs", outfile: out, logLevel: "error",
  loader: { ".wasm": "empty", ".css": "empty" }, define: { "import.meta.url": '"file:///"', "import.meta.env": "{}" },
});
const { includedRow, readFontFile } = createRequire(import.meta.url)(out);

const fonts = [], packed = [];
for (const name of readdirSync(from).filter((n) => /\.nsd$/i.test(n)).sort()) {
  const bytes = readFileSync(path.join(from, name));
  const file = `${name.replace(/\.nsd$/i, "")}.nsd.gz`;
  const row = includedRow(readFontFile(new Uint8Array(bytes)), file);
  const twin = fonts.find((f) => f.key === row.key);
  if (twin) throw new Error(`${name}: the same id as ${twin.file}`);
  fonts.push(row);
  packed.push([file, gzipSync(bytes, { level: 9 })]);
}
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const [file, bytes] of packed) writeFileSync(path.join(to, file), bytes);
writeFileSync(path.join(to, "index.json"), JSON.stringify({ fonts }));
console.log(`${fonts.length} fonts, ${(packed.reduce((n, [, b]) => n + b.length, 0) / 1e6).toFixed(2)} MB packed`);
process.exit(0);
