// Module 0 for module p (the human decision-maker, 05/12), PR 0-D: the hooks of the assistant bridge in Filum's files.
// The bridge's own files (crates/nova-ponte, src-tauri/src/nova_ponte.rs, crates/cli/src/mcp.rs) start
// almost empty, with the signatures module p gave, and module p writes them; the hooks stay module 0's.
// novastitch.exe goes into the Windows installer only; the desktop part is compiled by the checks.

import { check, done } from "./testkit";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
const code = (s: string) => s.replace(/^\s*(\/\/|#).*$/gm, "");

// 1 the crate and the three files exist
for (const f of ["crates/nova-ponte/Cargo.toml", "crates/nova-ponte/src/lib.rs", "src-tauri/src/nova_ponte.rs", "crates/cli/src/mcp.rs"]) check(existsSync(path.join(root, f)), `1 ${f} exists`);
const ponteToml = read("crates/nova-ponte/Cargo.toml");
check(/name = "nova-ponte"/.test(ponteToml) && /serde_json\.workspace = true/.test(ponteToml) && /getrandom = /.test(ponteToml), "nova-ponte: serde_json and getrandom");
check(!/tauri/.test(code(ponteToml)), "nova-ponte does not depend on Tauri (the command line uses it too)");

// 2 the hooks
const ws = read("Cargo.toml");
check(/members = \[[^\]]*"crates\/nova-ponte"[^\]]*\]/.test(ws), "2 the workspace has crates/nova-ponte (its tests run in npm test)");
check(/nova-ponte = \{ path = "\.\.\/crates\/nova-ponte" \}/.test(read("src-tauri/Cargo.toml")), "the desktop app depends on nova-ponte");
check(/nova-ponte = \{ path = "\.\.\/nova-ponte" \}/.test(read("crates/cli/Cargo.toml")), "the command line depends on nova-ponte");
const lib = code(read("src-tauri/src/lib.rs"));
check(/^mod nova_ponte;$/m.test(lib), "lib.rs: mod nova_ponte");
// 17/12: in the one setup, after the window is shown (avvioFinestra w.1–w.3)
check(/\.setup\(\|app\| \{[\s\S]*?nova_ponte::init\(app\)\s*\}\)/.test(lib), "lib.rs: nova_ponte::init in the setup");
for (const c of ["nova_ponte_start", "nova_ponte_stop", "nova_ponte_reply", "nova_ponte_cli_path"]) check(new RegExp(`generate_handler!\\[[^\\]]*nova_ponte::${c}\\b`).test(lib), `lib.rs: the command ${c}`);
const ponte = read("src-tauri/src/nova_ponte.rs");
check(/pub fn init\(_?app: &mut tauri::App\) -> Result<\(\), Box<dyn std::error::Error>>/.test(ponte), "nova_ponte::init has module p's signature");
const main = code(read("crates/cli/src/main.rs"));
check(/^mod mcp;$/m.test(main) && /Some\("mcp"\) => mcp::run\(\)\?,/.test(main), "main.rs: novastitch mcp");
check(/pub fn run\(\) -> Result<\(\), String>/.test(read("crates/cli/src/mcp.rs")), "mcp::run has module p's signature");

// 3 novastitch.exe in the Windows installer only
const win = JSON.parse(read("src-tauri/tauri.windows.conf.json"));
check(JSON.stringify(win) === JSON.stringify({ bundle: { externalBin: ["binaries/novastitch"] } }), "3 tauri.windows.conf.json: only externalBin binaries/novastitch");
check(!/externalBin/.test(read("src-tauri/tauri.conf.json")) && !/externalBin/.test(read("src-tauri/tauri.linux.conf.json")), "no externalBin for Linux (its package would look for a file that is not there)");
const wf = read(".github/workflows/build.yml");
const at = wf.indexOf("      - name: novastitch.exe for the Windows installer");
const step = at < 0 ? "" : wf.slice(at, wf.indexOf("\n\n", at));
check(at > 0 && at < wf.indexOf("uses: tauri-apps/tauri-action@v0") && at > wf.indexOf("\n  build:"), "build.yml: novastitch.exe is built in the installers' job, before Tauri bundles");
check(/if: runner\.os == 'Windows'/.test(step), "only on the Windows machine");
check(/cargo build --release --locked -p filum-cli/.test(step) && /cp target\/release\/novastitch\.exe "src-tauri\/binaries\/novastitch-\$triple\.exe"/.test(step), "the command line, under the name Tauri looks for");
check(read(".gitignore").split("\n").includes("/src-tauri/binaries"), "the built binary is not committed");

// 4 the desktop part is compiled by the checks, on every pull request (the assistant's branch too)
const tw = read(".github/workflows/test.yml");
const ct = tw.indexOf("      - name: Desktop part compiles (src-tauri)");
const cstep = ct < 0 ? "" : tw.slice(ct, tw.indexOf("\n\n", ct));
check(ct > 0 && /cargo check --locked -p novastitch-designer/.test(cstep) && /libwebkit2gtk-4\.1-dev/.test(cstep), "4 test.yml: cargo check of the desktop part, with WebKit");
check(/\n  desktop:\n    needs: scope\n    if: needs\.scope\.outputs\.wiki_only != 'true'\n/.test(tw.slice(0, ct)), "skipped only for a wiki-only change");
check(/^on:\n  pull_request:\n/m.test(tw), "the checks run on every pull request, whatever its base");

done("ponteAgganci");
