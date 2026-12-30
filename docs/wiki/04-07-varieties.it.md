# 4.7 Varietà di punto, carving e Bisatin

Una **varietà** cambia lo schema dei punti di un riempimento tatami o di un satin: le lunghezze dei punti dentro la fila e lo spostamento da una fila all'altra. Così lo stesso riempimento può avere un aspetto liscio, a mattoni, a zig-zag, rotante. Un **carving** allinea i punti d'ago di un tatami in un motivo, per un disegno in rilievo dentro il riempimento; si sceglie nello stesso posto delle varietà. Il **Bisatin** cuce una colonna satin larga come due colonne larghe la metà.

Una varietà non cambia mai la densità, la compensazione né il sottopunto.

## Dove si trova

Nel pannello **Proprietà**, **Opzioni del punto**, subito sopra la sezione **Sottopunto**, c'è la riga **Varietà**. Compare:

- per un riempimento **Tatami** (non per le sfumature e i tartan);
- per un **satin**, tranne quando è su schiuma 3D: in quel caso il pannello dice «Varietà e Bisatin non sono disponibili sul satin con schiuma.»

## Scegliere una varietà

La riga **Varietà** mostra il disegno dei punti della varietà in uso e il suo nome («Casuale», o «Valori propri (non in libreria)» se i valori non corrispondono a nessuna varietà). **Scegli…** apre la finestra **Varietà**: a sinistra **Tutte**, **★ Preferite**, **Mie** e le famiglie, in alto «Cerca per nome o famiglia», a destra un riquadro per ogni varietà; il primo è **Normale**, i punti normali.

- Passa sopra un riquadro: dopo un attimo l'oggetto mostra i punti con quella varietà, senza cambiare il disegno (non nella vista vettoriale).
- Clicca un riquadro per usare la varietà (`Ctrl+Z` la annulla); `Esc` chiude e lascia tutto com'era. La stella ☆ la mette fra le **Preferite**.

Sotto **Scegli…**, **Preferite e ultime usate** mostra fino a sei varietà; **Crea varietà** apre il Varietà Creator ([4.11](04-11-variety-creator.it.md)).

Le varietà di sempre sono **Lungo-corto** (tatami e satin), **Mattoni**, **Piatto**, **Rotante** e **Zig-zag** (tatami). **Multicolonna** non si sceglie più, ma un disegno che la ha la tiene. Tornando a **Normale**, il tatami tiene la sua lunghezza del punto e perde l'eventuale carving.

Sul satin la varietà decide dove si dividono i punti, solo nelle colonne larghe più di 2 mm; nessun pezzo è più corto di 0,5 mm.

## Le varietà per famiglia

Oltre alle varietà qui sopra, il programma ne ha altre 100, in undici famiglie: Lisci, Trame, Righe e onde, Geometrie, Animali e pelli, Terra e pietra, Legno e piante, Acqua, aria e fuoco, Metalli e tecnica, Bordi, Figure. Le tavole le mostrano come la finestra **Varietà** (su **Tutte**, in fondo anche i carving).

![Le varietà per il tatami, come le mostra la finestra Varietà](images/04-07-tavola-tatami.it.png)

![Le varietà per il satin](images/04-07-tavola-satin.it.png)

Un ⚠ dopo il nome è un avviso, che si legge in fondo alla finestra passando sopra il riquadro: **non su tessuti delicati** (dove manca non è una garanzia), o **serve un campo di almeno 25 mm**. Cambiano la densità **Specchio** (punti lunghi 6 mm, quindi meno punti) e **Fitto**, **Riso**, **Canestro**, **Talco** e **Punto riso doppio** (più punti del tatami normale). Misure minime e usi sono nel catalogo: **Aiuto ▸ Catalogo delle varietà (PDF)**, solo nel programma installato sul computer. Prima di un lavoro, fai una prova sullo stesso tessuto.

## Carving

Per un tatami ci sono anche cinque carving: «Rombi (carving)», «Onde (carving)», «Spina di pesce (carving)», «Mattoni (carving)» e «Cerchi (carving)», in **Tutte** dopo le varietà. Un carving allinea i punti d'ago del tatami nel motivo: dove si allineano si vede un disegno in rilievo.

Varietà e carving sono **una scelta sola**: scegliere un carving toglie la varietà e **Casuale**, scegliere una varietà o **Normale** toglie il carving. Con un carving compare **Misura del carving**, la grandezza del motivo: 6 mm all'inizio, da 1 a 40 mm.

Il vecchio campo **Carving** delle opzioni del tatami non c'è più: un file con un carving si apre con quel carving già scelto nella riga **Varietà**.

## Casuale

Con **Casuale** acceso, lunghezze (da 2,5 a 4,5 mm all'inizio) e spostamenti sono casuali dentro due intervalli; lo stesso **Seme** dà sempre gli stessi punti, **Nuovo seme** ne dà altri. Scegliere una varietà o **Normale** spegne **Casuale**.

## Le tue varietà

Una varietà tua si fa con il **Varietà Creator** ([4.11](04-11-variety-creator.it.md)) e poi si trova in **Mie**. Chi scrive i valori a mano mette un file `.json` nella cartella `varieta` dei dati del programma: **Apri cartella varietà**, in fondo alla finestra, la crea con un `LEGGIMI.txt` che spiega il formato; dopo, premi **Ricarica**. Un file non valido viene saltato.

## Bisatin

Per i satin, sotto le varietà, c'è **Bisatin (due colonne)**: la colonna viene divisa lungo la sua linea di mezzo in due colonne larghe la metà. La prima si cuce dall'inizio alla fine, la seconda al ritorno, unite da un punto dritto senza taglio né salto. Ogni metà ha il suo sottopunto e la sua compensazione, così le due metà si sovrappongono un poco al centro.

Serve per le colonne larghe, dove i punti di un satin normale sarebbero troppo lunghi.

## Esempio: un fondo a rombi in rilievo

![Prima tatami normale, dopo rombi di 10 mm](images/04-07-esempio-rombi.it.png)

1. Seleziona un riempimento tatami.
2. Nel pannello **Proprietà**, riga **Varietà**, premi **Scegli…** e clicca «Rombi (carving)».
3. In **Misura del carving** scrivi `10`: rombi di 10 mm.
4. Premi `3` per la vista realistica e guarda il motivo.
5. Per togliere il carving, in **Scegli…** clicca **Normale** o una varietà.

## Errori tipici

- **«Non vedo la riga Varietà».** L'oggetto non è un tatami né un satin, è una sfumatura o un tartan, o è un satin su schiuma.
- **«Nel satin Lungo-corto non cambia niente».** La colonna è larga 2 mm o meno: i punti restano interi.
