# 11.1 Esportare il ricamo

**Esportare** vuol dire scrivere il file che la macchina da ricamo legge: un DST, un PES, un JEF… Il file della macchina contiene solo i punti. Il disegno con le forme resta nel progetto `.nsd`, che si salva con **File ▸ Salva** ([1.4](01-04-files.it.md)): tienilo sempre.

La finestra **Esporta** fa tutto in un posto: scegli la macchina e il formato, e a destra vedi subito cosa farà la macchina con il file, con i controlli sui suoi limiti e la sequenza dei colori.

## Aprire la finestra

- **File ▸ Esporta ricamo…** (`Ctrl+E`);
- il pulsante **Esporta** nella barra del disegno ([1.2](01-02-workspace.it.md)).

## Passo per passo

1. Apri la finestra con `Ctrl+E`. In **Macchina** scegli la tua macchina e clicca il telaio che userai.
2. In **Formato** lascia **Un file** e clicca il formato, per esempio **.PES**; in **File** scrivi il nome, senza estensione.
3. Leggi la colonna di destra e il giudizio in basso a sinistra: «Pronto per la macchina», o quante note o problemi ci sono.
4. Clicca **Esporta nome.pes** e scegli dove salvare.

## Tasti

| Azione | Come |
|---|---|
| Aprire la finestra **Esporta** | `Ctrl+E` |

## La macchina

L'elenco **Macchina** contiene **Telaio del disegno** («Controlla rispetto al telaio impostato nel documento») e le macchine divise per marca. La macchina scelta qui è **la macchina del disegno**, la stessa della scheda **Disegno**, con i suoi valori (velocità, tagliafilo, punto più lungo); quella dei disegni nuovi si sceglie nelle preferenze ([1.3](01-03-new-design.it.md#la-macchina-per-i-nuovi-disegni)). Se la macchina non legge il formato scelto, il programma passa al primo che legge.

**I telai** della macchina sono pulsanti: un clic rende quel telaio il telaio del disegno. Cappellini, cilindri e simili sono sotto **Telai speciali**.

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

Dopo i formati per la macchina c'è un pulsante per i progetti:

- **.SVG** — «Ink/Stitch, modificabile»: un SVG con i parametri di Ink/Stitch, da aprire in Inkscape con Ink/Stitch. Lo stesso file si fa con **File ▸ Esporta SVG Ink/Stitch**.

Gli elenchi dei fili e i dati dei punti (TXT, COL, EDR, INF, CSV) sono spiegati in [11.3](11-03-print-threadlist.it.md); le immagini PNG più avanti in questa pagina.

### I file con più formati: ZIP

Con **Più file · ZIP** («Più formati, l'elenco dei fili e le immagini in un solo ZIP») ogni clic su un formato lo aggiunge o lo toglie. A destra compare l'elenco dei file dell'archivio; la **×** accanto a un file lo toglie. All'inizio sono scelti il formato di partenza, l'elenco dei fili e l'immagine realistica.

Nell'archivio i file si chiamano come in Ink/Stitch: `nome.pes`, `nome_threadlist.txt`, `nome_realistic.png`, `nome_simple.png`. I controlli e la sequenza dei colori riguardano il primo file per la macchina della lista.

## Le opzioni

Nella sezione **File**:

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Versione PES** | **v6 · fili esatti** aggiunge l'elenco esatto dei fili; «le macchine più vecchie potrebbero non leggere il v6». **v1 · colori Brother** è per macchine molto vecchie | v6 |
| **Origine** | **Centro**: il disegno è centrato sulla posizione dell'ago. **Punto**: il punto **X**, **Y** diventa la posizione dell'ago | Centro |
| **Telaio fuori agli stop** | **Resta**, o **Vai al punto**: prima di ogni stop l'ago va nel punto **X**, **Y** del telaio, per mettere il tessuto dell'applicazione o la schiuma | Resta |
| **Ripetizioni** | Il disegno più volte nello stesso file, **↔** affiancato e **↕** in colonna, da 1 a 20 copie, con la distanza da bordo a bordo; ogni colore cuce tutte le copie prima del successivo | 1 × 1 |

Il programma pulisce il nome del file dai caratteri che non vanno; per le macchine Brother tiene solo lettere senza accenti, cifre, `_` e `-`, e lo scrive sotto: «Salvato come «…»». **Origine** e **Telaio fuori agli stop** sono salvati nel disegno.

## La colonna di destra

![La colonna di destra della finestra Esporta, con le parti numerate](images/11-01-colonna-destra.it.png)

1. Punti, colori e rasafili, misura e tempo alla velocità della macchina: i numeri del file (con le ripetizioni contano tutte le copie).
2. I controlli con la macchina e il telaio, verdi, gialli o rossi: se sta nel telaio, i salti da tagliare a mano, le parti fuori dal telaio o dai suoi angoli stondati ([1.5](01-05-frame-creator.it.md#gli-angoli-stondati-nel-disegno)), i limiti di punti e cambi colore, il SEW oltre 12 colori. Con un problema il pulsante diventa rosso, **Esporta comunque**: «Probabilmente la macchina rifiuterà questo file».
3. La sequenza dei colori sulla macchina, col filo da caricare per ogni blocco:
   - DST ed EXP non salvano i colori: la macchina si ferma a ogni cambio;
   - PES (v1) e PEC usano la tabella Brother, JEF e SEW quella Janome: accanto al filo c'è il colore della macchina con il suo ΔE; col PES oltre ΔE 10 il programma avverte;
   - **esatto** se il file salva i fili esatti;
   - VP3 e SEW non hanno le fermate: ognuna diventa un cambio colore verso un filo quasi uguale, e il riepilogo lo dice.

## Prima di ricamare

Nella colonna di sinistra, sotto le opzioni, il riquadro **Prima di ricamare** riassume cosa preparare: **Tessuto**, **Stabilizzatore**, **Topping**, **Punta dell'ago** e i metri di **Filo** («… m superiore, … m spolina»). Per i lavori particolari aggiunge un avviso: **CAPPELLINO**, **APPLIQUÉ**, **SCHIUMA 3D**, **3D A STRATI**, **FILO METALLICO**. Il tessuto e i suoi valori vengono dal tessuto scelto per il disegno ([1.3](01-03-new-design.it.md#il-tessuto)).

La **×** chiude il riquadro; alla prossima apertura della finestra torna.

Sotto c'è la casella **Salva anche la scheda di lavoro (PDF) accanto al file**: la scheda è spiegata in [11.2](11-02-worksheet.it.md).

## Le immagini

Nella sezione **Immagini** ci sono due PNG: **Immagine realistica**, il disegno come apparirà ricamato, e **Immagine semplice (linee)**, ogni punto come una linea nel colore del suo filo. Le opzioni: **Risoluzione** (300 dpi all'inizio; 150 per schermi ed e-mail; da 100 a 2000), **Spessore delle linee** dell'immagine semplice (0,3 mm) e lo sfondo **Trasparente**, **Bianco** o **Tessuto**.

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

1. Spunta i **Tessuti** e i **Formati** (DST, PES, JEF, EXP, VP3, PEC, XXX, U01, TBF, SEW).
2. **Ottimizza ogni tessuto**: accesa, ogni copia passa da **Ottimizza disegno** dopo il preset, e il risultato si tiene solo se è meglio; spenta, solo preset e salvataggio.
3. In **Cartella** premi **Scegli…**: i file si chiamano disegno, trattino, tessuto, per esempio `fiore-cotone.pes`. Premi **Esporta**.

**Bloccato**, **Non ottimizzare** e i cambi fatti a mano valgono come in Ottimizza. **Interrompi** tiene i file già fatti; alla fine una tabella dà **Punti** e **Rasafili** di ogni tessuto. C'è solo nel programma per computer.

## Errori tipici

- **«La macchina non vede il file».** Guarda i controlli: un ricamo più grande del campo, anche di poco, o un nome con caratteri strani.
- **«Il DST ha perso i colori».** Il DST non salva i colori. Carica i fili nell'ordine della **Sequenza dei colori sulla macchina**, oppure salva accanto l'elenco fili ([11.3](11-03-print-threadlist.it.md)).
- **«Ho esportato il file e ho chiuso senza salvare».** Il file della macchina non basta per modificare il disegno: salva sempre anche il `.nsd` con `Ctrl+S`.
