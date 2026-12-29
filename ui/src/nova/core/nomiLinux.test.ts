// The Linux files' names (the human decision-maker, 04/12, 17:36, way 1): Tauri names the AppImage and the .deb after
// the Linux product name «Novastitch Designer» (src-tauri/tauri.linux.conf.json, which gives the Debian
// package «novastitch-designer»); a step of build.yml, after the upload, renames them in the release
// «NOVAstitch.Designer_…», like Windows'. Package, identifier, tauri.linux.conf.json and contents unchanged.
// The step's script is run here against a stand-in for `gh` (a release of four files, kept in a JSON file).

import { check, done } from "./testkit";
import * as childProcess from "node:child_process";
import * as fs from "node:fs";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// what the tests' Node typings leave out
const execFileSync = childProcess.execFileSync as unknown as (file: string, args: string[], opts: object) => string;
const chmodSync = (fs as unknown as { chmodSync(p: string, mode: number): void }).chmodSync;
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;

const root = path.resolve(process.cwd(), "..");
const wf = readFileSync(path.join(root, ".github/workflows/build.yml"), "utf8");
const at = wf.indexOf("      - name: Linux files named NOVAstitch");
const step = at < 0 ? "" : wf.slice(at, wf.indexOf("\n\n", at));
const tauri = wf.indexOf("uses: tauri-apps/tauri-action@v0");

// 1 the step
check(at > 0 && at > tauri && at < wf.indexOf("\n  cli:"), "1 the step is in the installers' job, after Tauri's upload");
check(/- name: Installers and pre-release\n\s+id: tauri\n\s+uses: tauri-apps\/tauri-action@v0/.test(wf), "Tauri's step has an id, for the release's id");
check(/if: runner\.os == 'Linux'/.test(step), "only on the Linux machine");
check(/RELEASE_ID: \$\{\{ steps\.tauri\.outputs\.releaseId \}\}/.test(step) && /GH_TOKEN: \$\{\{ secrets\.GITHUB_TOKEN \}\}/.test(step), "the release by its id (drafts too), with the workflow's token");
check(/startswith\("Novastitch\.Designer_"\)/.test(step) && /new="NOVAstitch\.Designer_\$\{name#Novastitch\.Designer_\}"/.test(step), "Novastitch.Designer_… → NOVAstitch.Designer_…");
check(/::error::Linux files still named Novastitch/.test(step) && /exit 1/.test(step), "a file still named Novastitch stops the build");

// 2 nothing else changes
const linux = JSON.parse(readFileSync(path.join(root, "src-tauri/tauri.linux.conf.json"), "utf8"));
const conf = JSON.parse(readFileSync(path.join(root, "src-tauri/tauri.conf.json"), "utf8"));
check(linux.productName === "Novastitch Designer" && conf.identifier === "app.novastitch.designer", "2 tauri.linux.conf.json and the identifier as they are (the package stays novastitch-designer: pacchetti.test.ts)");
check(!/productName|identifier|tauri\.linux\.conf/.test(step.replace(/^\s*#.*$/gm, "")), "the step changes only names in the release");

// 3 the script, run against a stand-in for gh
const script = step.slice(step.indexOf("run: |") + "run: |".length).replace(/^ {10}/gm, "").replace(/\$\{\{ github\.repository \}\}/g, "effepol/prova");
let jq = true;
try {
  execFileSync("jq", ["--version"], { stdio: "ignore" });
} catch {
  jq = false;
}
if (!jq) {
  console.log("—   3 lo script del passo: saltato (manca jq)");
} else {
  const dir = mkdtempSync(path.join(tmpdir(), "nomi-linux-"));
  const gh = path.join(dir, "gh");
  writeFileSync(
    gh,
    `#!/usr/bin/env bash
# a stand-in for «gh api»: the release's files in $STATE, each change written in $LOG
shift
method=GET; expr="."; target=""; field=""
while [ $# -gt 0 ]; do
  case "$1" in
    -X) method="$2"; shift 2 ;;
    --paginate) shift ;;
    --jq) expr="$2"; shift 2 ;;
    -f) field="$2"; shift 2 ;;
    *) target="$1"; shift ;;
  esac
done
case "$method" in
  GET) jq -r "$expr" "$STATE" ;;
  DELETE) id="\${target##*/}"; jq --argjson id "$id" 'map(select(.id != $id))' "$STATE" > "$STATE.t" && mv "$STATE.t" "$STATE"; echo "DELETE $id" >> "$LOG" ;;
  PATCH) id="\${target##*/}"; name="\${field#name=}"; jq --argjson id "$id" --arg n "$name" 'map(if .id == $id then .name = $n else . end)' "$STATE" > "$STATE.t" && mv "$STATE.t" "$STATE"; echo "PATCH $id $name" >> "$LOG"; jq -r --argjson id "$id" "(map(select(.id == \\$id)))[0] | $expr" "$STATE" ;;
esac
`,
  );
  chmodSync(gh, 0o755);
  const runStep = (files: { id: number; name: string }[]) => {
    const state = path.join(dir, "assets.json");
    const log = path.join(dir, "log");
    writeFileSync(state, JSON.stringify(files));
    writeFileSync(log, "");
    let ok = true;
    let out = "";
    try {
      out = execFileSync("bash", ["-c", script], { encoding: "utf8", env: { ...env, PATH: `${dir}:${env.PATH}`, STATE: state, LOG: log, RUNNER_TEMP: dir, RELEASE_ID: "7", GH_TOKEN: "x" } });
    } catch (e) {
      ok = false;
      out = String((e as { stdout?: string }).stdout ?? "") + String((e as { stderr?: string }).stderr ?? "");
    }
    return { ok, out, names: (JSON.parse(readFileSync(state, "utf8")) as { name: string }[]).map((f) => f.name).sort(), log: readFileSync(log, "utf8").trim().split("\n").filter(Boolean) };
  };
  const release = [
    { id: 1, name: "Novastitch.Designer_0.6.0_amd64.AppImage" },
    { id: 2, name: "Novastitch.Designer_0.6.0_amd64.deb" },
    { id: 3, name: "NOVAstitch.Designer_0.6.0_x64-setup.exe" },
    { id: 4, name: "NOVAstitch.Designer_0.6.0_x64_en-US.msi" },
  ];
  const a = runStep(release);
  check(a.ok && a.names.join() === "NOVAstitch.Designer_0.6.0_amd64.AppImage,NOVAstitch.Designer_0.6.0_amd64.deb,NOVAstitch.Designer_0.6.0_x64-setup.exe,NOVAstitch.Designer_0.6.0_x64_en-US.msi", `3 the four files named NOVAstitch.Designer_… (${a.names.join(", ")})`);
  check(a.log.join("|") === "PATCH 1 NOVAstitch.Designer_0.6.0_amd64.AppImage|PATCH 2 NOVAstitch.Designer_0.6.0_amd64.deb", "only the two Linux files are renamed; Windows' untouched");
  const b = runStep([{ id: 5, name: "Novastitch.Designer_0.6.0_amd64.deb" }, { id: 2, name: "NOVAstitch.Designer_0.6.0_amd64.deb" }]);
  check(b.ok && b.names.join() === "NOVAstitch.Designer_0.6.0_amd64.deb" && b.log.join("|") === "DELETE 2|PATCH 5 NOVAstitch.Designer_0.6.0_amd64.deb", "a build run again: the old renamed file gives way to the new one");
  const c = runStep([{ id: 3, name: "NOVAstitch.Designer_0.6.0_x64-setup.exe" }]);
  check(c.ok && c.log.length === 0, "no Linux files (Windows .exe only): nothing to do");
  const d = runStep([{ id: 9, name: "Novastitch.Designer_0.6.0_amd64.AppImage.tar.gz" }, { id: 8, name: "Novastitch.other" }]);
  check(!d.ok && /Linux files still named Novastitch: Novastitch\.other/.test(d.out), "a file left named Novastitch: the step fails and names it");
}

done("nomi dei file Linux");
