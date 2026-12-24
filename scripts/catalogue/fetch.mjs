// NOVAstitch (module 0 with module q, contract B85): the two PDF catalogues of the hundred varieties, 8 MB each, are not
// in the repository. They are attached to a release of their own, that never changes (files.json: its tag, the names,
// the sizes and the SHA-256), and the build puts them beside the manuals (src-tauri/manuals, bundle.resources), where
// the program opens them as it opens the manual.
//
//   node scripts/catalogue/fetch.mjs --out src-tauri/manuals
//
// A file already there with the right SHA-256 is kept. A file that is missing, cannot be downloaded or is not the one
// expected stops the build: an installer never carries another file, nor goes out without the catalogue unnoticed.
// To change the catalogue: a new release (risorse-varieta-2), and its tag, sizes and SHA-256 in files.json.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const arg = (name, or) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : or; };
const out = arg("--out");
if (!out) { console.error("usage: node scripts/catalogue/fetch.mjs --out <folder> [--list <files.json>]"); process.exit(2); }
const list = JSON.parse(readFileSync(arg("--list", join(dirname(fileURLToPath(import.meta.url)), "files.json")), "utf8"));
const sha256 = (data) => createHash("sha256").update(data).digest("hex");

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url);
      if (r.ok) return Buffer.from(await r.arrayBuffer());
      // not there: trying again does not help
      if (r.status === 404 || attempt === 4) throw Object.assign(new Error(`HTTP ${r.status}`), { last: true });
    } catch (e) {
      if (e.last || attempt === 4) throw new Error(`${url}: ${e.message}`);
    }
    await new Promise((done) => setTimeout(done, 1000 * attempt));
  }
}

mkdirSync(resolve(out), { recursive: true });
try {
  for (const { name, bytes, sha256: want } of Object.values(list.files)) {
    const file = resolve(out, name);
    if (existsSync(file) && sha256(readFileSync(file)) === want) { console.log(`${name}: already there`); continue; }
    const data = await get(list.url + name);
    const got = sha256(data);
    if (got !== want) throw new Error(`${name}: SHA-256 ${got}, ${data.length} bytes; expected ${want}, ${bytes} bytes`);
    // whole or not at all
    writeFileSync(`${file}.part`, data);
    renameSync(`${file}.part`, file);
    console.log(`${name}: ${data.length} bytes`);
  }
} catch (e) {
  console.error(`catalogue of the varieties (${list.release}): ${e.message}`);
  process.exit(1);
}
