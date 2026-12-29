// Module q: the varieties' catalogue: its place in the Help menu, the PDF in the
// program's language, the message without it, and the build that gets the files.

import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { check, done } from "../core/testkit";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import { setLanguage, t } from "../core/i18n";
import type { ManualDeps } from "../core/manual";
import { useStore } from "../../store";
import { CATALOGUE_FILES, openCatalogue } from "./catalogue";

type Get = (url: string) => Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<Uint8Array> }>;
interface Script {
  RELEASE: string;
  FILES: Record<string, string>;
  getCatalogue(out: string, o?: { files?: Record<string, string>; from?: string; get?: Get; wait?: number }): Promise<string[]>;
}
const root = path.resolve(process.cwd(), "..");

async function run() {
  for (const lang of ["it", "en"] as const) {
    setLanguage(lang);
    const help = (buildMenus().Help as MenuItem[]).filter((m): m is Exclude<MenuItem, string> => typeof m !== "string").map((m) => m.label);
    check(help.indexOf(t("core.help.varieties")) === help.indexOf(t("core.help.wiki")) + 1 && help.indexOf(t("core.help.wiki")) > 0, `${lang}: «${t("core.help.varieties")}» in the Help menu, after the wiki`);
    const opened: string[] = [];
    const deps = (there: boolean, reader = true): ManualDeps => ({
      resource: async (rel) => (there ? `/app/${rel}` : null),
      openPath: async (p) => {
        if (!reader) throw new Error("no reader");
        opened.push(p);
      },
      openUrl: async (u) => void opened.push(u),
    });
    const said = () => useStore.getState().toasts.filter((x) => x.text === t("q.w.catalogue.missing")).length;
    check((await openCatalogue(deps(true))) && opened.join() === `/app/manuals/${CATALOGUE_FILES[lang]}` && said() === 0, `${lang}: opens ${CATALOGUE_FILES[lang]}`);
    check(!(await openCatalogue(deps(false))) && said() >= 1 && opened.length === 1, `${lang}: without the file, it says so`);
    check(!(await openCatalogue(deps(true, false))) && opened.length === 1, `${lang}: without a PDF reader, the same`);
  }

  const s = (await import(`file:///${path.join(root, "scripts/variety-catalogue.mjs").replace(/\\/g, "/").replace(/^\//, "")}`)) as Script;
  check(Object.keys(s.FILES).join() === Object.values(CATALOGUE_FILES).join() && Object.values(s.FILES).every((x) => /^[0-9a-f]{64}$/.test(x)), "the build gets the files the program opens, each with its sum");
  check(/ && node scripts\/variety-catalogue\.mjs --out src-tauri\/manuals$/.test(JSON.parse(readFileSync(path.join(root, "src-tauri/tauri.conf.json"), "utf8")).build.beforeBuildCommand), "after the manuals, in their folder");

  const out = mkdtempSync(path.join(tmpdir(), "nova-catalogue-"));
  const good = new Uint8Array([1, 2, 3]);
  const files = { "a.pdf": createHash("sha256").update(good).digest("hex") };
  let asked: string[] = [];
  const server = (answers: (Uint8Array | number)[]): Get => async (url) => {
    asked.push(url);
    const a = answers.length > 1 ? answers.shift()! : answers[0];
    return typeof a === "number" ? { ok: false, status: a, arrayBuffer: async () => new Uint8Array() } : { ok: true, status: 200, arrayBuffer: async () => a };
  };
  const fails = (get: Get) => s.getCatalogue(out, { files, from: "x", get, wait: 0 }).then(() => "", (e: Error) => e.message);
  check(/404/.test(await fails(server([404]))) && asked.join() === "x/a.pdf,x/a.pdf,x/a.pdf" && !existsSync(path.join(out, "a.pdf")), "not there: three tries, then an error");
  check(/SHA-256/.test(await fails(server([new Uint8Array([9])]))) && !existsSync(path.join(out, "a.pdf")), "another file under that name: refused, nothing kept");
  check((await fails(server([503, good]))) === "" && readFileSync(path.join(out, "a.pdf")).length === 3, "a try that fails and one that does not: kept");
  asked = [];
  check((await fails(server([404]))) === "" && asked.length === 0, "already there: not asked again");
  writeFileSync(path.join(out, "a.pdf"), "old");
  check((await fails(server([good]))) === "" && readFileSync(path.join(out, "a.pdf")).length === 3, "one of another catalogue: replaced");
  setLanguage("en");
  done("varieties catalogue");
}
void run();
