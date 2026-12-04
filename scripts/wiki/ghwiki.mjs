// NOVAstitch Designer, modulo w: la copia di docs/wiki per la Wiki di GitHub.
//
//   node scripts/wiki/ghwiki.mjs <cartella>
//
// Mette in <cartella> (svuotata prima, tranne .git) le pagine di docs/wiki così come
// sono, con una sola differenza: nei collegamenti tra le pagine cade «.md», perché
// nella Wiki una pagina si chiama come il suo file senza estensione
// («05-03-split-direct.it.md#titolo» diventa «05-03-split-direct.it#titolo»).
// Le immagini vanno in <cartella>/images, con gli stessi nomi: i collegamenti
// «images/….png» restano uguali. Home.md e _Footer.md sono le pagine speciali
// della Wiki (la pagina iniziale e il piè di pagina).
//
// La usa .github/workflows/wiki.yml, che a ogni modifica di docs/wiki in main
// copia il risultato nella Wiki del repository.

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const WIKI = join(ROOT, "docs", "wiki");
const out = process.argv[2];
if (!out) {
  console.error("uso: node scripts/wiki/ghwiki.mjs <cartella>");
  process.exit(2);
}
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (f !== ".git") rmSync(join(out, f), { recursive: true, force: true });

const pages = readdirSync(WIKI).filter((f) => f.endsWith(".md"));
const names = new Set(pages.map((f) => f.slice(0, -3)));
let links = 0;
for (const f of pages) {
  const text = readFileSync(join(WIKI, f), "utf8").replace(/\]\(([^)\s#]+)\.md(#[^)\s]*)?\)/g, (all, name, hash = "") => {
    if (!names.has(name)) return all;
    links++;
    return `](${name}${hash})`;
  });
  writeFileSync(join(out, f), text);
}
const IMAGES = join(WIKI, "images");
let images = 0;
if (existsSync(IMAGES)) {
  mkdirSync(join(out, "images"), { recursive: true });
  for (const f of readdirSync(IMAGES)) {
    copyFileSync(join(IMAGES, f), join(out, "images", f));
    images++;
  }
}
console.log(`wiki di GitHub: ${pages.length} pagine, ${links} collegamenti tra le pagine, ${images} immagini in ${out}`);
