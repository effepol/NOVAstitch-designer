// Modulo i — le scritte di una schermata, come le raccoglie il giro (giro.mjs) nella pagina.

/**
 * Le scritte visibili dentro `root` (selettore CSS): {testi, marcati}. «marcati» sono quelle
 * dentro un elemento con data-nova (interfaccia dei moduli), «testi» tutte le altre.
 * null se `root` non c'è. Gli elementi segnati data-dato (dati del disegno: nomi di oggetti,
 * fili, gruppi, file) sono ignorati del tutto, anche se il testo coincide con una scritta di Filum
 * (Architetto, 02/12). Gira nella pagina (page.evaluate): non usa nulla di fuori.
 */
export function collectTexts([root, fuori]) {
  const out = new Set();
  /** Le scritte non marcate fuori dalle parti che appartengono ad altre aree (aree.json, «fuori»). */
  const outside = new Set();
  const marked = new Map();
  const add = (s, el) => {
    const v = (s ?? "").replace(/\s+/g, " ").trim();
    if (!v || !/\p{L}/u.test(v)) return;
    // i dati del disegno (nomi di oggetti, fili, gruppi, file) non sono interfaccia: fuori dal giro
    if (el?.closest("[data-dato]")) return;
    const owner = el?.closest("[data-nova]")?.getAttribute("data-nova");
    if (owner) marked.set(v, owner);
    else {
      out.add(v);
      if (!fuori || !el?.closest(fuori)) outside.add(v);
    }
  };
  const seen = (el) => el.checkVisibility({ visibilityProperty: true });
  const roots = root === "body" ? [document.body] : [...document.querySelectorAll(root)].filter(seen);
  if (!roots.length) return null;
  for (const r of roots) {
    // i pezzi di testo vicini nello stesso elemento («3», « objects») sono una sola scritta, come la legge chi guarda
    for (const el of [r, ...r.querySelectorAll("*")]) {
      if (el.closest("script,style") || !seen(el)) continue;
      let run = "";
      for (const n of el.childNodes) {
        if (n.nodeType === Node.TEXT_NODE) run += n.textContent;
        else if (n.nodeType === Node.ELEMENT_NODE) {
          add(run, el);
          run = "";
        }
      }
      add(run, el);
    }
    const all = (sel) => [...(r.matches(sel) ? [r] : []), ...r.querySelectorAll(sel)];
    for (const el of all("[title],[placeholder],[aria-label],[alt]"))
      if (seen(el)) for (const a of ["title", "placeholder", "aria-label", "alt"]) add(el.getAttribute(a), el);
    for (const o of all("select option")) if (seen(o.closest("select"))) add(o.textContent, o);
    // l'etichetta di un gruppo di voci: Filum 0.2.1 non la contava, qui conta solo quella dei moduli
    for (const g of all("select optgroup[data-nova]")) if (seen(g.closest("select"))) add(g.getAttribute("label"), g);
    for (const i of all("input[type=button],input[type=submit]")) if (seen(i)) add(i.value, i);
  }
  if (root === "body") add(document.title, null);
  return { testi: [...out], marcati: [...marked], fuori: [...outside] };
}
