// Module k: the Node entry of «novastitch font crea» (module t). The Rust command line (crates/cli,
// module 0) runs it with Node ≥ 20, from the bundle scripts/build-font-crea.mjs makes:
//
//   node font-crea.cjs --sorgente <font.ttf|font.otf|cartella di .svg> [--specifiche <file.json>]
//                      --uscita <cartella> [--rigoroso] [--json] [--lingua it|en] [--wasm <filum_wasm_bg.wasm>]
//
// Writes the font folder (font.json, ltr.svg, rtl.svg when asked, preview.png, LICENSE) into
// <uscita>, with rapporto.txt (and rapporto.json with --json) beside them, and prints the report.
// Exit code: 0 done (with or without warnings); 1 error (source, specifications, licence, writing:
// nothing written); 2 with --rigoroso when there is any warning or a letter not done.

import "./env";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setLanguage, t } from "../../core/i18n";
import { nodeEngine } from "./nodeEngine";
import { codiceUscita, crea, CreaError, rapportoTesto, type Sorgente } from "./crea";

// Node's own (the project's types know only a part of process)
declare const __dirname: string | undefined;
const proc = (globalThis as unknown as { process: { env: Record<string, string | undefined>; stdout: { write(s: string): void }; argv: string[]; exit(code: number): never } }).process;

const USAGE = "novastitch font crea --sorgente <font.ttf|font.otf|cartella di .svg> [--specifiche <file.json>] --uscita <cartella> [--rigoroso] [--json] [--lingua it|en]";

export async function main(argv: string[]): Promise<number> {
  const flag = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const lang = flag("--lingua") ?? "it";
  setLanguage(lang === "en" ? "en" : "it");
  const sorgente = flag("--sorgente");
  const uscita = flag("--uscita");
  const specPath = flag("--specifiche");
  if (!sorgente || !uscita) {
    console.error(USAGE);
    return 1;
  }
  try {
    // the engine: beside the bundle, or where --wasm (or NOVASTITCH_WASM) says
    const here = typeof __dirname === "string" ? __dirname : process.cwd();
    const wasmPath = flag("--wasm") ?? proc.env.NOVASTITCH_WASM ?? path.join(here, "filum_wasm_bg.wasm");
    if (!existsSync(wasmPath)) throw new CreaError(`${wasmPath}: missing (the stitch engine)`);
    const { engine } = nodeEngine(readFileSync(wasmPath));

    let src: Sorgente;
    if (!existsSync(sorgente)) throw new CreaError(t("k.crea.sourceUnreadable", { name: sorgente, why: "—" }));
    if (statSync(sorgente).isDirectory()) {
      const files = readdirSync(sorgente)
        .filter((n) => /\.svg$/i.test(n))
        .sort()
        .map((n) => ({ name: n, text: readFileSync(path.join(sorgente, n), "utf8") }));
      src = { kind: "svg", name: path.basename(sorgente), files };
    } else if (/\.svg$/i.test(sorgente)) src = { kind: "svg", name: path.basename(sorgente).replace(/\.svg$/i, ""), files: [{ name: path.basename(sorgente), text: readFileSync(sorgente, "utf8") }] };
    else src = { kind: "font", name: path.basename(sorgente), bytes: new Uint8Array(readFileSync(sorgente)) };
    // the OFL.txt next to the source (in the folder of .svg, or beside the font file): its copyright lines go into LICENSE
    const near = statSync(sorgente).isDirectory() ? sorgente : path.join(sorgente, "..");
    const ofl = readdirSync(near).find((n) => /^ofl(\.txt)?$/i.test(n));
    if (ofl) src = { ...src, ofl: readFileSync(path.join(near, ofl), "utf8") };

    let raw: unknown = undefined;
    if (specPath) {
      try {
        raw = JSON.parse(readFileSync(specPath, "utf8"));
      } catch (e) {
        throw new CreaError(`${specPath}: ${String((e as Error)?.message ?? e)}`);
      }
    }
    const r = await crea(src, raw, engine);
    const text = rapportoTesto(r.rapporto);
    mkdirSync(uscita, { recursive: true });
    for (const f of r.files) writeFileSync(path.join(uscita, f.name), f.bytes);
    writeFileSync(path.join(uscita, "rapporto.txt"), text);
    if (argv.includes("--json")) {
      const json = JSON.stringify(r.rapporto, null, 2) + "\n";
      writeFileSync(path.join(uscita, "rapporto.json"), json);
      proc.stdout.write(json);
    } else proc.stdout.write(text);
    return codiceUscita(r.rapporto, argv.includes("--rigoroso"));
  } catch (e) {
    console.error(e instanceof CreaError ? e.message : String((e as Error)?.stack ?? e));
    return 1;
  }
}

// run when started as a program (not when a test imports it)
const g = globalThis as unknown as { __novaFontCreaTest?: boolean };
if (!g.__novaFontCreaTest) main(proc.argv.slice(2)).then((code) => proc.exit(code));
