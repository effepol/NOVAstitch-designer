// NOVAstitch (module m, B68 point 2, B73): the textures of the fabric's look (Aspetto del tessuto) have one name each.
// Found by w: «Tela» was the name of two (plain_weave, the cotton's, and canvas). The decisore: plain_weave is «Cotone»
// in Italian, canvas stays «Tela»; English unchanged; only the text (ids and saved files as they are).
//
// tn.1 in the texture list, no two names alike (it, en); plain_weave «Cotone», canvas «Tela».

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import it from "../i18n/filum/it.json";
import en from "../i18n/filum/en.json";

const src = readFileSync(path.join(process.cwd(), "src", "components", "FabricLook.tsx"), "utf8");
const list = src.slice(src.indexOf("const TEXTURES"), src.indexOf("];", src.indexOf("const TEXTURES")));
const keys = [...list.matchAll(/t\("(filum\.pannelli\.[\w]+)"\)/g)].map((m) => m[1]);
check(keys.length >= 10, `the texture list read (${keys.length})`);
for (const [lang, cat] of [["it", it], ["en", en]] as const) {
  const names = keys.map((k) => (cat as Record<string, string>)[k]);
  const twice = names.filter((n, i) => names.indexOf(n) !== i);
  check(names.every(Boolean) && !twice.length, `tn.1 (${lang}) one name each (${twice.join(", ") || "none twice"})`);
}
const IT = it as Record<string, string>, EN = en as Record<string, string>;
check(IT["filum.pannelli.plain_weave"] === "Cotone" && IT["filum.pannelli.canvas"] === "Tela", "tn.1 it: plain_weave «Cotone», canvas «Tela»");
check(EN["filum.pannelli.plain_weave"] === "Plain weave" && EN["filum.pannelli.canvas"] === "Canvas", "tn.1 en unchanged");

done("Nomi delle trame, uno per ciascuna (B73)");
