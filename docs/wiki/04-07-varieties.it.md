# 4.7 Varietà di punto, carving e Bisatin

Una **varietà** cambia lo schema dei punti di un riempimento tatami o di un satin: le lunghezze dei punti dentro la fila e lo spostamento da una fila all'altra. Così lo stesso riempimento può avere un aspetto liscio, a mattoni, a zig-zag, rotante. Un **carving** allinea i punti d'ago di un tatami in un motivo, per un disegno in rilievo dentro il riempimento; si sceglie nello stesso posto delle varietà. Il **Bisatin** cuce una colonna satin larga come due colonne larghe la metà.

Una varietà non cambia mai la densità, la compensazione né il sottopunto.

## Dove si trova

Nel pannello **Proprietà**, **Opzioni del punto**, subito sopra la sezione **Sottopunto**, c'è la riga **Varietà**. Compare:

- per un riempimento **Tatami** (non per le sfumature e i tartan);
- per un **satin**, tranne quando è su schiuma 3D: in quel caso il pannello dice «Varietà e Bisatin non sono disponibili sul satin con schiuma.»

## Scegliere una varietà

La riga **Varietà** mostra il disegno dei punti della varietà in uso e il suo nome. Con **Casuale** acceso il nome è «Casuale». Se i valori non corrispondono a nessuna varietà, è «Valori propri (non in libreria)». Se la varietà ha un avviso, compare sotto con ⚠.

Per cambiarla premi **Scegli…**. Si apre la finestra **Varietà**, accanto al pannello. In alto vedi quante varietà vanno bene per l'oggetto («per il riempimento · …» o «per la colonna · …») e il campo «Cerca per nome o famiglia».

A sinistra ci sono **Tutte**, **★ Preferite**, **Mie** e le famiglie. A destra c'è un riquadro per ogni varietà, con il disegno dei punti e il nome. Il primo è **Normale**: nessuna varietà, i punti normali. Un ⚠ dopo il nome vuol dire che c'è un avviso. La varietà in uso ha il bordo colorato.

- Passa sopra un riquadro: dopo un attimo l'oggetto mostra i punti con quella varietà. Il disegno non cambia. Nella vista vettoriale la prova non c'è: passa alla vista dei punti o realistica.
- Clicca un riquadro per usare la varietà. La finestra si chiude. La scelta si annulla con `Ctrl+Z`.
- Premi `Esc`, o la X, per chiudere la finestra e lasciare tutto com'era.
- La stella ☆ su un riquadro aggiunge la varietà alle **Preferite**. La stella ★ la toglie.

In fondo alla finestra c'è l'aiuto «Passa sopra per provarla sull'oggetto · clic per applicarla · Esc per lasciare tutto com'era». Se passi sopra una varietà con un avviso, al suo posto compare l'avviso.

La ricerca non guarda maiuscole e accenti. Trova anche i nomi inglesi e i nomi delle famiglie. Cerca solo nel gruppo scelto a sinistra: per cercare dappertutto scegli **Tutte**.

Sotto **Scegli…**, **Preferite e ultime usate** mostra fino a sei varietà: prima le preferite, poi le ultime che hai usato. Clicca una per usarla. Preferite e ultime usate restano su questo computer, non nel disegno.

**Crea varietà** apre il Varietà Creator con la varietà dell'oggetto ([4.11](04-11-variety-creator.it.md)).

Le varietà di sempre:

| Varietà | Per | Cosa fa |
|---|---|---|
| **Lungo-corto** | tatami e satin | Punti di 4 e 2 mm a turno, spostati di un terzo da una fila all'altra |
| **Mattoni** | tatami | Punti di 4 mm: gruppi di sei file con i punti allineati, ogni gruppo spostato di mezzo punto rispetto al precedente |
| **Piatto** | tatami | Punti di 3,5 mm, spostati di un terzo da una fila all'altra |
| **Rotante** | tatami | Punti di 4 mm, con uno spostamento che cala a poco a poco da una fila all'altra, su dodici file |
| **Zig-zag** | tatami | Punti di 4 mm, con uno spostamento che va e torna su dodici file: i punti d'ago disegnano uno zig-zag |

**Multicolonna** non si sceglie più. Un disegno che la ha la tiene, con il suo nome.

Tornando a **Normale**, il tatami tiene la lunghezza del punto che ha, e perde l'eventuale carving.

Sul satin la varietà decide dove si dividono i punti. Funziona su ogni satin largo più di 2 mm (la larghezza della colonna, senza la compensazione):

- in una colonna larga fino a 2 mm il punto resta intero;
- un punto lungo al massimo quanto la lunghezza più lunga della varietà si spezza una volta sola: le lunghezze della varietà si riducono in proporzione al punto e nessun pezzo è più corto di 0,5 mm. Per esempio **Lungo-corto** su un punto di 3 mm: 2 + 1 mm e 1 + 2 mm, a turno da un punto al successivo;
- i punti più lunghi si dividono sulle lunghezze della varietà.

## Le varietà per famiglia

Oltre alle varietà qui sopra, il programma ne ha altre 100, divise in undici famiglie: più di 100 in tutto. Le tavole mostrano il disegno di ognuna, col nome, come nella finestra **Varietà** (su **Tutte**, in fondo anche i carving).

![Le varietà per il tatami, come le mostra la finestra Varietà](images/04-07-tavola-tatami.it.png)

![Le varietà per il satin](images/04-07-tavola-satin.it.png)

Le famiglie:

- **Lisci**: Specchio, Fitto, Riso, Sabbia, Talco, Velo, Rasatello.
- **Trame**: Saia, Canestro, Coste, Lino, Maglia ai ferri, Marezzo, Tweed, Stuoia, Damasco, Galloni, Vimini, Goffrato, Trapunta, Panama, Piqué, Gabardina, Finestrato, Punto riso doppio, Pizzo a rombi, Canne, Gallone, Rete fine.
- **Righe e onde**: Spiga, Fiamma, Festoni, Nastro, Nervatura, Onda lenta, Saetta, Fumé, Onde strette.
- **Geometrie**: Gradini, Alveare, Labirinto, Piramidi, Favo doppio, Origami, Punta di freccia, Muretto, Losanghe, Rugiada, Scala, Traforo, Clessidre, Zeta, Finestre in fila.
- **Animali e pelli**: Squame, Lucertola, Giraffa, Coccodrillo, Pelo corto, Criniera, Pitone, Serpe, Civetta.
- **Terra e pietra**: Muro a secco, Vette, Dune, Alabastro, Spaccato, Giada.
- **Legno e piante**: Foglioline, Abete, Corteccia, Tulipano, Rovere, Listelli, Ciliegio.
- **Acqua, aria e fuoco**: Pioggia, Gocce, Ghiaccio, Risacca, Aurora, Fumata, Gocciolato, Fiammata.
- **Metalli e tecnica**: Circuito, Martellato, Zigrinato, Cesello, Corda, Treccia, Cordone, Bronzo, Calotta.
- **Bordi**: Catenella, Smerlo, Sopraggitto, Sopraggitto a nodi, Filigrana, Trina, Doppio orlo.
- **Figure**: Lune.

Misure minime, a cosa serve ognuna e a cosa fare attenzione sono nel catalogo: **Aiuto ▸ Catalogo delle varietà (PDF)**, o il pulsante **Catalogo (PDF)** nella finestra delle varietà, solo nel programma installato sul computer. Se manca, il programma dice: «Il catalogo delle varietà non si apre: in questa installazione manca il file, o sul computer non c'è un lettore PDF.»

Un ⚠ dopo il nome è un avviso; passando sopra il riquadro si legge in fondo alla finestra:

- **Non su tessuti delicati** (seta, organza, maglia fine; molti punti corti, troppo fitte o con i punti sempre in riga): Talco, Coste, Tweed, Stuoia, Damasco, Galloni, Vimini, Goffrato, Panama, Finestrato, Punto riso doppio, Fumé, Labirinto, Piramidi, Favo doppio, Punta di freccia, Zeta, Pitone, Civetta, Vette, Spaccato, Listelli, Ghiaccio, Aurora, Fiammata, Circuito, Cordone, Sopraggitto a nodi. Dove l'avviso non c'è non è una garanzia: contano anche ago, filo, sottopunto e stabilizzatore.
- **Serve un campo di almeno 25 mm** per vedere il disegno intero: Fiamma, Giraffa, Muro a secco, Vette, Dune, Rovere, Lune.
- **Cambiano la densità**: **Specchio** ha meno punti, lunghi 6 mm, che si agganciano (non per capi da lavoro o da bambino); **Fitto** ha un terzo di punti in più e irrigidisce i tessuti leggeri; **Riso**, **Canestro**, **Talco** e **Punto riso doppio** hanno più punti del tatami normale.

Prima di un lavoro, fai una prova sullo stesso tessuto.

## Carving

Per un tatami, la finestra **Varietà** ha anche cinque carving: «Rombi (carving)», «Onde (carving)», «Spina di pesce (carving)», «Mattoni (carving)» e «Cerchi (carving)». Li trovi in **Tutte**, dopo le varietà. Rombi, Mattoni e Cerchi sono anche in **Geometrie**, Onde e Spina di pesce in **Righe e onde**. Un carving allinea i punti d'ago del tatami nel motivo scelto: le file restano quelle del tatami, ma dove i punti d'ago si allineano si vede un disegno in rilievo.

Varietà e carving sono **una scelta sola**:

- Scegliendo un carving, la varietà e **Casuale** si tolgono.
- Scegliendo una varietà o **Normale**, il carving si toglie.
- Nella riga **Varietà** vedi sempre quella in uso: una varietà, **Normale** o un carving.

Con un carving scelto, sotto la riga **Varietà** compare **Misura del carving**, la grandezza del motivo:

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Misura del carving** | «Grandezza del motivo (1–40 mm)»: più grande, più grandi i rombi, le onde, i cerchi… | 6 mm | da 1 a 40 mm, a passi di 0,5 mm |

Passando da un carving a un altro la misura resta quella che hai dato. Con un carving l'interruttore **Casuale** non c'è: i punti d'ago li decide il motivo.

Nella finestra il carving si chiama «Mattoni (carving)»: così lo distingui dalla varietà **Mattoni**.

Nelle versioni precedenti il carving era un campo a parte, **Carving**, nelle opzioni del tatami: quel campo non c'è più. Un file che ha un tatami con il carving si apre con quel carving già scelto nella riga **Varietà**, con la sua misura. La scheda **Carving** del gruppo **Riempimento** ([4.1](04-01-properties.it.md)) c'è ancora: fa un tatami con il carving **Rombi** di 6 mm.

## Casuale

Con **Casuale** acceso, lunghezze e spostamenti sono casuali dentro due intervalli:

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Lunghezza (mm)** min e max | Tra quali lunghezze scegliere | da 2,5 a 4,5 mm | da 0,5 a 12 mm |
| **Spostamento** min e max | Lo spostamento da una fila all'altra, come parte della lunghezza | da 0 a 1 | da 0 a 1 |
| **Seme** | Lo stesso seme dà sempre gli stessi punti | 1 | da 1 a 9973 |

**Nuovo seme** dà un altro seme: altri punti casuali.

Scegliere una varietà o **Normale** spegne **Casuale**: così si cuce la varietà scelta. Il seme resta. Se poi riaccendi **Casuale**, resta acceso e vale lui. Un disegno salvato prima, con una varietà e **Casuale** insieme, si riapre com'era.

## Le tue varietà

Il modo più semplice per fare una varietà tua è la **Varietà Creator** ([4.11](04-11-variety-creator.it.md)): la disegni, la provi e la salvi come preset. Poi la trovi nella finestra **Varietà**, in **Mie**, in fondo a **Tutte** e nella sua famiglia, se ne ha una.

C'è anche un altro modo, per chi scrive i valori a mano: una varietà è un file `.json` nella cartella `varieta` dei dati del programma:

- Windows: `%APPDATA%\app.novastitch.designer\varieta\`
- Linux: `~/.config/app.novastitch.designer/varieta/`

I pulsanti **Apri cartella varietà** e **Ricarica** sono in fondo alla finestra **Varietà**, solo nel programma installato sul computer. **Apri cartella varietà** la crea se manca, con un file `LEGGIMI.txt` che spiega il formato, e la apre. Dopo aver aggiunto un file premi **Ricarica**. Un file non valido viene saltato.

## Bisatin

Per i satin, sotto le varietà, c'è **Bisatin (due colonne)**: la colonna viene divisa lungo la sua linea di mezzo in due colonne larghe la metà. La prima si cuce dall'inizio alla fine, la seconda al ritorno, unite da un punto dritto senza taglio né salto. Ogni metà ha il suo sottopunto e la sua compensazione, così le due metà si sovrappongono un poco al centro.

Serve per le colonne larghe, dove i punti di un satin normale sarebbero troppo lunghi.

## Esempio: un fondo a rombi in rilievo

1. Seleziona un riempimento tatami.
2. Nel pannello **Proprietà**, riga **Varietà**, premi **Scegli…** e clicca «Rombi (carving)».
3. In **Misura del carving** scrivi `10`: rombi di 10 mm.
4. Premi `3` per la vista realistica e guarda il motivo.
5. Per togliere il carving, in **Scegli…** clicca **Normale** o una varietà.

## Esempio: un fondo a mattoni

1. Seleziona un riempimento tatami.
2. Nel pannello **Proprietà**, riga **Varietà**, premi **Scegli…** e clicca **Mattoni** (famiglia **Geometrie**).
3. Premi `3` per la vista realistica e guarda l'effetto.
4. Per tornare al riempimento normale, in **Scegli…** clicca **Normale**.

## Errori tipici

- **«Non vedo la riga Varietà».** L'oggetto non è un tatami né un satin, è una sfumatura o un tartan, o è un satin su schiuma.
- **«Non trovo più il campo Carving».** Il carving si sceglie con **Scegli…** nella riga **Varietà**: cerca il nome, per esempio «rombi».
- **«Ho scelto una varietà e il carving è sparito».** È voluto: varietà e carving sono una scelta sola.
- **«Non vedo i carving sul satin».** I carving ci sono solo per il tatami.
- **«Nel satin Lungo-corto non cambia niente».** La colonna è larga 2 mm o meno: i punti restano interi.
- **«Ho messo un mio file e non compare».** Premi **Ricarica**; se ancora non compare, il file non è valido (controlla il `LEGGIMI.txt`).
- **«Non vedo il Bisatin».** Il satin è su schiuma 3D.
