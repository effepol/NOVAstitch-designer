# 4.3 Punto manuale

Negli oggetti a **Punti manuali** ogni nodo è una penetrazione dell'ago: il programma non calcola i punti, cuce esattamente i nodi che ci sono, nell'ordine in cui sono. È così che arrivano i ricami aperti da un file macchina, ed è il modo per mettere i punti uno per uno dove li vuoi.

## Da dove vengono

- **Un file macchina** (DST, PES…) aperto con **File ▸ Apri…** o **File ▸ Importa grafica o ricamo…** ([1.4](01-04-files.it.md)): ogni colore diventa un oggetto a punti manuali. Le fermature del file restano come sono.
- **Lo strumento Manuale**, per disegnare i punti a mano (vedi sotto).

Le schede dei tipi di punto non trasformano un altro oggetto in punti manuali: nel pannello **Proprietà**, al posto delle schede, si legge «Punti manuali (importati)». Nemmeno la barra contestuale ha i pulsanti del tipo di punto: un oggetto a punti manuali resta a punti manuali.

## Lo strumento Manuale

È nella barra degli strumenti, dopo **Angoli**; il tasto è `N`.

1. Premi `N`.
2. Clicca dove l'ago deve entrare, un punto dopo l'altro.
3. `Backspace` toglie l'ultimo punto; `Esc` annulla tutto.
4. `Invio` crea l'oggetto, che si annulla con un solo `Ctrl+Z`.

Servono almeno 2 punti. L'oggetto prende il filo attivo e si chiama «Manuale» con un numero.

Mentre disegni, un punto più lungo di 12,1 mm diventa arancione con la scritta «{mm} mm > 12,1 mm (DST)»: è la misura più lunga che un file DST può contenere.

## Le opzioni

Nel pannello **Proprietà**, **Opzioni del punto**:

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Dividi se più lunghi** | Divide in parti uguali i punti più lunghi di questa misura; 0 = li tiene come sono | 0 | da 0 a 12 mm |
| **Motivo del punto triplo** | Per ogni punto, quante volte è ripetuto avanti e indietro, a turno: per esempio `1` (triplo) o `0 1` | vuoto | numeri da 0 a 5 |

Il programma non aggiunge fermature agli oggetti a punti manuali, a meno che nella sezione **Comandi** sia acceso **Forza la fermatura** ([4.1](04-01-properties.it.md)). Non hanno i segnalini di inizio e fine.

## Modificare i punti

- Con lo strumento **Modifica nodi** (`A`) sposti, aggiungi e togli i punti come i nodi di qualsiasi tracciato ([3.4](03-04-nodes.it.md)).
- La **Taglierina** (`C`) taglia anche gli oggetti a punti manuali.
- Per ricucirli in modo diverso, ridimensionarli o cambiare il riempimento, trasformali in forme: link **ricostruisci le forme dai punti…** nel pannello, o **Tracciato ▸ Converti ▸ Ricostruisci le forme dai punti…** ([3.9](03-09-rebuild.it.md)).

I punti manuali non si ricalcolano: se ingrandisci un oggetto, i punti si allungano.

## Il limite del DST

Un file DST non può contenere punti più lunghi di 12,1 mm. Se un punto manuale è più lungo:

- il pannello **Problemi** dice «Punto manuale troppo lungo per il DST», per ogni punto;
- all'esportazione il punto viene diviso in punti più corti, e l'ago entra anche dove non hai cliccato.

Per decidere tu dove si divide, metti un nodo in più nel punto lungo, oppure usa **Dividi se più lunghi**.

## Esempio: tre punti lunghi decorativi

![Tre punti lunghi, ognuno cucito tre volte](images/04-03-esempio-punti-lunghi.it.png)

1. Con nessun oggetto selezionato, scegli il filo nella barra in basso.
2. Premi `N` e clicca tre punti a 8 mm l'uno dall'altro, poi un quarto.
3. Premi `Invio`.
4. Nel pannello **Proprietà** scrivi `1` in **Motivo del punto triplo**: ogni punto viene cucito tre volte.
5. Premi `2` per la vista punti e controlla.

## Errori tipici

- **«Ho ingrandito il ricamo importato e i punti sono troppo lunghi».** I punti manuali non si ricalcolano: ricostruisci le forme dai punti e poi ridimensiona.
- **«Il pannello Problemi segnala punti troppo lunghi».** Sono più lunghi di 12,1 mm: aggiungi un nodo con **Modifica nodi** o usa **Dividi se più lunghi**.
- **«Invio non crea niente».** C'è un solo punto: ne servono almeno 2.
- **«Non trovo la scheda dei punti manuali».** Non c'è: si creano solo con lo strumento **Manuale** o importando.
