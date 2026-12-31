# 3.1 Selezionare e trasformare

Lo strumento **Seleziona** (`V`) sceglie gli oggetti del disegno e li sposta, li ridimensiona, li ruota e li inclina. Lo strumento **Sposta la vista** (`H`) muove solo la vista, senza toccare il disegno.

## Selezionare

Scegli **Seleziona**: tasto `V`, il primo pulsante della barra degli strumenti, oppure **Strumenti ▸ Seleziona**.

| Azione | Come |
|---|---|
| Selezionare un oggetto | Clic sull'oggetto. Se fa parte di un gruppo o di una scritta, si seleziona tutto il gruppo o tutta la scritta |
| Aggiungere o togliere dalla selezione | `Maiusc`+clic, oppure `Ctrl`+clic |
| Scegliere un solo oggetto dentro un gruppo | `Alt`+clic |
| Selezione a riquadro | Trascina sulla tela vuota: si selezionano gli oggetti che stanno **tutti** dentro il riquadro. Con `Maiusc` si aggiungono alla selezione |
| Selezionare tutto | `Ctrl+A`, oppure **Modifica ▸ Seleziona tutto** |
| Togliere la selezione | `Esc`, oppure clic sulla tela vuota |
| Modificare i nodi di un oggetto | Doppio clic sull'oggetto: passa allo strumento nodi ([3.4](03-04-nodes.it.md)). Su una scritta, apre la modifica del testo |

Gli oggetti nascosti e quelli bloccati non si selezionano con il riquadro né con **Seleziona tutto**.

Con un oggetto selezionato, la barra contestuale e il pannello delle proprietà mostrano le sue impostazioni di punto. Con più oggetti, la barra contestuale mostra «N oggetti selezionati». I pulsanti per allineare e distribuire sono nella riga fissa ([1.2](01-02-workspace.it.md#3-la-riga-fissa)).

## Spostare

| Azione | Come |
|---|---|
| Spostare | Trascina la selezione |
| Spostare solo in orizzontale o in verticale | Tieni premuto `Maiusc` mentre trascini |
| Spostare una copia | Tieni premuto `Alt` mentre trascini: l'originale resta al suo posto |
| Spostare senza agganciarsi | Tieni premuto `Ctrl` mentre trascini (le guide intelligenti, [2.2](02-02-grids.it.md)) |
| Spostare di poco | Frecce: 0,5 mm; con `Maiusc`: 5 mm |

Mentre trascini, l'etichetta in fondo alla tela mostra di quanto hai spostato, in millimetri.

Il passo delle frecce si cambia in **Modifica ▸ Preferenze…**, pagina **Modifica**, sezione **Tasti freccia**, riga **Oggetti**. Gli oggetti bloccati non si spostano.

## Ridimensionare, ruotare, inclinare

Intorno alla selezione c'è un riquadro con otto maniglie: quattro negli angoli e quattro a metà dei lati.

| Azione | Come |
|---|---|
| Ridimensionare | Trascina una maniglia d'angolo o di lato |
| Mantenere le proporzioni | Tieni premuto `Maiusc` mentre trascini una maniglia (le scritte restano sempre in proporzione) |
| Ridimensionare dal centro | Tieni premuto `Alt` mentre trascini una maniglia |
| Ruotare | Trascina il pallino sopra il riquadro, oppure trascina appena fuori da un angolo |
| Ruotare a passi di 15° | Tieni premuto `Maiusc` mentre ruoti |
| Inclinare | `Ctrl`+trascina una maniglia **di lato** (fino a 80°; con `Maiusc` a passi di 15°) |
| Spostare il perno della rotazione | `Alt`+trascina il perno al centro del riquadro; `Alt`+doppio clic lo riporta al centro |

Se trascini una maniglia oltre il lato opposto, l'oggetto si capovolge. Mentre trascini, l'etichetta mostra le misure: larghezza × altezza in mm e in percentuale, oppure l'angolo.

Una scritta capovolta o inclinata diventa un insieme di forme: non si modifica più come testo.

Se nella selezione c'è un oggetto bloccato, le maniglie non funzionano.

## La sezione Trasforma

Nel pannello delle proprietà, scheda **Selezione**, la sezione **Trasforma** dà le misure esatte:

- **Punto di riferimento**: la griglia di 3 × 3 quadratini sceglie quale punto della selezione usare (un angolo, il centro di un lato, il centro). All'inizio è il centro.
- **X** e **Y**: la posizione del punto di riferimento, in mm, misurata **dal centro del telaio** (l'origine della macchina).
- **W** e **H**: larghezza e altezza in mm (almeno 0,1).
- Il lucchetto tra W e H: **Proporzioni bloccate** o libere. All'inizio è bloccato.
- **⟲**: ruota di quanti gradi scrivi, attorno al punto di riferimento. Dopo la rotazione il campo torna a 0.
- I pulsanti **Ruota di 90° a sinistra**, **Ruota di 90° a destra**, **Specchia in orizzontale**, **Specchia in verticale**.
- **⧄ O** e **⧄ V**: inclinano in orizzontale e in verticale di quanti gradi scrivi.

Il programma ricorda il punto di riferimento e il lucchetto.

## Copiare, duplicare, eliminare

| Comando | Tasto | Cosa fa |
|---|---|---|
| **Modifica ▸ Taglia** | `Ctrl+X` | Toglie la selezione e la mette negli appunti |
| **Modifica ▸ Copia** | `Ctrl+C` | Copia la selezione negli appunti |
| **Modifica ▸ Incolla** | `Ctrl+V` | Incolla gli oggetti, spostati di 5 mm (di altri 5 mm a ogni incolla successivo) |
| **Modifica ▸ Incolla sul posto** | — | Incolla gli oggetti esattamente dov'erano |
| **Modifica ▸ Duplica** | `Ctrl+D` | Una copia spostata di 5 mm a destra e in basso |
| **Modifica ▸ Clona (copia collegata)** | `Alt+D` | Una copia sul posto che segue l'originale: se cambi l'originale, cambia anche il clone. **Scollega il clone** la rende indipendente |
| **Modifica ▸ Elimina** | `Canc` o `Backspace` | Elimina la selezione |

Incollare con `Ctrl+V` un'immagine copiata da un altro programma la aggiunge come immagine da ricalcare ([1.4](01-04-files.it.md#le-immagini-da-ricalcare)).

## Il menu Oggetto

| Voce | Tasto | Cosa fa |
|---|---|---|
| **Allinea** | — | Con due o più oggetti: **A sinistra**, **Al centro in orizzontale**, **A destra**, **In alto**, **Al centro in verticale**, **In basso**. Con un solo oggetto (o un solo gruppo) le voci diventano **A sinistra nel telaio**, **A destra nel telaio**, **In alto nel telaio**, **In basso nel telaio** e allineano al telaio. **Distribuisci in orizzontale** e **in verticale** mettono spazi uguali tra tre o più oggetti |
| **Centra nel telaio** | — | Mette la selezione al centro del telaio. Senza selezione, centra tutto il disegno |
| **Ruota** | — | **90° in senso orario**, **90° in senso antiorario**, **180°** |
| **Specchia in orizzontale**, **Specchia in verticale** | — | Specchia la selezione attorno al suo centro |
| **Ripeti: corona, caleidoscopio, specchia e unisci…** | — | Fa copie della selezione attorno a un centro ([sotto](#ripetere-attorno-a-un-centro)) |
| **Raggruppa** | `Ctrl+G` | Unisce due o più oggetti in un gruppo, che si seleziona e si sposta insieme. I gruppi possono stare dentro altri gruppi |
| **Separa** | `Ctrl+Maiusc+G` | Apre un livello di gruppo |

## Ripetere attorno a un centro

![La finestra Corona · Caleidoscopio · Specchia e unisci, in modalità Corona](images/03-01-ripeti.it.png)

**Oggetto ▸ Ripeti: corona, caleidoscopio, specchia e unisci…** fa copie della selezione attorno a un centro. La voce si usa solo con qualcosa selezionato. Si apre la finestra **Corona · Caleidoscopio · Specchia e unisci**. La tela dietro resta visibile e puoi ancora ingrandirla con la rotella.

In alto scegli come ripetere:

- **Corona**: le copie ruotano attorno al centro, a distanze uguali. Serve per anelli, fiori, bordure.
- **Caleidoscopio**: le copie ruotate, più le loro immagini speculari, come in un fiocco di neve. Le copie in tutto sono il doppio delle **Copie**.
- **Specchio ↔**: una copia specchiata attorno a una linea verticale che passa per il centro.
- **Specchio ↕**: una copia specchiata attorno a una linea orizzontale che passa per il centro.
- **Specchio 4×**: le due copie specchiate, più una girata di 180°.

I campi:

- **Copie** (solo **Corona** e **Caleidoscopio**): quante ripetizioni attorno al centro, da 2 a 36. All'inizio è 6. L'originale conta come una.
- **Centro**: **Sotto la selezione** (**Accanto alla selezione** per gli specchi) o **Centro del telaio**.
- **Raggio** (solo **Corona** e **Caleidoscopio**, con **Sotto la selezione**): la distanza in mm fra il centro della selezione e il centro della corona. All'inizio è 25 mm.

Con **Accanto alla selezione** la linea dello specchio passa accanto alla selezione, a un quinto del **Raggio** dal suo bordo: 5 mm, con il raggio di partenza. Per **Specchio ↔** è a destra della selezione, per **Specchio ↕** sotto; **Specchio 4×** le usa tutte e due. Così la copia non cade sopra l'originale.

A destra un piccolo disegno mostra dove vanno le copie e il centro. In basso il programma scrive quante copie ci sono in tutto, l'originale compreso.

Premi **Crea**. Il programma scrive «Creati … oggetti» e seleziona l'originale e le copie. Ogni copia è un oggetto nuovo, con i suoi gruppi. Gli angoli dei riempimenti seguono ogni copia. Una scritta specchiata diventa un insieme di forme: non è più una scritta. Tutto si annulla con un solo `Ctrl+Z`.

**Annulla** o `Esc` chiude la finestra senza fare niente. Senza niente selezionato, la finestra dice «Prima seleziona gli oggetti da ripetere.» e **Crea** non si può premere.

## Sposta la vista

Lo strumento **Sposta la vista** (`H`) muove la tela trascinando, come una mano. Con qualunque strumento puoi fare lo stesso tenendo premuto `Spazio` e trascinando, o trascinando con il tasto centrale o destro del mouse. Vedi anche [2.1](02-01-zoom.it.md).

## Esempio: un logo grande 70 mm, al centro

![Prima il logo piccolo, dopo 70 mm al centro, con la sezione Trasforma](images/03-01-esempio-logo-70.it.png)

1. Premi `V` e trascina un riquadro attorno a tutto il logo.
2. `Ctrl+G` per raggrupparlo.
3. Nella sezione **Trasforma**, con il lucchetto chiuso, scrivi `70` in **W**: l'altezza segue.
4. Scegli il quadratino centrale del **Punto di riferimento** e scrivi `0` in **X** e in **Y**: il logo è al centro del telaio.

## Errori tipici

- **«Clicco una lettera e si seleziona tutta la scritta».** È voluto: per scegliere un solo oggetto dentro un gruppo usa `Alt`+clic.
- **«Il riquadro non seleziona un oggetto».** L'oggetto non sta tutto dentro il riquadro, oppure è nascosto o bloccato.
- **«Le maniglie non funzionano».** Nella selezione c'è un oggetto bloccato.
- **«L'oggetto si allunga invece di ingrandirsi».** Tieni premuto `Maiusc` mentre trascini un angolo, oppure usa **W** con il lucchetto chiuso.
- **«X e Y non sono zero nell'angolo del telaio».** Le misure partono dal centro del telaio, non dall'angolo.
