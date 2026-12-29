// Module q: the catalogue of the program's varieties (two PDFs, 16 MB) for the
// installer. They are not in the repository: they are attached to a fixed
// release, and the build takes them from there (tauri.conf.json
// beforeBuildCommand) into src-tauri/manuals, beside the manuals. A file whose
// SHA-256 is not the one written here is never kept. A new catalogue is a new
// release and new sums.
//
//   node scripts/variety-catalogue.mjs --out <folder>
//
// In CI a file that cannot be had stops the build. On a computer of one's own
// it only says so: the program then tells that the catalogue is missing.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const RELEASE = "https://github.com/effepol/novastitch-designer/releases/download/risorse-varieta-1";
/** File name (ui/src/nova/variety-window/catalogue.ts opens the same) → SHA-256. */
export const FILES = {
  "NOVAstitch-Designer-Varieta-it.pdf": "b9c8caf907db3038cad24d7d4b198911b97e7bea4957fd12c8932380c317080a",
  "NOVAstitch-Designer-Varieties-en.pdf": "f63dd2f8477cb66dd83570d7e60d86fb2021c041ea06c191e413ec87fc465623",
};
const sum = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Puts the files in `out`; one already there and right is left as it is. Throws when one cannot be had. */
export async function getCatalogue(out, { files = FILES, from = RELEASE, get = fetch, wait = 2000 } = {}) {
  mkdirSync(out, { recursive: true });
  const got = [];
  for (const [name, want] of Object.entries(files)) {
    const file = join(out, name);
    if (existsSync(file) && sum(readFileSync(file)) === want) continue;
    let bytes;
    for (let n = 1; !bytes; n++) {
      try {
        const r = await get(`${from}/${name}`);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        bytes = Buffer.from(await r.arrayBuffer());
      } catch (e) {
        if (n === 3) throw new Error(`${name}: not downloaded (${e.message})`);
        await new Promise((ok) => setTimeout(ok, wait * n));
      }
    }
    const is = sum(bytes);
    if (is !== want) throw new Error(`${name}: SHA-256 ${is}, not ${want}: not kept`);
    writeFileSync(`${file}.part`, bytes);
    renameSync(`${file}.part`, file);
    got.push(name);
  }
  return got;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const at = process.argv.indexOf("--out");
  if (at < 0 || !process.argv[at + 1]) {
    console.error("use: node scripts/variety-catalogue.mjs --out <folder>");
    process.exit(2);
  }
  try {
    const got = await getCatalogue(resolve(process.argv[at + 1]));
    console.log(`variety catalogue: ${got.length ? got.join(", ") : "already there"}`);
  } catch (e) {
    console.error(`variety catalogue: ${e.message}`);
    if (process.env.CI) process.exit(1);
  }
}
