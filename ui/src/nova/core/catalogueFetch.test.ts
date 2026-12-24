// @ts-nocheck: node APIs the interface has no types for
// NOVAstitch (module 0, contract B85): the build's download of the varieties' catalogues (scripts/catalogue/fetch.mjs).
// c.1 the right files are written, whole; c.2 files already there are not downloaded again; c.3 a file that is not the one
// expected is refused and not written; c.4 a missing release stops the build; c.5 the list in the repository is well formed.
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { check, done } from "./testkit";

const ROOT = resolve(process.cwd(), process.cwd().endsWith("ui") ? ".." : ".");
const dir = mkdtempSync(join(tmpdir(), "nova-catalogue-"));
let served: Record<string, string> = { "a.pdf": "catalogo", "b.pdf": "catalogue" };
let asked = 0;
const server = createServer((q, r) => {
  asked++;
  const body = served[(q.url ?? "").slice(1)];
  r.writeHead(body === undefined ? 404 : 200).end(body);
});
void (async () => {
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const entry = (name: string, text: string) => ({ name, bytes: text.length, sha256: createHash("sha256").update(text).digest("hex") });
  const list = join(dir, "files.json");
  writeFileSync(list, JSON.stringify({ release: "test", url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, files: { it: entry("a.pdf", "catalogo"), en: entry("b.pdf", "catalogue") } }));
  const run = (out: string) => new Promise<{ code: number; text: string }>((ok) => {
    const env = { ...process.env, HTTP_PROXY: "", HTTPS_PROXY: "", http_proxy: "", https_proxy: "" };
    execFile("node", [join(ROOT, "scripts/catalogue/fetch.mjs"), "--out", join(dir, out), "--list", list], { env }, (e, a, b) => ok({ code: e ? Number(e.code) : 0, text: a + b }));
  });

  const one = await run("one");
  check(one.code === 0 && readFileSync(join(dir, "one/a.pdf"), "utf8") === "catalogo" && readdirSync(join(dir, "one")).length === 2, `c.1 the two files, whole ${one.text}`);
  asked = 0;
  const again = await run("one");
  check(again.code === 0 && asked === 0, `c.2 already there: nothing downloaded (${asked})`);
  served = { ...served, "a.pdf": "un altro" };
  const other = await run("two");
  check(other.code === 1 && other.text.includes("SHA-256") && readdirSync(join(dir, "two")).length === 0, `c.3 another file is refused and not written ${other.text}`);
  served = {};
  const none = await run("three");
  check(none.code === 1 && none.text.includes("404"), `c.4 a missing release stops the build ${none.text}`);
  server.close();

  const real = JSON.parse(readFileSync(join(ROOT, "scripts/catalogue/files.json"), "utf8"));
  check(real.url.endsWith(`/${real.release}/`) && ["it", "en"].every((l) => /^[0-9a-f]{64}$/.test(real.files[l].sha256) && real.files[l].name.endsWith(`-${l}.pdf`)), "c.5 the list: its release, a file per language, SHA-256");
  done("the varieties' catalogues in the build");
})();
