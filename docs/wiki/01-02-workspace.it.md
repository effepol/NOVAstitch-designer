# 1.2 L'area di lavoro

Questa pagina presenta le parti della finestra e dice a cosa serve ognuna. Gli strumenti e i pannelli sono spiegati nel dettaglio nei capitoli che seguono.

![La finestra di NOVAstitch Designer con le sue parti numerate](images/01-02-area.it.png)

| N. | Parte | A cosa serve |
|---|---|---|
| 1 | Barra dei menu | Tutti i comandi del programma, divisi per argomento |
| 2 | Barra del disegno | Nome del disegno, tessuto, telaio, aiuti alla vista, Ottimizza, Esporta |
| 3 | Riga fissa | Allineare, distribuire, specchiare, spostare di una misura, operazioni fra forme: sempre allo stesso posto |
| 4 | Barra contestuale | Le opzioni dello strumento in uso o dell'oggetto selezionato |
| 5 | Barra degli strumenti | Gli strumenti per disegnare e modificare |
| 6 | Pannello di sinistra | La sequenza di cucitura, i problemi, le immagini da ricalcare |
| 7 | Tela | Il disegno nel telaio |
| 8 | Modi di visualizzazione | Vettori, punti, realistica, pezzo finito |
| 9 | Pannello delle proprietà | Le impostazioni della selezione e del disegno |
| 10 | Barra in basso | Fili, colori dei punti, zoom, numero di punti, anteprima della cucitura |
| 11 | Barra di stato | Cosa fanno il mouse e i tasti in questo momento |

## 1. La barra dei menu

I menu raccolgono tutti i comandi, ognuno al suo posto secondo ciò su cui agisce:

- **File**: nuovo disegno, aprire, importare, salvare, esportare, stampare.
- **Modifica**: annullare, copiare e incollare, selezionare, le preferenze, la lingua.
- **Oggetto**: allineare, ordine di cucitura, ruotare, specchiare, raggruppare, nascondere, bloccare, combinare le forme.
- **Tracciato**: effetti, contorni, nodi, conversioni.
- **Punto**: applicazione, knockdown, sfumature, campioni di prova, ottimizzazione.
- **Fili**: colori dei fili, tavolozze, elenco fili.
- **Visualizza**: modi di vista, griglia, aggancio e guide ([2.5](02-05-guides.it.md)), zoom, pannelli, tema.
- **Strumenti**: gli strumenti di disegno, con il loro tasto.
- **Aiuto**: cerca comandi, scorciatoie da tastiera (anche in PDF), il manuale (PDF), la Wiki di NOVAstitch, il catalogo delle varietà (PDF, [4.7](04-07-varieties.it.md#le-100-varietà-per-famiglia)), download facoltativi, licenze, informazioni sul programma, le lezioni ([più sotto](#manuale-wiki-e-lezioni)).

Accanto ai menu ci sono tre pulsanti: **Salva** (`Ctrl+S`), **Annulla** (`Ctrl+Z`) e **Ripeti** (`Ctrl+Maiusc+Z` oppure `Ctrl+Y`). In fondo a destra, la lente apre **Cerca comandi** (vedi più sotto).

## 2. La barra del disegno

Da sinistra a destra:

- **Il nome del disegno**: clicca e scrivi per cambiarlo. È il nome proposto quando salvi ed esporti.
- **Salvato / Modificato**: dice se ci sono modifiche non ancora salvate in un file.
- **Tessuto**: il tessuto su cui si ricama. Regola densità e sottopunto (vedi [1.3](01-03-new-design.it.md)).
- **Telaio**: il telaio del disegno (vedi [1.3](01-03-new-design.it.md)).
- **Gli aiuti alla vista**: pulsantini con un'icona. Il nome compare passando con il mouse; quando un aiuto è acceso, il suo pulsante ha un altro colore. In ordine:
  - **Griglia**: la griglia con il passo scritto accanto all'icona (per esempio 10); ogni clic passa al passo successivo ([2.2](02-02-grids.it.md));
  - **Bersaglio**: assi nel centro del telaio e cerchi ([2.2](02-02-grids.it.md));
  - **Partenza e arrivo** e **Collegamenti**: mostrano sulla tela dove ogni oggetto comincia e finisce e come si passa da un oggetto al successivo ([8.2](08-02-start-end.it.md));
  - **Percorso ago**: mostra il percorso dell'ago nella vista punti ([2.3](02-03-viewing.it.md));
  - **Croce**: la croce del cursore; ogni clic passa alla modalità successiva, e il nome dice quella in uso (**Croce: no**, **Croce: tela**, **Croce: finestra**).
- **Aggancia a**: dopo una calamita, cinque pulsantini accendono e spengono gli agganci: **Guide**, **Nodi**, **Griglia**, **Bordi e centri degli oggetti**, **Telaio (bordi e centro)**. Sono gli stessi interruttori di **Visualizza ▸ Aggancia a** ([2.5](02-05-guides.it.md#aggancia-a)).
- **Ottimizza**: rifà il percorso dell'ago di tutto il disegno ([8.7](08-07-optimise-design.it.md)). Su un disegno ottimizzato diventa **De-ottimizza** ([8.9](08-09-after-optimise.it.md)).
- **Esporta**: apre la finestra di esportazione per la macchina (`Ctrl+E`).

## 3. La riga fissa

Sotto la barra del disegno c'è una riga che non cambia mai: i pulsanti stanno sempre allo stesso posto, anche quando non si possono usare (allora sono grigi). Da sinistra a destra:

- **Allinea**: sei pulsanti per i bordi sinistri, il centro in orizzontale, i bordi destri, i bordi superiori, il centro in verticale, i bordi inferiori. Con più oggetti selezionati allineano rispetto alla selezione; con un oggetto solo, rispetto al telaio. Il suggerimento del pulsante lo dice.
- **Distribuisci** in orizzontale e in verticale, a spazi uguali: con almeno tre oggetti selezionati.
- **Specchia** in orizzontale e in verticale, e **Centra nel telaio**.
- **Sposta**: due campi **X** e **Y** in millimetri e un pulsante che sposta la selezione di quella misura (Y verso il basso, come i righelli). Gli oggetti bloccati restano fermi; è un passo di **Annulla**. I due valori restano finché il programma è aperto, così sposti la selezione successiva della stessa misura.
- **Le operazioni fra forme**: **Unisci**, **Sottrai**, **Interseca**, **Escludi** e **Scambia**, solo con il simbolo; il nome compare passando con il mouse. Quando un'operazione non si può fare, il pulsante è grigio e il suggerimento dice perché. Solo mentre il puntatore è su uno di questi pulsanti la tela scrive quale forma comanda (A) e quale subisce (B) ([3.5](03-05-builder.it.md#oggetto--combina-forme)).

![La riga fissa, sotto la barra del disegno](images/01-02-riga-fissa.it.png)

## 4. La barra contestuale

Cambia secondo quello che stai facendo:

- con uno strumento di disegno attivo mostra le sue opzioni (per esempio la larghezza della colonna satin);
- con un oggetto selezionato mostra le impostazioni principali del suo punto (tipo di punto, angolo, distanza tra le file, sottopunto…);
- con più oggetti selezionati mostra quanti sono (i comandi per sistemarli sono nella riga fissa, sopra);
- senza selezione ricorda: «Seleziona un oggetto per modificarne le impostazioni di punto».

## 5. La barra degli strumenti

Passando con il mouse su un pulsante compare il suo nome con il tasto. Gli strumenti sono:

| Strumento | Tasto | A cosa serve |
|---|---|---|
| Seleziona | `V` | Scegliere, spostare, ruotare e ridimensionare gli oggetti |
| Sposta la vista | `H`, oppure tieni premuto `Spazio` | Spostare la vista della tela |
| Righello | `M` | Misurare distanze e angoli |
| Modifica nodi | `A` | Modificare i punti di un tracciato |
| Taglierina | `C` | Dividere una linea o tagliare un riempimento |
| Penna | `P` | Disegnare un tracciato punto per punto, con angoli e curve |
| Curvatura | `U` | Disegnare un tracciato morbido che passa per i punti cliccati |
| Mano libera | `F` | Disegnare a mano libera |
| Colonna satin | `S` | Disegnare una colonna satin |
| Satin a due binari | `W` | Disegnare un satin cliccando i due bordi |
| Dividi e dirigi | `K` | Dividere una forma piena in colonne satin, ognuna con la sua direzione |
| Direzioni | `D` | Guidare l'angolo dei punti di un satin, o le linee di direzione di un gruppo «Dividi e dirigi» |
| Angoli | `L` | Lo stile di ogni angolo vivo di un satin, uno per uno ([5.4](05-04-corners.it.md)) |
| Manuale | `N` | Mettere i punti uno per uno |
| Rettangolo | `R` | Disegnare rettangoli |
| Ellisse | `E` | Disegnare ellissi e cerchi |
| Scritte | `T` | Scrivere testo da ricamare |
| Sfumatura | `G` | Sfumature di colore, di densità e fusioni di colori |
| Generatore di forme | `B` | Unire o togliere le zone sovrapposte di più forme |
| Indica | `I` | Segnare un punto o una zona per l'Assistito. C'è solo nel programma installato sul computer, non nel browser ([13.1](13-01-assisted.it.md#indica-dire-lì-al-modello)) |

Dopo gli strumenti ci sono tre pulsanti: **Importa grafica o file di ricamo**, **Aggiungi un'immagine di riferimento** ([1.4](01-04-files.it.md#le-immagini-da-ricalcare)) e **Colori dei fili**.

In fondo alla barra, nell'angolo subito sopra la barra in basso, c'è l'icona del **Creatore di font**: apre il Creatore di font, e resta evidenziata finché ci lavori ([7.3](07-03-font-creator.it.md)). Sopra, nel programma installato sul computer, c'è il pulsante **Chat**: apre e chiude la chat dell'Assistito, e resta evidenziato mentre è aperta ([13.1](13-01-assisted.it.md#la-chat-nel-programma)).

Premi `Esc` per tornare allo strumento Seleziona.

## 6. Il pannello di sinistra

Ha due schede, mostrate come icone (il nome compare passando con il mouse):

- **Sequenza**: l'elenco degli oggetti nell'ordine in cui la macchina li cuce. Per ogni oggetto: numero d'ordine, anteprima, nome, numero di punti, e i pulsanti per nasconderlo, bloccarlo e regolare fermature, rasafilo e stop. Si trascina una riga per cambiare l'ordine di cucitura.
- **Problemi** (il triangolo di avviso, con il numero dei problemi): l'elenco di ciò che si cucirebbe male. Mentre la scheda è aperta, i segni dei problemi si vedono sulla tela.

Sotto l'elenco c'è la sezione **Immagini**, con le immagini da ricalcare (vedi [1.4](01-04-files.it.md#le-immagini-da-ricalcare)).

## 7. La tela

La tela mostra il telaio (il rettangolo o l'ovale tratteggiato) con il disegno dentro. Ai bordi ci sono i righelli in centimetri; quando la griglia è accesa, le due linee grigie che si incrociano passano per il centro del telaio.

Per muoversi sulla tela:

| Azione | Come |
|---|---|
| Ingrandire o rimpicciolire | Rotella del mouse; oppure `+` e `-` |
| Spostare la vista | Tieni premuto `Spazio` e trascina; oppure trascina con il tasto centrale o destro; oppure lo strumento Sposta la vista (`H`) |
| Vedere tutto il telaio | `0` |
| Vedere tutto il disegno | `Maiusc+0` |

## 8. I modi di visualizzazione

In alto a destra sulla tela, quattro pulsanti cambiano il modo in cui vedi il disegno:

| Pulsante | Tasto | Cosa mostra |
|---|---|---|
| Vista vettori | `1` | Le forme e le linee che disegni |
| Vista punti | `2` | I punti calcolati, come linee |
| Vista realistica | `3` | I punti come fili veri sul tessuto |
| Pezzo finito | `4` | Il ricamo come sarà finito: senza i fili dei salti che tagli a mano e senza l'imbastitura. Funziona nella vista punti e nella vista realistica |

Mentre il programma calcola i punti, sulla tela compare la scritta «calcolo dei punti…».

## 9. Il pannello delle proprietà

Ha due schede. Quando selezioni un oggetto si apre da sola la scheda **Selezione**; quando togli la selezione torna **Disegno**.

- **Selezione**: le impostazioni degli oggetti selezionati (tipo di punto, colore, misure…).
- **Disegno**: le impostazioni di tutto il disegno: Telaio, Tessuto e filo, Elaborazione dei punti, Macchina, Cucitura, Stima dei tempi, Ottimizzatore del percorso, Aspetto del tessuto, Informazioni sul disegno ([1.3](01-03-new-design.it.md#la-scheda-disegno)).

Per trovare un'impostazione:

- il campo **Cerca proprietà** (`Ctrl+F`) filtra le impostazioni mentre scrivi;
- la colonna a sinistra delle sezioni ha un pulsante per sezione: un clic porta alla sezione;
- un clic sul titolo di una sezione la apre o la chiude; `Ctrl`+clic apre solo quella e chiude le altre.

## 10. La barra in basso

Da sinistra a destra:

- **I fili del disegno**, un quadratino per colore nell'ordine di cucitura. Passando sopra compaiono nome, codice colore, punti e metri di filo. Un clic sceglie il colore attivo (con oggetti selezionati, li ricolora); un doppio clic apre **Colori dei fili**. Il **+** aggiunge un filo.
- **Mostra solo il colore attivo**: attenua gli altri colori.
- **Colora i punti per**: **Colori dei fili** (i colori veri), **Sequenza dei colori** (una tinta per ogni blocco di colore, per controllare l'ordine e i cambi colore), **Monocromatico** (un solo colore, per valutare copertura e densità).
- **Colori dei fili…**: apre la finestra dei fili.
- **Adatta**: mostra tutto il disegno (`Maiusc+0`). Il pulsante accanto mostra tutto il telaio (`0`).
- **0.5×, 1×, 2×, 4×, 6×**: zoom fissi. 1× è la dimensione reale, se lo schermo è calibrato; «non calibrato» avvisa che non lo è (la calibrazione è spiegata in [2.1](02-01-zoom.it.md#calibrare-lo-schermo)).
- **I numeri del disegno**: punti in tutto, larghezza × altezza in millimetri, tempo di cucitura stimato (minuti:secondi).
- **Anima**: l'anteprima della cucitura punto per punto, con la linea del tempo dei blocchi di colore.
- **Video**: registra un video dell'anteprima.

## 11. La barra di stato

L'ultima riga in basso ricorda cosa fanno il mouse e i tasti con lo strumento in uso. A destra dice quanti oggetti ha il disegno. Quando provi uno strumento nuovo, guarda qui. Un gruppo **Dividi e dirigi** e una scritta contano un oggetto.

La finestra sta tutta nello schermo da 900 px di larghezza in su. Quando è stretta si stringono prima il nome del disegno e le liste di tessuto e telaio, poi i campi X e Y; i pulsanti restano interi. La scritta d'aiuto in fondo alla tela va a capo fra una voce e l'altra.

## Cerca comandi

Ogni comando dei menu si trova anche scrivendone il nome:

1. Premi `Ctrl+K` (oppure `Ctrl+Maiusc+P`, oppure la lente in alto a destra).
2. Scrivi una parte del nome, per esempio «satin».
3. Scegli con le frecce `↑` `↓` e premi `Invio`. `Esc` chiude.

![Cerca comandi con la ricerca «satin»](images/01-02-cerca-comandi.it.png)

Sotto ogni comando si legge in quale menu si trova: così impari anche dove sono i comandi.

## Il menu del tasto destro

Un clic con il tasto destro sulla tela apre un menu con i comandi più usati:

- **su un oggetto**: taglia, copia, incolla, duplica, elimina; ordine di cucitura, allinea, ruota, specchia; raggruppa, separa, nascondi, blocca; seleziona uguali, proprietà del punto; converti;
- **sul vuoto**: incolla, incolla sul posto; seleziona tutto; mostra tutto, sblocca tutto; adatta al telaio, adatta al disegno; aggiungi immagine di riferimento.

![Il menu del tasto destro sul vuoto della tela](images/01-02-menu-tela.it.png)

## Pannelli e tema

Dal menu **Visualizza ▸ Pannelli**:

- **Pannello sequenza e problemi** e **Pannello proprietà** mostrano o nascondono i pannelli di sinistra e di destra;
- **Nascondi i pannelli** / **Mostra i pannelli** (`Ctrl+\`) li nasconde tutti e due per avere più spazio per la tela, e li rimette com'erano;
- **Sequenza a sinistra** / **Sequenza sopra le proprietà** sposta il pannello di sinistra a destra, sopra quello delle proprietà;
- **Ripristina la disposizione dei pannelli** rimette tutto come all'inizio.

Il pannello delle proprietà si nasconde anche con il pulsante in alto a destra del pannello.

**Visualizza ▸ Tema** sceglie il tema **Chiaro** o **Scuro**.

## Manuale, wiki e lezioni

![Il pannello Lezioni al passo 1, con il satin evidenziato sulla tela](images/01-02-lezioni.it.png)

Dal menu **Aiuto**:

- **Manuale (PDF)** apre il manuale nel lettore PDF del computer, nella lingua del programma. È lo stesso testo di questa wiki, installato con il programma: si apre anche senza internet. Se il file non c'è, per esempio nel programma aperto nel browser, al suo posto si apre la wiki.
- **Wiki di NOVAstitch** apre questa wiki nel browser, nella lingua del programma.
- **Scorciatoie da tastiera (PDF)** salva l'elenco dei tasti in un PDF da stampare ([12.1](12-01-shortcuts.it.md)).

### Le lezioni

Le **lezioni** ti guidano passo per passo su un disegno di prova. Le trovi nella scheda **Lezioni** del pannello di sinistra: la apri da **Aiuto ▸ Lezioni** o da **Visualizza ▸ Lezioni**, e la chiudi con la sua ×.

La scheda mostra le lezioni divise per argomento, per esempio **Disegno vettoriale**. Per ora il programma ne ha una: «Esempio: la larghezza del satin». Accanto a una lezione vedi «fatta» o «in corso».

1. Premi **Inizia**. Il disegno della lezione si apre come un disegno nuovo. Se quello aperto non è salvato, il programma chiede prima «Scartare le modifiche non salvate?».
2. La scheda mostra «Passo 1 di 3» e cosa fare. L'oggetto o il pulsante di cui parla il passo è evidenziato.
3. Fai quello che chiede. Quando è fatto, il passo successivo compare da solo. Se quello che fai non va bene, sotto compare un aiuto.
4. Un passo da leggere finisce con **Avanti**.
5. Alla fine la scheda dice «Lezione completata.». **Ricomincia** la rifà, **Torna all'elenco** torna alle lezioni.

- **Ripristina** riporta il disegno a com'era all'inizio del passo, o all'inizio della lezione. Si annulla con `Ctrl+Z`.
- **Esci** lascia la lezione. Il disegno resta com'è.
- Se salvi il disegno a metà lezione, quando lo riapri la lezione riprende dal passo a cui eri.
- Nel programma installato sul computer, il punto a cui sei arrivato in ogni lezione resta salvato anche quando chiudi il programma.

Una lezione tua va nella cartella «lessons» dei dati del programma. Poi premi **Ricarica**. Se una lezione ha un errore, la scheda scrive «Lezioni rifiutate: …» e spiega perché.

## Errori tipici

- **«I tasti non fanno niente».** Probabilmente stai scrivendo in un campo (un numero, un nome): clicca sulla tela e riprova.
- **«Il pulsante Pezzo finito è grigio».** Funziona solo nella vista punti (`2`) e nella vista realistica (`3`).
- **«Non trovo un comando».** Usa **Cerca comandi** (`Ctrl+K`).
- **«Sono spariti i pannelli».** Premi `Ctrl+\`, oppure **Visualizza ▸ Pannelli ▸ Ripristina la disposizione dei pannelli**.
