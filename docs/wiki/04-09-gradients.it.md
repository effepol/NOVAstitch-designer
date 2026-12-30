# 4.9 Sfumature e densità

Una forma piena può passare da un colore a un altro, o da fitta a rada. Il programma ha tre tipi di sfumatura, tutti con lo strumento **Sfumatura** (`G`):

- **Colore**: sfumature a più colori, con i colori mescolati dal dither;
- **Densità**: un solo colore, con file fitte che si aprono lungo la forma;
- **Fusione**: un colore svanisce mentre un secondo compare.

Le sfumature vogliono una forma chiusa a riempimento. Una scritta va prima convertita in forme.

## Aprire lo strumento

- Tasto `G`, o **Strumenti ▸ Sfumatura**, o il pulsante nella barra degli strumenti;
- **Punto ▸ Sfumatura ▸ Fusione di colori** o **▸ Sfumatura di densità**, con un solo riempimento selezionato: sceglie lo strumento già nel modo giusto;
- le due schede **Sfumatura** nel pannello **Proprietà**, gruppo **Riempimento**: la prima («Sfumatura (un riempimento sfumato): file fitte che si aprono attraverso la forma») fa una sfumatura di densità, la seconda («Sfumatura a più colori con dither») una sfumatura di colore a due colori. Poi si trascina la direzione con lo strumento `G`.

Nella barra contestuale, **Tipo di sfumatura** sceglie tra **Colore**, **Densità** e **Fusione**.

## Sfumatura di colore

1. Premi `G`, scegli **Colore** e seleziona una forma chiusa.
2. Trascina attraverso la forma, dal punto dove comincia il primo colore a quello dove finisce l'ultimo. Con `Maiusc` la direzione va a passi di 45°.
3. Il programma fa un oggetto per colore, che si cuciono uno sopra l'altro. Il secondo colore è il filo del disegno che contrasta di più con il primo.

Sulla tela:

- trascina le estremità per cambiare la direzione;
- trascina una **tappa** di colore lungo la linea per spostarla;
- clicca la linea per aggiungere una tappa;
- `Alt`+clic o doppio clic su una tappa per toglierla (ne restano almeno 2).

### Il pannello Proprietà

Gli oggetti di una sfumatura si modificano insieme, come un oggetto solo.

| Opzione | Cosa fa |
|---|---|
| Tipo | **Lineare** (dritta dall'inizio alla fine), **Riflessa** (specchiata attorno all'inizio), **Radiale** (cerchi attorno all'inizio), **Conica** (gira attorno all'inizio), **Mesh** (una griglia di nodi di colore: clicca dentro per aggiungere linee, trascina i nodi), **Punti** (punti di colore liberi, ognuno con la sua ampiezza: clicca la forma per aggiungerne) |
| **File** | Come sono le file: **Dritte**, **Curvo** o **Flusso** |
| Tappe | La barra dei colori: per ogni **Tappa** il filo e la posizione (**a**, in %); **Inverti i colori**; **Elimina questa tappa** |
| **Passaggio** | Come cambia il colore: **Lineare**, **Morbido**, **Entrata dolce**, **Uscita dolce**, **Netto**, **A gradini** |
| **Miscela** | Con le file dritte: **Fusione** (i colori condividono le file, la densità resta uniforme), **File** (ogni fila in un colore, alternate), **Dither** (le file tagliate in celle di un colore) |
| Dither | **File** (strisce morbide, il minimo di punti in più), **Diffusione** (la miscela più uniforme e fine), **Tessuto** (aspetto regolare, a pixel), **Rumore** (miscela organica, pittorica), **Fasce** (nessuna miscela, bordi netti) |
| **Cucitura** | **Lunghezza della cella**, **Angolo delle file**, **Distanza tra le file** |

**Togli la sfumatura** riporta la forma a un riempimento semplice.

## Sfumatura di densità e fusione di colori

1. Premi `G` e scegli **Densità** o **Fusione** nella barra contestuale.
2. Trascina attraverso la forma: dove inizi è fitto, dove finisci è rado. Con `Maiusc` a passi di 45°.

Con **Densità** resta un solo oggetto, senza sottopunto. Con **Fusione** gli oggetti diventano due: il secondo colore è il filo attivo (o il successivo), e le due densità vanno in versi opposti: dove una è fitta, l'altra è rada.

Sulla tela, il pallino è l'**estremo fitto** e l'anello l'**estremo rado**: trascinali per spostarli. Trascinando di nuovo sulla forma si dà una nuova direzione.

Nella barra contestuale:

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Profilo** | Come cambia la densità: **Lineare**, **Entrata dolce**, **Uscita dolce**, **Curva a S**, **Centro fitto**, **Centro rado** | Lineare |
| **Fitto** | La distanza tra le file all'estremo fitto | 0,25 mm |
| **Rado** | La distanza tra le file all'estremo rado | 2 mm |
| **Togli** | Torna a un riempimento semplice (una fusione tiene il primo colore) | |

Le modifiche valgono per la sfumatura selezionata e restano per la prossima. Queste sfumature si modificano solo da qui, non dal pannello **Proprietà**.

### Nel tatami

Un tatami ha anche una sfumatura semplice nel pannello **Proprietà**: **Fine della sfumatura** è la distanza tra le file all'altra estremità (0 = spento), con **Fusione uniforme** ([4.5](04-05-tatami.it.md)).

## La mappa della densità

**Visualizza ▸ Mostra ▸ Mappa della densità** (`Maiusc+D`) colora il ricamo secondo quanto è fitto: serve a controllare che una sfumatura non sia troppo fitta in un punto ([2.3](02-03-viewing.it.md)).

## Esempio: un cielo dal blu all'azzurro

![Il rettangolo dal blu all'azzurro](images/04-09-esempio-cielo.it.png)

1. Disegna un rettangolo.
2. Premi `G`, **Tipo di sfumatura**: **Colore**.
3. Trascina dall'alto in basso tenendo `Maiusc`.
4. Nel pannello **Proprietà**, clicca la prima tappa e scegli il filo blu; la seconda, il filo azzurro.
5. **Dither**: **Diffusione**.
6. Premi `3` per la vista realistica.

## Errori tipici

- **«Le sfumature vogliono una forma chiusa».** La forma è aperta, o è una scritta: chiudila o convertila in forme.
- **«La sfumatura di densità non si fa».** La forma ha già una sfumatura di colore: toglila prima.
- **«Non trovo le opzioni della sfumatura di densità nel pannello».** Sono nella barra contestuale dello strumento `G`.
- **«Si vedono troppi salti tra i colori».** Il **Dither** taglia le file in celle: prova **File** o **Fusione** in **Miscela**.
