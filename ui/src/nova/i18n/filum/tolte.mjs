// Modulo i — chiavi di Filum tolte per decisione dell'Architetto (02/12): l'elenco «tolte» di
// eccezioni-i3.json. Una chiave dell'elenco può mancare dal catalogo (cataloghi.test.ts) e la sua
// scritta non è richiesta sulle schermate indicate (giro.mjs, i.3). Una chiave tolta senza essere
// nell'elenco fa ancora fallire tutti e due i controlli. Una chiave con segnaposti
// ({name}) vale per qualunque scritta fatta con quel modello, su ogni schermata (Architetto, 02/12).

import { norm, pattern } from "./regola-i3.mjs";

/** Una scritta come il giro la legge: spazi ridotti, cifre → #. */
const asRead = (s) => norm(s.replace(/\s+/g, " ").trim());

/**
 * Le scritte di un giro (il riferimento di Filum 0.2.1 o le schermate di oggi) senza quelle delle chiavi
 * tolte: una scritta semplice solo sulle schermate indicate; una composta (segnaposti) su ogni schermata.
 */
export function withoutRemoved(ref, tolte, origine) {
  const out = { ...ref };
  for (const t of tolte ?? []) {
    // NOVAstitch (rev 3071): the letter of a removed tool's key ({ tasto }), on the screens listed
    if (t.tasto) for (const id of t.schermate ?? []) if (out[id]) out[id] = out[id].filter((s) => s !== t.tasto);
    const testo = origine[t.chiave]?.testo;
    if (testo === undefined) continue;
    // un testo con segnaposti ({name}): qualunque scritta fatta con quel modello, su ogni schermata
    // (una chiave ancora usata altrove, «ancora_usata»: solo sulle schermate elencate)
    // NOVAstitch: "solo_schermate": a composite key whose text only a removed tool showed (a message): its model would
    // also match unrelated texts (^.+ lines$), so it counts only on the screens listed, like an ancora_usata key (rev 2303)
    if (/\{\w+\}/.test(testo) && !t.ancora_usata && !t.solo_schermate) {
      const model = pattern(asRead(testo));
      for (const id of Object.keys(out)) out[id] = out[id].filter((s) => !model.test(s));
      continue;
    }
    const gone = asRead(testo);
    const model = /\{\w+\}/.test(testo) ? pattern(gone) : null;
    for (const id of t.schermate ?? []) if (out[id]) out[id] = out[id].filter((s) => (model ? !model.test(s) : s !== gone));
  }
  return out;
}

/**
 * Gli strumenti di Filum sostituiti dallo strumento di un modulo (elenco «sostituiti» di eccezioni-i3.json; NOVAstitch,
 * «Dividi e dirigi», il decisore umano, 05/12), solo quando lo strumento che sostituisce è registrato (`replaced`: id dello
 * strumento di Filum → modulo). La schermata dello strumento di Filum non è più dovuta (il giro la visita a parte, come
 * modulo/<modulo>/strumento/…) e la lettera del suo tasto non è più richiesta sulle schermate elencate: ora è dello
 * strumento del modulo, marcata. Senza sostituzione le schermate restano come sono.
 */
export function withoutReplaced(ref, sostituiti, replaced) {
  const out = { ...ref };
  for (const s of sostituiti ?? []) {
    if (!replaced?.[s.strumento]) continue;
    delete out[`strumento/${s.strumento}`];
    for (const id of s.schermate_tasto ?? []) if (out[id]) out[id] = out[id].filter((x) => x !== s.tasto);
  }
  return out;
}

/**
 * Le voci di menu di Filum che non ci sono più con uno strumento sostituito, in un menu (`menuId`, come menu/4): le chiavi
 * delle voci di Filum che le seguivano («prima»; il giro le legge nella lingua del giro). Nel giro il loro posto resta saltato davanti a quelle voci, così i
 * sottomenu dopo di loro tengono il numero del riferimento (come le schede tolte, tabNumbers).
 */
export function menuGaps(sostituiti, replaced, menuId) {
  return (sostituiti ?? []).filter((s) => replaced?.[s.strumento]).flatMap((s) => (s.menu ?? []).filter((m) => m.menu === menuId).map((m) => m.prima));
}

/**
 * NOVAstitch (module m, rev 2336): i posti delle voci di menu di Filum tolte (voce { chiave, menu, prima } dell'elenco
 * «tolte», come { scheda, prima } per le schede): nel menu `menuId` il posto resta saltato davanti alla voce di Filum
 * che la seguiva («prima», la sua chiave), così i sottomenu dopo tengono il numero di Filum 0.2.1.
 */
export function removedMenuGaps(tolte, menuId) {
  return (tolte ?? []).filter((t) => t.chiave && t.menu === menuId && t.prima).map((t) => t.prima);
}

/** Le chiavi di Filum 0.2.1 che mancano dal catalogo senza essere nell'elenco delle tolte. */
export function lostKeys(origine, catalogo, tolte) {
  const ok = new Set((tolte ?? []).map((t) => t.chiave));
  return Object.keys(origine).filter((k) => !(k in catalogo) && !ok.has(k));
}

/** Le differenze di una schermata fra il riferimento (a) e oggi (b): «− scritta» manca, «+ scritta» in più. */
export function screenDiff(a, b) {
  const [A, B] = [new Set(a), new Set(b)];
  return [...[...A].filter((s) => !B.has(s)).map((s) => `− ${s}`), ...[...B].filter((s) => !A.has(s)).map((s) => `+ ${s}`)];
}

/**
 * I numeri delle schede di Filum in una schermata (Architetto, 02/12): le marcate non hanno numero; il posto
 * di una scheda tolta (voce { scheda, prima } dell'elenco «tolte») viene saltato davanti alla scheda di Filum
 * che la seguiva («prima»), così le schede dopo di lei tengono il numero di Filum 0.2.1.
 * tabs: [{ mark, label }] nell'ordine della pagina; restituisce un numero (o null) per scheda.
 */
export function tabNumbers(tabs, tolte) {
  const gaps = (tolte ?? []).filter((t) => t.scheda && t.prima).map((t) => t.prima);
  let n = 0;
  return tabs.map(({ mark, label }) => {
    if (mark) return null;
    const at = gaps.indexOf(label);
    if (at >= 0) {
      gaps.splice(at, 1);
      n++;
    }
    return n++;
  });
}
