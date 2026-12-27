// Module q (B139): what the lettering's settings say of its font: a font file (.nsd) and one of the Font Creator's folder are
// never called Ink/Stitch fonts; a bundled or an imported one is.

import { fontNote } from "./fontNote";
import { registerFontSource } from "./fontSources";
import { setLanguage } from "./i18n";
import { check, done } from "./testkit";

registerFontSource({ id: "files", module: "q", bare: true, list: () => [], load: () => Promise.reject(new Error("asked")) });
registerFontSource({ id: "folder", module: "k", list: () => [], load: () => Promise.reject(new Error("asked")) });
for (const [lang, own] of [["it", "Font da ricamo: ogni lettera ha già i suoi punti."], ["en", "Embroidery font: every letter comes with its own stitches."]] as const) {
  setLanguage(lang);
  for (const key of ["0d0f7a52-6c1e-4b0e-9a53-3f1f5a0c7e11", "folder:mine"]) check(fontNote(key) === own, `${lang}: ${key}: «${fontNote(key)}»`);
  for (const key of ["emb:amitaclo", "inkfont:mine"]) check(fontNote(key).includes("Ink/Stitch"), `${lang}: ${key}: an Ink/Stitch font`);
}
done("fontNote");
