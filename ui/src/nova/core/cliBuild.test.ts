// The command line for TIMEMACHINE (Signor Poletti, 04/12): the build workflow's «cli» option builds
// crates/cli for Linux x86_64 and publishes the `novastitch` binary alone in its own release
// cli-<tag>, a pre-release and never a draft (a draft cannot be downloaded without credentials).
// Off by default: then the workflow does exactly what it did.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), "..");
const wf = readFileSync(path.join(root, ".github/workflows/build.yml"), "utf8");
const cargo = readFileSync(path.join(root, "crates/cli/Cargo.toml"), "utf8");
const readme = readFileSync(path.join(root, "README.md"), "utf8");

// 1 the option, off by default
const opt = wf.slice(wf.indexOf("      cli:"), wf.indexOf("permissions:"));
check(/description: "cli: Linux command-line binary in its own pre-release \(cli-<tag>\)"/.test(opt) && /type: boolean\s*\n\s*default: false/.test(opt), "1 the «cli» option, off by default");

// 2 the job
const job = wf.slice(wf.indexOf("\n  cli:"));
check(/\n  cli:\n/.test(wf) && /if: \$\{\{ inputs\.cli \}\}/.test(job), "2 a job of its own, only with the option on");
check(/runs-on: ubuntu-22\.04/.test(job) && /--target x86_64-unknown-linux-gnu/.test(job) && /cargo build --release --locked -p filum-cli --target x86_64-unknown-linux-gnu/.test(job), "crates/cli in release, Linux x86_64 (ubuntu, x86_64-unknown-linux-gnu)");
check(/name = "filum-cli"/.test(cargo) && /\[\[bin\]\]\s*\nname = "novastitch"/.test(cargo), "the crate filum-cli, binary «novastitch»");
check(/"\$bin" convert schema\/examples\/completo\.nsd "\$RUNNER_TEMP\/completo\.dst"/.test(job) && /test -s "\$RUNNER_TEMP\/completo\.dst"/.test(job), "before publishing, it converts a .nsd of schema/examples to a DST");
check(/got="\$\("\$bin" --version 2>&1 \| head -n 1 \| cut -d ' ' -f 2\)"/.test(job) && /if \[ "\$got" != "\$want" \]; then[\s\S]*?exit 1/.test(job) && job.indexOf("--version") < job.indexOf("gh release"), "the binary's version must be the tag's, or nothing is published");
check(/novastitch \{\} \(NOVAstitch Designer\)/.test(readFileSync(path.join(root, "crates/cli/src/main.rs"), "utf8")), "…the version is the second word of the first line («novastitch 0.3.0-4 (NOVAstitch Designer)»)");
check(/TAG: cli-\$\{\{ inputs\.tag \}\}/.test(job) && /title="NOVAstitch Designer — riga di comando \$version"/.test(job) && /version="\$\{version#v\}"/.test(job), "the release: tag cli-<tag>, name «NOVAstitch Designer — riga di comando <version>»");
check(/gh release create "\$TAG" "\$RUNNER_TEMP\/cli\/novastitch" --target "\$GITHUB_SHA" --prerelease --title/.test(job) && !/--draft(?!=false)/.test(job), "a pre-release, not a draft");
check(/gh release upload "\$TAG" "\$RUNNER_TEMP\/cli\/novastitch" --clobber/.test(job) && /gh release edit "\$TAG" --draft=false --prerelease/.test(job), "run again: the binary replaced, still published");
check((job.match(/gh release (create|upload) /g) ?? []).length === 2 && !/tauri-action/.test(job), "only the binary in that release (one file in create and in upload, no installers)");

// 3 the app's build unchanged
const app = wf.slice(0, wf.indexOf("\n  cli:"));
check(/if \[ "\$\{\{ inputs\.windows_exe_only \}\}" = "true" \]; then list="\$exe"; else list="\$windows,\$linux"; fi/.test(app) && /--bundles deb,appimage/.test(app), "3 the app: without «Windows .exe only» Linux too (AppImage and .deb), as before");
check(/releaseDraft: \$\{\{ inputs\.draft \}\}/.test(app) && !/inputs\.cli/.test(app.replace(/      cli:[\s\S]*?default: false/, "")), "the app's release: a draft with «draft», and «cli» does not touch it");

// 4 README unchanged
check(!/cli-v|riga di comando/i.test(readme), "4 the README does not change");

done("riga di comando per TIMEMACHINE");
