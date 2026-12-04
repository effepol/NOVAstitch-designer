# 4.7 Varietà di punto e Bisatin

Una **varietà** cambia lo schema dei punti di un riempimento tatami o di un satin: le lunghezze dei punti dentro la fila e lo spostamento da una fila all'altra. Così lo stesso riempimento può avere un aspetto liscio, a mattoni, a zig-zag, rotante. Il **Bisatin** cuce una colonna satin larga come due colonne larghe la metà.

Una varietà non cambia mai la densità, la compensazione né il sottopunto.

## Dove si trova

Nel pannello **Proprietà**, **Opzioni del punto**, subito sopra la sezione **Sottopunto**, c'è la riga **Varietà**. Compare:

- per un riempimento **Tatami** (non per le sfumature e i tartan);
- per un **satin**, tranne quando è su schiuma 3D: in quel caso il pannello dice «Varietà e Bisatin non sono disponibili sul satin con schiuma.»

## Scegliere una varietà

La riga **Varietà** mostra delle schede, ognuna con il disegno dei punti e il nome. La prima è **Normale**: nessuna varietà, i punti normali. Clicca una scheda per usarla; ogni scelta si annulla con `Ctrl+Z`.

| Varietà | Per | Cosa fa |
|---|---|---|
| **Lungo-corto** | tatami e satin | Punti di 4 e 2 mm a turno, spostati di un terzo da una fila all'altra |
| **Mattoni** | tatami | Punti di 4 mm: gruppi di sei file con i punti allineati, ogni gruppo spostato di mezzo punto rispetto al precedente |
| **Multicolonna** | tatami | Punti di 2 mm, file non spostate: i punti d'ago formano colonne |
| **Piatto** | tatami | Punti di 3,5 mm, spostati di un terzo da una fila all'altra |
| **Rotante** | tatami | Punti di 4 mm, con uno spostamento che cala a poco a poco da una fila all'altra, su dodici file |
| **Zig-zag** | tatami | Punti di 4 mm, con uno spostamento che va e torna su dodici file: i punti d'ago disegnano uno zig-zag |

Tornando a **Normale**, il tatami tiene la lunghezza del punto che ha. Se i valori dell'oggetto non corrispondono a nessuna varietà, il pannello dice «Valori propri (non in libreria)».

Sul satin la varietà decide dove si dividono i punti. Funziona su ogni satin largo più di 2 mm (la larghezza della colonna, senza la compensazione):

- in una colonna larga fino a 2 mm il punto resta intero;
- un punto lungo al massimo quanto la lunghezza più lunga della varietà si spezza una volta sola: le lunghezze della varietà si riducono in proporzione al punto e nessun pezzo è più corto di 0,5 mm. Per esempio **Lungo-corto** su un punto di 3 mm: 2 + 1 mm e 1 + 2 mm, a turno da un punto al successivo;
- i punti più lunghi si dividono sulle lunghezze della varietà.

## Casuale

Con **Casuale** acceso, lunghezze e spostamenti sono casuali dentro due intervalli:

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Lunghezza (mm)** min e max | Tra quali lunghezze scegliere | da 2,5 a 4,5 mm | da 0,5 a 12 mm |
| **Spostamento** min e max | Lo spostamento da una fila all'altra, come parte della lunghezza | da 0 a 1 | da 0 a 1 |
| **Seme** | Lo stesso seme dà sempre gli stessi punti | 1 | da 1 a 9973 |

**Nuovo seme** dà un altro seme: altri punti casuali.

## Le tue varietà

Una varietà è un file `.json` nella cartella `varieta` dei dati del programma:

- Windows: `%APPDATA%\app.novastitch.designer\varieta\`
- Linux: `~/.config/app.novastitch.designer/varieta/`

**Apri cartella varietà** la crea se manca, con un file `LEGGIMI.txt` che spiega il formato, e la apre. Dopo aver aggiunto un file premi **Ricarica**. Un file non valido viene saltato.

## Bisatin

Per i satin, sotto le varietà, c'è **Bisatin (due colonne)**: la colonna viene divisa lungo la sua linea di mezzo in due colonne larghe la metà. La prima si cuce dall'inizio alla fine, la seconda al ritorno, unite da un punto dritto senza taglio né salto. Ogni metà ha il suo sottopunto e la sua compensazione, così le due metà si sovrappongono un poco al centro.

Serve per le colonne larghe, dove i punti di un satin normale sarebbero troppo lunghi.

## Esempio: un fondo a mattoni

1. Seleziona un riempimento tatami.
2. Nel pannello **Proprietà**, riga **Varietà**, clicca **Mattoni**.
3. Premi `3` per la vista realistica e guarda l'effetto.
4. Per tornare al riempimento normale, clicca **Normale**.

## Errori tipici

- **«Non vedo la riga Varietà».** L'oggetto non è un tatami né un satin, è una sfumatura o un tartan, o è un satin su schiuma.
- **«Nel satin Lungo-corto non cambia niente».** La colonna è larga 2 mm o meno: i punti restano interi.
- **«Ho messo un mio file e non compare».** Premi **Ricarica**; se ancora non compare, il file non è valido (controlla il `LEGGIMI.txt`).
- **«Il Bisatin non si accende».** Il satin è su schiuma 3D.
