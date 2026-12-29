# 11.1 Esportare il ricamo

**Esportare** vuol dire scrivere il file che la macchina da ricamo legge: un DST, un PES, un JEF… Il file della macchina contiene solo i punti. Il disegno con le forme resta nel progetto `.nsd`, che si salva con **File ▸ Salva** ([1.4](01-04-files.it.md)): tienilo sempre.

La finestra **Esporta** fa tutto in un posto: scegli la macchina e il formato, e a destra vedi subito cosa farà la macchina con il file, con i controlli sui suoi limiti e la sequenza dei colori.

## Aprire la finestra

- **File ▸ Esporta ricamo…** (`Ctrl+E`);
- il pulsante **Esporta** nella barra del disegno ([1.2](01-02-workspace.it.md)).

## Passo per passo

1. Apri la finestra con `Ctrl+E`.
2. In **Macchina** scegli la tua macchina. Sotto compaiono i suoi telai: clicca quello che userai.
3. In **Formato** lascia **Un file** e clicca il formato, per esempio **.PES**.
4. In **File** scrivi il nome del file, senza estensione.
5. Leggi la colonna di destra: i numeri del ricamo, i controlli e la **Sequenza dei colori sulla macchina**.
6. In basso a sinistra il programma dà il giudizio: «Pronto per la macchina», oppure quante note o quanti problemi ci sono.
7. Clicca **Esporta nome.pes** e scegli dove salvare. Il programma dice «Esportato nome.pes».

## Tasti

| Azione | Come |
|---|---|
| Aprire la finestra **Esporta** | `Ctrl+E` |

## La macchina

L'elenco **Macchina** contiene prima **Telaio del disegno** («Controlla rispetto al telaio impostato nel documento»), poi le macchine divise per marca: Brother, Baby Lock, Janome, Bernina, Pfaff / Viking, Singer, Commercial. Sotto l'elenco il programma scrive i modelli della macchina scelta.

La macchina scelta qui è **la macchina del disegno**: è la stessa della sezione **Macchina** nella scheda **Disegno**, e cambiarla qui la cambia anche lì. Con la macchina cambiano anche i valori della macchina del disegno, per esempio la velocità, il tagliafilo e la lunghezza massima dei punti. La macchina con cui partono i disegni nuovi si sceglie nelle preferenze ([1.3](01-03-new-design.it.md#la-macchina-per-i-nuovi-disegni)).

Se la macchina non legge il formato scelto, il programma passa al primo formato che la macchina legge.

**I telai.** Sotto la macchina ci sono i suoi telai, come pulsanti. Un clic su un telaio lo rende il telaio del disegno. I telai per usi particolari (cappellini, cilindri…) sono raccolti sotto **Telai speciali**. Se il telaio del disegno non è uno dei telai della macchina, i controlli usano un telaio della macchina in cui il ricamo sta.

## Il formato

In alto due pulsanti: **Un file** («Salva un solo file») e **Più file · ZIP** (vedi sotto).

### I file per la macchina

| Formato | Accanto al pulsante |
|---|---|
| **.DST** | Tajima — ogni macchina |
| **.PES** | Brother, Baby Lock |
| **.JEF** | Janome, Elna |
| **.EXP** | Melco, Bernina |
| **.VP3** | Pfaff, Husqvarna Viking |
| **.PEC** | Brother (solo i punti) |
| **.XXX** | Singer, Compucon |
| **.U01** | Barudan |
| **.TBF** | Tajima, con i colori |
| **.SEW** | Janome (macchine più vecchie) |
| **.GCODE** | Macchine fai da te (G-code) |

Se passi il puntatore su un formato che la macchina scelta non legge, il programma lo dice: «… — non letto dalle macchine …».

Dopo i formati per la macchina c'è un pulsante per i progetti:

- **.SVG** — «Ink/Stitch, modificabile»: un SVG con i parametri di Ink/Stitch, da aprire in Inkscape con Ink/Stitch. Lo stesso file si fa con **File ▸ Esporta SVG Ink/Stitch**.

Gli elenchi dei fili e i dati dei punti (TXT, COL, EDR, INF, CSV) sono spiegati in [11.3](11-03-print-threadlist.it.md); le immagini PNG più avanti in questa pagina.

### I file con più formati: ZIP

Con **Più file · ZIP** («Più formati, l'elenco dei fili e le immagini in un solo ZIP») ogni clic su un formato lo aggiunge o lo toglie. A destra compare l'elenco dei file dell'archivio; la **×** accanto a un file lo toglie. All'inizio sono scelti il formato di partenza, l'elenco dei fili e l'immagine realistica.

Nell'archivio i file si chiamano come in Ink/Stitch: `nome.pes`, `nome_threadlist.txt`, `nome_realistic.png`, `nome_simple.png`. I controlli e la sequenza dei colori riguardano il primo file per la macchina della lista.

## Le opzioni

Nella sezione **File**:

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| Nome del file | Il nome del file, senza estensione | il nome del disegno | |
| **Versione PES** | Solo con il PES. **v6 · fili esatti**: aggiunge l'elenco esatto dei fili (marca, codice, nome, colore); «le macchine più vecchie potrebbero non leggere il v6». **v1 · colori Brother**: «Per macchine molto vecchie — solo colori dei fili Brother». Se avevi scelto il v1, resta il v1 | v6 | v1, v6 |
| **Origine** | **Centro**: il disegno è centrato sulla posizione dell'ago. **Punto**: un punto fisso diventa la posizione dell'ago; all'inizio è l'angolo in alto a sinistra del disegno, e si cambia con **X** e **Y** | Centro | |
| **Telaio fuori agli stop** | **Resta**: il telaio resta dove avviene lo stop. **Vai al punto**: prima di ogni stop l'ago va nel punto **X**, **Y** del telaio, così puoi mettere il tessuto dell'applicazione o la schiuma | Resta | **Vai al punto** parte dal centro in alto del telaio |
| **Ripetizioni** | Il disegno più volte nello stesso file: **↔** copie affiancate, **↕** copie una sotto l'altra, ognuna con la sua distanza in mm, da bordo a bordo | 1 × 1 | da 1 a 20 copie; distanza da −1000 a 1000 mm |

Il programma pulisce il nome del file dai caratteri che non vanno nei nomi dei file. Per le macchine Brother tiene solo lettere senza accenti, cifre, `_` e `-`, e mette `_` al posto degli spazi. Quando il nome cambia, lo scrive sotto: «Salvato come «…»».

Con le **Ripetizioni** la distanza parte dalla misura del ricamo più 5 mm, e il programma scrive: «… copie · ogni colore cuce tutte le copie prima del colore successivo». Se la distanza è minore del ricamo avverte che le copie si sovrappongono. **Ripristina** torna a una copia sola.

**Origine** e **Telaio fuori agli stop** sono salvati nel disegno. Il programma ricorda il formato, la versione PES, la scelta tra un file e ZIP e le impostazioni delle immagini, quando esporti.

## La colonna di destra

**I numeri.** Quattro riquadri: i punti, i colori con i rasafili, la misura in millimetri, il tempo di cucitura alla velocità della macchina («a … ppm»). Sono i numeri del file: con le ripetizioni contano tutte le copie.

**I controlli.** Con un file per la macchina il programma confronta il ricamo con la macchina e il telaio. Ogni controllo ha un segno verde (va bene), giallo (nota) o rosso (problema). Per esempio:

- «Sta nel …», «Ci sta solo ruotato di 90°», «Fuori dal …», «Più grande del campo della macchina»;
- i salti che la macchina non taglia, da tagliare a mano;
- «Fuori dal telaio del disegno», quando nell'editor una parte esce dal telaio;
- «Fuori dagli angoli del telaio», quando il telaio ha gli angoli stondati e una parte è cucita negli angoli ([1.5](01-05-frame-creator.it.md#gli-angoli-stondati-nel-disegno)): una nota, il file si esporta lo stesso;
- i limiti dei punti e dei cambi colore della macchina;
- con il SEW, più di 12 colori: «… colori — il SEW ne contiene al massimo 12».

Se c'è un problema, il pulsante diventa rosso e dice **Esporta comunque**: «Probabilmente la macchina rifiuterà questo file».

**La sequenza dei colori sulla macchina.** Un rigo per ogni blocco di colore, nell'ordine di cucitura, con il filo da caricare. Dipende dal formato:

- DST ed EXP non salvano i colori: «Questo formato non salva i colori: la macchina si ferma a ogni cambio — carica i fili in quest'ordine.»;
- PES (v1) e PEC salvano i colori della tabella fili Brother, JEF e SEW quelli della tabella Janome: accanto al tuo filo c'è il colore che la macchina mostra, con la differenza **ΔE**. Il colore della tabella è scelto come lo vede l'occhio (CIEDE2000): un file salvato con una versione precedente può avere un numero di colore diverso. Con il PES, se il colore più vicino è oltre ΔE 10, il programma avverte: «… colori appaiono diversi sullo schermo della macchina»;
- se il file salva i fili esatti, ogni riga dice **esatto**;
- con il VP3 e il SEW, che non hanno le fermate, ogni fermata diventa un cambio colore verso un filo quasi uguale, e il riepilogo lo dice: «2 fermate salvate come cambio colore». La macchina si ferma al cambio colore. Il disegno aperto non cambia.

## Prima di ricamare

Nella colonna di sinistra, sotto le opzioni, il riquadro **Prima di ricamare** riassume cosa preparare: **Tessuto**, **Stabilizzatore**, **Topping**, **Punta dell'ago** e i metri di **Filo** («… m superiore, … m spolina»). Per i lavori particolari aggiunge un avviso: **CAPPELLINO**, **APPLIQUÉ**, **SCHIUMA 3D**, **3D A STRATI**, **FILO METALLICO**. Il tessuto e i suoi valori vengono dal tessuto scelto per il disegno ([1.3](01-03-new-design.it.md#il-tessuto)).

La **×** chiude il riquadro; alla prossima apertura della finestra torna.

Sotto c'è la casella **Salva anche la scheda di lavoro (PDF) accanto al file**: la scheda è spiegata in [11.2](11-02-worksheet.it.md).

## Le immagini

Nella sezione **Immagini** ci sono due PNG:

- **Immagine realistica**: il disegno come apparirà ricamato, per prove, negozi e clienti;
- **Immagine semplice (linee)**: ogni punto come una linea nel colore del suo filo, chiaro per controllare.

Con un'immagine scelta, a destra c'è l'anteprima con la misura in pixel, e a sinistra le opzioni:

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Risoluzione** (con le due immagini: **Realistica** e **Semplice**) | Pixel per pollice: 300 stampa nitido alla dimensione reale; 150 per schermi ed e-mail | 300 dpi | 150, 300, 600, oppure da 100 a 2000 |
| **Spessore delle linee** | Solo per l'immagine semplice: lo spessore delle linee dei punti | 0,3 mm | da 0,01 a 5 mm |
| Sfondo | **Trasparente**, **Bianco** o **Tessuto** (il colore del tessuto della vista realistica) | Trasparente | |

## Il formato di partenza

In **Modifica ▸ Preferenze…**, scheda **Esportazione**, scegli il **Formato** e la **Versione PES** con cui parte la finestra: «La finestra di esportazione parte con questo formato e ricorda ciò che scegli lì.» All'inizio è **.PES**.

## Esempio: un PES per una macchina Brother 10 × 10

1. Premi `Ctrl+E`.
2. In **Macchina** scegli **Brother 10 × 10 cm**.
3. Clicca il telaio **M frame 10 × 10 cm**.
4. Clicca **.PES** e lascia **Versione PES** su **v6 · fili esatti**. Per una macchina molto vecchia scegli **v1 · colori Brother**.
5. Scrivi il nome `Stemma scuola`: il programma scrive «Salvato come «Stemma_scuola.pes»».
6. Controlla che i controlli siano verdi e leggi la **Sequenza dei colori sulla macchina**.
7. Clicca **Esporta Stemma_scuola.pes** e salva il file sulla chiavetta.

## Un file per ogni tessuto: Esporta per tessuti

**File ▸ Esporta per tessuti…** fa, da un disegno solo, un file per ogni tessuto che scegli, ciascuno col suo preset. Il disegno aperto non cambia: il programma lavora su una copia per ogni tessuto.

1. In **Tessuti** spunta i tessuti. **Cerca un tessuto…** filtra l'elenco.
2. In **Formati** spunta i formati: DST, PES, JEF, EXP, VP3, PEC, XXX, U01, TBF, SEW.
3. **Ottimizza ogni tessuto**: accesa, ogni copia passa da **Ottimizza disegno** dopo il preset, e il risultato si tiene solo se è meglio. Spenta, solo preset e salvataggio: ordine e passaggi restano quelli del disegno. Se il disegno è già ottimizzato e la casella è accesa, si parte dal disegno com'era prima di Ottimizza.
4. In **Cartella** premi **Scegli…**. Sotto vedi i nomi dei file: disegno, trattino, tessuto, per esempio `fiore-cotone.pes`.
5. Premi **Esporta**: il pulsante dice quanti file fa.

Per ogni tessuto il programma mette il preset, Ottimizza se la casella è accesa, poi salva un file per ogni formato. **Bloccato** e **Non ottimizzare** valgono come in Ottimizza, e i cambi fatti a mano restano. Se nella cartella ci sono già alcuni di quei file, una domanda sola: **Sostituisci tutti** o **Annulla**.

Mentre lavora la finestra dice il tessuto in corso. **Interrompi** si ferma e tiene i file già fatti. Alla fine c'è una tabella con **Tessuto**, **Punti**, **Rasafili** e **File**, e il pulsante **Apri la cartella**. La finestra ricorda l'ultima scelta.

Esporta per tessuti scrive in una cartella: c'è solo nel programma per computer.

## Errori tipici

- **«Il pulsante Esporta è grigio».** Il disegno non ha ancora punti. Con **Più file · ZIP** serve anche almeno un file nell'elenco.
- **«La macchina non vede il file».** Guarda i controlli: un ricamo più grande del campo, anche di poco, o un nome con caratteri strani. Per le macchine Brother scegli la macchina in **Macchina**: il programma pulisce il nome da sé.
- **«Il DST ha perso i colori».** Il DST non salva i colori. Carica i fili nell'ordine della **Sequenza dei colori sulla macchina**, oppure salva accanto l'elenco fili ([11.3](11-03-print-threadlist.it.md)).
- **«Sulla macchina i colori sono diversi».** Il PES v1 salva i colori della tabella Brother: l'ordine è giusto, il colore sullo schermo è il più vicino. Esporta il **v6 · fili esatti** se la tua macchina lo legge.
- **«Ho cambiato la macchina nella finestra e il disegno ha un altro telaio».** La macchina e il telaio scelti qui sono quelli del disegno.
- **«Ho esportato il file e ho chiuso senza salvare».** Il file della macchina non basta per modificare il disegno: salva sempre anche il `.nsd` con `Ctrl+S`.
