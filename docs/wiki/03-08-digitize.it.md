# 3.8 Digitalizza un'immagine

**Digitalizza un'immagine…** trasforma un'immagine (un logo, un disegno, una foto) in oggetti da ricamare: riempimenti, colonne satin e linee, con i loro fili. È un punto di partenza: il risultato si controlla e si ritocca con gli strumenti dei capitoli 3 e 4.

Funziona meglio con loghi e grafica a tinte piatte. Le foto si possono trattare, ma il risultato è più semplice dell'originale.

## Aprire la finestra

In uno di questi modi:

- **File ▸ Digitalizza un'immagine…**;
- il pulsante **Digitalizza un'immagine** nella barra degli strumenti;
- **File ▸ Apri…** (`Ctrl+O`) o **File ▸ Importa grafica o ricamo…** (`Ctrl+I`) scegliendo un'immagine (PNG, JPG, WEBP, BMP, GIF);
- trascinando un'immagine sulla tela e lasciandola sulla zona **Digitalizzazione automatica**;
- il pulsante **Digitalizza automaticamente questa immagine** nella barra di un'immagine da ricalcare ([1.4](01-04-files.it.md#le-immagini-da-ricalcare)).

Si apre la finestra **Digitalizza automaticamente un'immagine**. Se non c'è ancora un'immagine, trascinala nella finestra, incollala con `Ctrl+V` o con **Incolla**, oppure premi **Scegli un'immagine…**.

![La finestra Digitalizza automaticamente un'immagine](images/03-08-digitalizza.it.png)

## Come è fatta la finestra

- **A sinistra**, le schede delle impostazioni: **Stile**, **Colori**, **Forme**, **Linee**, **Punti**, **IA**. Un pallino sulla scheda vuol dire che lì qualcosa è diverso dai valori iniziali.
- **A destra**, l'anteprima, con le schede **Originale**, **Zone**, **Forme** e **Punti**. Sotto l'anteprima: quanti oggetti (riempimenti, satin, punto dritto), quanti fili, quanti punti, il tempo di cucitura e la misura; il ⚠ avvisa che il ricamo è più grande del telaio.
- **In basso**, i pulsanti.

Ogni cambiamento si vede nell'anteprima dopo un attimo. Il programma ricorda le impostazioni per la volta successiva.

## Passo per passo

1. **Stile ▸ Risultato**: lascia **Forme** (riempimenti, colonne satin e linee).
2. **Stile ▸ Preimpostazione**: scegli quella più vicina all'immagine: **Logo**, **Illustrazione**, **Disegno al tratto**, **Foto** o **Pixel art**. Ogni preimpostazione parte dai valori iniziali e cambia quelli adatti.
3. **Stile ▸ Dimensione**: scrivi la larghezza (**W**) o l'altezza (**H**) in mm; l'altra segue le proporzioni dell'immagine. **Adatta al telaio** porta l'immagine a nove decimi del telaio. Il riquadro dice **sta nel telaio** o **più grande del telaio**.
4. **Colori**: controlla il numero dei colori e lo sfondo (vedi sotto).
5. Guarda l'anteprima nella scheda **Punti**, in vista **Realistico** o **Punto**.
6. In basso scegli **Aggiungi al disegno (al centro)** oppure **Sostituisci il disegno attuale**, e premi il pulsante **Aggiungi al disegno** (o **Sostituisci il disegno**).

Gli oggetti nuovi entrano al centro del telaio, con i loro fili, e restano selezionati. Il programma dice quanti oggetti e quanti colori ha creato. Con **Sostituisci**, il disegno prende anche il nome dell'immagine.

## Le schede

### Stile

| Gruppo | Cosa sceglie |
|---|---|
| **Risultato** | **Forme**; **Foto a zig-zag** (la foto resa con file di zig-zag più o meno fitte); **Punto croce** (spiegato nel capitolo 4) |
| **Preimpostazione** | Logo, Illustrazione, Disegno al tratto, Foto, Pixel art |
| **Aspetto** | **Contorni**: Nessuna, Disegnate (quelle dell'immagine) o Uniformi (tutte della stessa larghezza). **Dettaglio**: Marcato, Normale o Fine. **Sfondo**: Tralasciato, Racchiuso o Cucito. **Bordo** attorno a tutto il disegno (toppe, adesivi): Nessuna, Punto dritto o Satin |
| **Dimensione** | W, H, **Adatta al telaio** |

Con **Foto a zig-zag** compaiono **Distanza tra le file**, **Angolo**, **Contrasto** e **Lascia vuoto il chiaro**.

### Colori

- **Tavolozza**: **Colori** (da 2 a 16, all'inizio 6) e **Unisci i simili** (unisce i colori quasi uguali). **Cartella colori** sostituisce i colori dell'immagine con i fili più vicini di una cartella; **Colori esatti** tiene i colori dell'immagine.
- **Sfondo e zone omesse**: se lo sfondo si cuce o no, e dove si considera sfondo (al margine, fuori e nei fori, ovunque). **Controlla** apre l'anteprima **Zone**: lì un clic su una zona la cuce o la omette, `Alt`+clic fa lo stesso con tutto il suo colore.
- **Colori**: una riga per colore. Puoi cambiare il colore del filo e il ruolo: **Automatico**, **Riempimento**, **Linea** o **Ometti**. **Scegli sull'immagine** permette di cliccare i colori direttamente sull'immagine.
- **Ordine di cucitura**: le frecce cambiano l'ordine dei colori; **Automatico** torna all'ordine iniziale, dal colore più grande.

### Forme

Come l'immagine viene ricalcata e ripulita: risoluzione, rumore, **Senza fughe** (le forme vicine si toccano, senza spiragli), angoli, sfumature, ammorbidimento, zona minima, semplificazione, sovrapposizione tra le forme.

### Linee

Come vengono trattate le linee dell'immagine (i tratti d'inchiostro): larghezza massima, spazi da colmare, lunghezza minima, quali tratti diventano **Tratti satin** e quali **Linee capillari** in punto dritto, ed eventuali **Linee aggiuntive** lungo i bordi tra i colori.

### Punti

Il metodo di **Riempimento** (Tatami, Flusso, Curvo, Contorno, Spirale, Raggiera, Circolare, Meander, Hilbert, Stipple), la **Densità**, il **Sottopunto** e la **Direzione** delle file (per forma, dall'immagine, o fissa con un angolo). I riempimenti sono spiegati nel capitolo 4.

### IA

Due aiuti che lavorano sul computer, senza internet:

- **Oggetti**: **Seleziona oggetti**, poi clicca le parti dell'immagine (`Alt`+clic o tasto destro per escludere). Puoi tenere solo quelle, toglierle, cancellarle dall'immagine o separarle.
- **Testo**: **Trova il testo** cerca le scritte nell'immagine; quelle spuntate vengono tolte dall'immagine e aggiunte come vere scritte ricamate, modificabili.

### Ripristinare

Sotto le schede, **Ripristina** seguito dal nome della scheda (per esempio **Ripristina stile**) riporta ai valori iniziali la scheda aperta; **Ripristina tutto** riparte dalla preimpostazione **Logo**.

## Esempio: un logo a tre colori su sfondo bianco

1. **File ▸ Digitalizza un'immagine…** e scegli il file del logo.
2. **Stile ▸ Preimpostazione**: **Logo**.
3. **Dimensione**: W `90` mm.
4. **Colori**: porta **Colori** a `4` (tre colori più il bianco dello sfondo). Controlla che lo **Sfondo** sia omesso: nell'anteprima **Zone** il bianco attorno al logo è segnato come omesso.
5. Scheda **Punti** dell'anteprima: controlla che le lettere piccole siano diventate satin e non riempimenti.
6. **Aggiungi al disegno**.
7. Chiudi la finestra, premi `2` per la vista punti e ritocca quello che serve con lo strumento nodi.

## Errori tipici

- **«Il risultato ha troppi pezzettini».** Scegli **Dettaglio: Marcato**, o alza la zona minima nella scheda **Forme**; riduci i **Colori**.
- **«Lo sfondo bianco viene ricamato».** Nella scheda **Colori** accendi **Sfondo**, oppure metti il colore dello sfondo su **Ometti**.
- **«Due colori quasi uguali sono diventati fili diversi».** Alza **Unisci i simili**, o riduci **Colori**.
- **«Il ricamo è più grande del telaio».** Lo dice il ⚠ sotto l'anteprima: riduci W e H, o premi **Adatta al telaio**.
- **«Ho perso il disegno che c'era».** Era scelto **Sostituisci il disegno attuale**: annulla con `Ctrl+Z`.
- **«Una foto non viene bene».** Prova **Foto a zig-zag**, o la preimpostazione **Foto**. Le foto si ricamano peggio dei disegni a tinte piatte.
