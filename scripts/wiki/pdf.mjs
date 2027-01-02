// NOVAstitch Designer, modulo w: il manuale PDF dalle pagine della wiki.
//
//   node scripts/wiki/pdf.mjs                 # i due manuali, nella cartella temporanea del sistema
//   node scripts/wiki/pdf.mjs --out <cartella> # i due manuali in <cartella>
//   node scripts/wiki/pdf.mjs --lang it       # uno solo
//
// Serve `npm --prefix ui ci` (esbuild e pdf-lib dell'interfaccia). Niente motore, niente browser.
//
// Le pagine docs/wiki/NN-NN-*.<lingua>.md, nell'ordine dei numeri, diventano un
// manuale A4 per lingua: copertina, indice, i capitoli. Il disegno delle pagine
// è quello del modulo l, riusato senza cambiarlo: pagesPdf (ui/src/nova/worksheet/pdf.ts)
// con le sue misure (layout.ts: A4, margini, rosso #CC1219, Courier) e il logo a
// puntini (logo.ts). Le schermate (PNG) sono elementi immagine di pagesPdf
// (Item `image` di layout.ts); pdf-lib serve solo a scrivere la lingua del documento.

import { mkdtempSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lighter } from "./peso.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const WIKI = join(ROOT, "docs", "wiki");
const UI = join(ROOT, "ui");
const uiRequire = createRequire(join(UI, "package.json"));
const UPNG = uiRequire("@pdf-lib/upng").default ?? uiRequire("@pdf-lib/upng");

export const LANGS = ["it", "en"];

/** La versione del programma, quella di package.json (la stessa dell'installatore, src-tauri/tauri.conf.json). */
export const VERSION = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;

const T = {
  it: { manual: "Manuale", intro: "Introduzione", contents: "Indice", chapter: "Capitolo", version: `Versione ${VERSION}`, file: "NOVAstitch-Designer-Manuale-it.pdf", skip: "Capitoli" },
  en: { manual: "Manual", intro: "Introduction", contents: "Contents", chapter: "Chapter", version: `Version ${VERSION}`, file: "NOVAstitch-Designer-Manual-en.pdf", skip: "Chapters" },
};

// ------------------------------------------------------------ il modulo l, riusato

let lib = null;
/** pagesPdf e le misure del modulo l, compilati con esbuild (come i test dell'interfaccia). */
async function moduleL() {
  if (lib) return lib;
  const esbuild = uiRequire("esbuild");
  const w = join(UI, "src", "nova", "worksheet");
  const out = join(mkdtempSync(join(tmpdir(), "nova-wiki-")), "modulo-l.mjs");
  await esbuild.build({
    stdin: {
      contents: `export { pagesPdf } from ${JSON.stringify(join(w, "pdf.ts"))};
export { A4, MARGIN, WIDTH, RED, GREY, charMm } from ${JSON.stringify(join(w, "layout.ts"))};`,
      resolveDir: w,
      loader: "ts",
    },
    bundle: true,
    platform: "node",
    format: "esm",
    outfile: out,
    logLevel: "error",
  });
  lib = await import(pathToFileURL(out).href);
  return lib;
}

/** I segni che il Courier del PDF (WinAnsi) non ha, scritti con quelli che ha (come pdfText del modulo l).
 * Le parole cambiano con la lingua del manuale: SIGNS[lingua]. */
const ASCII = [
  [/▸/g, ">"],
  [/↔/g, "<->"],
  [/↕/g, "^/v"],
  [/←/g, "<-"],
  [/→/g, "->"],
  [/↑/g, "^"],
  [/↓/g, "v"],
  [/−/g, "-"],
  [/⇧/g, "Shift+"],
  [/≤/g, "<="],
  [/≥/g, ">="],
  [/≠/g, "!="],
  [/ΔE/g, "Delta E"],
  [/Δ/g, "Delta "],
  [/√/g, "sqrt"],
  [/[⁄∕]/g, "/"],
  [/✕/g, "[x]"],
  [/⚠/g, "[!]"],
];
const SIGNS = {
  it: [[/✓/g, "[spunta]"], [/★/g, "[stella]"], [/☆/g, "[stella vuota]"], [/✎/g, "[matita]"], [/⟲/g, "[ruota]"], [/⧄/g, "[inclina]"]],
  en: [[/✓/g, "[tick]"], [/★/g, "[star]"], [/☆/g, "[empty star]"], [/✎/g, "[pencil]"], [/⟲/g, "[rotate]"], [/⧄/g, "[skew]"]],
};
/** La lingua del manuale che si sta costruendo (per le parole di SIGNS). */
let LANG = "it";
export const pdfSafe = (s, lang = LANG) => [...SIGNS[lang], ...ASCII].reduce((t, [re, to]) => t.replace(re, to), s);

/** Ferma la costruzione se un testo ha un segno che il Courier del PDF non sa scrivere
 * (pagesPdf lo scriverebbe «?»): elenca il segno, la pagina e la riga. */
async function checkSigns(all, lang) {
  const { PDFDocument, StandardFonts } = uiRequire("pdf-lib");
  const doc = await PDFDocument.create();
  const fonts = [await doc.embedFont(StandardFonts.Courier), await doc.embedFont(StandardFonts.CourierBold)];
  const ok = new Map();
  const bad = [];
  all.forEach((items, i) =>
    items.forEach((it) => {
      if (it.k !== "text" || typeof it.text !== "string") return;
      for (const ch of it.text) {
        if (!ok.has(ch)) {
          let good = true;
          for (const f of fonts) {
            try {
              f.encodeText(ch);
            } catch {
              good = false;
            }
          }
          ok.set(ch, good);
        }
        if (!ok.get(ch)) bad.push(`  «${ch}» U+${ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}, pagina ${i + 1}: ${it.text.trim()}`);
      }
    }),
  );
  if (bad.length) throw new Error(`manuale ${lang}: ${bad.length} segni che il PDF scriverebbe «?» (aggiungili a pdfSafe in scripts/wiki/pdf.mjs):\n${bad.join("\n")}`);
}

// ------------------------------------------------------------ markdown (quello che la wiki usa)

/** Il nome di una pagina: «00-home», «01-02-workspace»… seguito da .it.md o .en.md. */
export const PAGE = /^(\d\d)(-\d\d)?-[a-z0-9-]+\.(it|en)\.md$/;

/** Le pagine di una lingua, nell'ordine dei numeri. */
export function wikiPages(lang) {
  return readdirSync(WIKI)
    .filter((f) => PAGE.test(f) && f.endsWith(`.${lang}.md`))
    .sort()
    .map((f) => ({ file: f, chapter: Number(f.slice(0, 2)), text: readFileSync(join(WIKI, f), "utf8") }));
}

/** Testo in linea: **grassetto**, `codice`, [collegamento](…) → pezzi { text, bold }. */
function inline(s) {
  s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/`([^`]*)`/g, "$1");
  const out = [];
  s.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
    if (!part) return;
    if (part.startsWith("**") && part.endsWith("**")) out.push({ text: part.slice(2, -2), bold: true });
    else out.push({ text: part, bold: false });
  });
  return out.map((p) => ({ ...p, text: pdfSafe(p.text) }));
}
const plain = (s) => inline(s).map((p) => p.text).join("");

/** I blocchi di una pagina. */
export function blocks(md) {
  const lines = md.replace(/\r/g, "").split("\n");
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) {
      i++;
      continue;
    }
    let m;
    // un'ancora fissa (<a id="…"></a>, per i collegamenti della wiki): nel PDF non si vede
    if (/^<a id="[a-z0-9-]+"><\/a>\s*$/.test(l)) {
      i++;
      continue;
    }
    if ((m = l.match(/^(#{1,3})\s+(.*)$/))) {
      out.push({ t: "h", level: m[1].length, text: m[2].trim() });
      i++;
    } else if ((m = l.match(/^!\[([^\]]*)\]\(([^)]+)\)\s*$/))) {
      out.push({ t: "img", alt: m[1], src: m[2] });
      i++;
    } else if (l.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        const cells = lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (!cells.every((c) => /^:?-+:?$/.test(c))) rows.push(cells);
        i++;
      }
      out.push({ t: "table", rows });
    } else if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        const mm = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
        items.push({ depth: Math.floor(mm[1].length / 2) > 0 ? 1 : 0, mark: /\d/.test(mm[2]) ? mm[2] : "-", text: mm[3] });
        i++;
        // una riga che continua la voce
        while (i < lines.length && lines[i].trim() && !/^\s*([-*]|\d+\.)\s+/.test(lines[i]) && /^\s+/.test(lines[i])) items[items.length - 1].text += ` ${lines[i++].trim()}`;
      }
      out.push({ t: "list", items });
    } else {
      let text = l.trim();
      i++;
      while (i < lines.length && lines[i].trim() && !/^(#|\||!\[|\s*([-*]|\d+\.)\s)/.test(lines[i])) text += ` ${lines[i++].trim()}`;
      out.push({ t: "p", text });
    }
  }
  return out;
}

/** I titoli dei capitoli, dalla pagina iniziale: righe «**N. Titolo**». */
function chapterTitles(home) {
  const map = new Map();
  for (const m of home.matchAll(/^\*\*(\d+)\.\s+([^*]+)\*\*/gm)) map.set(Number(m[1]), m[2].trim());
  return map;
}

// ------------------------------------------------------------ PNG

/** Larghezza e altezza (px) di un PNG, dalla testata IHDR. */
export function pngSize(bytes) {
  if (bytes.readUInt32BE(0) !== 0x89504e47) throw new Error("non è un PNG");
  return { w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20) };
}

// ------------------------------------------------------------ impaginazione

const BODY = 9.5;
const SMALL = 8;
const TABLE = 8.5;
const LEAD = 1.4; // interlinea, in corpi
const pt2mm = (pt) => pt * (25.4 / 72);

async function layout(lang) {
  LANG = lang;
  const L = await moduleL();
  const { A4, MARGIN, WIDTH, RED, GREY, charMm } = L;
  const tx = T[lang];
  const pages = [];
  /** I byte di ogni PNG, letti una volta: pagesPdf incorpora una volta sola gli stessi byte. */
  const png = new Map();
  const light = new Map();
  const toc = [];
  const TOP = MARGIN + 14;
  const BOTTOM = A4.h - MARGIN - 6;
  let items = null;
  let y = 0;

  const newPage = () => {
    items = [];
    pages.push(items);
    // la testata: logo, nome del programma, titolo del manuale, la riga rossa
    items.push({ k: "logo", x: MARGIN, y: MARGIN, size: 8 });
    items.push({ k: "text", x: MARGIN + 11, y: MARGIN + 3.6, size: 10, text: "NOVAstitch Designer", bold: true, color: RED });
    items.push({ k: "text", x: MARGIN + 11, y: MARGIN + 7.4, size: SMALL, text: tx.manual, color: GREY });
    items.push({ k: "rect", x: MARGIN, y: MARGIN + 9.5, w: WIDTH, h: 0.4, fill: RED });
    y = TOP;
  };
  const room = (h) => {
    if (y + h > BOTTOM) newPage();
  };
  const lineH = (size) => pt2mm(size) * LEAD;

  /** Pezzi di testo a capo su righe di `chars` caratteri: [[{text, bold}]]. */
  function wrapRuns(runs, chars) {
    // le parole; i pezzi senza spazio in mezzo (**grassetto**. o `tasto`,) restano una parola sola
    const words = [];
    let glue = false;
    for (const r of runs)
      for (const w of r.text.split(/(\s+)/)) {
        if (!w) continue;
        if (!w.trim()) {
          words.push([{ text: w, bold: r.bold }]);
          glue = false;
        } else if (glue) words[words.length - 1].push({ text: w, bold: r.bold });
        else {
          words.push([{ text: w, bold: r.bold }]);
          glue = true;
        }
      }
    const lines = [];
    let cur = [];
    let len = 0;
    const push = () => {
      while (cur.length && !cur[cur.length - 1].text.trim()) cur.pop();
      lines.push(cur);
      cur = [];
      len = 0;
    };
    for (const parts of words) {
      const size = parts.reduce((a, x) => a + x.text.length, 0);
      if (!parts[0].text.trim()) {
        if (len) {
          cur.push({ text: " ", bold: parts[0].bold });
          len++;
        }
        continue;
      }
      if (len && len + size > chars) push();
      for (const w of parts) {
        let t = w.text;
        while (len + t.length > chars && t.length) {
          const cut = Math.max(1, chars - len);
          cur.push({ text: t.slice(0, cut), bold: w.bold });
          push();
          t = t.slice(cut);
        }
        if (t) {
          cur.push({ text: t, bold: w.bold });
          len += t.length;
        }
      }
    }
    if (cur.length) push();
    return lines.length ? lines : [[]];
  }
  /** Una riga di pezzi a (x, y). */
  function drawRun(line, x, yy, size, color) {
    let col = 0;
    for (const r of line) {
      if (r.text) items.push({ k: "text", x: x + col * charMm(size), y: yy, size, text: r.text, bold: r.bold, color });
      col += r.text.length;
    }
  }
  /** Un paragrafo (o una voce di elenco) da x, largo w. */
  function para(runs, x, w, size = BODY, color) {
    const chars = Math.floor(w / charMm(size));
    for (const line of wrapRuns(runs, chars)) {
      room(lineH(size));
      y += lineH(size);
      drawRun(line, x, y - lineH(size) * 0.28, size, color);
    }
  }

  function heading(level, text, label) {
    const size = level === 1 ? 16 : level === 2 ? 12 : 10.5;
    const before = level === 1 ? 0 : level === 2 ? 5 : 3.5;
    if (level === 1) newPage();
    else room(before + lineH(size) + lineH(BODY) * 3);
    y += before;
    const chars = Math.floor(WIDTH / charMm(size));
    for (const line of wrapRuns([{ text: pdfSafe(text), bold: true }], chars)) {
      y += lineH(size);
      drawRun(line, MARGIN, y - lineH(size) * 0.28, size, level === 3 ? undefined : RED);
    }
    if (level === 1) {
      items.push({ k: "rect", x: MARGIN, y: y + 1.2, w: WIDTH, h: 0.25, fill: RED });
      y += 4;
      toc.push({ text: pdfSafe(label ?? text), page: pages.length, level: 1 });
    } else y += 1;
  }

  function list(items_) {
    for (const it of items_) {
      const indent = MARGIN + 2 + it.depth * 6;
      const mark = it.mark === "-" ? (it.depth ? "·" : "-") : it.mark;
      const textX = indent + (mark.length + 1) * charMm(BODY);
      // una voce corta non si spezza fra due pagine
      const n = wrapRuns(inline(it.text), Math.floor((MARGIN + WIDTH - textX) / charMm(BODY))).length;
      room(lineH(BODY) * (n <= 6 ? n : 1));
      const yy = y + lineH(BODY);
      items.push({ k: "text", x: indent, y: yy - lineH(BODY) * 0.28, size: BODY, text: mark, bold: it.mark !== "-" });
      para(inline(it.text), textX, MARGIN + WIDTH - textX);
      y += 0.6;
    }
    y += 1.5;
  }

  function table(rows) {
    const n = Math.max(...rows.map((r) => r.length));
    const avail = Math.floor(WIDTH / charMm(TABLE));
    const natural = Array.from({ length: n }, (_, c) => Math.max(...rows.map((r) => plain(r[c] ?? "").length)) + 2);
    let widths = natural.slice();
    while (widths.reduce((a, b) => a + b, 0) > avail) {
      const i = widths.indexOf(Math.max(...widths));
      widths[i]--;
    }
    widths = widths.map((w) => Math.max(w, 6));
    const drawRow = (cells, bold) => {
      const wrapped = widths.map((w, c) => wrapRuns(inline(cells[c] ?? "").map((r) => ({ ...r, bold: bold || r.bold })), w - 2));
      const h = Math.max(...wrapped.map((l) => l.length)) * lineH(TABLE) + 1.2;
      return { wrapped, h };
    };
    const head = drawRow(rows[0], true);
    const put = (row, bold) => {
      let x = MARGIN;
      if (bold) items.push({ k: "rect", x: MARGIN, y, w: WIDTH, h: row.h, fill: "#EEEEEE" });
      row.wrapped.forEach((lines, c) => {
        lines.forEach((line, li) => drawRun(line, x + 1, y + (li + 1) * lineH(TABLE) - lineH(TABLE) * 0.2, TABLE));
        x += widths[c] * charMm(TABLE);
      });
      y += row.h;
      items.push({ k: "rect", x: MARGIN, y, w: WIDTH, h: 0.15, fill: bold ? "#777777" : "#CCCCCC" });
    };
    // l'intestazione non resta sola in fondo alla pagina: con lei almeno la prima riga
    room(head.h + (rows.length > 1 ? drawRow(rows[1], false).h : 0) + 2);
    y += 1;
    put(head, true);
    for (const cells of rows.slice(1)) {
      const row = drawRow(cells, false);
      if (y + row.h > BOTTOM) {
        newPage();
        put(head, true);
      }
      put(row, false);
    }
    y += 3;
  }

  function image(src, alt) {
    const file = join(WIKI, src);
    if (!png.has(file)) png.set(file, readFileSync(file));
    const bytes = png.get(file);
    const { w, h } = pngSize(bytes);
    const MAXH = 125;
    const k = Math.min(WIDTH / w, 0.2, MAXH / h);
    const iw = w * k;
    const ih = h * k;
    room(ih + 3 + lineH(SMALL) * 2);
    y += 2;
    const x = MARGIN + (WIDTH - iw) / 2;
    items.push({ k: "rect", x: x - 0.3, y: y - 0.3, w: iw + 0.6, h: ih + 0.6, stroke: "#BBBBBB", lw: 0.4 });
    // B115: stessa misura in pagina, byte più leggeri (scripts/wiki/peso.mjs)
    const key = `${file}|${iw.toFixed(3)}`;
    if (!light.has(key)) light.set(key, lighter(UPNG, src, bytes, iw));
    const pic = light.get(key);
    items.push({ k: "image", x, y, w: iw, h: ih, bytes: pic.bytes, type: pic.type });
    y += ih + 1;
    if (alt) {
      const capChars = Math.floor(WIDTH / charMm(SMALL));
      for (const line of wrapRuns([{ text: pdfSafe(alt), bold: false }], capChars)) {
        y += lineH(SMALL);
        const len = line.map((r) => r.text).join("").length;
        drawRun(line, MARGIN + (WIDTH - len * charMm(SMALL)) / 2, y - lineH(SMALL) * 0.28, SMALL, GREY);
      }
    }
    y += 3;
  }

  // -------------------------------------------------------- le pagine

  const list_ = wikiPages(lang);
  const home = list_.find((p) => p.chapter === 0);
  const chapters = chapterTitles(home?.text ?? "");
  let lastChapter = -1;
  for (const page of list_) {
    const bs = blocks(page.text);
    let skipping = false;
    for (const b of bs) {
      if (b.t === "h" && b.level <= 2) skipping = page.chapter === 0 && b.level === 2 && b.text === tx.skip;
      if (skipping) continue;
      if (b.t === "h") {
        if (b.level === 1 && page.chapter !== lastChapter && page.chapter > 0) {
          lastChapter = page.chapter;
          toc.push({ text: pdfSafe(`${page.chapter}. ${chapters.get(page.chapter) ?? ""}`), page: pages.length + 1, level: 0 });
        }
        heading(b.level, b.text, page.chapter === 0 ? tx.intro : undefined);
      } else if (b.t === "p") {
        room(lineH(BODY) * 2);
        para(inline(b.text), MARGIN, WIDTH);
        y += 2;
      } else if (b.t === "list") list(b.items);
      else if (b.t === "table") table(b.rows);
      else if (b.t === "img") image(b.src, b.alt);
    }
  }
  return { L, pages, toc };
}

// ------------------------------------------------------------ copertina, indice, numeri di pagina

function front(L, lang, toc, contentPages) {
  const { A4, MARGIN, WIDTH, RED, GREY, charMm } = L;
  const tx = T[lang];
  const cover = [];
  cover.push({ k: "logo", x: (A4.w - 60) / 2, y: 70, size: 60 });
  const centre = (text, y, size, opts = {}) => cover.push({ k: "text", x: (A4.w - text.length * charMm(size)) / 2, y, size, text, ...opts });
  centre("NOVAstitch Designer", 155, 26, { bold: true, color: RED });
  centre(tx.manual, 170, 16, { bold: true });
  centre(pdfSafe(tx.version), 182, 10, { color: GREY });
  cover.push({ k: "rect", x: MARGIN + 30, y: 192, w: WIDTH - 60, h: 0.5, fill: RED });

  // l'indice: le righe divise in pagine secondo l'altezza, con il titolo di un
  // capitolo mai da solo in fondo a una pagina
  const rowH = (e) => pt2mm(e.level === 0 ? 10.5 : BODY) * 1.55 + (e.level === 0 ? 2 : 0);
  const bottom = A4.h - MARGIN - 8;
  const tocChunks = [[]];
  let fill = MARGIN + 30;
  toc.forEach((e, i) => {
    const next = toc[i + 1];
    const need = rowH(e) + (e.level === 0 && next ? rowH(next) : 0);
    if (fill + need > bottom && tocChunks.at(-1).length) {
      tocChunks.push([]);
      fill = MARGIN + 30;
    }
    tocChunks.at(-1).push(e);
    fill += rowH(e);
  });
  const tocPages = tocChunks.length;
  const offset = 1 + tocPages; // copertina + indice
  const out = [];
  for (let p = 0; p < tocPages; p++) {
    const it = [];
    it.push({ k: "logo", x: MARGIN, y: MARGIN, size: 8 });
    it.push({ k: "text", x: MARGIN + 11, y: MARGIN + 3.6, size: 10, text: "NOVAstitch Designer", bold: true, color: RED });
    it.push({ k: "text", x: MARGIN + 11, y: MARGIN + 7.4, size: SMALL, text: tx.manual, color: GREY });
    it.push({ k: "rect", x: MARGIN, y: MARGIN + 9.5, w: WIDTH, h: 0.4, fill: RED });
    it.push({ k: "text", x: MARGIN, y: MARGIN + 22, size: 16, text: tx.contents, bold: true, color: RED });
    let y = MARGIN + 30;
    for (const e of tocChunks[p]) {
      const size = e.level === 0 ? 10.5 : BODY;
      if (e.level === 0) y += 2;
      const num = String(e.page + offset);
      const x = MARGIN + (e.level === 0 ? 0 : 6);
      const chars = Math.floor((MARGIN + WIDTH - x) / charMm(size)) - num.length - 1;
      const text = e.text.length > chars ? `${e.text.slice(0, chars - 1)}…` : e.text;
      const dots = e.level === 0 ? "" : " " + ".".repeat(Math.max(0, chars - text.length - 1));
      it.push({ k: "text", x, y, size, text: text + dots, bold: e.level === 0, color: e.level === 0 ? RED : undefined });
      if (e.level !== 0) it.push({ k: "text", x: MARGIN + WIDTH, y, size, text: num, align: "right" });
      y += pt2mm(size) * 1.55;
    }
    out.push(it);
  }
  // i numeri delle pagine (non sulla copertina)
  const all = [cover, ...out, ...contentPages];
  all.forEach((it, i) => {
    if (i === 0) return;
    it.push({ k: "text", x: MARGIN + WIDTH, y: A4.h - MARGIN + 2, size: SMALL, text: String(i + 1), align: "right", color: GREY });
    it.push({ k: "text", x: MARGIN, y: A4.h - MARGIN + 2, size: SMALL, text: pdfSafe(tx.version), color: GREY });
  });
  return { all, offset };
}

/** I byte del manuale di una lingua. */
export async function buildManual(lang) {
  const { L, pages, toc } = await layout(lang);
  const { all } = front(L, lang, toc, pages);
  await checkSigns(all, lang);
  const bytes = await L.pagesPdf(all, `NOVAstitch Designer — ${T[lang].manual}`);
  // la lingua del documento (pagesPdf non la scrive)
  const { PDFDocument } = uiRequire("pdf-lib");
  const pdf = await PDFDocument.load(bytes);
  pdf.setLanguage(lang);
  return { bytes: await pdf.save(), pages: pdf.getPageCount(), file: T[lang].file };
}

// ------------------------------------------------------------ da riga di comando

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const outAt = args.indexOf("--out");
  const out = outAt >= 0 ? resolve(args[outAt + 1]) : mkdtempSync(join(tmpdir(), "nova-manuale-"));
  const langAt = args.indexOf("--lang");
  const langs = langAt >= 0 ? [args[langAt + 1]] : LANGS;
  mkdirSync(out, { recursive: true });
  for (const lang of langs) {
    const m = await buildManual(lang);
    writeFileSync(join(out, m.file), m.bytes);
    console.log(`${join(out, m.file)}: ${m.pages} pagine`);
  }
}
