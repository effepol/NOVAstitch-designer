// File ▸ «Open an example…» (board B302, rev 3067): the list is what is in the installer's folder, in the order and with
// the names of its names.json; each opens as a new design, Save asks where, the installed file is never written.

import { check, done } from "./testkit";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { useStore } from "../../store";
import { buildMenus, type MenuItem } from "../../components/menuModel";
import { saveDocument } from "../../lib/actions";
import { installFormat } from "../format/install";
import { setLanguage, t } from "./i18n";
import { exampleName, examples, loadExamples, noExamples, openExample, type ExampleDeps } from "./examples";

type Item = Exclude<MenuItem, string>;
const root = path.resolve(process.cwd(), "..");
const folder = path.join(root, "src-tauri", "examples");
const real: ExampleDeps = { list: async () => readdirSync(folder), read: async (f) => new Uint8Array(readFileSync(path.join(folder, f))) };
const none: ExampleDeps = { list: async () => Promise.reject(new Error("no folder")), read: async () => Promise.reject(new Error("no file")) };
const enc = new TextEncoder();
const s = () => useStore.getState();
const toasts: { m: string; kind?: string }[] = [];
useStore.setState({ toast: ((m: string, kind?: string) => void toasts.push({ m, kind })) as never });
let questions = 0;
let answer = true;
(globalThis as unknown as { confirm: () => boolean }).confirm = () => (questions++, answer);
const file = (): Item[] => (buildMenus().File as MenuItem[]).filter((m): m is Item => typeof m !== "string");
const item = (): Item => file().find((m) => m.label === t("core.examples.menu"))!;

void (async () => {
  setLanguage("it");
  const dir = mkdtempSync(path.join(tmpdir(), "nova-examples-"));
  const asked: string[] = [];
  const written: string[] = [];
  let target: string | null = null;
  const off = installFormat({
    fs: { write: async (p, b) => (written.push(p), writeFileSync(p, b)), read: async (p) => readFileSync(p), rename: async (a, b) => (written.push(b), writeFileSync(b, readFileSync(a)), rmSync(a)), remove: async (p) => rmSync(p, { force: true }), list: async (d) => readdirSync(d) },
    askPath: async (p) => (asked.push(p), target),
  });

  // ex.1 nothing read: the item is there, right after Open, and says that the folder is missing
  const at = file().findIndex((m) => m.label === t("core.examples.menu"));
  check(at === 2 && item().nova === "core" && !item().sub, "ex.1 «Apri un esempio…» right after «Apri», ours");
  await noExamples(none);
  check(toasts.length === 1 && toasts[0].kind === "error" && toasts[0].m === t("core.examples.missing"), "ex.1 the folder missing: a message, no silent error");

  // ex.2 the six of the installer, in their order, in the two languages
  await loadExamples(real);
  const labels = () => (item().sub as Item[]).map((m) => m.label).join(" · ");
  check(labels() === "GRAND HOTEL · AUTO trasporti · Bandiera · Dieci patch · Dividi e dirigi · Già a posto", `ex.2 Italian: ${labels()}`);
  setLanguage("en");
  check(item().label === "Open an example…" && labels() === "GRAND HOTEL · AUTO trasporti · Flag · Ten patches · Split and direct · Already right", `ex.2 English: ${labels()}`);
  setLanguage("it");
  check(item().label === "Apri un esempio…", "ex.2 «Apri un esempio…»");
  const six = [...examples()];
  await loadExamples({ list: async () => ["names.json", "z.nsd", "b.nsd", "note.txt"], read: async () => enc.encode('{"b.nsd":{"it":"Bi","en":"Bee"}}') });
  check(examples().map((e) => exampleName(e)).join() === "Bi,z", "ex.2 the list is what is in the folder: another file by its name, last; no other kind");
  await loadExamples(real);

  // ex.3 each opens as a new design, not optimised; Save asks where
  for (const e of six) {
    toasts.length = 0;
    asked.length = 0;
    written.length = 0;
    const before = readFileSync(path.join(folder, e.file));
    useStore.setState({ saved: true });
    await openExample(e, real);
    const o = s().doc.nova;
    check(s().doc.objects.length > 0 && s().filePath === null && s().saved && !s().past.length && !toasts.some((x) => x.kind === "error"), `ex.3 ${e.file}: open, with no path (${toasts.map((x) => x.m).join(" | ")})`);
    check(!(o as { optimizations?: unknown[] } | undefined)?.optimizations?.length && !s().doc.objects.some((x) => x.locked), `ex.3 ${e.file}: not optimised, nothing locked`);
    target = path.join(dir, e.file);
    check((await saveDocument()) && asked.length === 1 && !asked[0].includes("src-tauri") && written.every((p) => p.startsWith(dir)) && readFileSync(path.join(folder, e.file)).join() === before.join(), `ex.3 ${e.file}: Save asks where; the installed one is as it was`);
  }

  // ex.4 Open's question on unsaved changes: no, and the design stays
  const doc = s().doc;
  useStore.setState({ saved: false });
  questions = 0;
  answer = false;
  await openExample(six[0], real);
  check(questions === 1 && s().doc === doc, "ex.4 unsaved changes: asked once; «no» leaves the design");
  answer = true;
  await openExample(six[0], real);
  check(questions === 2 && s().doc !== doc, "ex.4 «yes» opens the example");

  // ex.5 a file that cannot be read, or damaged: a message, the design as it was
  for (const [why, deps] of [["missing", none], ["damaged", { ...real, read: async () => enc.encode("{") }]] as [string, ExampleDeps][]) {
    const was = s().doc;
    toasts.length = 0;
    await openExample(six[1], deps);
    check(toasts.length === 1 && toasts[0].kind === "error" && s().doc === was, `ex.5 ${why}: «${toasts[0]?.m}»`);
  }

  // ex.6 the installer: the folder beside the manuals, read with a permission of its own, never written
  const conf = JSON.parse(readFileSync(path.join(root, "src-tauri/tauri.conf.json"), "utf8"));
  check(conf.bundle.resources["examples/*"] === "examples/", "ex.6 the installer carries examples/");
  const caps = JSON.parse(readFileSync(path.join(root, "src-tauri/capabilities/default.json"), "utf8")).permissions as (string | { identifier: string; allow: { path: string }[] })[];
  const own = caps.flatMap((c) => (typeof c === "string" ? [] : c.allow.filter((a) => a.path.includes("examples")).map((a) => `${c.identifier} ${a.path}`)));
  check(own.join() === "fs:allow-read-dir $RESOURCE/examples,fs:allow-read-file $RESOURCE/examples/*", `ex.6 only read (${own.join()})`);

  off();
  rmSync(dir, { recursive: true, force: true });
  done("Apri un esempio");
})();
