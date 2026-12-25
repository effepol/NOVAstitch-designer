// NOVAstitch (module q): how often a letter follows another, for the letters' recipes
// (src/nova/font-creator/recipe). Run by hand, never by the build:
//   node scripts/pair-table.mjs <folder with ita.txt, eng.txt, fra.txt, deu.txt, spa.txt, por_PT.txt>
// The folder is udhr2 of NLTK's data (packages/corpora/udhr2.zip). Only the counts below go in the
// program, not the text. The same weight to each language; accents off, one case, "^" and "$" the
// ends of a word.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const LANGUAGES = ["ita", "eng", "fra", "deu", "spa", "por_PT"];
const dir = process.argv[2];
if (!dir) throw new Error("the folder with the texts?");

const pairs = {};
const files = {};
for (const lang of LANGUAGES) {
  const bytes = readFileSync(path.join(dir, `${lang}.txt`));
  files[lang] = createHash("sha256").update(bytes).digest("hex");
  const text = bytes.toString("utf8").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const count = {};
  let n = 0;
  for (const [word] of text.matchAll(/[a-z]+/g)) {
    const w = `^${word}$`;
    for (let i = 1; i < w.length; i++, n++) count[w[i - 1] + w[i]] = (count[w[i - 1] + w[i]] ?? 0) + 1;
  }
  for (const [k, v] of Object.entries(count)) pairs[k] = (pairs[k] ?? 0) + v / n / LANGUAGES.length;
}
// parts per million, sorted: the same file at every run
const table = Object.fromEntries(Object.keys(pairs).sort().map((k) => [k, Math.max(1, Math.round(pairs[k] * 1e6))]));
const out = {
  about: "How often a letter follows another, parts per million: counts made for NOVAstitch Designer (scripts/pair-table.mjs).",
  source: "Universal Declaration of Human Rights, in Italian, English, French, German, Spanish and Portuguese. Office of the United Nations High Commissioner for Human Rights, https://www.ohchr.org/en/human-rights/universal-declaration",
  terms: "The Office asks whoever reproduces its translations to name its site as the source and link to it. This file holds counts, not the text.",
  corpus: "NLTK data, udhr2.zip, sha256 0796c314b09a930c989c6f9d93d226af9af13feccd88496e196c743dd266c7f3",
  files,
  pairs: table,
};
writeFileSync(new URL("../src/nova/font-creator/recipe/pairs.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(Object.keys(table).length, "pairs");
