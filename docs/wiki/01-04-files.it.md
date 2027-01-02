# 1.4 Aprire, salvare, importare

## Il formato dei progetti: .nsd

NOVAstitch Designer salva i progetti in file **`.nsd`**. Un file `.nsd` contiene tutto il disegno: forme, tipi di punto e loro impostazioni, fili, ordine di cucitura, telaio, tessuto, macchina e le immagini da ricalcare.

È un file di testo leggibile (JSON), con uno schema pubblico: è pensato come formato aperto per i ricami modificabili. Un file di ricamo per la macchina (DST, PES…) contiene solo i punti; il `.nsd` contiene il disegno da cui i punti si ricalcolano. **Tieni sempre il `.nsd`**: è il tuo lavoro.

## Salvare

| Comando | Tasto | Cosa fa |
|---|---|---|
| **File ▸ Salva** | `Ctrl+S` | Salva il disegno nel suo file `.nsd`. La prima volta chiede il nome |
| **File ▸ Salva con nome…** | `Ctrl+Maiusc+S` | Chiede sempre un nome nuovo |

Il file viene scritto in due passi (prima una copia temporanea, poi al posto del vecchio): se qualcosa va storto durante il salvataggio, il file precedente resta intatto.

**Salva** chiede un nome anche quando il disegno non viene da un `.nsd` (un disegno nuovo, un ricamo aperto): il nome scelto è sempre un `.nsd`. Se non scrivi l'estensione, il programma aggiunge `.nsd`.

Nella barra del disegno, accanto al nome, **Salvato** o **Modificato** dicono se ci sono modifiche non ancora nel file.

## Aprire

1. Scegli **File ▸ Apri…** (`Ctrl+O`).
2. Scegli il file. Il filtro **Tutti i formati supportati** mostra tutti i file che il programma sa aprire da qui. Gli altri filtri separano i progetti NOVAstitch, **Progetto Filum**, **SVG Ink/Stitch** e **File di ricamo**.

Cosa succede dipende dal tipo di file:

| File | Cosa succede |
|---|---|
| Progetto `.nsd` | Sostituisce il disegno aperto (se ci sono modifiche non salvate, chiede prima) |
| File di ricamo (DST, PES, JEF, EXP, VP3…) o SVG | Se la tela è vuota diventa il disegno; se c'è già un disegno, viene **aggiunto** al disegno aperto, come con Importa |
| Immagine (PNG, JPG, WEBP, BMP, GIF) | Diventa un'immagine di riferimento, da ricalcare ([vedi sotto](#le-immagini-da-ricalcare)) |
| Elenco fili (TXT, COL, EDR, INF) | Non si sceglie in **File ▸ Apri…**: trascinalo sulla finestra del programma. Si apre la finestra per applicare quei colori ai fili del disegno (capitolo 9) |

Un file si apre anche con un doppio clic (vedi [1.1](01-01-installation.it.md#i-file-che-il-programma-apre)). Trascinare un file sulla finestra del programma invece lo **importa**: lo aggiunge al disegno aperto, anche quando è un `.nsd`.

### Un file di preset

Un file `.nsd` può contenere preset invece di un disegno: telai, varietà, tabelle di filati ([12.4](12-04-nsd-format.it.md#file-di-preset)). Se lo apri con **File ▸ Apri…** o lo trascini sulla finestra (nel programma installato sul computer anche con un doppio clic sul file), il programma non lo apre come disegno: si apre la finestra **Installa preset**. «Il disegno aperto non cambia.»

1. Ogni preset ha una casella, il nome, che cosa è, l'autore e la licenza. **Tutti** e **Nessuno** spuntano o tolgono tutte le caselle.
2. Il programma dice se un preset ce l'hai già («Ce l'hai già, identico»), se ne hai un'altra versione (**Aggiorna** o **Tieni la mia**) o se hai già un preset diverso con lo stesso nome (**Aggiungi con un altro nome** o **Sostituisci il mio**).
3. Premi **Installa**. I preset vanno tra i tuoi preset.

### Un file di font

Un file `.nsd` può contenere anche un font per le scritte, esportato dal Creatore di font. Se lo apri con **File ▸ Apri…**, con un doppio clic o trascinandolo sulla finestra, si apre la finestra **Font da installare** ([7.3](07-03-font-creator.it.md#installare-un-font-nsd)). Il disegno aperto non cambia.

### Gli esempi

**File ▸ Apri un esempio…** apre uno dei disegni degli esempi di **Ottimizza disegno** ([8.5](08-05-optimise-in-practice.it.md)). L'esempio si apre come disegno nuovo: per rifare la prova, aprilo, premi **Ottimizza** e confronta.

### Un file fatto con una versione più recente

Se il `.nsd` è stato scritto da una versione più recente di NOVAstitch Designer, il programma lo apre **in sola lettura** e lo dice con un avviso. **Salva** chiede un nome nuovo (propone «nome (copia)») e non scrive mai sopra il file originale.

### Un file danneggiato

Se un file non si legge, il programma mostra «File danneggiato» con il nome del file, e il disegno aperto resta com'era.

## Importare

Importare **aggiunge** il contenuto di un file al disegno aperto, invece di sostituirlo.

1. Scegli **File ▸ Importa grafica o ricamo…** (`Ctrl+I`), oppure il pulsante **Importa grafica o file di ricamo** in fondo alla barra degli strumenti.
2. Scegli il file: un SVG, un file di ricamo o un'immagine.

Gli oggetti importati vengono messi al centro del telaio e restano selezionati, così puoi subito spostarli o ridimensionarli. I fili di un colore che il disegno ha già vengono condivisi, non doppiati.

### Grafica vettoriale (SVG)


Le forme e le linee del file SVG arrivano come **tracciati vettoriali**: oggetti con la forma, il colore e il nome del file, ma **senza punto**. Non si cuciono finché non scegli tu il punto: sei tu che decidi come ricamare ogni forma.

- Sulla tela un tracciato è una linea sottile del suo colore; dentro le forme chiuse c'è un velo leggero dello stesso colore. Una linea aperta non è mai riempita.
- Ogni colore del file diventa un filo del disegno.
- Una forma piena fatta di più parti staccate diventa un oggetto per ogni parte, ognuna con i suoi buchi: così ogni parte si può dirigere e ordinare da sola. Riempimento e contorno dello stesso elemento diventano due oggetti.
- I testi del file diventano tracciati delle lettere, non scritte modificabili.

Solo gli elementi che nel file hanno già le impostazioni di punto di Ink/Stitch o di NOVAstitch restano ricamo, con le loro impostazioni; tutti gli altri arrivano come tracciati.

#### Dal tracciato al ricamo

1. Importa l'SVG: le forme arrivano come tracciati, selezionate.

   ![Passo 1: un SVG importato, i tracciati come linee con il velo](images/01-04-svg-tracciati.it.png)

2. Seleziona un tracciato. Nel pannello **Proprietà**, tra le **Opzioni del punto**, è scelto **Nessun punto (guida)** ([4.1](04-01-properties.it.md#cambiare-il-tipo-di-punto)).

   ![Passo 2: il tracciato selezionato, con Nessun punto (guida)](images/01-04-svg-proprieta.it.png)

   1. **Nessun punto (guida)**, scelto: il tracciato non si cuce.

3. Clicca la scheda del punto che vuoi, per esempio **Tatami** per una forma chiusa o **Punto dritto** per una linea. Puoi anche usare i pulsanti del tipo di punto nella barra contestuale, con più tracciati selezionati insieme. Il tracciato diventa ricamo.

   ![Passo 3: la forma diventata un tatami](images/01-04-svg-ricamo.it.png)

4. Fai lo stesso con gli altri tracciati. Quelli che lasci senza punto restano sulla tela come guide e non si cuciono.

### File di ricamo (DST, PES…)

Un file di ricamo contiene punti, non forme. Il programma lo legge così:

- ogni blocco di colore diventa un oggetto di tipo **Manuale**, con i punti esattamente come nel file;
- non vengono aggiunte fermature: quelle del file sono già nei punti;
- quando il file diventa un disegno nuovo, il telaio prende la misura del ricamo più 5 mm per lato (minimo 50 × 50 mm).

Il ricamo così si può spostare, ruotare, ricolorare, riordinare e riesportare, ma i suoi punti non si ricalcolano come quelli di una forma.

I file DST ed EXP non contengono i colori: per ridarglieli serve l'elenco fili che li accompagnava (capitolo 9).

## Le immagini da ricalcare

Un'immagine di riferimento è un disegno o una foto messa sulla tela per ricalcarla con gli strumenti di disegno. **Non viene mai ricamata.** Le immagini sono salvate nel progetto `.nsd`.

### Aggiungere un'immagine

In uno di questi modi:

- il pulsante **Aggiungi un'immagine da ricalcare** nella sezione **Immagini** del pannello di sinistra;
- **File ▸ Aggiungi immagine di riferimento…**, o la stessa voce nel menu del tasto destro sul vuoto della tela;
- trascinare l'immagine sulla tela e lasciarla sulla zona **Immagine di riferimento**;
- il pulsante **Aggiungi un'immagine di riferimento** nella barra degli strumenti;
- **File ▸ Apri…** o **File ▸ Importa grafica o ricamo…** scegliendo un'immagine;
- incollarla con `Ctrl+V` (un'immagine copiata da un altro programma).

Formati: PNG, JPG, WEBP, BMP, GIF.

L'immagine viene messa al centro del telaio (o dove l'hai lasciata), grande quattro quinti del telaio, con opacità 60 %, dietro i punti, ed entra subito nella **regolazione**.

![Un'immagine appena aggiunta, in regolazione](images/01-04-immagine.it.png)

### Regolare l'immagine

Durante la regolazione l'immagine ha un riquadro blu con le maniglie, e sopra la tela c'è una barra con:

| Comando | Cosa fa |
|---|---|
| Opacità | Il cursore regola quanto si vede l'immagine |
| **Dietro** / **Sopra** | Dietro i punti, oppure sopra, come carta da lucido |
| Grigio | Mostra l'immagine in grigio: i colori dei fili risaltano |
| Specchia | Specchia l'immagine da sinistra a destra (utile per ricalcare dal rovescio) |
| **W**, **H** | Larghezza e altezza in millimetri (mantengono le proporzioni) |
| Adatta al telaio | Porta l'immagine al centro del telaio, grande nove decimi del telaio e diritta |
| Raddrizza | Riporta la rotazione a 0° |
| Blocca | L'immagine resta ferma e non si prende più con il mouse |
| Togli | Toglie l'immagine (`Canc`) |
| **Fatto** | Fine della regolazione (`Invio`) |

Con il mouse e la tastiera:

| Azione | Come |
|---|---|
| Spostare | Trascina l'immagine |
| Ridimensionare | Trascina un angolo |
| Ruotare | Trascina la manopola rotonda sopra il riquadro |
| Spostare di poco | Frecce: 0,5 mm; con `Maiusc`: 5 mm |
| Finire | `Invio`, `Esc`, oppure un clic fuori dall'immagine |
| Togliere | `Canc` o `Backspace` |

Per regolare di nuovo un'immagine, fai doppio clic sull'immagine con lo strumento **Seleziona**. Un'immagine bloccata o nascosta non si prende con il doppio clic: sbloccala o mostrala prima, dalla sezione **Immagini**.

### La sezione Immagini

Nel pannello di sinistra, sotto la sequenza, la sezione **Immagini** elenca le immagini del disegno. Per ognuna: anteprima, nome, opacità, e i pulsanti per **bloccarla**, **nasconderla**, spostarla **più in alto** (disegnata dopo) o **più in basso** (disegnata prima), **toglierla**.

## Esempio: ricalcare un logo

![Il logo di riferimento e il contorno disegnato sopra](images/01-04-esempio-ricalcare.it.png)

1. `Ctrl+N` per un disegno nuovo, poi scegli telaio e tessuto ([1.3](01-03-new-design.it.md)).
2. Trascina il file del logo sulla tela, sulla zona **Immagine di riferimento**.
3. Scrivi in **W** la larghezza che deve avere il ricamo, in millimetri.
4. Abbassa l'opacità quanto basta per vedere bene le linee che disegnerai sopra.
5. Premi **Fatto**, poi **Blocca** dalla sezione **Immagini**: così l'immagine non si sposta mentre disegni.
6. Disegna le forme sopra l'immagine con la penna e gli altri strumenti (capitolo 3).
7. `Ctrl+S` per salvare il progetto `.nsd`: l'immagine resta nel progetto.

## Errori tipici

- **Aprire un DST per «modificarlo» e aspettarsi le forme.** Un file di ricamo diventa punti manuali: per un ricamo con forme modificabili serve il `.nsd` da cui era stato fatto.
- **Aprire un ricamo mentre c'è già un disegno.** Il ricamo viene aggiunto al disegno aperto. Per averlo da solo, apri prima un disegno nuovo (`Ctrl+N`).
- **Consegnare solo il file della macchina.** Tieni sempre anche il `.nsd`: senza, le modifiche future si fanno sui punti.
- **L'immagine si sposta mentre disegni.** Bloccala dalla sezione **Immagini**.
- **Il doppio clic sull'immagine non fa niente.** L'immagine è bloccata o nascosta, oppure non è attivo lo strumento **Seleziona**.
