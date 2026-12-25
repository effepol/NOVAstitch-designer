# 9.1 Colori e tavolozze

Ogni oggetto del disegno si cuce con un **filo**. Un filo ha un nome, un colore, e se viene da una cartella colori anche una **marca** e un **codice** (per esempio Madeira 1147). I fili del disegno sono un elenco: più oggetti possono usare lo stesso filo.

Questa pagina spiega come dare un colore agli oggetti, come scegliere i fili dalle cartelle colori dei produttori e come mettere in ordine i fili nella finestra **Colori dei fili**. Per adattare tutto il disegno ai rocchetti che hai davvero vedi [9.2](09-02-match-threads.it.md); per il titolo del filo vedi [9.3](09-03-thread-weight.it.md).

## Dove sono i fili

- **La barra in basso**: un quadratino per ogni filo, nell'ordine di cucitura. Un clic sceglie il colore attivo e, se ci sono oggetti selezionati, dà loro quel colore. È spiegata in [1.2](01-02-workspace.it.md#10-la-barra-in-basso).
- **Il pannello Selezione**, sezione **Filo**: il filo degli oggetti selezionati.
- **La finestra Colori dei fili**: tutti i fili del disegno, con le cartelle colori e gli strumenti per cambiarli.

Gli oggetti nuovi nascono con il colore attivo; se non c'è un colore attivo, con il primo filo del disegno.

## Il filo degli oggetti selezionati

Seleziona uno o più oggetti. Nel pannello **Selezione**, la sezione **Filo** mostra:

- con un oggetto solo, la scheda del suo filo: colore, nome, marca e codice (o «colore personalizzato»), il titolo («Filo N. 40»), quanti punti e quanti metri cuce, e in quale blocco di colore. Accanto ci sono due pulsanti: **Mostra solo questo colore (attenua gli altri)** ([2.3](02-03-viewing.it.md#solo-il-colore-attivo)) e **Colori dei fili…**;
- i fili del disegno, come quadratini. Il quadratino con la spunta è il filo degli oggetti;
- il **+**: «Altri colori: cartelle colori, personalizzato, recenti»;
- la riga **Titolo** ([9.3](09-03-thread-weight.it.md)).

Se gli oggetti selezionati hanno fili diversi, il programma dice «… colori — scegline uno per darlo a tutti.»

### Passo per passo: dare un colore

1. Seleziona gli oggetti.
2. Nella sezione **Filo** clicca il quadratino di un filo del disegno. Gli oggetti prendono quel filo.
3. Se il colore non c'è ancora, clicca il **+**. Si apre un riquadro con tre parti:
   - **la cartella colori**: clicca un colore;
   - **Personalizzato**: scegli un colore con il selettore dei colori, oppure scrivi il codice esadecimale (per esempio `#3366CC`), poi clicca **Usa il colore**;
   - **Recenti**: i colori scelti di recente.
4. Il colore scelto diventa un filo del disegno e gli oggetti lo prendono. Se nel disegno c'è già un filo con lo stesso colore (e lo stesso codice), il programma usa quello e non ne fa un altro.

`Esc` chiude il riquadro, senza togliere la selezione.

Il **+** della barra in basso apre lo stesso riquadro: il filo nuovo si aggiunge al disegno e diventa il colore attivo.

## Le cartelle colori

Una **cartella colori** è l'elenco dei fili di un produttore, con nome, codice e colore. Il programma ne contiene molte; all'inizio è scelta **Madeira Rayon**.

In alto nella cartella c'è il pulsante con il nome della cartella. Un clic apre l'elenco:

- il campo «Cerca tra … cartelle colori — marca, linea, collezione»;
- in cima **I miei fili** ([9.2](09-02-match-threads.it.md)) e le cartelle **Recenti**, poi le **Installate**, poi le altre, divise per marca;
- una sigla accanto a ogni cartella dice da dove viene: «IS Ink/Stitch · EN Embroidery Nerds · MD cartella Madeira»;
- **Installa tavolozza (.gpl)…** aggiunge una cartella da un file `.gpl`; resta disponibile anche per i disegni successivi. Il cestino accanto a una cartella installata la toglie;
- le tabelle che fai tu con il **Filati Creator** stanno anch'esse fra le **Installate**. Il cestino accanto a una di queste chiede prima: «Eliminare “…”? I disegni che lo usano non cambiano.»;
- **Crea o modifica una tabella…** apre il **Filati Creator**. Non c'è quando la cartella si apre dentro una finestra;
- se ci sono altre cartelle da scaricare, una riga in fondo lo dice («… cartelle colori in più da Embroidery Nerds: scaricale nelle Preferenze…») e apre le **Preferenze**, scheda **Download**. La stessa scheda si apre con **Aiuto ▸ Download facoltativi…**.

Sotto il nome della cartella:

- il campo **Nome, codice o #esadecimale** cerca nella cartella. Con un codice esadecimale mostra i colori più vicini a quello;
- la riga **Più vicini**: gli otto colori della cartella più vicini al colore di partenza, ognuno con la sua differenza ΔE (più piccola, più simile);
- la griglia di tutti i colori. Passando sopra un colore, sotto compaiono nome, marca, codice e codice esadecimale.

La differenza tra due colori si misura in **ΔE** (CIEDE2000). Il programma la descrive così: sotto 1 «identico», sotto 3 «molto vicino», sotto 6 «vicino», sotto 12 «simile», oltre «diverso».

## Il Filati Creator

Con il **Filati Creator** fai una tabella di filati tua. Si apre da **Strumenti ▸ Filati Creator**, o con **Crea o modifica una tabella…** in fondo all'elenco delle cartelle. Ha i quattro passi degli altri creator ([4.11](04-11-variety-creator.it.md)): **Apri**, **Colori**, **Prova** e **Salva**.

1. **Apri**: premi **Nuova tabella**, o parti da una che c'è: **Copia di una tabella…**, **Dai miei fili…** o **Dai fili del disegno**. **Apri un file…** apre anche un file `.gpl`.
2. **Colori**: il nome della tabella è la marca che avranno i fili presi da lì. Aggiungi, duplica, togli e ordina i colori. Con **Incolla da un foglio…** copi da un foglio di calcolo le colonne codice, nome e colore.
3. **Prova**: vedi i fili del disegno aperto e il colore più vicino della tabella. **Usa per il filo scelto** cambia quel filo nel disegno, con un passo di Annulla.
4. **Salva**: la tabella va fra le **Installate** della cartella. **Esporta .gpl…** la salva per altri programmi, solo nel programma installato sul computer.

## La finestra Colori dei fili

La finestra si apre con:

- **Fili ▸ Colori dei fili…**;
- un doppio clic su un colore della barra in basso;
- il pulsante **Colori dei fili…** della barra in basso, o il pulsante **Colori dei fili** in fondo alla barra degli strumenti;
- il pulsante **Colori dei fili…** nella scheda del filo, nel pannello **Selezione**.

Mentre la finestra è aperta, il disegno dietro si aggiorna subito. **Fatto** o `Esc` la chiudono.

### Le parti della finestra

- **In alto**: quanti fili, quanti blocchi di colore, quanti cambi colore e quanti metri di filo superiore. Il pulsante **Ordina per ordine di cucitura** («Elenca i fili nell'ordine in cui vengono cuciti»).
- **La striscia della sequenza**: un blocco per ogni cambio colore, largo quanto i suoi punti, con il numero del blocco. Un clic su un blocco sceglie il suo filo.
- **La riga Adatta i fili a**: è spiegata in [9.2](09-02-match-threads.it.md).
- **A sinistra**, l'elenco dei fili del disegno.
- **A destra**, due schede: **Cartelle colori** e **I miei fili** ([9.2](09-02-match-threads.it.md)).
- **In fondo**: **Unisci i simili**, **Togli i non usati**, l'importazione e l'esportazione delle tavolozze `.gpl`.

### Una riga dell'elenco

Un clic su una riga sceglie il filo. Da sinistra:

| Parte | Cosa mostra o fa |
|---|---|
| **Quadratino** | Il colore, con i numeri dei blocchi in cui il filo è cucito. Un clic apre il selettore dei colori: «Modifica il colore» |
| **Nome** | Il nome del filo; si scrive direttamente |
| **Codice esadecimale** | Il colore come `#RRGGBB`; scrivilo e premi `Invio` |
| **Marca** e **Codice** | La marca e il codice del rocchetto |
| **Titolo** | L'elenco con il numero del titolo del filo ([9.3](09-03-thread-weight.it.md)) |
| **Tipo** | **Standard** o **Metallico**. «Filo metallico: la scheda di lavoro scrive «ago apposito» e «siliconare il filo»» |
| **Uso** | Punti e metri, e quanti oggetti lo usano; oppure «non usato» |
| **Cartella** | Il colore più vicino nella cartella a destra. «cartella ✓» vuol dire che il filo è già quel colore; altrimenti c'è il codice con il suo ΔE, e un clic lo prende: «Aggancia a …» |
| **Lucchetto** | «Blocca: l'adattamento tiene questo rocchetto» ([9.2](09-02-match-threads.it.md)) |
| **Mirino** | **Seleziona i suoi oggetti** |
| **Frecce** | **Sposta su** e **Sposta giù** nell'elenco |
| **Duplica** | Fa una copia del filo, subito sotto |
| **Unisci…** | «Unisci a un altro filo: i suoi oggetti prendono quel filo». Il filo sparisce |
| **Cestino** | **Elimina**. Solo per i fili non usati: per un filo in uso, «In uso: uniscilo invece a un altro filo» |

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

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Unisci i simili** con **ΔE <** | «Unisci i fili i cui colori differiscono meno di questo ΔE». Di ogni gruppo di colori vicini resta il filo più usato; gli altri prendono il suo rocchetto e si cuciono come un solo colore | 6 | da 1 a 30 |
| **Togli i non usati** | Toglie i fili che nessun oggetto usa | — | — |

Il valore di **ΔE <** vale anche per il comando del menu **Fili ▸ Unisci i colori simili (ΔE < …)**. Un filo bloccato non viene unito. L'unione si può annullare: i fili uniti ricordano il loro colore, e **Ripristina tutti** o **Fili ▸ Ripristina i colori adattati** li rimettono come prima ([9.2](09-02-match-threads.it.md#tornare-ai-colori-originali)).

Gli stessi comandi sono nel menu **Fili**: **Unisci i colori simili (ΔE < …)**, **Togli i fili non usati**, **Ordina i fili per ordine di cucitura**.

## Le tavolozze .gpl

Una tavolozza `.gpl` è un file di colori (il formato delle tavolozze di GIMP e di Ink/Stitch).

- **Fili ▸ Tavolozza ▸ Importa (.gpl)…**, o l'icona «Importa una tavolozza .gpl come fili» in fondo alla finestra: i colori della tavolozza diventano fili del disegno. I colori che il disegno ha già vengono saltati. La marca dei fili nuovi è il nome della tavolozza. Il programma dice quanti fili ha aggiunto.
- **Fili ▸ Tavolozza ▸ Esporta (.gpl)…**, o l'icona «Esporta i fili come tavolozza .gpl»: salva i fili del disegno, con nome e codice.

Per aggiungere una tavolozza come cartella colori, e non come fili del disegno, usa **Installa tavolozza (.gpl)…** nell'elenco delle cartelle.

## Tasti

| Azione | Come |
|---|---|
| Annullare, nella finestra **Colori dei fili** | `Ctrl+Z` |
| Ripetere, nella finestra **Colori dei fili** | `Ctrl+Y` o `Ctrl+Maiusc+Z` |
| Confermare il codice esadecimale | `Invio` |
| Chiudere la finestra o il riquadro dei colori | `Esc` |

## Esempio: un logo nei colori Madeira

1. Disegna un cerchio e un rettangolo ([3.3](03-03-shapes.it.md)).
2. Seleziona il cerchio. Nella sezione **Filo** clicca il **+**.
3. Nel riquadro, apri l'elenco delle cartelle e scegli **Madeira Rayon**. Nel campo di ricerca scrivi `1147` e clicca il colore trovato. Il cerchio prende quel filo.
4. Seleziona il rettangolo e dagli un colore personalizzato: nel **+**, sotto **Personalizzato**, scrivi `#2050A0` e clicca **Usa il colore**.
5. Apri **Fili ▸ Colori dei fili…**. Clicca la riga del filo blu: la colonna della cartella mostra il rocchetto più vicino e il suo ΔE.
6. Clicca quel rocchetto: il filo prende nome, marca e codice Madeira.
7. Clicca **Fatto**.

## Errori tipici

- **«Ho cliccato un colore nella barra in basso e gli oggetti hanno cambiato colore».** Erano selezionati. Annulla con `Ctrl+Z`, togli la selezione con `Esc` e clicca di nuovo il colore.
- **«Il cestino è grigio».** Il filo è usato da qualche oggetto: uniscilo a un altro filo con **Unisci…**.
- **«Ho cambiato il colore e sono spariti marca e codice».** Il colore si è allontanato dal rocchetto: il codice non era più vero. Riporta il colore indietro, o scegli un rocchetto dalla cartella.
- **«Clicco un colore della cartella e non succede niente».** Nessun filo è scelto nell'elenco: il programma dice «Seleziona prima un filo».
- **«Dopo Unisci i simili ho meno colori del previsto».** Il ΔE era troppo alto. **Ripristina tutti** rimette i colori; abbassa il valore e riprova.
- **«Ho importato una tavolozza e non sono arrivati tutti i colori».** I colori che il disegno aveva già sono stati saltati.
