# 2.3 Come vedere il ricamo

Lo stesso disegno si può guardare in modi diversi: come forme da disegnare, come punti da controllare, come ricamo finito sul tessuto. Cambiare il modo di vedere non cambia mai il disegno né i punti.

## I modi di visualizzazione

I quattro pulsanti in alto a destra sulla tela, i tasti da `1` a `4` e le prime voci del menu **Visualizza** scelgono come vedere il disegno.

| Modo | Tasto | Cosa vedi | Quando usarlo |
|---|---|---|---|
| **Vettori** | `1` | Le forme e le linee che disegni, nei colori dei loro fili. Niente punti | Mentre disegni e modifichi le forme |
| **Punti** | `2` | I punti calcolati, come linee del colore del filo. Con uno zoom alto si vedono anche i puntini dove entra l'ago | Per controllare direzione, densità e passaggi |
| **Realistico** | `3` | I punti come fili veri, ombreggiati, sulla trama del tessuto del disegno | Per vedere come apparirà il ricamo, per mostrarlo al cliente |
| **Pezzo finito** | `4` | Il ricamo senza i fili dei salti che tagli a mano e senza l'imbastitura | Insieme alla vista punti o realistica, per vedere il capo consegnato |

**Pezzo finito** si accende e si spegne, e vale nelle viste punti e realistica: nella vista vettori il pulsante è grigio. Il programma ricorda se è acceso.

Il programma si apre sempre nella vista vettori.

## Cosa mostrare

Nel menu **Visualizza ▸ Mostra**:

| Voce | All'inizio | Cosa fa |
|---|---|---|
| **Saltapunti** | spenta | Mostra i salti, i tratti in cui l'ago passa da un punto all'altro senza cucire |
| **Sottopunto** | accesa | Mostra i punti di sottopunto, sotto i punti di copertura. Spegnila per vedere solo la copertura |
| **Griglia** | accesa | La griglia della tela (capitolo [2.2](02-02-grids.it.md)) |
| **Passo della griglia** | — | Il passo della griglia (capitolo [2.2](02-02-grids.it.md)) |
| **Mappa della densità** | spenta | Mostra a colori quanto è fitto il ricamo in ogni zona (`Maiusc+D`). È spiegata nel capitolo 10 |

Il programma ricorda queste scelte, tranne la **Mappa della densità**: quando apri il programma è sempre spenta.

## I colori dei punti

Nella barra in basso, accanto ai fili, la lista **Colora i punti per** sceglie come colorare i punti nelle viste punti e realistica. La stessa scelta è in **Visualizza ▸ Colori dei punti**.

| Scelta | Cosa fa | A cosa serve |
|---|---|---|
| **Colori dei fili** | I punti nei colori dei loro fili | La vista normale |
| **Sequenza dei colori** | Una tinta diversa per ogni blocco di colore | Controllare l'ordine di cucitura e i cambi colore |
| **Monocromatico** | Tutti i punti in un colore | Valutare copertura e densità senza farsi distrarre dai colori |

Il programma ricorda la scelta.

## Solo il colore attivo

Per guardare un colore alla volta:

1. Senza oggetti selezionati, clicca un colore nella barra in basso: diventa il colore attivo. Attenzione: se ci sono oggetti selezionati, il clic cambia il loro colore.
2. Clicca il pulsante **Mostra solo il colore attivo** accanto alla lista dei colori dei punti, oppure **Visualizza ▸ Colori dei punti ▸ Solo il colore attivo**.

Gli altri colori diventano tenui, nelle viste punti e realistica. Il pulsante è grigio finché non c'è un colore attivo. Clicca di nuovo il pulsante per vedere tutti i colori.

## Il percorso dell'ago

Il percorso dell'ago mostra, nella vista punti, la strada esatta che fa l'ago: una linea sottile nel colore del filo, dello stesso spessore a ogni zoom.

- **Acceso o spento:** il pulsante **Percorso ago** nella barra del disegno, oppure **Visualizza ▸ Percorso ago**.
- Si vede solo nella vista punti (`2`), al posto del disegno normale dei punti.
- La linea si interrompe dove la macchina salta, taglia il filo, cambia colore o si ferma.
- I salti che la macchina **non** taglia sono tratteggiati: sono i fili che restano sul ricamo e che si tagliano a mano.

Nel menu **Visualizza** ci sono anche:

| Voce | Cosa fa |
|---|---|
| **Percorso ago: puntini sulle penetrazioni** | Un puntino in ogni punto dove l'ago entra nel tessuto |
| **Percorso ago: spessore 1 px**, **2 px**, **3 px** | Lo spessore della linea, in punti dello schermo (all'inizio 1 px) |

Queste voci sono attive solo quando il percorso dell'ago è acceso. Il programma ricorda le scelte.

![La vista punti con il percorso dell'ago e i puntini sulle penetrazioni](images/02-03-percorso.it.png)

## Il tema

**Visualizza ▸ Tema** sceglie il tema **Chiaro** o **Scuro** del programma. Il tema scuro stanca meno gli occhi in un ambiente con poca luce. Il programma ricorda la scelta.

## Esempio: controllare un disegno prima di esportarlo

1. Premi `2` per la vista punti e accendi **Percorso ago** con **puntini sulle penetrazioni**.
2. Ingrandisci con **4×** e scorri il disegno: cerca i salti tratteggiati lunghi e i punti troppo fitti.
3. Scegli **Sequenza dei colori** nella barra in basso: controlla che l'ordine dei colori sia quello voluto.
4. Premi `3` per la vista realistica e `4` per il pezzo finito: così il ricamo apparirà sul capo.
5. Rimetti **Colori dei fili** e premi `1` per tornare a disegnare.

## Errori tipici

- **«Non vedo i punti».** Sei nella vista vettori: premi `2` o `3`.
- **«Il pulsante Pezzo finito è grigio».** Funziona solo nelle viste punti e realistica.
- **«Il percorso dell'ago non compare».** Si vede solo nella vista punti (`2`).
- **«Ho cliccato un colore e gli oggetti hanno cambiato colore».** Erano selezionati: il clic su un colore della barra cambia il colore della selezione. Annulla con `Ctrl+Z`, togli la selezione (`Esc`) e clicca di nuovo il colore.
- **«I colori sono strani».** Nella lista dei colori dei punti è scelto **Sequenza dei colori** o **Monocromatico**: rimetti **Colori dei fili**.
- **«Il ricamo sembra più leggero di quello che è».** Il sottopunto è nascosto: **Visualizza ▸ Mostra ▸ Sottopunto**.
