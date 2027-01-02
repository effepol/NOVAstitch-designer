# 4.5 Riempimento tatami

Il **tatami** riempie una forma chiusa con file di punti parallele, sfalsate in modo che i punti d'ago non si allineino: è il riempimento standard. Si sceglie con la scheda **Tatami** nel pannello **Proprietà**, **Opzioni del punto**, gruppo **Riempimento** («File di punti — il riempimento standard»). Le forme chiuse disegnate con Rettangolo, Ellisse e Penna con **Riempimento** sono già tatami ([3.3](03-03-shapes.it.md)).

## Le opzioni

I valori iniziali sono quelli di Ink/Stitch; la preimpostazione del tessuto può cambiarne qualcuno.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Densità** | Tre valori pronti per la distanza tra le file: **Leggero** 0,40 mm (morbido, flessibile, meno punti), **Normale** 0,25 mm (lo standard), **Fitto** 0,20 mm (copertura piena su tessuto scuro o in rilievo) | — | — |
| **Angolo** | L'angolo delle file | 0° | da −90° a 90° |
| **Distanza tra le file** | Più piccola, più fitto il riempimento | 0,25 mm | da 0,15 a 1,2 mm |
| **Punto massimo** | La lunghezza dei punti lungo la fila | 4 mm | da 1 a 7 mm |
| **Lunghezza casuale** | Varia ogni punto fino a questa percentuale, con un inizio casuale su ogni fila: niente linee o effetto moiré. **Mescola** dà un altro motivo | spento (acceso: 10 %) | da 1 a 90 % |
| **Punto di trasferimento** | La lunghezza dei punti dritti nascosti che si spostano dentro la forma | 2,5 mm | da 1 a 6 mm |
| **Percorso sotto** | Gli spostamenti passano dentro la forma, nascosti sotto le file cucite dopo; spento: solo lungo il contorno | acceso | |
| **File di raccordo** | File in più cucite oltre la fine di ogni sezione, così tra le sezioni non si apre uno spazio sui tessuti elastici; sempre un numero pari | 0 | da 0 a 10 |
| **Ordine di cucitura** | **Un verso**: dalla fila in alto in giù, il tessuto è spinto in un solo verso. **Dal centro**: dal centro verso i due lati. **Ink/Stitch**: il minimo spostamento, spesso in due metà che si incontrano al centro | Un verso | |
| **Salta l'ultimo** | Toglie l'ultimo punto di ogni fila, che sta accanto al primo della fila dopo: meno accumulo ai bordi | spento | |
| **Sfalsamento** | Le file ripetono il motivo dei punti d'ago ogni N file | 4 | da 1 a 12 |
| **Fine della sfumatura** | La distanza tra le file all'altra estremità: il riempimento passa da fitto a rado ([4.9](04-09-gradients.it.md)); 0 = spento | 0 | |
| **Comp. pull** | Le file crescono a entrambe le estremità di questa misura (mm) più una parte della loro lunghezza (%) | 0 mm, 0 % | %: da 0 a 30 |

L'angolo e la distanza tra le file si cambiano anche dalla barra contestuale, in alto, con **Angolo del riempimento** e la distanza accanto, oppure sulla tela: con lo strumento **Seleziona** e un solo oggetto selezionato, al centro della forma ci sono una maniglia che gira l'angolo e una che cambia la distanza tra le file. Sempre con **Seleziona** e un solo riempimento selezionato, i tasti `[` e `]` girano l'angolo di 5° (con `Maiusc` di 15°).

La **Varietà**, subito sopra il sottopunto, è spiegata in [4.7](04-07-varieties.it.md). Lì si sceglie anche il **carving**, il motivo in rilievo dei punti d'ago (**Rombi**, **Onde**, **Spina di pesce**, **Mattoni**, **Cerchi**) con la sua misura: tra le opzioni del tatami non c'è più un campo **Carving** a parte ([4.7](04-07-varieties.it.md#carving)). La scheda **Carving** è un tatami con il carving **Rombi** già scelto.

## Il sottopunto

La sezione **Sottopunto** ha un interruttore in alto e cinque scelte pronte:

| Scelta | Quando |
|---|---|
| **Automatico** | Scelto in base alla dimensione della forma e al tessuto; il pannello dice le misure usate |
| **Nessuno** | Riempimenti leggeri, tessuto stabile |
| **Leggero** | Griglia aperta che tiene solo il tessuto |
| **Standard** | Adatto alla maggior parte dei tessuti |
| **Marcato** | Tessuti elastici o soffici (maglie, spugne) |

All'inizio il sottopunto è acceso, con file a 0,75 mm, a 90° rispetto al riempimento. Fuori da **Automatico** si regolano: **Passata sul bordo**, **Tratteggio incrociato** (file a ±45°), **Salta l'ultimo**, **Lunghezza del punto**, **Angolo (rel.)** (relativo all'angolo del riempimento; nel campo **o un elenco** si possono scrivere più angoli, per esempio `30 90 150`), **Spaziatura** e **Rientro**.

## Inizio e fine

Dove il riempimento comincia e finisce si sceglie nella sezione **Comandi**: **Punto di partenza** (all'inizio: il più vicino all'ultimo oggetto) e **Punto di arrivo** (all'inizio: automatico). Si trascinano i segnalini **S** ed **E** sulla tela; un doppio clic su un segnalino lo riporta all'automatico.

## Esempio: il fondo di una toppa

![Il fondo della toppa, con le righe del pannello](images/04-05-esempio-toppa.it.png)

1. Disegna un rettangolo di 70 × 50 mm ([3.3](03-03-shapes.it.md)).
2. Nel pannello **Proprietà** controlla che sia scelta la scheda **Tatami**.
3. **Densità**: **Normale**; **Angolo** `45`.
4. **Sottopunto**: **Standard**.
5. Trascina il segnalino **S** nell'angolo in basso a sinistra e **E** in quello in alto a destra.
6. Premi `3` per la vista realistica.

## Errori tipici

- **«Non vedo la scheda Tatami».** La forma è aperta: chiudila ([3.4](03-04-nodes.it.md)).
- **«Si vedono delle righe diagonali nel riempimento».** I punti d'ago si allineano: accendi **Lunghezza casuale**, o cambia **Sfalsamento**.
- **«Tra il riempimento e il bordo satin resta uno spazio».** Alza **Comp. pull**.
- **«Il tessuto si arriccia».** Il riempimento è troppo fitto o manca il sottopunto: scegli **Leggero** o **Normale** e un sottopunto.
- **«Il riempimento finisce lontano dall'oggetto dopo».** Sposta il segnalino **E**.
