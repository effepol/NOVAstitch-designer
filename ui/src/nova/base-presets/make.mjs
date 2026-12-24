// Module q: base.json from the .nsd files of the base presets, which are the
// ones to change. One plain JSON because the program needs some of them at
// once, at its start, in every way it is built (Vite, esbuild, Node's tests).
//
// It also writes in each file the version of the program (nova.app.version).
//
// Use, from anywhere: node ui/src/nova/base-presets/make.mjs

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const FILES = ["telai", "telai-macchine", "varieta"];

/** The text of base.json: each file's presets, one a line. */
export function baseJson() {
  const files = FILES.map((f) => {
    const { presets, license } = JSON.parse(readFileSync(path.join(here, `${f}.nsd`), "utf8"));
    // the licence of the file goes with each preset (SPEC §14), so a copy of one has it
    return `  ${JSON.stringify(f)}: [\n${presets.map((p) => `    ${JSON.stringify(license && !p.license ? { ...p, license } : p)}`).join(",\n")}\n  ]`;
  });
  return `{\n${files.join(",\n")}\n}\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { version } = JSON.parse(readFileSync(path.join(here, "../../../package.json"), "utf8"));
  for (const f of FILES) {
    const file = path.join(here, `${f}.nsd`);
    const text = readFileSync(file, "utf8");
    if (JSON.parse(text).nova.app.version !== version) writeFileSync(file, text.replace(/("app": \{[^}]*"version": )"[^"]*"/, (_m, a) => a + JSON.stringify(version)));
  }
  writeFileSync(path.join(here, "base.json"), baseJson());
}
