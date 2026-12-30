# 4.11 Varietà Creator

Una **varietà** decide dove cadono i punti d'ago in un tatami o in un satin: le lunghezze dei punti lungo ogni riga e di quanto si sposta ogni riga rispetto a quella prima ([4.7](04-07-varieties.it.md)). Con la **Varietà Creator** ne fai di tue: le disegni, le provi sul disegno aperto e le salvi con un nome. Poi le trovi nella finestra **Scegli…** della riga **Varietà** di ogni oggetto, sotto **Mie**.

## Dove si trova

**Strumenti ▸ Varietà Creator**. Nel pannello di sinistra si apre una linguetta nuova, accanto alla sequenza di cucitura e ai problemi; il disegno resta aperto accanto. Per chiuderla premi la × sulla linguetta. Se la chiudi e la riapri mentre il programma è aperto, ritrovi il lavoro come l'avevi lasciato.

Dal pannello delle proprietà di un tatami o di un satin, nella riga **Varietà**, il pulsante **Crea varietà** apre la Varietà Creator già con la varietà di quell'oggetto.

## I quattro passi

In alto ci sono quattro pulsanti: **Apri**, **Disegna**, **Prova**, **Salva**. Si va avanti con il pulsante in basso a destra e indietro con quello in basso a sinistra, oppure con un clic sul passo. Finché non hai aperto o creato una varietà, gli altri tre passi sono spenti.

Accanto al nome della varietà ci sono **Annulla nel preset** e **Ripeti nel preset**: annullano le modifiche alla varietà, non al disegno. Nei passi **Disegna** e **Salva** anche `Ctrl+Z` e `Ctrl+Y` valgono per la varietà; nel passo **Prova** valgono per il disegno. Finché la varietà ha modifiche non salvate, accanto al nome c'è scritto «non salvato».

### 1. Apri

![Il passo Apri, con le varietà del programma da copiare](images/04-11-apri.it.png)

Scegli da dove partire:

- **Nuova per tatami** o **Nuova per satin**: una varietà nuova, con punti di 4 mm e due righe, la seconda spostata della metà;
- **Dall'oggetto selezionato**: la varietà del primo tatami o satin selezionato nel disegno. Se nessun oggetto selezionato ha una varietà, il programma lo dice;
- **Copia di una varietà NOVAstitch**: apre l'elenco delle varietà e dei carving del programma, divise in **Tatami**, **Carving** e **Satin**. In alto puoi cercare («Cerca per nome o famiglia») o scegliere una famiglia nel menu (**Tutte** le mostra tutte). Quelle del programma non si cambiano: un clic ne apre una copia, con «(copia)» nel nome;
- **I miei preset**: le tue varietà salvate. Un clic la apre; il cestino la elimina, dopo una domanda. I disegni che la usano non cambiano;
- **Apri un file…**: una varietà da un file `.nsd` di preset, per esempio avuto da un'altra persona. Se il file ne contiene più di una, il programma chiede quale;
- **Aggiorna**: rilegge la cartella dei preset.

Se stai lavorando a una varietà con modifiche non salvate e ne apri un'altra, il programma chiede prima se vuoi salvare.

### 2. Disegna

![Il passo Disegna: lunghezze, righe e campione](images/04-11-disegna.it.png)

1. Le **lunghezze dei punti** lungo una riga.
2. Le **righe**, da trascinare per spostare i punti d'ago.
3. Il **campione** cucito dal motore, che cambia mentre lavori.

**Punti d'ago** (solo per il tatami): **A righe** per una varietà fatta di lunghezze e spostamenti, **Carving** per un motivo inciso (più sotto).

**Lunghezze dei punti** ha tre scelte:

- **Dell'oggetto**: la varietà non cambia la lunghezza, resta quella dell'oggetto;
- **In sequenza**: una o più lunghezze in mm, che si seguono lungo ogni riga e poi ricominciano. Il **+** ne aggiunge una, la × accanto a una lunghezza la toglie;
- **Casuali**: lunghezze a caso fra un minimo (**da**) e un massimo (**a**).

**Spostamento da riga a riga** ha le stesse tre scelte. Con **In sequenza** il disegno mostra le righe con i loro punti d'ago:

- trascina una riga a destra o a sinistra per spostarla; con `Maiusc` lo spostamento è più fine;
- oppure clicca una riga e usa le frecce `←` e `→`; `Alt+↑` e `Alt+↓` la spostano su o giù nell'elenco;
- il campo **Riga n, spostamento** dà lo spostamento della riga scelta, in percento della sequenza delle lunghezze;
- **Aggiungi**, **Duplica**, **Togli**, **Su** e **Giù** lavorano sulla riga scelta;
- **Andata e ritorno** ripete le righe all'indietro, per un disegno a zig-zag.

Le righe chiare sono la ripetizione: dopo l'ultima riga si ricomincia dalla prima.

Con **Casuali** scrivi lo spostamento minimo e massimo, in percento.

**Il campione.** Sotto, il motore cuce un pezzo di prova con la varietà: un rettangolo di 24 × 16 mm per il tatami, una colonna di 24 × 12 mm per il satin. In **Misure del campione** puoi cambiarne misura, distanza fra le righe e (per il tatami) angolo: queste misure valgono solo per il campione e non entrano nella varietà.

**Il carving.** Con **Punti d'ago ▸ Carving** scegli il **Motivo** (Rombi, Onde, Spina di pesce, Mattoni, Cerchi) e la **Misura**. **Tieni quella dell'oggetto**, acceso, lascia a ogni oggetto la sua misura del motivo; spento, scrivi una misura in mm.

![Il carving nella Varietà Creator](images/04-11-carving.it.png)

### 3. Prova

![Il passo Prova: la varietà applicata a un tatami del disegno](images/04-11-prova.it.png)

1. Seleziona nel disegno uno o più oggetti dello stesso tipo della varietà: tatami per una varietà da tatami, satin per una da satin. Il pannello dice quanti sono, e quanti altri oggetti selezionati restano come sono.
2. Premi **Applica**.

La varietà va sugli oggetti in un solo passo: **Annulla** nel disegno (`Ctrl+Z`) la toglie. Gli oggetti bloccati non cambiano. Se gli oggetti hanno già quella varietà, il pannello lo dice e non cambia niente.

Se un oggetto aveva **Casuale** acceso ([4.7](04-07-varieties.it.md#casuale)), la varietà lo spegne; restano casuali solo le lunghezze o gli spostamenti che la varietà stessa dà come **Casuali**. Lo stesso vale con un clic in **Le mie varietà**.

Se la varietà ha un valore sbagliato (vedi **Salva**), **Applica** resta spento.

### 4. Salva

![Il passo Salva, con un avviso sui punti corti](images/04-11-salva.it.png)

1. Scrivi il **Nome**. Puoi aggiungere il nome nell'altra lingua (facoltativo).
2. In **Famiglia** scegli dove la finestra «Scegli…» la mette, oppure **Nessuna**.
2. In **Descrizione, autore e licenza** puoi dire chi l'ha fatta e che cosa possono farne gli altri: **CC0-1.0**, **CC-BY-4.0**, **CC-BY-SA-4.0**, oppure **Altra…** con un testo tuo («Tutti i diritti riservati» all'inizio). Se la varietà è la copia di una del programma, la licenza resta quella: «Viene dalla varietà NOVAstitch copiata e non si cambia.»
4. Guarda il **Controllo**:
   - ✕ un errore: va corretto, e **Salva** resta spento;
   - ⚠ un avviso: puoi salvare lo stesso;
   - ✓ **Tutto a posto**.
5. Premi **Salva**.

Nel programma installato sul computer c'è anche **Salva una copia…**: salva la varietà in un file `.nsd` da dare ad altri. Chi lo apre la installa ([12.4](12-04-nsd-format.it.md#file-di-preset)).

Gli avvisi della Varietà Creator sono tre:

| Avviso | Quando |
|---|---|
| **Punti corti** | Una lunghezza sotto 1 mm |
| **Punti lunghi** | Una lunghezza sopra 7 mm |
| **Punti d'ago uno sotto l'altro** | Per 3 righe o più i punti d'ago cadono a meno di 0,3 mm da quelli della riga prima: può formarsi un solco |

Il nome non può essere quello di una varietà del programma né quello di un'altra tua varietà.

## Le tue varietà nel disegno

![La riga Varietà nel pannello delle proprietà e la finestra delle varietà su Mie](images/04-11-mie.it.png)

1. **Scegli…**: nella finestra delle varietà, **Mie** mostra le tue varietà dello stesso tipo dell'oggetto. Un clic la applica agli oggetti selezionati ([4.7](04-07-varieties.it.md#scegliere-una-varietà)).
2. **Crea varietà**: apre la Varietà Creator con la varietà dell'oggetto.

Quando salvi un disegno che usa una tua varietà, così come l'hai salvata, il file `.nsd` ne porta con sé una copia, perché anche un altro computer la abbia ([12.4](12-04-nsd-format.it.md#file-di-preset)). I punti non dipendono dalla copia: i valori della varietà sono scritti negli oggetti. Aprire il disegno non aggiunge la varietà ai tuoi preset.

## Dove stanno le varietà salvate

Nel programma per Windows e Linux le tue varietà sono file `.nsd` nella cartella `preset` dei dati del programma:

- Windows: `%APPDATA%\app.novastitch.designer\preset\`
- Linux: `~/.config/app.novastitch.designer/preset/`

Il pulsante **Apri la cartella**, nel passo **Apri**, la crea se manca e la mostra. La stessa cartella tiene i telai del Frame Creator ([1.5](01-05-frame-creator.it.md)). Nella versione web stanno nella memoria del browser.

## Esempio: un tatami a mattoni

![Il tatami prima e dopo la varietà a mattoni](images/04-11-esempio-mattoni.it.png)

1. **Strumenti ▸ Varietà Creator**, poi **Nuova per tatami**.
2. In **Lunghezze dei punti**, con **In sequenza**, premi **+** e scrivi 2 nella seconda lunghezza: ora i punti sono 4 mm, 2 mm, 4 mm…
3. Le righe sono già due, la seconda spostata del 50 %: nel campione i punti d'ago fanno un muro di mattoni.
4. Seleziona un tatami nel disegno, vai a **Prova** e premi **Applica**.
5. Vai a **Salva**, scrivi «Mattoni corti» e premi **Salva**. Ora è in **Mie**, nella finestra **Scegli…** di ogni tatami.

## Errori tipici

- **«Applica» spento.** Nel disegno non è selezionato un oggetto del tipo giusto (un tatami per una varietà da tatami, un satin per una da satin), oppure la varietà ha un errore: guarda il passo **Salva**.
- **Lunghezze e spostamenti tutti «Dell'oggetto».** La varietà non cambierebbe niente: il controllo chiede di sceglierne almeno uno.
- **Cambiare una varietà del programma.** Non si può: aprila con **Copia di una varietà NOVAstitch** e salvala con un altro nome.
- **Annullare con `Ctrl+Z` nel passo sbagliato.** In **Disegna** e **Salva** `Ctrl+Z` annulla nella varietà; per togliere una varietà applicata al disegno, annulla dal passo **Prova** o dal disegno.
