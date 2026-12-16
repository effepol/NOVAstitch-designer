# Modulo p (assistente), piano della fase 3

Dal modulo p all'Architetto, 07/12. Solo il piano, niente codice: comincio con il via.

Fase 3 del piano Assistito:
- la colonna satin sulle forme chiuse sotto 6 mm, e il percorso satin da 6 mm in su (regola già approvata);
- «Dividi e dirigi» e gli angoli dalla chat (tagli, direzioni, partenza e arrivo, anche con Indica);
- l'anteprima che il modello guarda.

## Regole per tutti i blocchi

- Ogni cambio è un passo di Annulla.
- Ogni rifiuto dice il motivo (codice, campo, testo in italiano e in inglese) e lascia il disegno com'era.
- Gli oggetti bloccati sono rifiutati.
- I test passano dal ponte, come il modello chiama gli strumenti. Controllano i risultati e finiscono con «Annulla fino all'inizio: il disegno com'era».
- STRUMENTI.md si rigenera a ogni blocco.
- Una PR per blocco verso `claude/modulo-p-assistente`, unita da me con tutti i controlli verdi.
- Niente chat nel programma (fase 4), niente build.
- Non tocco i file del modulo m né del modulo k: chiamo solo i loro comandi nominati e le funzioni che esportano.

## Ordine proposto

1. Anteprima (così il modello controlla con gli occhi i blocchi dopo).
2. Colonna satin.
3. Dividi e dirigi.
4. Angoli.

---

## 1. `look_at_design`: anteprima che il modello guarda

**Cosa fa.** Mostra al modello il disegno com'è adesso, come immagine PNG:
- `kind`:
  - `realistic`: come «Realistic picture» dell'esportazione;
  - `simple`: le linee dei punti, più facili da leggere per la direzione e i collegamenti.
- Zona:
  - tutto il disegno;
  - una zona in mm sul telaio;
  - la zona segnata con Indica (`area: "indicated"`).
- Aspetta il calcolo del motore, come già fa `stitch_count` (`wait_seconds`).
- Non cambia niente, nessun passo di Annulla.

**Comandi nominati.** Nessuno: legge soltanto. Usa:
- il piano dei punti del motore (`tools/plan.ts`, già usato da `stitch_count`);
- il disegno dell'immagine dell'esportazione (`lib/planImage.ts`: `renderPicture` / `planPng`).

**Cosa manca dagli altri moduli.** Niente. La parte nuova è mia:
- `novastitch mcp` (`crates/cli/src/mcp.rs`, scritto da me in P2) oggi risponde solo con testo. Deve rispondere anche con un'immagine (blocco MCP `image`, PNG in base64) insieme al testo.
- Il collegamento porta al massimo 4 MB per messaggio (`MAX_LINE`). Quindi un limite sul lato più lungo: proposta 1024 pixel, si può chiedere di meno.

**Rifiuti:**
- disegno vuoto;
- zona fuori dal telaio o vuota;
- Indica senza zona segnata;
- motore che non risponde in tempo (come `stitch_count`).

**Test:**
- l'immagine è un PNG valido, con il lato più lungo entro il limite;
- la zona ritagliata ha le proporzioni giuste;
- `realistic` e `simple` danno immagini diverse;
- i rifiuti sopra;
- nessun passo di Annulla;
- in Rust (`crates/cli/tests/mcp.rs`): la risposta di `tools/call` ha il blocco `image` con `mimeType` `image/png` e il testo.

---

## 2. Satin sulle forme chiuse: colonna sotto 6 mm, percorso satin da 6 mm in su

**Cosa fa.** `set_stitch` con `style: "satin"` su una forma chiusa:
- **Sotto 6 mm** (oggi rifiutato con `not_yet`): la forma diventa una colonna satin che la riempie.
- **Da 6 mm in su:** il satin lungo il contorno, come oggi (regola approvata).
- **Un pezzo che non è una colonna** (per esempio una «t»: la barra incrocia l'asta): rifiutato con il motivo e il taglio che il modulo m propone. Il modello può poi usare `split_and_direct` con quel taglio.
- La risposta dice quale delle due è stata fatta («colonna» o «percorso satin»).

**Comandi nominati:**
- `m.split.apply {id, cuts: [], directions: []}` per la colonna. Nei test del modulo m (`rails.test.ts`, `sequence.test.ts`) una barra o una «i» senza tagli diventano colonne.
- Prima la prova senza cucire, con `planSplit` (esportata dal modulo m): su un pezzo bloccato `m.split.apply` non cambia niente ma non dice perché, mentre `planSplit` dà i pezzi bloccati e il taglio proposto.
- `0.stitch.style` da 6 mm in su, come oggi.

**Cosa manca dagli altri moduli.** Probabilmente niente. Da verificare nel primo test: `m.split.apply` prende una forma con il riempimento. Se la forma ha un altro punto (per esempio corsa), le strade sono due, da decidere:
- (a) due passi di Annulla: prima il riempimento con `0.stitch.style`, poi la colonna;
- (b) un'opzione del modulo m per fare tutto in un passo.

**Test:**
- una barra 4 × 30 mm diventa una colonna satin che la copre;
- un quadrato 20 × 20 mm diventa un satin lungo il contorno;
- una «t» stretta viene rifiutata con il taglio proposto, disegno com'era;
- il bordo a 6 mm esatti;
- Annulla toglie la colonna in un passo.

---

## 3. `split_and_direct`: «Dividi e dirigi» dalla chat

**Cosa fa.** Divide una forma chiusa in colonne satin, come lo strumento «Dividi e dirigi»:
- `cuts`: linee di taglio, segmenti `[[x1,y1],[x2,y2]]` in mm sul telaio;
- `directions`: linee di direzione, segmenti come sopra;
- `start`, `end`: partenza e arrivo del gruppo, un punto in mm;
- `overlap`: sormonto in mm, altrimenti quello del tessuto.
- La risposta dice:
  - quante colonne;
  - quali hanno preso la direzione automatica;
  - il sormonto usato;
  - il gruppo fatto.
- I pezzi che non sono colonne vengono rifiutati con il taglio proposto, e il disegno resta com'era.

Sullo stesso strumento, con `group` al posto di `id`, si lavora su un gruppo già fatto:
- cambiare le linee;
- partenza e arrivo;
- sormonto;
- scollegare.

`read_design` mostrerà i gruppi e le loro linee.

**Con Indica (tasto I):**
- Un clic dà un punto: partenza o arrivo (`start: "indicated"`).
- Un trascinamento oggi dà solo un rettangolo. Lo estendo io (Indica è un file del modulo p): dà anche la linea, dal punto in cui si preme a quello in cui si lascia. Quella linea diventa un taglio o una direzione (`cuts: ["indicated"]`).
- Una sola linea per volta: per più tagli l'utente ne segna uno, il modello lo usa, poi il prossimo.

**Comandi nominati:**
- `m.split.apply`: dividere;
- `m.split.edit {group, cuts, rungs}`: cambiare le linee;
- `m.split.setEnds {group, start, end}`: partenza e arrivo;
- `m.split.setOverlap {group, overlap}`: sormonto;
- `m.split.unlink {group}`: scollegare;
- `planSplit` per la prova prima.

**Cosa manca dagli altri moduli.** Niente di sicuro. Sono già nel ramo, con gli allineamenti a main:
- `uid()` senza collisioni (#286), che serviva per «Dividi e dirigi»;
- il sottopunto dei gruppi tenuto com'era (#298 del modulo m).

**Test:**
- una «L» con un taglio dà due colonne;
- una direzione cambia l'angolo della colonna giusta;
- partenza e arrivo da un punto e da Indica;
- il taglio dato con il trascinamento di Indica;
- linee, partenza e arrivo, sormonto di un gruppo cambiati, un passo ciascuno;
- una «t» senza taglio viene rifiutata con il taglio proposto;
- un oggetto bloccato viene rifiutato.

---

## 4. `set_corners`: angoli del satin

**Cosa fa.** Dà a tutti gli angoli vivi di un satin, o del gruppo di cui fa parte, uno stile: `normal`, `mitred`, `capped`, `overlap`. Sono i quattro pulsanti «Angoli» del modulo m.
- La risposta dice quanti angoli ha cambiato.
- Senza angoli vivi: nessun passo, e la risposta dice «nessun angolo».

**Comandi nominati.** `m.corners.apply {id, style}`.

**Cosa manca dagli altri moduli.** Niente.

**Test:**
- una «L» satin con i quattro stili, un passo ciascuno;
- un rettangolo senza angoli vivi: nessun passo;
- un oggetto non satin viene rifiutato;
- un oggetto bloccato viene rifiutato.

---

## Da decidere

1. Il limite dell'anteprima: 1024 pixel sul lato più lungo?
2. Il trascinamento di Indica che dà anche una linea, per tagli e direzioni?
3. Nel blocco 2, una forma con un punto diverso dal riempimento: due passi (a), o un'opzione del modulo m (b)?
