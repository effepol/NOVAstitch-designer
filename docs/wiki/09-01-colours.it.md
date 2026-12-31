# 9.1 Colori e tavolozze

Ogni oggetto del disegno si cuce con un **filo**. Un filo ha un nome, un colore, e se viene da una cartella colori anche una **marca** e un **codice** (per esempio Madeira 1147). I fili del disegno sono un elenco: più oggetti possono usare lo stesso filo.

Questa pagina spiega come dare un colore agli oggetti, come scegliere i fili dalle cartelle colori dei produttori e come mettere in ordine i fili nella finestra **Colori dei fili**. Per adattare tutto il disegno ai rocchetti che hai davvero vedi [9.2](09-02-match-threads.it.md); per il titolo del filo vedi [9.3](09-03-thread-weight.it.md).

## Dove sono i fili

- **La barra in basso**: un quadratino per ogni filo, nell'ordine di cucitura. Un clic sceglie il colore attivo e, se ci sono oggetti selezionati, dà loro quel colore. È spiegata in [1.2](01-02-workspace.it.md#10-la-barra-in-basso).
- **Il pannello Selezione**, sezione **Filo**: il filo degli oggetti selezionati.
- **La finestra Colori dei fili**: tutti i fili del disegno, con le cartelle colori e gli strumenti per cambiarli.

Gli oggetti nuovi nascono con il colore attivo; se non c'è un colore attivo, con il primo filo del disegno.

## Il filo degli oggetti selezionati

Nel pannello **Selezione**, la sezione **Filo** mostra la scheda del filo (colore, nome, marca e codice, titolo, punti e metri), i fili del disegno come quadratini, il **+** per altri colori e la riga **Titolo** ([9.3](09-03-thread-weight.it.md)). Se gli oggetti selezionati hanno fili diversi, il programma lo dice: scegline uno per darlo a tutti.

### Passo per passo: dare un colore

1. Seleziona gli oggetti.
2. Nella sezione **Filo** clicca il quadratino di un filo del disegno. Gli oggetti prendono quel filo.
3. Se il colore non c'è ancora, clicca il **+**: scegli un colore della **cartella colori**, un colore **Personalizzato** (selettore o codice esadecimale, poi **Usa il colore**) o uno dei **Recenti**.
4. Il colore scelto diventa un filo del disegno e gli oggetti lo prendono. Se nel disegno c'è già un filo con lo stesso colore (e lo stesso codice), il programma usa quello e non ne fa un altro.

Il **+** della barra in basso apre lo stesso riquadro: il filo nuovo diventa il colore attivo.

## Le cartelle colori

Una **cartella colori** è l'elenco dei fili di un produttore, con nome, codice e colore. Il programma ne contiene molte; all'inizio è scelta **Madeira Rayon**.

- Il pulsante col nome della cartella apre l'elenco delle cartelle: la ricerca per marca, linea e collezione, **I miei fili** ([9.2](09-02-match-threads.it.md)), le **Recenti**, le **Installate** (anche quelle del **Filati Creator**) e le altre per marca. **Installa tavolozza (.gpl)…** ne aggiunge una; **Crea o modifica una tabella…** apre il **Filati Creator**; le cartelle da scaricare sono nelle **Preferenze**, scheda **Download**.
- **Nome, codice o #esadecimale** cerca nella cartella; **Più vicini** mostra gli otto colori più vicini, ognuno col suo ΔE; sotto, la griglia di tutti i colori.
- Il cestino accanto a una tabella del **Filati Creator** chiede prima: «Eliminare “…”? I disegni che lo usano non cambiano.»

La differenza fra due colori è il **ΔE** (CIEDE2000): sotto 1 «identico», sotto 3 «molto vicino», sotto 6 «vicino», sotto 12 «simile», oltre «diverso».

## Il Filati Creator

Con il **Filati Creator** (**Strumenti ▸ Filati Creator**, o **Crea o modifica una tabella…** in fondo all'elenco delle cartelle) fai una tabella di filati tua, nei quattro passi degli altri creator ([4.11](04-11-variety-creator.it.md)): **Apri** (nuova, copiata da un'altra, dai tuoi fili, dai fili del disegno o da un file `.gpl`), **Colori** (il nome della tabella è la marca dei fili; **Incolla da un foglio…** copia codice, nome e colore), **Prova** sui fili del disegno aperto e **Salva** fra le **Installate**.

## La finestra Colori dei fili

Si apre da **Fili ▸ Colori dei fili…**, con un doppio clic su un colore della barra in basso o col pulsante **Colori dei fili…**. Il disegno dietro si aggiorna subito; **Fatto** o `Esc` la chiudono.

### Le parti della finestra

![La finestra Colori dei fili, con le parti numerate](images/09-01-finestra-fili.it.png)

1. Fili, blocchi di colore, cambi colore e metri di filo superiore; **Ordina per ordine di cucitura**.
2. La striscia della sequenza: un blocco per cambio colore, largo quanto i suoi punti; un clic sceglie il filo.
3. **Adatta i fili a** ([9.2](09-02-match-threads.it.md)).
4. I fili del disegno.
5. **Cartelle colori** e **I miei fili** ([9.2](09-02-match-threads.it.md)).
6. **Unisci i simili**, **Togli i non usati**, importare ed esportare le tavolozze `.gpl`.

### Una riga dell'elenco

![Una riga dell'elenco dei fili, ingrandita](images/09-01-riga.it.png)

Due cose della riga che la figura non dice: **Tipo** **Metallico** fa scrivere alla scheda di lavoro «ago apposito» e «siliconare il filo»; il lucchetto tiene il rocchetto quando adatti i fili ([9.2](09-02-match-threads.it.md)). **Elimina** c'è solo per un filo non usato.

L'ordine dell'elenco è l'ordine dei fili, non l'ordine di cucitura: quello si cambia nella **Sequenza** ([8.1](08-01-sequence.it.md)).

### Cambiare il colore di un filo

Il colore si cambia con il quadratino o con il codice esadecimale. Tutti gli oggetti del filo cambiano colore.

La marca e il codice indicano un rocchetto vero. Se sposti il colore di poco (meno di ΔE 1 dal colore del rocchetto) restano; se lo sposti di più, il programma li toglie, perché il colore non è più quello del rocchetto. Se riporti il colore indietro, tornano.

### Sostituire un filo con un colore della cartella

1. Clicca la riga del filo nell'elenco.
2. A destra, nella scheda **Cartelle colori**, il programma scrive «Sostituisci … con un colore della cartella».
3. Scegli la cartella e clicca un colore, nella riga **Più vicini** o nella griglia.

Il filo prende nome, marca, codice e colore del rocchetto. Il colore di prima resta ricordato: nella colonna della cartella compare il colore di prima, la freccia e il ΔE, con il pulsante **Torna al colore originale**.

Senza un filo scelto, il clic su un colore dice «Seleziona prima un filo».

### Unire, togliere, ordinare

**Unisci i simili** con **ΔE <** (6 all'inizio, da 1 a 30): di ogni gruppo di colori vicini resta il filo più usato, gli altri prendono il suo rocchetto. Un filo bloccato non viene unito. **Togli i non usati** toglie i fili che nessun oggetto usa. L'unione si può annullare: i fili uniti ricordano il loro colore, e **Ripristina tutti** o **Fili ▸ Ripristina i colori adattati** li rimettono come prima ([9.2](09-02-match-threads.it.md#tornare-ai-colori-originali)).

Gli stessi comandi sono nel menu **Fili**: **Unisci i colori simili (ΔE < …)**, **Togli i fili non usati**, **Ordina i fili per ordine di cucitura**.

## Le tavolozze .gpl

Una tavolozza `.gpl` è un file di colori (il formato delle tavolozze di GIMP e di Ink/Stitch).

- **Fili ▸ Tavolozza ▸ Importa (.gpl)…**, o l'icona «Importa una tavolozza .gpl come fili» in fondo alla finestra: i colori della tavolozza diventano fili del disegno. I colori che il disegno ha già vengono saltati. La marca dei fili nuovi è il nome della tavolozza. Il programma dice quanti fili ha aggiunto.
- **Fili ▸ Tavolozza ▸ Esporta (.gpl)…**, o l'icona «Esporta i fili come tavolozza .gpl»: salva i fili del disegno, con nome e codice.

Per aggiungere una tavolozza come cartella colori, e non come fili del disegno, usa **Installa tavolozza (.gpl)…** nell'elenco delle cartelle.

## Esempio: un logo nei colori Madeira

![Il logo e le righe dei fili prima e dopo il clic](images/09-01-esempio-madeira.it.png)

1. Disegna un cerchio e un rettangolo ([3.3](03-03-shapes.it.md)).
2. Seleziona il cerchio. Nella sezione **Filo** clicca il **+**.
3. Nel riquadro, apri l'elenco delle cartelle e scegli **Madeira Rayon**. Nel campo di ricerca scrivi `1147` e clicca il colore trovato. Il cerchio prende quel filo.
4. Seleziona il rettangolo e dagli un colore personalizzato: nel **+**, sotto **Personalizzato**, scrivi `#2050A0` e clicca **Usa il colore**.
5. Apri **Fili ▸ Colori dei fili…**. Clicca la riga del filo blu: la colonna della cartella mostra il rocchetto più vicino e il suo ΔE.
6. Clicca quel rocchetto: il filo prende nome, marca e codice Madeira.
7. Clicca **Fatto**.

## Errori tipici

- **«Ho cliccato un colore nella barra in basso e gli oggetti hanno cambiato colore».** Erano selezionati. Annulla con `Ctrl+Z`, togli la selezione con `Esc` e clicca di nuovo il colore.
- **«Dopo Unisci i simili ho meno colori del previsto».** Il ΔE era troppo alto. **Ripristina tutti** rimette i colori; abbassa il valore e riprova.
