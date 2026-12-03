// Module l, the keyboard shortcuts (Architect, 02/12 evening): one list for the
// window and the PDF; the PDF in English then Italian, each language from a new
// page on one or two pages (2 to 4 in all), no group split between pages, never
// under 9 pt, descriptions shortened only past two pages; every entry in both
// languages; every key bound in the program is in the list; l.shortcuts.pdf.

import { check, done } from "../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { useStore } from "../../store";
import { runCommand } from "../core/commands";
import { setLanguage } from "../core/i18n";
import { registerDrawingTool, registerMenuItem } from "../core/registry";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import type { SheetIo } from "./export";
import { install } from "./install";
import { setFilumShortcuts, type ShortcutGroup } from "../core/shortcuts";
import { t as tf } from "../i18n/filum";
import { shortcutGroups, shortcutGroupsShown } from "./shortcuts";
import { MIN_PT, layoutShortcuts, pdfText, type ShortcutsLayout } from "./shortcutsLayout";
import { shortcutsPdf } from "./shortcutsPdf";
import type { Item } from "./layout";
import { design, line, thread } from "./testkit";

type Text = Extract<Item, { k: "text" }>;
const textsOf = (page: Item[]) => page.filter((i): i is Text => i.k === "text");

/** Every group and row of `groups` on `page`: the title, the keys whole, the description whole or cut with «…». */
function onPage(page: Item[], groups: ReturnType<typeof shortcutGroupsShown>): string[] {
  const texts = textsOf(page);
  const by = (ref: string) => texts.filter((x) => x.ref === ref).map((x) => x.text).join(" ");
  const missing: string[] = [];
  groups.forEach((g, gi) => {
    if (by(`${gi}`) !== pdfText(g.group)) missing.push(g.group);
    g.rows.forEach(([k, v], ri) => {
      const key = by(`${gi}.${ri}:key`);
      const desc = by(`${gi}.${ri}:desc`);
      const full = pdfText(v).split(/\s+/).join(" ");
      const ok = key === pdfText(k) && (desc === full || (desc.endsWith("…") && desc.length > 1 && full.startsWith(desc.slice(0, -1).trimEnd())));
      if (!ok) missing.push(`${k} | ${v} (pagina: «${key}» «${desc}»)`);
    });
  });
  return missing;
}

/** The pages of `lang`. */
const pagesIn = (lay: ShortcutsLayout, lang: "en" | "it") => lay.pages.filter((_, i) => lay.langs[i] === lang);

function checkLayout(lay: ShortcutsLayout, what: string) {
  const n = { en: pagesIn(lay, "en").length, it: pagesIn(lay, "it").length };
  const order = lay.langs.join(",");
  check(lay.pages.length >= 2 && lay.pages.length <= 4 && n.en >= 1 && n.en <= 2 && n.it >= 1 && n.it <= 2 && order === [...Array(n.en).fill("en"), ...Array(n.it).fill("it")].join(","), `${what}: da 2 a 4 pagine, l'inglese prima, l'italiano comincia su una pagina nuova (${order})`);
  const head = (p: Item[]) => textsOf(p).find((x) => x.size === 10 && x.bold && !x.ref)?.text ?? "";
  const titles = lay.pages.map(head);
  const expect = [...pagesIn(lay, "en").map((_, i) => (i ? "Keyboard shortcuts (continued)" : "Keyboard shortcuts")), ...pagesIn(lay, "it").map((_, i) => (i ? "Scorciatoie da tastiera (segue)" : "Scorciatoie da tastiera"))];
  check(titles.join("|") === expect.join("|") && lay.pages.every((p) => p.some((i) => i.k === "logo")), `${what}: logo e titolo su ogni pagina, «(continued)» / «(segue)» sulla seconda (${titles.join(" | ")})`);
  for (const lang of ["en", "it"] as const) {
    const pages = pagesIn(lay, lang);
    const m = onPage(pages.flat(), shortcutGroupsShown(lang));
    check(m.length === 0, `${what}: ogni voce dell'elenco in ${lang === "en" ? "inglese" : "italiano"}${m.length ? `; mancano ${m.slice(0, 3).join("; ")}` : ""}`);
    // a group on one page only
    const pageOf = new Map<string, Set<number>>();
    pages.forEach((p, pi) => textsOf(p).forEach((x) => x.ref && (pageOf.get(x.ref.split(".")[0]) ?? pageOf.set(x.ref.split(".")[0], new Set()).get(x.ref.split(".")[0])!).add(pi)));
    const split = [...pageOf].filter(([, set]) => set.size > 1).map(([g]) => g);
    check(pageOf.size > 0 && split.length === 0, `${what}: nessun gruppo spezzato fra due pagine (${lang})${split.length ? `: ${split.join(", ")}` : ""}`);
  }
  const rows = lay.pages.flatMap(textsOf).filter((x) => x.ref?.includes(":"));
  check(rows.length > 0 && rows.every((x) => x.size >= MIN_PT) && lay.sizes.every((s) => s >= MIN_PT), `${what}: mai sotto i 9 pt (${lay.sizes.join(" / ")} pt)`);
  const inside = lay.pages.flat().every((i) => i.k !== "text" || (i.x >= 12 - 1e-9 && i.x + i.text.length * 0.6 * i.size * (25.4 / 72) <= 198 + 1e-6 && i.y <= 297 - 12 + 1e-9));
  check(inside, `${what}: tutto dentro i margini della pagina`);
}

// Filum's list: Dialogs.tsx hands it over when it loads (it does not load in Node: the digitizer),
// so its SHORTCUTS is taken from its source, the same array with the same t() keys
const dialogs = readFileSync(path.resolve(process.cwd(), "src/components/Dialogs.tsx"), "utf8");
const from = dialogs.indexOf("const SHORTCUTS = ");
const literal = dialogs.slice(dialogs.indexOf("=> [", from) + 3, dialogs.indexOf("\n];", from) + 2);
const filumList = () => new Function("t", `return ${literal}`)(tf) as ShortcutGroup[];
setFilumShortcuts(filumList);

(async () => {
  setLanguage("it");
  // a file system in memory for the command (what the user would pick)
  const saved: { suggested: string; bytes: Uint8Array }[] = [];
  const toasts: string[] = [];
  let pick: string | null = "/scelta/tasti.pdf";
  const io: SheetIo = {
    plan: async () => {
      throw new Error("no plan needed");
    },
    write: async () => {
      throw new Error("never written without asking");
    },
    saveAs: async (suggested, b) => {
      if (pick) saved.push({ suggested, bytes: b });
      return pick;
    },
    toast: (text) => void toasts.push(text),
  };
  check(shortcutGroups().length === 9 && !shortcutGroups().some((g) => g.rows.some((r) => r[2])), "prima del modulo l: l'elenco di Filum, 9 gruppi");
  const off = install(io);
  const rowsL = shortcutGroups().flatMap((g) => g.rows.filter((r) => r[2] === "l").map((r) => `${g.group}: ${r[0]}`));
  check(rowsL.join() === "Ovunque: Ctrl+Shift+P,Ovunque: Ctrl+Y,Vista: Ctrl+\\", `il modulo l è la fonte dell'elenco unico: aggiunge i tasti che la finestra di Filum non diceva (${rowsL.join(", ")})`);

  // ---- the PDF: English first, then Italian from a new page, 2 to 4 A4 pages
  let lay = layoutShortcuts();
  checkLayout(lay, "elenco di oggi");
  const inLang = (lang: "en" | "it") => pagesIn(lay, lang).flatMap(textsOf).map((x) => x.text).join("\n");
  check(inLang("en").includes("Everywhere") && !inLang("en").includes("Ovunque") && inLang("it").includes("Ovunque") && !inLang("it").includes("Everywhere"), "le pagine inglesi in inglese, le italiane in italiano");
  check(lay.shortened.every((n) => n === 0), `con l'elenco vero nessuna descrizione accorciata (${lay.pages.length} pagine, ${lay.sizes.join(" / ")} pt)`);
  check(lay.pages.every((p) => textsOf(p).filter((x) => x.ref && !x.ref.includes(":")).every((x) => x.color === "#CC1219" && x.bold)) && textsOf(lay.pages[0]).filter((x) => x.ref?.includes(":")).every((x) => !x.color), "titoli dei gruppi rossi #CC1219, testo nero");
  const bytes = await shortcutsPdf();
  const pdf = await PDFDocument.load(bytes);
  check(new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-" && pdf.getPageCount() === lay.pages.length, `il PDF ha le pagine dell'impaginazione (${pdf.getPageCount()})`);
  check(pdf.getPages().every((p) => Math.abs(p.getWidth() - 595.28) < 0.1 && Math.abs(p.getHeight() - 841.89) < 0.1), "pagine A4");
  // Courier writes every character of both pages: Italian accents included, nothing becomes «?»
  const courier = await (await PDFDocument.create()).embedFont(StandardFonts.Courier);
  const bad = [...new Set(lay.pages.flatMap(textsOf).flatMap((x) => [...x.text]))].filter((ch) => {
    try {
      courier.encodeText(ch);
      return false;
    } catch {
      return true;
    }
  });
  check(bad.length === 0 && /[àèéìòù]/.test(inLang("it")), `monospace Courier, accenti italiani compresi${bad.length ? `: non scrivibili ${bad.join(" ")}` : ""}`);

  // ---- the window shows the same list (module 0's Dialogs.tsx, read here: it does not load in Node)
  const win = dialogs.slice(dialogs.indexOf("export function ShortcutsDialog"));
  check(/setFilumShortcuts\(SHORTCUTS\)/.test(dialogs) && /const groups = shortcutGroups\(\)/.test(win) && !/SHORTCUTS\(\)/.test(win), "la finestra mostra lo stesso elenco: legge shortcutGroups(), come il PDF");

  // ---- every key bound to a command is in the list
  setLanguage("en");
  const norm = (combo: string): string => {
    let c = combo.trim().replace(/⇧/g, "Shift+").replace(/⌘/g, "Ctrl+").replace(/−/g, "-").replace(/←/g, "ArrowLeft").replace(/→/g, "ArrowRight");
    if (c === "+") return "+";
    if (c.endsWith("++")) c = `${c.slice(0, -2)}+plus`;
    const parts = c.split("+").map((p) => p.trim().toLowerCase());
    const key = { del: "delete", esc: "escape", plus: "+" }[parts[parts.length - 1]] ?? parts[parts.length - 1];
    const mods = ["ctrl", "alt", "shift"].filter((m) => parts.slice(0, -1).includes(m));
    return [...mods, key].join("+");
  };
  const listed = new Set<string>();
  for (const g of shortcutGroups())
    for (const [cell, desc] of g.rows) {
      const combos: string[] = [];
      for (const piece of cell.split(" · ")) {
        const parts = piece.split(" / ").map((p) => p.trim().split(" ")[0]);
        const prefix = /^((?:Ctrl|Alt|Shift)\+)+/.exec(parts[0])?.[0] ?? "";
        for (const p of parts) {
          if (/^arrows$/i.test(p)) combos.push("ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown");
          else combos.push(p.length === 1 && prefix && p !== "+" ? prefix + p : p);
        }
      }
      // «(Shift)», «Shift: save as»: the same keys with Shift do the other thing
      const withShift = /\(Shift\)|Shift:/.test(cell + " " + desc);
      for (const c of combos) {
        listed.add(norm(c));
        if (withShift) listed.add(norm(c.replace(/^((?:Ctrl|Alt)\+)*/, (m) => `${m}Shift+`)));
      }
    }
  const bound = new Set<string>();
  // the keys of App.tsx's useShortcuts
  const app = readFileSync(path.resolve(process.cwd(), "src/App.tsx"), "utf8");
  const body = app.slice(app.indexOf("function useShortcuts"), app.indexOf("function ViewModes"));
  for (const m of /const TOOL_KEYS[^=]*=\s*\{([^}]*)\}/.exec(app)?.[1].matchAll(/(\w)\s*:/g) ?? []) bound.add(m[1]);
  const mapStart = body.indexOf("const map: Record");
  const mapEnd = body.indexOf("};", mapStart);
  // the same key with Shift on a US keyboard; «=» is the «+» key without Shift
  const shifted: Record<string, string> = { "}": "shift+]", "{": "shift+[", ")": "shift+0", "=": "+" };
  for (const l of body.slice(mapStart, mapEnd).split("\n")) {
    const m = /^\s*(?:"([^"]+)"|(\w)):/.exec(l);
    if (!m) continue;
    const k = m[1] !== undefined ? (JSON.parse(`"${m[1]}"`) as string) : m[2];
    bound.add(`ctrl+${shifted[k] ?? k}`);
    if (l.includes("e.shiftKey")) bound.add(`ctrl+shift+${k}`);
    if (l.includes("e.altKey")) bound.add(`ctrl+alt+${k}`);
  }
  // the Ctrl blocks before the map (group, join, compound, properties)
  for (const block of body.slice(0, mapStart).split("if (mod && ").slice(1)) {
    const cond = block.slice(0, block.indexOf("{"));
    const inner = block.slice(0, block.indexOf("return;"));
    for (const m of cond.matchAll(/k === "([^"]+)"/g)) {
      const base = cond.includes("e.shiftKey") ? `ctrl+shift+${m[1]}` : `ctrl+${m[1]}`;
      bound.add(base);
      if (/if \(e\.shiftKey\)/.test(inner)) bound.add(`ctrl+shift+${m[1]}`);
      if (/if \(e\.altKey\)/.test(inner)) bound.add(`ctrl+alt+${m[1]}`);
      if (/if \(e\.altKey && e\.shiftKey\)/.test(inner)) bound.add(`ctrl+alt+shift+${m[1]}`);
    }
  }
  // the keys without Ctrl, after the map
  const after = body.slice(mapEnd);
  for (const l of after.split("\n").filter((x) => /if \(/.test(x))) {
    for (const m of l.matchAll(/k === "([^"]+)"/g)) {
      const k = m[1];
      if (shifted[k]) bound.add(shifted[k]);
      else if (/&& e\.altKey/.test(l)) bound.add(`alt+${k}`);
      else if (/&& e\.shiftKey/.test(l)) bound.add(`shift+${k}`);
      else bound.add(k);
      if (/e\.shiftKey \?/.test(l) && !shifted[k]) bound.add(`shift+${k}`);
    }
  }
  if (after.includes("nudgeBig")) for (const a of ["arrowleft", "arrowright", "arrowup", "arrowdown"]) bound.add(`shift+${a}`);
  // the menus' keys (Filum's and the registered ones)
  const walk = (items: MenuItem[]) => {
    for (const i of items) {
      if (i === "-") continue;
      if (i.kbd) bound.add(norm(i.kbd));
      if (i.sub) walk(i.sub);
    }
  };
  const menuKeys = () => Object.values(buildMenus()).forEach(walk);
  menuKeys();
  check(bound.size > 50 && ["v", "ctrl+k", "ctrl+shift+z", "ctrl+alt+shift+8", "shift+d", "alt+d", "escape", "ctrl+\\", "ctrl+shift+p"].every((k) => bound.has(k)), `tasti letti dal programma (${bound.size})`);
  const unlisted = [...bound].filter((k) => !listed.has(k));
  check(unlisted.length === 0, `ogni tasto legato a un comando è nell'elenco${unlisted.length ? `; mancano ${unlisted.join(", ")}` : ""}`);

  // ---- the Nova modules' keys, from the registry: in the list, in the window, on both pages
  // a drawing tool's key: module 0 puts it in Filum's «Tools» group (core/shortcuts.ts); once only, no NOVAstitch group for it
  const offTool = registerDrawingTool({ id: "z.tool", module: "z", label: "l.keys.panels", icon: () => null, onPointer: () => {}, key: "W" } as Parameters<typeof registerDrawingTool>[0]);
  setLanguage("it");
  const withW = shortcutGroups().flatMap((g) => g.rows.filter((r) => r[0] === "W").map(() => g.group));
  check(withW.join() === "Strumenti" && !shortcutGroups().some((g) => g.group === "NOVAstitch"), `il tasto W di uno strumento compare una sola volta, negli strumenti; nessun gruppo NOVAstitch solo per i tasti degli strumenti (${withW.join(", ")})`);
  // a menu item's key: in the NOVAstitch group, with its module
  const offs = [offTool, registerMenuItem({ id: "z.demo", module: "z", menu: "Tools", label: "l.keys.redo", kbd: "Ctrl+Alt+Shift+Q", run: () => {} })];
  const nova = shortcutGroups().find((g) => g.group === "NOVAstitch");
  check(!!nova && nova.rows.length === 1 && nova.rows[0][0] === "Ctrl+Alt+Shift+Q" && nova.rows[0][2] === "z", "il tasto di una voce di menu Nova nel gruppo NOVAstitch, con il suo modulo");
  lay = layoutShortcuts();
  checkLayout(lay, "con i tasti Nova");
  offs.forEach((off) => off());

  // a test list twice as long as the real one: each language on two pages, no group split
  const times = (k: number) => () => Array.from({ length: k }, (_, i) => filumList().map((g) => ({ ...g, group: i ? `${g.group} ${i + 1}` : g.group }))).flat();
  setFilumShortcuts(times(2));
  lay = layoutShortcuts();
  checkLayout(lay, "elenco lungo il doppio");
  check(pagesIn(lay, "en").length === 2 && pagesIn(lay, "it").length === 2 && lay.pages.length === 4, `elenco lungo il doppio: due pagine per lingua (${lay.langs.join(",")})`);
  // whole, it would be past two pages: only then, at 9 pt, the descriptions get shorter
  check(lay.shortened.every((n) => n > 0) && lay.sizes.every((sz) => sz === MIN_PT), `elenco lungo il doppio: oltre le due pagine, descrizioni accorciate a 9 pt (${lay.shortened.join(" / ")})`);
  // too long even so: an error, never a fifth page nor a row left out
  setFilumShortcuts(times(4));
  let error = "";
  try {
    layoutShortcuts();
  } catch (e) {
    error = (e as Error).message;
  }
  check(error.includes("due pagine"), `elenco lungo il quadruplo: errore, nessuna quinta pagina (${error})`);
  setFilumShortcuts(filumList);

  // ---- the command: the PDF, and the user picks where to save it
  const doc = design([line("o1", "T1", 10)], [thread("T1", "#cc0000")]);
  useStore.setState({ doc, past: [], future: [] });
  runCommand("l.shortcuts.pdf", {});
  await new Promise((r) => setTimeout(r, 50));
  check(saved.length === 1 && saved[0].suggested === "NOVAstitch-scorciatoie.pdf", `l.shortcuts.pdf chiede dove salvare (${saved[0]?.suggested})`);
  check(saved.length === 1 && (await PDFDocument.load(saved[0].bytes)).getPageCount() === layoutShortcuts().pages.length && toasts.some((x) => x.includes("tasti.pdf")), "salva il PDF e lo dice");
  check(useStore.getState().past.length === 0 && useStore.getState().doc === doc, "il disegno non cambia: nessun passo di annulla");
  pick = null;
  runCommand("l.shortcuts.pdf", {});
  await new Promise((r) => setTimeout(r, 50));
  check(saved.length === 1 && toasts.length === 1, "scelta annullata: niente file, niente avviso");
  off();
  check(!shortcutGroups().some((g) => g.rows.some((r) => r[2])), "modulo tolto: torna l'elenco di Filum");

  done("module l shortcuts");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
