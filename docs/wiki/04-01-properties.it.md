# 4.1 Le proprietà del punto

Ogni oggetto ha un **tipo di punto** (punto dritto, satin, riempimento…) e le sue impostazioni. Si vedono e si cambiano nel pannello **Proprietà**, a destra, quando l'oggetto è selezionato. Senza selezione il pannello dice: «Seleziona un oggetto per vederne le impostazioni. Telaio, tessuto e macchina sono in Disegno.»

## Il pannello con un oggetto selezionato

In cima ci sono il colore del filo, il nome dell'oggetto e due pulsanti: l'occhio (**Nascondi**/**Mostra**) e il lucchetto (**Blocca**/**Sblocca**). Poi le sezioni, dall'alto:

| Sezione | Cosa contiene |
|---|---|
| **Trasforma** | Posizione, misure, rotazione, inclinazione ([3.1](03-01-select.it.md)); sotto, quanti **Nodi** ha l'oggetto |
| **Filo** | Il filo dell'oggetto: si cambia scegliendone un altro dall'elenco. **Titolo**: lo spessore del filo |
| **Opzioni del punto** | Il tipo di punto e tutte le sue impostazioni (vedi sotto) |
| **Comandi** | **Punto di partenza** e **Punto di arrivo**, **Rasafilo dopo**, **Stop dopo**, le **Fermature** (Entrambi, Inizio, Fine, Nessuno), **Forza la fermatura**, **Punto min.** e **Salto min.** (con **Predefinito** valgono quelli della macchina) |
| **Informazioni sull'elemento** | Chiusa all'inizio: tipo, misure, punti, salti, tagli, fermate, punto più lungo e più corto |

Se l'oggetto è un clone collegato, al posto di **Opzioni del punto** c'è la sezione **Clone**: le impostazioni si cambiano sull'originale.

## Opzioni del punto

La sezione comincia con le **schede dei tipi di punto**, poi un'anteprima dei punti con quanti sono e quanti metri di filo servono («{n} punti · {m} m di filo»), poi la riga **Predefiniti**, poi le impostazioni del tipo scelto.

![Il pannello Proprietà di un riempimento: Trasforma, Filo e le schede delle Opzioni del punto](images/04-01-proprieta.it.png)

### Cambiare il tipo di punto

Clicca una scheda. Le schede dipendono dalla forma:

- **forma chiusa**: il gruppo **Riempimento** (Tatami, Carving, Sfumatura, Croce, Tartan, Curvo, Flusso, Contorno, Spirale, Raggiera, Labirinto, Stipple, Meander, Guidato, Circolare, Sfumatura, Applicazione) e il gruppo **Contorno**, per cucire solo il bordo;
- **linea aperta**: il gruppo **Linea** (Punto dritto, Triplo, Marcato, Elastico, Motivo, Ripple, Satin, Zig-zag, Punto S, Festone, e le schede del rilievo 3D).

Le linee aperte non possono diventare riempimenti. Passando a un tipo di base diverso (per esempio da un riempimento a un satin), le impostazioni partono dai valori iniziali di quel tipo. Tra schede dello stesso tipo di base (per esempio tra due riempimenti, o tra **Punto dritto**, **Triplo** e **Marcato**) le altre impostazioni restano. **Nessun punto (guida)**, in fondo, fa dell'oggetto una guida che non si cuce. È anche il tipo dei tracciati che arrivano da un SVG: per farne ricamo clicca una scheda ([1.4](01-04-files.it.md#grafica-vettoriale-svg)).

La scheda **Carving** fa un tatami con un carving, il motivo in rilievo dei punti d'ago. Il carving si cambia, o si toglie, nella riga **Varietà**: tra le impostazioni del tatami non c'è un campo **Carving** a parte ([4.7](04-07-varieties.it.md#carving)).

Gli oggetti a **Punti manuali** non hanno schede: si vede solo «Punti manuali (importati)» ([4.3](04-03-manual.it.md)).

### Predefiniti

Il pulsante **Ink/Stitch** riporta le impostazioni principali del tipo di punto ai valori di Ink/Stitch; quando l'oggetto ne ha di diverse, accanto compare «personalizzato».

## Più oggetti selezionati

Con più oggetti selezionati il pannello dice quanti sono e mostra:

- **Trasforma**, per tutti insieme;
- una sezione **Opzioni del punto** per ogni tipo di punto presente. Si vedono i valori del primo oggetto; il pannello dice in cosa sono diversi. Ogni modifica va a tutti gli oggetti di quel tipo;
- **Filo**: se gli oggetti hanno colori diversi il pannello lo dice («{n} colori — scegline uno per darlo a tutti»); il filo scelto va a tutti;
- **Comandi**: **Rasafilo dopo** e **Stop dopo** valgono per l'ultimo oggetto nell'ordine di cucitura.

Cloni collegati, oggetti bloccati, sfumature e tartan restano fuori e si modificano uno alla volta: il pannello dice quanti ne ha lasciati fuori.

## Copiare e incollare le proprietà

Per dare a un oggetto le stesse impostazioni di un altro:

1. Seleziona l'oggetto modello e scegli **Modifica ▸ Proprietà del punto ▸ Copia** (`Ctrl+Maiusc+C`).
2. Seleziona gli oggetti da cambiare e scegli **Modifica ▸ Proprietà del punto ▸ Incolla** (`Ctrl+Maiusc+V`). **Incolla con il colore** dà anche il filo dell'oggetto modello.

Si copia tutto il punto: il tipo e ogni impostazione. Quindi incollare il punto di un satin su una linea a punto dritto la fa diventare satin.

- Le scritte e gli oggetti bloccati restano come sono.
- Un riempimento o un'applicazione si incolla solo sulle forme chiuse: le linee aperte vengono saltate, e il programma dice quante.
- Un satin incollato su un altro satin lascia a quest'ultimo la sua larghezza.
- Tutto si annulla con un solo `Ctrl+Z`.

## Selezionare gli oggetti uguali

**Modifica ▸ Seleziona uguali ▸ Colore** seleziona tutti gli oggetti con lo stesso filo del primo oggetto selezionato; **▸ Tipo di punto** quelli con lo stesso tipo. Valgono solo gli oggetti visibili e non bloccati. Il tipo è quello di base: tutti i riempimenti sono uguali tra loro, e tutte le linee (punto dritto, triplo, motivo…) anche.

## Esempio: tutti i contorni a punto triplo

![Tre linee a punto triplo, e la scheda Triplo](images/04-01-esempio-triplo.it.png)

1. Seleziona un contorno a punto dritto.
2. Nel pannello **Proprietà**, **Opzioni del punto**, clicca la scheda **Triplo**.
3. **Modifica ▸ Proprietà del punto ▸ Copia**.
4. **Modifica ▸ Seleziona uguali ▸ Tipo di punto**: sono selezionate tutte le linee del disegno.
5. **Modifica ▸ Proprietà del punto ▸ Incolla**: ora sono tutte a punto triplo, ognuna con il suo filo.

## Errori tipici

- **«Non vedo le schede del riempimento».** La forma è aperta: chiudila ([3.4](03-04-nodes.it.md)).
- **«Ho incollato le proprietà e il colore non è cambiato».** Serve **Incolla con il colore**.
- **«Ho incollato e una linea è diventata satin».** Si incolla il tipo di punto con le sue impostazioni: annulla con `Ctrl+Z`.
- **«Un oggetto non cambia con gli altri».** È bloccato, è un clone collegato o fa parte di una sfumatura o di un tartan: modificalo da solo.
- **«Rasafilo dopo non va su tutti».** Con più oggetti vale solo per l'ultimo cucito.
