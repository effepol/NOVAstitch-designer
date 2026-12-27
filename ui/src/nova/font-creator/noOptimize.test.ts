// Module q (B128, B129, B130): the fonts whose letterings start on «Don't optimize».
//   q.240 the bundled ones of the list say it, the others don't; every name of the list is a font of the program
//   q.241 a font file says it with `font.noOptimize: true`; absent, or anything else: no
//   q.242 the Font Creator writes it for a font with filled letters, capitals only too; not for one letter with a drawing,
//         nor for a font of columns

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import { check, done } from "../core/testkit";
import { loadFont, type EmbroideryFont } from "../../lib/fonts";
import type { DesignObject } from "../../types";
import { bundledNoOptimize } from "./bundledNoOptimize";
import { fillRect, run, satin, wireAppEngine } from "./fontkit";
import { emptyGlyph, newFont } from "./model";
import { filledFont } from "./noOptimize";
import { fontFile, letteringFont, readFontFile } from "./nsdFont";

const f0 = globalThis.fetch;
const at = (u: string) => path.join(process.cwd(), "public", u);
globalThis.fetch = (async (u: string, init?: RequestInit) => (String(u).startsWith("/embroidery-fonts/") ? new Response(readFileSync(at(String(u)))) : f0(u, init))) as typeof fetch;

const ID = "0d0f7a52-6c1e-4b0e-9a53-3f1f5a0c7e11";
const plain = (): DesignObject[] => [satin("a", 0, 0, 0, -15, 2), satin("b", 0, -7, 8, -7, 1.5)];
const border = () => [satin("a", 0, 0, 0, 40, 3), satin("b", 0, 40, 20, 40, 3), satin("c", 20, 40, 20, 0, 3), satin("d", 20, 0, 0, 0, 3)];
const filled = (): DesignObject[] => [fillRect("area", 0, 0, 20, 40, 0), ...border()];

void (async () => {
  await wireAppEngine();

  // --- q.240
  const names = new TextDecoder().decode(readFileSync(path.join(process.cwd(), "src/nova/font-creator/bundledNoOptimize.ts"))).match(/"(alchemy [^"]+)"/)![1].split(" ");
  const missing = names.filter((n) => !existsSync(at(`/embroidery-fonts/${n}`)) && !existsSync(at(`/embroidery-fonts/${n}.json`)));
  check(names.length === 14 && !missing.length, `q.240 ${names.length} names, all fonts of the program${missing.length ? `: not ${missing.join()}` : ""}`);
  check(names.every((n) => bundledNoOptimize(`emb:${n}`)) && !bundledNoOptimize("emb:geneva_simple") && !bundledNoOptimize("colorful") && !bundledNoOptimize("inkfont:colorful"), "q.240 only the list's");
  const [yes, no] = [(await loadFont("emb:colorful")) as EmbroideryFont, (await loadFont("emb:geneva_simple")) as EmbroideryFont];
  check(yes.noOptimize === true && !("noOptimize" in no), "q.240 the font loaded says it");

  // --- q.241, q.242
  const made = async (letters: Record<string, DesignObject[]>) => {
    const f = newFont();
    f.info = { ...f.info, name: "Prova", font_license: "OFL" };
    for (const [ch, objects] of Object.entries(letters)) f.glyphs[ch] = { ...emptyGlyph(), status: "done", objects };
    const { bytes } = await fontFile(f, ID, 1, {});
    return JSON.parse(new TextDecoder().decode(bytes)) as { font: Record<string, unknown> };
  };
  const read = (doc: unknown) => letteringFont(readFontFile(new TextEncoder().encode(JSON.stringify(doc))), ID);
  const columns = await made({ A: plain(), B: plain() });
  check(!("noOptimize" in columns.font) && !("noOptimize" in read(columns)), "q.242 a font of columns: nothing in the file");
  const full = await made({ A: filled(), B: filled() });
  check(full.font.noOptimize === true && read(full).noOptimize === true, "q.241 a filled font: in the file, and read back");
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  for (const n of ["core", "nsd"]) ajv.addSchema(JSON.parse(new TextDecoder().decode(readFileSync(path.join(process.cwd(), `../schema/${n}.schema.json`)))) as object);
  const valid = ajv.getSchema("urn:nsd:schema:nsd")!;
  check(valid(full) === true, `q.241 the file is right by the standard (${ajv.errorsText(valid.errors).slice(0, 200)})`);
  check((await made({ A: filled(), a: plain() })).font.noOptimize === true, "q.242 capitals filled, small letters not: the whole font");
  check((await made({ A: filled(), B: plain(), C: plain(), D: plain() })).font.noOptimize === undefined, "q.242 one letter in four: no");
  check([false, "true", 1, null].every((v) => !("noOptimize" in read({ ...columns, font: { ...columns.font, noOptimize: v } }))), "q.241 only `true` counts");
  check(filledFont([[{ ...run("place", [[0, 0], [9, 0]]), stopAfter: true }, ...plain()]]) && !filledFont([]) && !filledFont([[]]), "q.242 an appliqué's line that stops the machine; no letters: no");

  done("noOptimize");
})();
