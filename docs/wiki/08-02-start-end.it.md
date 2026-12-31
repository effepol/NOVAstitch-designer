# 8.2 Partenza, arrivo e collegamenti

Ogni oggetto comincia in un punto, la **partenza** (**S**), e finisce in un altro, l'**arrivo** (**E**). Tra un oggetto e il successivo la macchina deve andare dall'arrivo dell'uno alla partenza dell'altro: taglia il filo (**rasafilo**), salta senza tagliare (**salto**) o cuce di seguito (**cucitura**). All'inizio e alla fine di un oggetto può fare le **fermature**, per non far sfilare il filo.

Se non scegli niente, decide il programma. Scegliere bene partenza, arrivo e collegamenti dà meno tagli, meno fili da rifilare e un ricamo più pulito.

## I segnalini S ed E

Seleziona **un** oggetto con **Seleziona** (`V`). Sulla tela compaiono due segnalini:

- **S**, verde: dove l'oggetto comincia;
- **E**, rosso: dove finisce.

Se sono un po' trasparenti, li ha scelti il programma; se sono pieni, li hai scelti tu. Gli oggetti bloccati o nascosti, quelli a **Punti manuali** e le guide non hanno segnalini.

Una scritta con un carattere da ricamo ha una **S** e una **E** per ogni lettera, non per ogni oggetto: si trascinano lungo la lettera e il doppio clic le riporta alla regola della scritta ([7.1](07-01-text.it.md#spostare-la-s-e-la-e-di-una-lettera)).

Quando selezioni un oggetto, sulla tela compaiono anche due anelli con un numero: quello rosso («‹3») è dove finisce l'oggetto cucito prima, quello verde («5›») dove comincia l'oggetto cucito dopo. Così vedi dove conviene mettere S ed E.

### Passo per passo

1. Seleziona l'oggetto.
2. Trascina il segnalino **S** dove vuoi che l'oggetto cominci. Accanto al puntatore il programma scrive «Punto di partenza».
3. Trascina il segnalino **E** dove vuoi che finisca («Punto di arrivo»).
4. Per tornare alla scelta del programma, fai **doppio clic** sul segnalino.

Il segnalino resta sempre sull'oggetto:

- **riempimenti, applicazioni, colonne satin**: dentro la forma o sul bordo; se lo lasci fuori, va al punto più vicino del bordo;
- **linee**: sulla linea, nel punto più vicino;
- **motivo** e **schiuma 3D**, che si cuciono partendo da un capo: **S** va al capo più vicino e **E** all'altro capo.


### S ed E esatti sulle colonne e sulle linee

![S ed E spostati su una colonna satin: a sinistra solo S, a destra S ed E; la strada del filo con i numeri](images/08-02-esatti.it.png)

Su una **colonna satin** (non su schiuma 3D, non fatta di più colonne) **S** ed **E** messi da te sono punti precisi: il primo punto è in **S**, l'ultimo in **E**.

- **S spostato** (a sinistra): da **S** il filo va a punti dritti sotto la colonna fino al capo lontano da **E** (1); lì cuce il sottofondo, se c'è, e poi la colonna fino a **E** (2).
- **S ed E spostati** (a destra): la colonna si cuce in due tratti che si incontrano in **E**: dal capo fino a **E** (2), sotto il resto fino all'altro capo (3), poi indietro fino a **E** (4).
- **A meno di 1 mm da un capo** S ed E valgono per quel capo. Se **E** è a 0,3 mm o meno da un ago dell'ultima fila, la colonna finisce su quell'ago.
- Con **Bisatin** il filo torna al capo da cui comincia: quello di **E**, se **E** è su un capo, altrimenti quello più vicino a **S**.
- Su una **linea** aperta di un solo tratto (**Punto dritto**, **Triplo**, **Marcato** con **Ripetizioni** dispari), con **S** su un capo ed **E** sullo stesso capo o a metà, la linea si cuce fino all'altro capo e torna nei suoi fori fino a **E**.
- **Con la sola E**: su un capo, l'oggetto finisce lì e parte dall'altro; a metà di una linea o di una colonna, parte dal capo più vicino al filo che arriva e finisce in **E**; un riempimento finisce in **E**.

Sugli altri tipi di punto S ed E dicono da dove l'oggetto comincia e dove finisce, ma il primo e l'ultimo punto non sempre cadono lì. Vale anche per S ed E scritti da **Ottimizza** ([8.7](08-07-optimise-design.it.md)).

Quando sposti, copi o ruoti un oggetto, S ed E si spostano con lui. Quando un comando divide l'oggetto in più pezzi, S ed E vanno al pezzo che li contiene, o al pezzo più vicino entro 2 mm; più lontano si perdono.

### Il verso delle linee

Su una linea in punto dritto e su una colonna satin di una linea sola, accanto all'oggetto selezionato c'è un cerchio con una freccia: mostra il verso in cui si cuce. Un clic sulla freccia gira il verso: partenza e arrivo si scambiano.

### Vedere partenza e arrivo di tutti

Clicca **Partenza e arrivo** nella barra del disegno: ogni oggetto mostra **S** ed **E**, con accanto il suo numero nell'ordine di cucitura. Clicca di nuovo per toglierli. Il programma ricorda la scelta.

Nella **Sequenza** ([8.1](08-01-sequence.it.md)) un oggetto con partenza o arrivo scelti a mano ha un segnaposto: il clic lo rimette automatico.

## I collegamenti tra gli oggetti

Dopo ogni oggetto c'è un collegamento verso il successivo. Si sceglie tra quattro:

| Scelta | Cosa fa la macchina | Linea sulla tela |
|---|---|---|
| **Rasafilo** | Fa la fermatura, taglia il filo e va all'oggetto dopo | Rossa |
| **Salto** | Fa la fermatura e salta all'oggetto dopo **senza tagliare** il filo; all'inizio dell'oggetto dopo fa di nuovo la fermatura | Blu |
| **Cucitura** | Cuce fino all'oggetto dopo in punto dritto, con punti di 2,5 mm al massimo, senza fermature e senza tagliare, a qualunque distanza. Dove un ago cadrebbe sul tessuto scoperto, fuori da quello che è cucito, il tratto fino a 5 mm è un punto solo | Verde |
| **Automatico** | Decide il programma (vedi sotto) | Tenue |

Le fermature si fanno solo dove sono accese (vedi [Le fermature](#le-fermature)).

### Come si sceglie

- Nella **Sequenza**: clic sull'icona del collegamento, nella seconda riga dell'oggetto. Il suggerimento dice la scelta di ora, per esempio «Dopo: lo decide il programma (clic per cambiare il collegamento)».
- Sulla tela: accendi **Collegamenti** nella barra del disegno, prendi **Seleziona** e clicca la linea tra due oggetti. Si apre lo stesso menu.
- Nel pannello **Proprietà**, sezione **Comandi**: **Rasafilo dopo** acceso è come scegliere **Rasafilo**.

### Automatico

Con **Automatico** il programma guarda lo spazio tra la fine dell'oggetto e l'inizio del successivo:

- se è più lungo di **Salto min.** dell'oggetto, taglia il filo. **Salto min.** è all'inizio uguale a **Rasafilo sui salti oltre**, nel pannello **Disegno**, sezione **Cucitura**: 10 mm;
- se è più corto, cuce di seguito. Ma se il tratto è più lungo di **Cucitura dritta fino a** (3 mm, nella stessa sezione) e resterebbe scoperto, perché niente cucito dopo ci passa sopra, taglia lo stesso. Questo controllo non si fa se hai cambiato a mano il **Salto min.** dell'oggetto.

**Rasafilo sui salti oltre** vale per i disegni non ottimizzati, e sotto la riga il programma lo scrive: «Vale per i disegni non ottimizzati: «Ottimizza disegno» taglia sempre oltre «Cucitura dritta fino a»». In un disegno passato da **Ottimizza disegno** il filo si taglia sempre oltre **Cucitura dritta fino a**, anche se dopo qualcosa ci passerebbe sopra ([8.7](08-07-optimise-design.it.md#i-passaggi-nascosti)).

Se nella sezione **Cucitura** metti **Salti senza rasafilo fino a** sopra 0, un collegamento tra due oggetti che verrebbe tagliato diventa un salto senza taglio, fino a quella misura.

### La linea dei collegamenti

Con **Collegamenti** acceso, la tela mostra una linea dalla fine di ogni oggetto all'inizio del successivo: rossa per il rasafilo, blu per il salto, verde per la cucitura. La linea è piena e più spessa se il collegamento l'hai scelto tu, tenue se l'ha scelto il programma. L'ultimo taglio del disegno è una piccola croce rossa. Il programma ricorda se **Collegamenti** è acceso.

Se scegli **Cucitura** e il tratto cucito resta scoperto, nella **Sequenza** compare un triangolo davanti al nome: «La cucitura verso l'oggetto successivo resta scoperta».

### Quando il collegamento non conta

- Tra due oggetti di **colori diversi** la macchina cambia filo: il collegamento scelto non conta.
- Con **Stop dopo** acceso la macchina taglia il filo e si ferma, qualunque collegamento sia scelto.
- Dopo l'ultimo oggetto del disegno non c'è collegamento: **Rasafilo dopo** e **Stop dopo** non fanno niente.

## Le fermature

Le **fermature** sono pochi punti piccoli all'inizio e alla fine di un oggetto, che fermano il filo.

- Nella **Sequenza**: le due icone della fermatura d'inizio e di fine. Verde accesa, rossa spenta; il clic cambia.
- Nel pannello **Proprietà**, sezione **Comandi**: **Fermature**, con **Entrambi**, **Inizio**, **Fine**, **Nessuno**.

Una fermatura riaccesa dalla **Sequenza** prende la forma scelta per tutto il disegno: pannello **Disegno**, sezione **Cucitura**, **Fermatura iniziale** e **Fermatura finale**. Se lì è spento **Fermatura iniziale / finale**, il programma non fa nessuna fermatura.

**Forza la fermatura** fa la fermatura anche quando l'oggetto dopo è cucito di seguito: «Ferma la fine e l'inizio successivo anche quando l'oggetto dopo segue senza rasafilo».

## Lo stop

**Stop dopo** (nella **Sequenza** e nella sezione **Comandi**) ferma la macchina dopo l'oggetto: «Pausa della macchina (applicazione, spugna per il rilievo, …)». Prima di fermarsi la macchina taglia il filo.

## Le opzioni della sezione Comandi

Nel pannello **Proprietà**, la sezione **Comandi** ([4.1](04-01-properties.it.md)) è chiusa all'inizio; è aperta se l'oggetto ha partenza o arrivo scelti a mano. **Punto di partenza** e **Punto di arrivo** ci sono solo con un oggetto selezionato.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Punto di partenza** | Dove l'oggetto comincia: le coordinate di **S**. **Ripristina** torna alla scelta del programma | «Il più vicino all'ultimo oggetto» | |
| **Punto di arrivo** | Dove l'oggetto finisce: le coordinate di **E**. **Ripristina** come sopra | «Automatico» | |
| **Rasafilo dopo** | Taglia il filo dopo l'oggetto | spento | |
| **Stop dopo** | Ferma la macchina dopo l'oggetto | spento | |
| **Fermature** | Dove fare le fermature | Entrambi | Entrambi, Inizio, Fine, Nessuno |
| **Forza la fermatura** | Fa le fermature anche quando l'oggetto dopo segue senza rasafilo | spento | |
| **Punto min.** | Toglie i punti più corti di questa misura | Quello del pannello **Disegno**, sezione **Cucitura** | da 0 a 20 mm |
| **Salto min.** | Gli spazi dopo l'oggetto fino a questa misura si cuciono di seguito, senza fermature né rasafilo | **Rasafilo sui salti oltre** (10 mm) | da 0 a 20 mm |

Finché **Punto min.** e **Salto min.** non sono cambiati, il valore è tenue. Dopo, il pulsante **Predefinito** torna al valore del disegno.

Con più oggetti selezionati, **Rasafilo dopo** e **Stop dopo** valgono per l'ultimo cucito tra loro.

## Tasti

| Azione | Come |
|---|---|
| Spostare la partenza o l'arrivo | Trascina **S** o **E** |
| Tornare alla scelta del programma | Doppio clic su **S** o **E** |
| Girare il verso di una linea o di un satin | Clic sulla freccia accanto all'oggetto |
| Cambiare un collegamento sulla tela | Con **Collegamenti** acceso, clic sulla linea |

## Esempio: due cerchi senza taglio

![Due cerchi: prima il rasafilo, dopo il salto](images/08-02-esempio-due-cerchi.it.png)

1. Disegna due cerchi pieni dello stesso colore, a circa 20 mm l'uno dall'altro ([3.3](03-03-shapes.it.md)).
2. Clicca **Partenza e arrivo** e **Collegamenti** nella barra del disegno. Tra i cerchi c'è una linea rossa tenue: il programma taglia, perché lo spazio è più lungo di 10 mm.
3. Seleziona il primo cerchio e trascina **E** sul bordo, dalla parte del secondo cerchio.
4. Seleziona il secondo cerchio e trascina **S** sul bordo, dalla parte del primo.
5. Prendi **Seleziona** e clicca la linea tra i due cerchi: scegli **Salto**. La linea diventa blu e piena.
6. Premi `2` per la vista punti e controlla i salti ([2.3](02-03-viewing.it.md#il-percorso-dellago)).

## Errori tipici

- **«Non vedo S ed E».** Seleziona un solo oggetto, con lo strumento **Seleziona**. Un oggetto bloccato non li mostra.
- **«Il segnalino non resta dove lo lascio».** S ed E stanno sempre sull'oggetto: fuori dalla forma vanno al bordo più vicino.
- **«Sposto E di un motivo e si sposta anche S».** Il motivo e la schiuma 3D partono da un capo e finiscono all'altro.
- **«Ho scelto Salto ma la macchina cambia filo».** I due oggetti hanno colori diversi: tra loro c'è il cambio colore.
- **«Ho scelto Cucitura e il filo si vede».** Il tratto cucito resta scoperto: la **Sequenza** lo segnala con un triangolo. Sposta **E** e **S** più vicini, o scegli **Salto**.
- **«Clicco la linea dei collegamenti e si seleziona l'oggetto».** **Collegamenti** deve essere acceso e lo strumento deve essere **Seleziona**; clicca proprio sulla linea.
