# 8.9 Dopo Ottimizza: Sequenza, De-ottimizza, tessuto

Un disegno ottimizzato si cuce così com'è. Questa pagina spiega cosa cambia nel programma dopo **Ottimizza disegno** ([8.7](08-07-optimise-design.it.md)) e come si torna indietro.

## La Sequenza dopo Ottimizza

**Ottimizza disegno** può cucire una colonna in più tratti e aggiungere passaggi e satin radi. Il pannello **Sequenza** ([8.1](08-01-sequence.it.md)) non mostra questi pezzi uno per uno:

- c'è **una riga per ogni oggetto** del disegno, con il suo nome, al posto del suo primo tratto cucito;
- se l'oggetto è cucito in più tratti, la riga ha un piccolo segno: al passaggio del mouse dice «Diviso da Ottimizza in 3 tratti»;
- un clic sulla riga seleziona **tutti i pezzi** dell'oggetto: i tratti, i passaggi e i satin radi.

Il disegno non cambia: cambia solo quello che mostra la Sequenza.

![Un disegno ottimizzato: De-ottimizza, la Sequenza, il messaggio](images/08-07-dopo.it.png)

1. **De-ottimizza** nella barra del disegno, in un altro colore.
2. Nella **Sequenza**, una riga per oggetto.
3. Il messaggio prima → dopo, voce per voce; sotto, «Ottimizzato in m:ss».

**Perché il filo in vista sale.** Nell'esempio il messaggio dice «Rasafili da 10 a 2 · filo in vista da 0,0 a 15,1 mm». Ottimizza accetta tratti corti in vista, sotto **Cucitura dritta fino a** (3 mm, se non l'hai cambiata), per togliere otto rasafili: un salto più corto si cuce dritto, uno più lungo si taglia. Qui il filo in vista è in 8 tratti; il più lungo, da bordo a bordo, è di 2,2 mm.

## Un disegno ottimizzato è bloccato

Quello che ha fatto **Ottimizza disegno** resta com'è. Se provi a spostare, cambiare o cancellare un pezzo ottimizzato, o a cambiarne l'ordine (trascinando una riga, con **Oggetto ▸ Ordine di cucitura** o **Raggruppa**), il programma non lo fa e apre la finestra **Disegno ottimizzato**: «È bloccato. Per spostarlo, cambiarlo, cancellarlo o cambiare l'ordine, De-ottimizza prima. Puoi sempre selezionare, guardare, mostrare e nascondere, salvare, esportare, annullare e aggiungere oggetti nuovi.» I pulsanti sono **De-ottimizza** e **Chiudi**.

Non si cambiano nemmeno il tessuto, le righe della sezione **Cucitura** (per esempio **Cucitura dritta fino a**, i rasafili, le fermature) e le opzioni del disegno (titolo del filo, imbastitura, knockdown). Si cambiano il nome, il telaio, le guide, le immagini, la velocità e i tempi, l'origine e le righe dell'**Ottimizzatore del percorso**, che contano alla prossima Ottimizza ([8.8](08-08-optimise-settings.it.md#su-un-disegno-ottimizzato)).

Un oggetto aggiunto dopo l'ottimizzazione si può spostare, ma non fra due oggetti di cui Ottimizza ha scelto l'ordine.

![La finestra Disegno ottimizzato: De-ottimizza prima](images/08-07-ordine-bloccato.it.png)

## De-ottimizza

Su un disegno ottimizzato il pulsante **Ottimizza** della barra del disegno diventa **De-ottimizza**, di un altro colore: «Il disegno è ottimizzato: torna al disegno di prima dell'ottimizzazione».

1. Clicca **De-ottimizza**.
2. Il programma chiede conferma: «Il disegno torna com'era prima dell'ottimizzazione. Si può tornare indietro con Annulla.» Se hai cambiato il disegno dopo l'ottimizzazione, lo dice: «Si torna al disegno di prima dell'ottimizzazione: le modifiche fatte dopo si perdono (Annulla le riporta).» Contano solo le modifiche fatte da te: quello che ha fatto **Ottimizza disegno**, dal pulsante o dall'Assistito, non conta come una modifica.
3. Clicca **De-ottimizza** per confermare, oppure **Annulla**.

Alla fine il programma scrive «De-ottimizza: è tornato il disegno di prima.» Tornano anche i pezzi dei gruppi «Dividi e dirigi», e l'inizio e la fine messi a mano. Tutto è un solo passo di `Ctrl+Z`, che riporta anche le modifiche fatte dopo.

Un disegno ottimizzato con una versione vecchia del programma può non avere il disegno di prima. Allora **De-ottimizza** ricompone le colonne e toglie i passaggi: «De-ottimizza: colonne ricomposte e passaggi tolti; l'ordine e le fermature di prima non c'erano più.»

## Tessuto cambiato

Il programma ricorda nel file il tessuto con cui il disegno è stato ottimizzato.

Su un disegno ottimizzato il tessuto non si cambia: prima **De-ottimizza**. Quando apri un file ottimizzato il cui tessuto non è più quello, compare l'avviso **Tessuto cambiato**: «Il tessuto è cambiato dopo l'ottimizzazione: conviene ottimizzare di nuovo.»

- **Ottimizza di nuovo**: fa **De-ottimizza**, poi **Ottimizza disegno**, ognuno con la sua conferma.
- **Chiudi** (anche `Esc`): chiude l'avviso. Il ricamo non cambia.

Un file ottimizzato con una versione che non ricordava il tessuto non dà l'avviso.

![L'avviso Tessuto cambiato](images/08-07-tessuto.it.png)

## Esempio: cambiare un disegno ottimizzato

![Prima e dopo De-ottimizza, una modifica e Ottimizza](images/08-09-esempio-cambiare.it.png)

1. Clicca **De-ottimizza** nella barra del disegno e conferma.
2. Fai le modifiche: sposta, aggiungi, cambia i punti.
3. Clicca **Ottimizza** e conferma: il programma ottimizza di nuovo tutto il disegno.

## Errori tipici

- **«Non riesco a spostare una riga nella Sequenza», «non riesco a cambiare il tessuto».** Il disegno è ottimizzato: prima **De-ottimizza**.
- **«Ho de-ottimizzato e ho perso le modifiche».** `Ctrl+Z` le riporta.
- **«È comparso Tessuto cambiato appena ho aperto il file».** Il file è stato ottimizzato per un altro tessuto: **Ottimizza di nuovo**, oppure **Chiudi** se va bene così.
