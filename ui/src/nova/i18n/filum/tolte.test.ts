// Modulo i — l'elenco «tolte» di eccezioni-i3.json (Architetto, 02/12): una chiave di Filum tolta
// per decisione può mancare dal catalogo e la sua scritta non è richiesta sulle sue schermate.
// Una chiave tolta senza essere nell'elenco fa ancora fallire tutti e due i controlli: quello dei
// cataloghi (cataloghi.test.ts) e i.3 del giro (giro.mjs). Le funzioni sono quelle che usano loro.

import { check, done } from "../../core/testkit";
import { readFileSync } from "node:fs";
import path from "node:path";
import { lostKeys, screenDiff, withoutRemoved, type Tolta } from "./tolte.mjs";

const here = path.join(process.cwd(), "src", "nova", "i18n", "filum");
const read = (f: string) => JSON.parse(readFileSync(path.join(here, f), "utf8"));
const en: Record<string, string> = read("en.json");
const origine: Record<string, { testo: string }> = read("origine-0.2.1.json");
const tolte: Tolta[] = read("eccezioni-i3.json").tolte;
const saved = read("riferimento-en-0.2.1.json") as { testi: string[]; schermate: Record<string, number[]> };
const ref = Object.fromEntries(Object.entries(saved.schermate).map(([id, l]) => [id, l.map((i) => saved.testi[i])]));
const giro = readFileSync(path.join(here, "giro.mjs"), "utf8");
const cataloghi = readFileSync(path.join(here, "cataloghi.test.ts"), "utf8");

// l'elenco: ogni voce ha chiave, schermate, motivo e contratto; la chiave è di Filum 0.2.1 e non è più nel catalogo
check(tolte.length > 0 && tolte.every((t) => t.chiave in origine && !(t.chiave in en) && Array.isArray(t.schermate) && t.motivo && t.contratto), "the «tolte» list: Filum 0.2.1 keys no longer in the catalogue, each with screens, reason and contract");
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
  check(lostKeys(origine, en, others).includes(t.chiave), `without ${t.chiave} in the list the catalogue check fails (lost key)`);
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

done("rule i.3, keys removed by decision");
