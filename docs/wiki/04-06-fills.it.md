# 4.6 Altri riempimenti

Oltre al tatami ([4.5](04-05-tatami.it.md)), una forma chiusa può essere riempita in altri modi: file che seguono il contorno, spirali, raggi, motivi trapuntati. Si sceglie la scheda nel pannello **Proprietà**, **Opzioni del punto**, gruppo **Riempimento**. Scegliendo una scheda, la distanza tra le file e la lunghezza del punto passano ai valori adatti a quel riempimento.

## I riempimenti

| Scheda | Cosa fa | All'inizio |
|---|---|---|
| **Contorno** | Segue il contorno verso l'interno | file a 0,25 mm, punto 4 mm |
| **Spirale** | Una spirale continua | 0,25 mm, 4 mm |
| **Raggiera** | Raggi da un centro | 0,3 mm, 4 mm |
| **Circolare** | Una spirale attorno a un centro che puoi trascinare | 0,25 mm, 2,5 mm |
| **Curvo** | File che seguono il contorno della forma, quanto dice **Segui la forma** | 0,4 mm, 2,5 mm |
| **Guidato** | Le file seguono una linea guida che puoi piegare sulla tela | 0,25 mm, 4 mm |
| **Labirinto** | Curva di Hilbert — materica, uniforme | 1,2 mm, 2,5 mm, senza sottopunto |
| **Stipple** | Punto dritto meander — trama leggera, trapuntata | 1,5 mm, 2,5 mm, senza sottopunto |
| **Meander** | Un percorso casuale su un reticolo o su una delle 75 tessere di Ink/Stitch — aspetto trapuntato, pochi punti | punto 2,5 mm |
| **Flusso** | Le file seguono un campo di direzione | 0,4 mm, 2,5 mm |

Le altre schede del gruppo hanno una pagina propria: **Carving** (un tatami con il carving, [4.7](04-07-varieties.it.md#carving)), **Sfumatura** (le due schede, [4.9](04-09-gradients.it.md)), **Croce** e **Tartan** ([4.10](04-10-cross-tartan.it.md)). **Applicazione** è spiegata nel capitolo 6.

## Le opzioni comuni

Quasi tutti i riempimenti hanno **Angolo**, **Spaziatura** (la distanza tra le file, fino a 4 mm per Labirinto e Stipple), **Punto massimo** e **Punto di trasferimento**, come il tatami. **Angolo** non c'è per Labirinto, Stipple, Guidato e Circolare. **Lunghezza casuale** c'è per Contorno, Spirale, Guidato e Circolare. Tutti hanno la sezione **Sottopunto** ([4.5](04-05-tatami.it.md#il-sottopunto)).

## Le opzioni di ogni riempimento

### Contorno e Spirale

- **Senso orario**: il verso in cui gira il riempimento (all'inizio acceso).
- **Ripetizioni** (da 1 a 5) e accanto **triplo** (da 0 a 6, a passi di 2): quante volte si ripete il percorso e se è cucito a punto triplo.
- Solo Spirale: **Spirale doppia**: verso l'interno su un anello sì e uno no e di nuovo fuori sugli altri, così finisce vicino a dove è cominciata.

### Raggiera e Circolare

Il centro si sposta trascinando la sua maniglia sulla tela, oppure con i campi **cx** e **cy** (da 0 a 1: la posizione nel riquadro della forma, 0,5 = al centro). Circolare ha anche **Ripetizioni** e **triplo**.

### Curvo

**Segui la forma**: 0 % file dritte lungo l'angolo, 100 % le file seguono il contorno (all'inizio 100 %).

### Guidato

Scegliendo la scheda, il programma mette una linea guida a S attraverso la forma, tratteggiata sulla tela: trascina i suoi punti e le maniglie per piegarla.

- **File**: **Copie** (copie della guida spostate di lato, che si addensano dove si piega), **Parallele** (parallele alla guida a distanza costante), **Attorno** (anche attorno alle sue estremità).
- **Guida ▸ Ripristina** riporta la guida alla curva a S.

Per usare come guida una linea disegnata da te: seleziona il riempimento e la linea, poi **Tracciato ▸ Usa la linea come guida del riempimento**.

### Meander

- **Motivo**: un reticolo (**Quadrato**, **Triangolo**, **Nido d'ape**) o una delle tessere di Ink/Stitch, che si possono cercare per nome.
- **Scala** e **Altezza**: la misura del motivo.
- **Morbidezza**: 0 = angoli vivi, 1 = curve morbide.
- **Zig-zag**: cuce il percorso a zig-zag, con lunghezza e larghezza.
- **Ritaglia sulla forma**.
- **Variazione ▸ Mescola**: un altro percorso casuale.
- **Ripetizioni** e **triplo**: quante volte si cuce il percorso, e quante volte ogni punto va avanti e indietro.

### Flusso

La scheda **Flusso** è attiva solo per i riempimenti a flusso che portano un campo di direzione. Per una sfumatura, scegli **Flusso** sotto **File** nelle impostazioni della sfumatura: le file seguono le sue fasce di colore.

## Esempio: un cerchio a raggiera con il centro spostato

![La raggiera col centro spostato](images/04-06-esempio-raggiera.it.png)

1. Disegna un cerchio con l'**Ellisse** e `Maiusc` ([3.3](03-03-shapes.it.md)).
2. Nel pannello **Proprietà** clicca la scheda **Raggiera**.
3. Con lo strumento **Seleziona**, trascina la maniglia del centro in alto a sinistra; oppure scrivi **cx** `0,3` e **cy** `0,3`.
4. Premi `3` per la vista realistica.

## Errori tipici

- **«La scheda Flusso è spenta».** Vale solo per i riempimenti a flusso con un campo di direzione. Per una sfumatura, scegli **Flusso** sotto **File** nelle impostazioni della sfumatura.
- **«Non trovo l'Angolo».** Labirinto, Stipple, Guidato e Circolare non lo hanno: la direzione la danno il motivo, la guida o il centro.
- **«Il riempimento guidato non segue la mia linea».** La linea va resa guida: seleziona riempimento e linea, poi **Tracciato ▸ Usa la linea come guida del riempimento**.
- **«Cambiando scheda la densità è cambiata».** Ogni riempimento parte dai suoi valori: rimetti la **Spaziatura**.
