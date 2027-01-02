// Branding (module 0, 13/11): NOVAstitch Designer's name, README, NOTICE, logo and
// About window. Every copyright and licence already in the repository is kept in NOTICE.

import { check, done } from "./testkit";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const ui = process.cwd();
const root = path.resolve(ui, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
const NAME = "NOVAstitch Designer";

// README and NOTICE
const readme = read("README.md");
// 1.0: one file per language, no HTML comments (internal notes) in either
const readmeIt = read("README.it.md");
check(readme.startsWith(`# ${NAME}`) && readme.includes("**Version 1.0**") && readme.includes("See `LICENSE`. Based on Filum: see `NOTICE`.") && readme.includes('href="README.it.md"') && !readme.includes("<!--"), "README is NOVAstitch Designer's");
check(readmeIt.startsWith(`# ${NAME}`) && readmeIt.includes("**Versione 1.0**") && readmeIt.includes("Vedi `LICENSE`. Basato su Filum: vedi `NOTICE`.") && readmeIt.includes('href="README.md"') && !readmeIt.includes("<!--"), "README.it is NOVAstitch Designer's, in Italian");
check(existsSync(path.join(root, "NOTICE")), "there is a NOTICE file");
const notice = existsSync(path.join(root, "NOTICE")) ? read("NOTICE") : "";
check(notice.includes("Copyright (c) 2026 Poletti Centro Cucito") && notice.includes("versione modificata di Filum") && notice.includes("modified version of Filum"), "NOTICE says who modified Filum, in Italian and English");
check((notice.match(/https:\/\/github\.com\/benkl\/filum/g) ?? []).length >= 2, "NOTICE links Filum's repository");
// …and keeps every copyright and licence the repository already had
for (const kept of [
  "Benjamin Kleinert", // Filum (Cargo.toml authors)
  "Ink/Stitch authors", // ported algorithms, thread charts
  "Copyright (c) 2018 Tatarize", // pystitch, crates/formats
  "Copyright 2014 The Nunito Project Authors", "Copyright © 2010 by Dharma Type", "Copyright 2018 The Pacifico Project Authors", // interface fonts
  // the embroidery fonts: the program's own (module w, B48: the Ink/Stitch collection and its 8 downloads went), their
  // licences and the copyright of the fonts they are made from
  "ui/public/nsd-fonts", "SIL OFL 1.1", "Apache 2.0", "The Roboto Flex Project Authors", "The Roboto Slab Project Authors", "The JetBrains Mono Project Authors",
  "Madeira", "Embroidery Nerds", "Jobard", "Noris", // colours, optional downloads, research
  "ui/public/licenses/third-party.json",
])
  check(notice.includes(kept), `NOTICE keeps: ${kept}`);
check(read("LICENSE").includes("GNU GENERAL PUBLIC LICENSE") && read("LICENSE").includes("Version 3, 29 June 2007"), "LICENSE is still the GPL-3.0 text");

// name of the window and of the packages
const tauri = JSON.parse(read("src-tauri/tauri.conf.json"));
check(tauri.productName === NAME && tauri.app.windows[0].title === NAME, "the app and its window are called NOVAstitch Designer");
// 0.14: an identifier of its own (it decides the data folder), the company's domain (13/11)
const ID = "app.novastitch.designer";
check(tauri.identifier === ID, `0.14 the identifier is ${ID} (got ${tauri.identifier})`);
const assoc = tauri.bundle.fileAssociations as { ext: string[]; exportedType?: { identifier: string } }[];
const nsd = assoc.find((a) => a.ext.includes("nsd"));
check(nsd?.exportedType?.identifier === `${ID}.nsd`, "0.14 the .nsd type is the app's own");
check(!assoc.some((a) => a.ext.includes("filum")), "the app is not associated with .filum files any more (it still opens them from Open)");
// 0.11: Filum is not named in tauri.conf.json, except «Based on Filum.» in the installers'
// description (Architect's decision of 24/11)
check(!read("src-tauri/tauri.conf.json").replaceAll("NOVAstitch Designer — vector embroidery digitizing. Based on Filum.", "").includes("Filum"), "0.11 tauri.conf.json does not name Filum (but for «Based on Filum.» in the description)");
check(read("ui/index.html").includes(`<title>${NAME}</title>`), "the page title too");
// the window title follows the design: “Design — NOVAstitch Designer”. Checked on the result, not on MenuBar.tsx's
// source: the title comes from module i's catalog, the program's name from filum.app.name (rule i.3, 13/11, point 5)
const filumEn = JSON.parse(read("ui/src/nova/i18n/filum/en.json")) as Record<string, string>;
const windowTitle = (filumEn["filum.menu.window_title"] ?? "").replace("{name}", "Design").replace("{unsaved}", "").replace("{app}", filumEn["filum.app.name"] ?? "");
check(filumEn["filum.menu.window_title"] === "{name}{unsaved} — {app}" && filumEn["filum.app.name"] === NAME && windowTitle === `Design — ${NAME}`, "the window title follows the design: “Design — NOVAstitch Designer”");
check(/t\("filum\.menu\.window_title"/.test(read("ui/src/components/MenuBar.tsx")), "MenuBar.tsx takes the window title from the catalog");
check(JSON.parse(read("package.json")).name === "novastitch-designer" && JSON.parse(read("ui/package.json")).name === "novastitch-designer-ui", "the packages are named novastitch-designer");
const lock = (p: string) => JSON.parse(read(p));
check(lock("package-lock.json").name === "novastitch-designer" && lock("ui/package-lock.json").name === "novastitch-designer-ui", "…in the lock files as well");

// the logo: the attached icon, as it is
const icon = path.join(root, "ui/public/icon.png");
check(existsSync(icon) && readFileSync(icon, "utf8").length > 0, "the interface has the provisional icon (ui/public/icon.png)");
check(read("ui/src/components/MenuBar.tsx").includes(`src="/icon-small.png"`), "the title bar shows it, in its simplified 16 px variant (r.6)");
check(existsSync(path.join(root, "src-tauri/icons/icon.png")) && !existsSync(path.join(root, "src-tauri/icons/android")) && !existsSync(path.join(root, "src-tauri/icons/ios")), "the app icons are desktop only");

// About window: texts in Italian and English
const it = JSON.parse(read("ui/src/nova/core/it.json"));
const en = JSON.parse(read("ui/src/nova/core/en.json"));
check(it["core.about.line"] === "NOVAstitch Designer, versione {version}." && en["core.about.line"] === "NOVAstitch Designer, version {version}.", "About: name and version");
check(it["core.about.what"] === "Programma gratuito di digitalizzazione vettoriale per il ricamo." && en["core.about.what"] === "Free vector embroidery digitizing software.", "About: what it is");
// 0.12: based on Filum, a modified version, and the date (13/11)
check(
  it["core.about.base"] === "Basato su Filum (benkl), versione modificata nel 2026, GPL-3.0" && en["core.about.base"] === "Based on Filum (benkl), modified version, 2026, GPL-3.0",
  "0.12 About: based on Filum, modified version, 2026",
);
check(it["core.about.who"] === "Poletti Centro Cucito, Clusone" && en["core.about.who"] === "Poletti Centro Cucito, Clusone", "About: who");
check(
  ["license", "credits", "close"].every((b) => it[`core.about.${b}`] && en[`core.about.${b}`]) && it["core.about.license"] === "Licenza" && it["core.about.credits"] === "Crediti" && it["core.about.close"] === "Chiudi",
  "About: buttons Licenza, Crediti, Chiudi",
);
const dialogs = read("ui/src/components/Dialogs.tsx");
check(dialogs.includes("nova/core/about"), "Help → About opens NOVAstitch Designer's window");

done("branding");
