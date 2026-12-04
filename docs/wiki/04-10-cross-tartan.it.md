# 4.10 Punto croce e tartan

Due riempimenti particolari: il **punto croce**, una griglia di piccole crocette con l'aspetto ricamato a mano, e il **tartan**, uno scozzese tessuto in più colori di filo.

## Il riempimento a punto croce

Seleziona una forma chiusa e, nel pannello **Proprietà**, **Opzioni del punto**, clicca la scheda **Croce**. La forma si riempie di crocette su una griglia.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Ordine della croce** | Quale diagonale va per prima (`\` poi `/`, o `/` poi `\`; tutte le crocette uguali), e quante volte si cuce ciascuna (1, 3 o 5) | `\` poi `/`, 1 | |
| **Cella** | La dimensione di una crocetta | 3 mm | da 1 a 8 mm |
| **Altezza della cella** | Per celle non quadrate; **Quadrato** le rende di nuovo quadrate | | da 0,8 a 12 mm |
| **Copertura** | Quanta parte di una cella deve stare dentro la forma per avere una croce | 50 % | da 10 a 100 % |
| **Punti** | **Tutte e due le diagonali**, **Mezza croce: una diagonale**, **Croce dritta**, **Croce doppia**, **Croce di Smirne** | Tutte e due le diagonali | |
| **Fitto** | Solo per la croce dritta: una seconda griglia di croci dritte spostata di mezza cella, per un aspetto chiuso e tessuto | spento | |
| **Dividi se più lunghi** | Divide i punti più lunghi di questa misura; 0 = mai | 11 mm | da 0 a 20 mm |

## Forme a punto croce

**Punto ▸ Forme a punto croce…** trasforma in punto croce le forme piene selezionate, tutte insieme, con qualche scelta in più:

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Cella** e **Celle quadrate** | La dimensione di una croce | 2,5 mm, quadrate |
| **Punti** | I cinque tipi di croce | |
| **Copertura** | Quanta parte di una cella deve stare dentro una forma | 50 % |
| **Aggancia alla griglia** | Sostituisce i contorni con le celle della griglia che coprono: ciò che verrà cucito, modificabile come forme | acceso |
| **Senza sovrapposizioni** | Una cella coperta da più forme va a quella davanti | acceso |
| **Griglia sulle celle** | Mostra la griglia della tela alla dimensione della cella | acceso |

Premi **Crea punto croce**. Il pulsante **Da un'immagine…** apre invece il digitalizzatore (vedi sotto).

## Punto croce da un'immagine

**File ▸ Punto croce da un'immagine…** trasforma un'immagine in punto croce su una griglia. Si apre la finestra del digitalizzatore ([3.8](03-08-digitize.it.md)) con **Stile ▸ Risultato** già su **Punto croce** e otto colori. Le schede diventano **Stile**, **Colori**, **Croci** e **IA**.

Nella scheda **Croci**:

- **Celle**: **Cella** (all'inizio 2,5 mm) con **Celle quadrate**, **Copertura** (50 %); sotto, quante colonne e file di celle, quante croci e in quanti colori;
- **Punti**: i cinque tipi di croce e **Griglia sulle celle**.

Scegli **Aggiungi al disegno (al centro)** o **Sostituisci il disegno attuale** e premi il pulsante in basso. Le croci entrano agganciate alla griglia; il programma dice quante croci e in quanti colori.

## Il tartan

Seleziona una forma chiusa e clicca la scheda **Tartan**. Il programma fa un oggetto per ogni colore di filo, cucito come un livello a sé, e mette uno scozzese pronto. Il tartan si modifica nella sezione **Tartan** del pannello **Proprietà**:

- **le strisce**: una riga per striscia, con il **colore**, la **larghezza** (da 0,1 a 50 mm) e lo stato: **Cucito**, **Tralasciato** (si vede il tessuto) o **Come prima** (nel colore precedente). Il cestino toglie la striscia, **Striscia** ne aggiunge una;
- **Speculare**: un sett simmetrico, le strisce si riflettono alla prima e all'ultima (il tartan consueto);
- **Warp ≠ weft**: strisce diverse in orizzontale e in verticale; compaiono le schede **Warp** e **Weft**;
- **Dimensione** (da 25 a 400 %) e **Rotazione** (da −90° a 90°).

La sezione **Tessitura**, chiusa all'inizio, ha:

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Angolo del twill** | L'angolo delle file rispetto alle strisce; −45° è un twill | −45° |
| **File / filo** | Quante file in una direzione prima che warp e weft si scambino | 2 |
| **Spina di pesce** | Il twill gira ogni tanti mm; 0 = un twill semplice | 0 mm |
| **Linee sotto** | Le strisce così strette o più strette si cuciono come linee a punto dritto | 1 mm |
| **Scostamento** | Sposta le strisce in orizzontale e in verticale (mm) | 0, 0 |
| **Codice** | Il sett scritto come codice di Ink/Stitch: ogni striscia come (colore)larghezza, per esempio `(#b71c1c)4` | |

Per togliere il tartan, clicca un'altra scheda di riempimento: gli oggetti tornano uno.

## Esempio: un cuore a punto croce

1. Disegna un cuore ([3.4](03-04-nodes.it.md)) e lascialo selezionato.
2. **Punto ▸ Forme a punto croce…**
3. **Cella** `3` mm, **Punti**: **Tutte e due le diagonali**.
4. **Crea punto croce**.
5. Premi `3` per la vista realistica.

## Errori tipici

- **«Non vedo la scheda Croce o Tartan».** La forma è aperta: chiudila.
- **«Le croci escono dalla forma».** Alza **Copertura**: le celle coperte solo in parte non avranno la croce.
- **«Un tartan vuole almeno una striscia cucita».** Tutte le strisce sono **Tralasciato**: cucine almeno una.
- **«Nessuna striscia nel codice».** Il **Codice** non è scritto bene: ogni striscia è (colore)larghezza, per esempio `(#b71c1c)4`.
- **«La cella della scheda Croce è diversa da quella delle Forme a punto croce».** La scheda parte da 3 mm, la finestra da 2,5 mm: scrivi la misura che vuoi.
