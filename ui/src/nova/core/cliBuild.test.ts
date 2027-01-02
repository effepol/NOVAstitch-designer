// The command line for TIMEMACHINE (the human decision-maker, 04/12): the build workflow's «cli» option builds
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
check(/\n  cli:\n/.test(wf) && /if: \$\{\{ inputs\.cli \|\| inputs\.cli_only \}\}/.test(job), "2 a job of its own, only with the option on (or «cli only», 6)");
check(/runs-on: ubuntu-22\.04/.test(job) && /--target x86_64-unknown-linux-gnu/.test(job) && /cargo build --release --locked -p filum-cli --target x86_64-unknown-linux-gnu/.test(job), "crates/cli in release, Linux x86_64 (ubuntu, x86_64-unknown-linux-gnu)");
check(/name = "filum-cli"/.test(cargo) && /\[\[bin\]\]\s*\nname = "novastitch"/.test(cargo), "the crate filum-cli, binary «novastitch»");
check(/"\$bin" convert schema\/examples\/completo\.nsd "\$RUNNER_TEMP\/completo\.dst"/.test(job) && /test -s "\$RUNNER_TEMP\/completo\.dst"/.test(job), "before publishing, it converts a .nsd of schema/examples to a DST");
check(/got="\$\("\$bin" --version 2>&1 \| head -n 1 \| cut -d ' ' -f 2\)"/.test(job) && /if \[ "\$got" != "\$want" \] && [^\n]*; then[\s\S]*?exit 1/.test(job) && job.indexOf("--version") < job.indexOf("gh release"), "the binary's version must be the tag's, or nothing is published");
check(/novastitch \{\} \(NOVAstitch Designer\)/.test(readFileSync(path.join(root, "crates/cli/src/main.rs"), "utf8")), "…the version is the second word of the first line («novastitch 0.3.0-4 (NOVAstitch Designer)»)");
check(/TAG: cli-\$\{\{ inputs\.tag \}\}/.test(job) && /title="NOVAstitch Designer — riga di comando \$version"/.test(job) && /version="\$\{version#v\}"/.test(job), "the release: tag cli-<tag>, name «NOVAstitch Designer — riga di comando <version>»");
check(/gh release create "\$TAG" "\$RUNNER_TEMP\/cli\/novastitch" --target "\$GITHUB_SHA" --prerelease --title/.test(job) && !/--draft(?!=false)/.test(job), "a pre-release, not a draft");
check(/gh release upload "\$TAG" "\$RUNNER_TEMP\/cli\/novastitch" --clobber/.test(job) && /gh release edit "\$TAG" --draft=false --prerelease/.test(job), "run again: the binary replaced, still published");
check((job.match(/gh release (create|upload) /g) ?? []).length === 2 && !/tauri-action/.test(job), "only the binary in that release (one file in create and in upload, no installers)");

// 3 the app's build unchanged
const app = wf.slice(0, wf.indexOf("\n  cli:"));
check(/if \[ "\$\{\{ inputs\.windows_exe_only \}\}" = "true" \]; then list="\$exe"; else list="\$windows,\$linux"; fi/.test(app) && /--bundles deb,appimage/.test(app), "3 the app: without «Windows .exe only» Linux too (AppImage and .deb), as before");
check(/releaseDraft: \$\{\{ inputs\.draft \}\}/.test(app) && !/inputs\.cli\b(?!_only)/.test(app.replace(/      cli:[\s\S]*?default: false/, "")), "the app's release: a draft with «draft», and «cli» does not touch it");

// 4 README unchanged
check(!/cli-v|riga di comando/i.test(readme), "4 the README does not change");

// 5 «novastitch font crea» for module t (Architect, 06/12): the cli job builds module k's Font Creator
//   bundle and the engine before cargo build and gives it to crates/cli/build.rs; it tries the command
//   before publishing; the Test workflow runs the cli's tests with the bundle in (npm test, without)
{
  const job = wf.slice(wf.indexOf("\n  cli:"));
  const bundle = job.indexOf("node ui/src/nova/font-creator/headless/build.mjs --out target/font-crea");
  const wasm = job.indexOf("npm run wasm");
  const env = job.indexOf('echo "NOVASTITCH_FONT_CREA=$PWD/target/font-crea" >> "$GITHUB_ENV"');
  const cargoBuild = job.indexOf("cargo build --release --locked -p filum-cli");
  check(wasm > 0 && bundle > wasm && env > bundle && cargoBuild > env, "5 the cli job: engine (npm run wasm), then the bundle, then NOVASTITCH_FONT_CREA, then cargo build");
  check(/actions\/setup-node@v4/.test(job) && /wasm-bindgen-cli@0\.2\.130/.test(job) && /--target x86_64-unknown-linux-gnu,wasm32-unknown-unknown/.test(job), "5 …with Node, wasm-bindgen and the WebAssembly target");
  check(/"\$bin" font crea --sorgente "\$RUNNER_TEMP\/contorni" --specifiche "\$RUNNER_TEMP\/specifiche\.json" --uscita "\$RUNNER_TEMP\/font"/.test(job) && /for f in font\.json ltr\.svg preview\.png LICENSE rapporto\.txt; do test -s/.test(job), "5 «font crea» tried before the release");
  const test = readFileSync(path.join(root, ".github/workflows/test.yml"), "utf8");
  check(/NOVASTITCH_FONT_CREA="\$PWD\/target\/font-crea" cargo test --locked -p filum-cli/.test(test) && test.lastIndexOf("uses: ./.github/actions/engine", test.indexOf("headless/build.mjs")) > test.indexOf("\n  engine:"), "5 Test workflow: the cli's tests with the font engine in");
  const build = readFileSync(path.join(root, "crates/cli/build.rs"), "utf8");
  check(/rerun-if-env-changed=NOVASTITCH_FONT_CREA/.test(build) && /rustc-cfg=font_crea/.test(build) && /FONT_CREA_JS/.test(build) && /FONT_CREA_WASM/.test(build), "5 build.rs: the bundle only with NOVASTITCH_FONT_CREA");
  const main = readFileSync(path.join(root, "crates/cli/src/main.rs"), "utf8");
  check(/Some\("font"\)[\s\S]*Some\("crea"\)[\s\S]*return font_crea::run\(&args\[2\.\.\]\);/.test(main) && !/Command::new/.test(main), "5 only «font crea» runs Node (main.rs starts no program)");
}

// 6 «cli only» (Architect, 06/12, for module t): only the command line, no installers, no app release;
//   the tag may be the version and a rebuild number (cli-v0.6.0-2 of 0.6.0), so the version in main stays
{
  const opt = wf.slice(wf.indexOf("      cli_only:"), wf.indexOf("permissions:"));
  check(/description: "cli only: the command line alone, no installers and no app release"/.test(opt) && /type: boolean\s*\n\s*default: false/.test(opt), "6 the «cli only» option, off by default");
  const plan = wf.slice(wf.indexOf("\n  plan:"), wf.indexOf("\n  build:"));
  const build = wf.slice(wf.indexOf("\n  build:"), wf.indexOf("\n  cli:"));
  check(/if: \$\{\{ !inputs\.cli_only \}\}/.test(plan) && /needs: plan/.test(build), "6 with it, no plan, so no installers and no app release (build needs plan)");
  const job = wf.slice(wf.indexOf("\n  cli:"));
  check(/if: \$\{\{ inputs\.cli \|\| inputs\.cli_only \}\}/.test(job), "6 the cli job runs with «cli» or «cli only»");
  check(/if \[ "\$got" != "\$want" \] && \[\[ ! "\$want" =~ \^"\$got"-\[0-9\]\+\$ \]\]; then/.test(job), "6 the tag: the binary's version, or the version and a rebuild number (0.6.0-2)");
}

done("riga di comando per TIMEMACHINE");
