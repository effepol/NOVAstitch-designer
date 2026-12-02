// Modulo i — chiavi di Filum tolte per decisione dell'Architetto (02/12): l'elenco «tolte» di
// eccezioni-i3.json. Una chiave dell'elenco può mancare dal catalogo (cataloghi.test.ts) e la sua
// scritta non è richiesta sulle schermate indicate (giro.mjs, i.3). Una chiave tolta senza essere
// nell'elenco fa ancora fallire tutti e due i controlli (tolte.test.ts). Una chiave con segnaposti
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
    const testo = origine[t.chiave]?.testo;
    if (testo === undefined) continue;
    // un testo con segnaposti ({name}): qualunque scritta fatta con quel modello, su ogni schermata
    // (una chiave ancora usata altrove, «ancora_usata»: solo sulle schermate elencate)
    if (/\{\w+\}/.test(testo) && !t.ancora_usata) {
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
