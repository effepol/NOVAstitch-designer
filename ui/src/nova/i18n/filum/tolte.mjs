// Modulo i — chiavi di Filum tolte per decisione dell'Architetto (02/12): l'elenco «tolte» di
// eccezioni-i3.json. Una chiave dell'elenco può mancare dal catalogo (cataloghi.test.ts) e la sua
// scritta non è richiesta sulle schermate indicate (giro.mjs, i.3). Una chiave tolta senza essere
// nell'elenco fa ancora fallire tutti e due i controlli (tolte.test.ts).

import { norm } from "./regola-i3.mjs";

/** Una scritta come il giro la legge: spazi ridotti, cifre → #. */
const asRead = (s) => norm(s.replace(/\s+/g, " ").trim());

/** Il riferimento di Filum 0.2.1 senza le scritte delle chiavi tolte, solo sulle loro schermate. */
export function withoutRemoved(ref, tolte, origine) {
  const out = { ...ref };
  for (const t of tolte ?? []) {
    const testo = origine[t.chiave]?.testo;
    if (testo === undefined) continue;
    const gone = asRead(testo);
    for (const id of t.schermate ?? []) if (out[id]) out[id] = out[id].filter((s) => s !== gone);
  }
  return out;
}

/** Le chiavi di Filum 0.2.1 che mancano dal catalogo senza essere nell'elenco delle tolte. */
export function lostKeys(origine, catalogo, tolte) {
  const ok = new Set((tolte ?? []).map((t) => t.chiave));
  return Object.keys(origine).filter((k) => !(k in catalogo) && !ok.has(k));
}
