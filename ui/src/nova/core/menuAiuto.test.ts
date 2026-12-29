// The Help menu (the human decision-maker, 04/12, 07:33): «Manuale (PDF)» opens the manual in the program's
// language in the PDF reader, from the installer's resources; «Wiki di NOVAstitch» opens the wiki on
// GitHub; «Documentazione di Ink/Stitch» is gone (eccezioni-i3.json, «tolte»).

import { readFileSync } from "node:fs";
import path from "node:path";
import { check, done } from "./testkit";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import { t as coreT, setLanguage } from "./i18n";
import { MANUAL_FILES, openManual, openWiki, wikiUrl, type ManualDeps } from "./manual";
import it from "../i18n/filum/it.json";
import en from "../i18n/filum/en.json";
import eccezioni from "../i18n/filum/eccezioni-i3.json";

type Item = Exclude<MenuItem, string>;
const root = path.resolve(process.cwd(), "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

// the menu
for (const lang of ["it", "en"] as const) {
  setLanguage(lang);
  const help = (buildMenus().Help as MenuItem[]).filter((m): m is Item => typeof m !== "string");
  const manual = help.find((m) => m.label === coreT("core.help.manual"));
  const wiki = help.find((m) => m.label === coreT("core.help.wiki"));
  check(!!manual && manual.nova === "core" && !!wiki && wiki.nova === "core", `${lang}: «${coreT("core.help.manual")}» and «${coreT("core.help.wiki")}», marked as NOVAstitch's`);
  check(help.indexOf(wiki!) === help.indexOf(manual!) + 1, `${lang}: the wiki right after the manual`);
  check(!help.some((m) => /ink\/stitch/i.test(m.label)), `${lang}: no Ink/Stitch documentation`);
}
setLanguage("it");
check(coreT("core.help.manual") === "Manuale (PDF)" && coreT("core.help.wiki") === "Wiki di NOVAstitch", "Italian: «Manuale (PDF)», «Wiki di NOVAstitch»");

// the removed key
check(!("filum.menu.ink_stitch_documentation" in it) && !("filum.menu.ink_stitch_documentation" in en), "the Ink/Stitch key is out of both catalogues");
const tolta = (eccezioni.tolte as { chiave: string; schermate?: string[]; motivo?: string }[]).find((x) => x.chiave === "filum.menu.ink_stitch_documentation");
check(!!tolta && tolta.schermate?.join() === "menu/8" && tolta.motivo === "manda alla documentazione di un altro programma", "eccezioni «tolte»: the Help menu (menu/8), the reason");

// opening the manual
const fake = (installed: boolean, readerFails = false) => {
  const calls: string[] = [];
  const deps: ManualDeps = {
    resource: async (rel) => (installed ? `/opt/novastitch/${rel}` : null),
    openPath: async (p) => {
      if (readerFails) throw new Error("no reader");
      calls.push(`path ${p}`);
    },
    openUrl: async (u) => void calls.push(`url ${u}`),
  };
  return { deps, calls };
};
const run = async () => {
  for (const lang of ["it", "en"] as const) {
    setLanguage(lang);
    const a = fake(true);
    check((await openManual(a.deps)) === "pdf" && a.calls.join() === `path /opt/novastitch/manuals/${MANUAL_FILES[lang]}`, `${lang}: the installed ${MANUAL_FILES[lang]}`);
    const b = fake(false);
    check((await openManual(b.deps)) === "wiki" && b.calls.join() === `url ${wikiUrl(lang)}`, `${lang}: outside the app, the wiki`);
    const c = fake(true, true);
    check((await openManual(c.deps)) === "wiki" && c.calls.join() === `url ${wikiUrl(lang)}`, `${lang}: the PDF won't open (dev build), the wiki`);
    const d = fake(true);
    await openWiki(d.deps);
    check(d.calls.join() === `url https://github.com/effepol/novastitch-designer/wiki/00-home.${lang}`, `${lang}: the GitHub Wiki's home page in the language`);
    check(read(`docs/wiki/00-home.${lang}.md`).length > 0, `${lang}: docs/wiki/00-home.${lang}.md exists (copied to the GitHub Wiki as 00-home.${lang})`);
  }
  setLanguage("it");

  // the build: manuals made by pdf.mjs, installed as resources, openable
  const pdf = read("scripts/wiki/pdf.mjs");
  check(pdf.includes(`file: "${MANUAL_FILES.it}"`) && pdf.includes(`file: "${MANUAL_FILES.en}"`), "pdf.mjs writes the file names manual.ts opens");
  const conf = JSON.parse(read("src-tauri/tauri.conf.json"));
  check(/node scripts\/wiki\/pdf\.mjs --out src-tauri\/manuals/.test(conf.build.beforeBuildCommand), "the build makes the manuals into src-tauri/manuals");
  check(conf.bundle.resources?.["manuals/*"] === "manuals/", "the installer carries them in manuals/");
  const cap = read("src-tauri/capabilities/default.json");
  check(/"opener:allow-open-path",\s*"allow":\s*\[\{\s*"path":\s*"\$RESOURCE\/manuals\/\*"/.test(cap), "the app may open only the installed manuals");
  check(/\/src-tauri\/manuals\/\*\.pdf/.test(read(".gitignore")), "the made PDFs are not committed");
  done("menu Aiuto: manuale PDF, wiki, niente Ink/Stitch");
};
void run();
