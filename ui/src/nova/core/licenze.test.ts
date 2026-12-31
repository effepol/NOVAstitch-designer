// Help › Licences (module 0, request of 24/11): the list is generated again
// (npm run licenses) so it has pdf-lib (MIT, module l's work sheet), and
// NOTICE counts the same packages and crates as the list.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), "..");
const list = JSON.parse(readFileSync(path.join(root, "ui/public/licenses/third-party.json"), "utf8")) as { npm: { name: string; license: string }[]; cargo: { name: string }[]; ported: { name: string; version: string; license: string; note?: string; files: { text: string }[] }[]; texts: Record<string, string> };
const pdf = list.npm.find((p) => p.name === "pdf-lib");
check(!!pdf && pdf.license === "MIT", "pdf-lib is in Help › Licences, MIT");
const deps = Object.keys(JSON.parse(readFileSync(path.join(root, "ui/package.json"), "utf8")).dependencies ?? {});
check(deps.every((d) => d.startsWith("@types/") || list.npm.some((p) => p.name === d)), "every dependency of the interface is in the list");
const notice = readFileSync(path.join(root, "NOTICE"), "utf8");
check(notice.includes(`${list.npm.length} pacchetti npm e ${list.cargo.length} crate Rust`) && notice.includes(`${list.npm.length} npm packages and ${list.cargo.length} Rust crates`), `NOTICE counts the list: ${list.npm.length} npm packages, ${list.cargo.length} crates`);

// B337: code of others ported by our own modules: each in Help › Licences with its whole licence text, and in NOTICE;
// the ported file is there and names its source
for (const [name, version, license, file, copyright, end] of [
  ["Pillow", "13.0.0", "MIT-CMU", "ui/src/nova/font-creator/uscita.ts", "Copyright © 1997-2011 by Secret Labs AB", "PERFORMANCE OF THIS SOFTWARE."],
  ["kurbo", "0.13.1", "Apache-2.0 OR MIT", "ui/src/nova/optimizer/outline.ts", "Copyright (c) 2018 Raph Levien", "DEALINGS IN THE SOFTWARE."],
  ["NetworkX", "3.7", "BSD-3-Clause", "ui/src/nova/optimizer/blossom.ts", "Copyright (c) 2004-2026, NetworkX Developers", "POSSIBILITY OF SUCH DAMAGE."],
]) {
  const p = list.ported.find((x) => x.name === name);
  const text = p ? (list.texts[p.files[0]?.text] ?? "") : "";
  check(!!p && p.version === version && p.license === license && !!p.note?.includes(file), `${name} ${version} is in Help › Licences as ported code (${license})`);
  check(text.includes(copyright) && text.includes(end), `${name}: its whole licence text, with its copyright`);
  check(notice.includes(`${name}: `) && notice.includes(file) && notice.includes(copyright), `${name} is in NOTICE, with the ported file and its copyright`);
  check(readFileSync(path.join(root, file), "utf8").includes(name), `${file} names ${name}`);
}
for (const file of ["crates/core/src/stitches/travel.rs", "ui/src/lib/autoSatin.ts"]) check(notice.includes(file) && !!list.ported.find((x) => x.name === "NetworkX")?.note?.includes(file) && /networkx/i.test(readFileSync(path.join(root, file), "utf8")), `${file}, adapted from NetworkX in Filum: in NOTICE and in Help › Licences`);
check(notice.includes("IN NO EVENT SHALL SECRET LABS AB OR THE AUTHOR BE LIABLE"), "Pillow's licence text is in NOTICE too");

done("elenco delle licenze");
