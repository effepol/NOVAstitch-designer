// NOVAstitch Designer, modulo w: il controllo della wiki. Solo quattro cose
// (contratto, «Controlli e test semplificati per le PR della wiki», 03/12):
//
//   1. ogni pagina esiste in italiano e in inglese;
//   2. ogni immagine citata esiste;
//   3. nessun collegamento interno è rotto (il file, e il titolo dopo #);
//   4. il manuale PDF si genera, in italiano e in inglese.
//
//   npm --prefix ui ci            # una volta: esbuild e pdf-lib per il manuale
//   node scripts/wiki/check.mjs                 # i PDF in una cartella temporanea
//   node scripts/wiki/check.mjs --out <cartella>  # i PDF lì (mai nel repository)
//
// esbuild e pdf-lib stanno solo sotto ui/: pdf.mjs li prende con createRequire
// puntato a ui/package.json e impacchetta con esbuild i .ts del modulo l.
//
// Le pagine sono docs/wiki/NN-NN-nome.it.md e .en.md (00-home per l'inizio).
// Home.md, _Sidebar.md e _Footer.md, le pagine speciali della Wiki di GitHub,
// non hanno lingua; i loro collegamenti si controllano lo stesso.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LANGS, PAGE, buildManual } from "./pdf.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const WIKI = join(ROOT, "docs", "wiki");
const SPECIAL = new Set(["Home.md", "_Sidebar.md", "_Footer.md"]);
/** Un'ancora fissa su una riga sua, prima di un titolo (il «?» di un pannello ci punta). */
const ANCHOR_LINE = /^<a id="([a-z0-9-]+)"><\/a>\s*$/gm;

const errors = [];
const fail = (msg) => errors.push(msg);

const md = readdirSync(WIKI).filter((f) => f.endsWith(".md"));

// 1. ogni pagina in italiano e in inglese
const pages = md.filter((f) => !SPECIAL.has(f));
for (const f of pages) {
  if (!PAGE.test(f)) {
    fail(`${f}: nome di pagina non valido (serve NN-NN-nome.it.md o .en.md)`);
    continue;
  }
  for (const other of LANGS) {
    const twin = f.replace(/\.(it|en)\.md$/, `.${other}.md`);
    if (!existsSync(join(WIKI, twin))) fail(`${f}: manca la pagina gemella ${twin}`);
  }
}

/** I titoli di una pagina come ancore: le regole della Wiki di GitHub (minuscole, niente punteggiatura, spazi → «-»). */
const anchors = (text) => {
  const seen = new Map();
  const out = new Set();
  for (const m of text.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const base = m[1]
      .replace(/[*_`]/g, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/\s/g, "-");
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.add(n ? `${base}-${n}` : base);
  }
  // le ancore fisse, uguali nelle due lingue (una riga sola: <a id="tappa-imposta"></a>)
  for (const m of text.matchAll(ANCHOR_LINE)) out.add(m[1]);
  return out;
};

// 2 e 3: le immagini e i collegamenti di ogni file (pagine e pagine speciali)
for (const f of md) {
  const text = readFileSync(join(WIKI, f), "utf8").replace(/```[\s\S]*?```/g, "");
  const targets = [
    ...[...text.matchAll(/!\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)].map((m) => ({ url: m[1], image: true })),
    ...[...text.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => ({ url: m[1], image: true })),
    ...[...text.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)].map((m) => ({ url: m[1], image: false })),
  ];
  for (const { url, image } of targets) {
    if (/^[a-z]+:/i.test(url)) continue; // https:, mailto:: fuori dalla wiki
    const [path, hash] = url.split("#");
    const file = path ? join(WIKI, decodeURIComponent(path)) : join(WIKI, f);
    if (!existsSync(file)) {
      fail(`${f}: ${image ? "immagine" : "collegamento"} rotto: ${url}`);
      continue;
    }
    if (hash && file.endsWith(".md") && !anchors(readFileSync(file, "utf8")).has(decodeURIComponent(hash))) fail(`${f}: il titolo #${hash} non c'è in ${path || f}`);
  }
}

// 4. il manuale PDF si genera
const outAt = process.argv.indexOf("--out");
const pdfDir = outAt >= 0 ? resolve(process.argv[outAt + 1]) : mkdtempSync(join(tmpdir(), "nova-manuale-"));
mkdirSync(pdfDir, { recursive: true });
for (const lang of LANGS) {
  try {
    const m = await buildManual(lang);
    const head = Buffer.from(m.bytes.slice(0, 5)).toString("latin1");
    if (head !== "%PDF-" || m.pages < 2) fail(`manuale ${lang}: PDF non valido (${m.pages} pagine)`);
    else {
      writeFileSync(join(pdfDir, m.file), m.bytes);
      console.log(`manuale ${lang}: ${m.pages} pagine, ${join(pdfDir, m.file)}`);
    }
  } catch (e) {
    fail(`manuale ${lang}: non si genera: ${e.message}`);
  }
}

console.log(`wiki: ${pages.length} pagine, ${md.length - pages.length} pagine speciali`);
if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  console.error(`controllo della wiki: ${errors.length} errori`);
  process.exit(1);
}
console.log("controllo della wiki: tutto a posto");
