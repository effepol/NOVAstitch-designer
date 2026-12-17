// Modulo i — l'elenco «tolte» di eccezioni-i3.json (Architetto, 02/12): una chiave di Filum tolta
// per decisione può mancare dal catalogo e la sua scritta non è richiesta sulle sue schermate.
// Una chiave tolta senza essere nell'elenco fa ancora fallire tutti e due i controlli: quello dei
// cataloghi (cataloghi.test.ts) e i.3 del giro (giro.mjs). Le funzioni sono quelle che usano loro.

import { check, done } from "../../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { lostKeys, menuGaps, screenDiff, tabNumbers, withoutRemoved, withoutReplaced, type Sostituito, type Tolta } from "./tolte.mjs";

const here = path.join(process.cwd(), "src", "nova", "i18n", "filum");
const read = (f: string) => JSON.parse(readFileSync(path.join(here, f), "utf8"));
const en: Record<string, string> = read("en.json");
const origine: Record<string, { testo: string }> = read("origine-0.2.1.json");
const all: Tolta[] = read("eccezioni-i3.json").tolte;
// le voci per chiave; le schede intere tolte ({ scheda, prima }) hanno il loro controllo in fondo
const tolte = all.filter((t) => t.chiave) as (Tolta & { chiave: string; schermate: string[] })[];
const saved = read("riferimento-en-0.2.1.json") as { testi: string[]; schermate: Record<string, number[]> };
const ref = Object.fromEntries(Object.entries(saved.schermate).map(([id, l]) => [id, l.map((i) => saved.testi[i])]));
const giro = readFileSync(path.join(here, "giro.mjs"), "utf8");
const cataloghi = readFileSync(path.join(here, "cataloghi.test.ts"), "utf8");

// l'elenco: ogni voce ha chiave, schermate, motivo e contratto; la chiave è di Filum 0.2.1 e non è più nel catalogo
// (Architetto, 02/12: una chiave ancora nel catalogo è ammessa solo con "ancora_usata": true)
const inList = (t: Tolta) => t.chiave! in origine && (t.ancora_usata ? t.chiave! in en : !(t.chiave! in en)) && Array.isArray(t.schermate) && !!t.motivo && !!t.contratto;
check(tolte.length > 0 && tolte.every(inList), "the «tolte» list: Filum 0.2.1 keys no longer in the catalogue (or marked ancora_usata), each with screens, reason and contract");
const stillUsed = tolte.find((t) => t.ancora_usata);
check(!stillUsed || !inList({ ...stillUsed, ancora_usata: false }), "a key still in the catalogue without the mark fails the check");
// le schermate indicate sono del riferimento e vi compariva la scritta
check(tolte.every((t) => t.schermate.every((id) => id in ref && ref[id].length > withoutRemoved(ref, [t], origine)[id].length)), "each screen of the list is in the reference and showed the key's text");

// i controlli usano proprio queste funzioni
check(/from "\.\/tolte\.mjs"/.test(giro) && /withoutRemoved\(ref, json\("eccezioni-i3\.json"\)\.tolte/.test(giro), "giro.mjs uses withoutRemoved for i.3");
check(/lostKeys\(origine, en, read\("eccezioni-i3\.json"\)\.tolte\)/.test(cataloghi), "cataloghi.test.ts uses lostKeys");

// con l'elenco: nessuna chiave persa, e su quelle schermate la scritta non è richiesta
check(lostKeys(origine, en, tolte).length === 0, "with the list: no Filum key lost from the catalogue");
const today = withoutRemoved(ref, tolte, origine); // la schermata come è oggi, senza le scritte tolte
const diff = (want: Record<string, string[]>, id: string) => (want[id] ?? []).filter((s) => !(today[id] ?? []).includes(s));
check(tolte.every((t) => t.schermate.every((id) => diff(withoutRemoved(ref, tolte, origine), id).length === 0)), "with the list: i.3 asks for none of the removed texts on their screens");

// una chiave tolta senza essere nell'elenco: tutti e due i controlli falliscono ancora
for (const t of tolte) {
  const others = tolte.filter((x) => x !== t);
  // (una chiave ancora_usata è nel catalogo: non è «persa», conta solo per le sue schermate)
  if (!t.ancora_usata) check(lostKeys(origine, en, others).includes(t.chiave), `without ${t.chiave} in the list the catalogue check fails (lost key)`);
  for (const id of t.schermate) check(diff(withoutRemoved(ref, others, origine), id).length > 0, `without ${t.chiave} in the list i.3 fails on ${id} (its text missing)`);
}
// e una chiave dell'elenco vale solo sulle sue schermate: altrove la stessa scritta resta richiesta
const corners = tolte.find((t) => t.chiave === "filum.pannelli.corners");
const elsewhere = Object.keys(ref).filter((id) => !corners?.schermate.includes(id) && ref[id].includes("Corners"));
check(!!corners && elsewhere.length > 0 && elsewhere.every((id) => withoutRemoved(ref, tolte, origine)[id].includes("Corners")), `a removed key frees only its own screens («Corners» still required on ${elsewhere.join(", ")})`);

// --- testi composti (Architetto, 02/12): una chiave tolta con segnaposti vale per ogni scritta fatta
// con quel modello, su ogni schermata; una composta da una chiave non tolta resta richiesta
const hide: Tolta = { chiave: "filum.pannelli.hide_name_alt_click", schermate: [], motivo: "prova", contratto: "prova" };
const composed = { a: ["Hide Sky · Alt-click: show only this", "Show Sky · Alt-click: show only this", "Layers"], b: ["Hide Tree # · Alt-click: show only this"] };
const freed = withoutRemoved(composed, [hide], origine);
check(screenDiff(freed.a, ["Show Sky · Alt-click: show only this", "Layers"]).length === 0 && screenDiff(freed.b, []).length === 0, "a text composed from a removed key («Hide {name} · …») may be missing, on every screen");
check(screenDiff(withoutRemoved(composed, [hide], origine).a, ["Hide Sky · Alt-click: show only this", "Layers"]).includes("− Show Sky · Alt-click: show only this"), "a text composed from a key not removed («Show {name} · …») may not");
check(screenDiff(withoutRemoved(composed, [], origine).a, ["Show Sky · Alt-click: show only this", "Layers"]).includes("− Hide Sky · Alt-click: show only this"), "without the key in the list the composed text is still required");
// presente o assente, la scritta di una chiave tolta non conta (anche sulle schermate di oggi)
check(screenDiff(freed.a, withoutRemoved({ a: composed.a }, [hide], origine).a).length === 0, "a composed text of a removed key that is still there does not count either");

// --- dati del disegno (data-dato): la raccolta li ignora; il giro lo prova su una pagina vera
const raccolta = readFileSync(path.join(here, "raccolta.mjs"), "utf8");
check(/if \(el\?\.closest\("\[data-dato\]"\)\) return;/.test(raccolta), "the tour's collection leaves out elements marked data-dato (design data)");
check(/from "\.\/raccolta\.mjs"/.test(giro) && /setContent\('<div><span data-dato>Layers<\/span>/.test(giro) && /screenDiff\(\["Hoop"\], \["Hoop", "Layers"\]\)/.test(giro), "the tour proves it on a real page: a data-dato element with a Filum text does not fail, an unmarked one does");
check(screenDiff(["Hoop"], ["Hoop", "Layers"]).includes("+ Layers") && screenDiff(["Hoop"], ["Hoop"]).length === 0, "i.3 compares a screen as the tour does: an extra Filum text fails it");

// --- schede intere tolte (Architetto, 02/12): { scheda, prima }. Nel giro il posto della scheda resta saltato
// davanti a quella che la seguiva: le schede dopo di lei tengono il numero di Filum 0.2.1
const schede = all.filter((t) => t.scheda);
check(schede.every((t) => t.scheda && t.prima && t.motivo && t.contratto), "a removed tab: its name, the Filum tab after it, reason and contract");
check(/tabNumbers\(/.test(giro), "the giro numbers Filum's tabs with tabNumbers");
// la pagina di oggi: Sequenza (modulo b, marcata), Problemi; a destra le schede del pannello
const page = [
  { mark: "b", label: "" },
  { mark: null, label: "Issues" },
  { mark: null, label: "Design" },
  { mark: null, label: "Object" },
  { mark: null, label: "Machine" },
];
const withTab = tabNumbers(page, all);
check(withTab.join() === ",1,2,3,4", `with Layers in «tolte»: Issues 1 and the right panel's tabs after it as in Filum 0.2.1 (${withTab.join()})`);
const refTabs = Object.keys(ref).filter((id) => id.startsWith("pannello/disegno#")).map((id) => Number(id.split("#scheda")[1]));
check(refTabs.every((n) => withTab.includes(n)), `pannello/disegno#schedaN: the numbers are the reference's (${refTabs.join(", ")})`);
const without = tabNumbers(page, all.filter((t) => !t.scheda));
check(without.join() === ",0,1,2,3" && !refTabs.every((n) => without.includes(n) && without.indexOf(n) === withTab.indexOf(n)), `without the entry the numbers shift (${without.join()}): the giro fails again`);

// --- strumenti di Filum sostituiti dallo strumento di un modulo («sostituiti»; NOVAstitch, «Dividi e dirigi», 05/12)
const sostituiti: Sostituito[] = read("eccezioni-i3.json").sostituiti;
const guides = sostituiti.find((x) => x.strumento === "guides");
check(!!guides && guides.tasto === "D" && !!guides.motivo && !!guides.contratto, "«sostituiti»: Stitch direction (guides), its key D, reason and contract");
check(!!guides && "strumento/guides" in ref && guides.schermate_tasto.every((id) => id in ref && ref[id].includes("D")), "its screens are the reference's, and each showed the letter D");
const menu4 = Object.keys(ref).filter((id) => /^menu\/4\/\d+$/.test(id));
const itCat: Record<string, string> = read("it.json");
check(!!guides && guides.menu.every((m) => m.prima in en && m.prima in itCat && m.menu in ref && ref[m.menu].includes(en[m.prima])), "each gap is before a Filum item of that menu in the reference (its key, read in the tour's language)");
check(/menuGaps\(json\("eccezioni-i3\.json"\)\.sostituiti, replaced, id\)\.map\(\(k\) => json\(lang === "it" \? "it\.json" : "en\.json"\)\[k\]\)/.test(giro), "the giro reads the gap's item in its own language (Italian: «Campioni di prova…»), so the Italian ids match the English ones");
// nessuno strumento sostituito: tutto come prima
check(JSON.stringify(withoutReplaced(ref, sostituiti, {})) === JSON.stringify(ref) && menuGaps(sostituiti, {}, "menu/4").length === 0, "nothing replaced: every screen and every menu number as before");
// sostituito: la schermata dello strumento non è più dovuta, la lettera D non è più richiesta solo sulle sue schermate
const freedTool = withoutReplaced(ref, sostituiti, { guides: "m" });
check(!("strumento/guides" in freedTool), "replaced: the screen strumento/guides is no longer due (the giro visits it as modulo/m/strumento/guides)");
check(guides!.schermate_tasto.every((id) => !freedTool[id].includes("D") && freedTool[id].length === ref[id].length - 1), "the letter D is no longer required on its screens, and nothing else is freed there");
const otherD = Object.keys(ref).filter((id) => ref[id].includes("D") && !guides!.schermate_tasto.includes(id));
check(otherD.every((id) => freedTool[id].includes("D")), `elsewhere D stays required (${otherD.length} screens)`);
check(menuGaps(sostituiti, { guides: "m" }, "menu/4").join() === "filum.menu.test_swatches" && menuGaps(sostituiti, { guides: "m" }, "menu/7").join() === "filum.menu.shape_builder" && menuGaps(sostituiti, { guides: "m" }, "menu/4/3").length === 0, "the gaps: before «Test swatches…» in Stitch, before «Shape builder» in Tools, only at their menu's level");
check(menu4.length > 0, `the Stitch submenus of the reference (${menu4.join(", ")})`);
check(/menuGaps\(json\("eccezioni-i3\.json"\)\.sostituiti, replaced, id\)/.test(giro) && /withoutReplaced\(ref, json\("eccezioni-i3\.json"\)\.sostituiti, en\.replaced\)/.test(giro) && /replaced\[t\] \? `modulo\/\$\{replaced\[t\]\}\/strumento\/\$\{t\}`/.test(giro), "the giro uses them: menu numbers, the reference, the tool's screen apart");
// senza la voce, con lo strumento sostituito, i.3 fallisce ancora: la D è richiesta e la schermata dovuta
const unfreed = withoutReplaced(ref, [], { guides: "m" });
check("strumento/guides" in unfreed && guides!.schermate_tasto.every((id) => unfreed[id].includes("D")), "without the entry the giro fails again (D required, the tool's screen due)");

// --- schermate intere tolte (NOVAstitch, 17/12): { schermata }, la scheda «Digitalizzatore» delle Preferenze
const gone = all.filter((t) => (t as { schermata?: string }).schermata) as (Tolta & { schermata: string })[];
check(gone.length > 0 && gone.every((t) => t.schermata in ref && !!t.motivo && !!t.contratto), "a removed screen: in the reference, with reason and contract");
check(/goneScreens\.has\(`finestra\/settings\/\$\{tab\}`\)/.test(giro) && /if \(t\.schermata\) delete ref\[t\.schermata\]/.test(giro), "giro.mjs does not visit a removed screen nor ask for it");
done("rule i.3, keys removed by decision");
