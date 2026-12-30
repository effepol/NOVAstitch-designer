# 5.3 Dividi e dirigi

Lo strumento **Dividi e dirigi** (`K`) trasforma una forma piena in colonne satin. Tu tracci le **linee di taglio** (verdi), dove la forma va divisa, e le **linee di direzione** (rosse), che danno l'angolo dei punti nel pezzo in cui stanno. Ogni pezzo diventa un satin a due binari. Il programma non sceglie dove tagliare: taglia dove hai tracciato tu.

Serve per le lettere, i loghi e le forme che vanno cucite a colonne satin e non con un riempimento.

## Aprire lo strumento

- Tasto `K`;
- il pulsante nella barra degli strumenti, dopo **Satin a due binari**. Il suo suggerimento dice: «Dividi e dirigi: trascina col tasto sinistro le linee di taglio (verdi), col destro le linee di direzione (rosse); per spostare una fine: clic sulla linea, poi trascina il pallino; Canc la cancella; Invio applica, Esc annulla (K)»;
- su un gruppo già fatto: doppio clic su un suo pezzo, oppure **Modifica linee** nel pannello **Dividi e dirigi** (vedi sotto).

## Passo per passo, sulla «k»

![1 la forma piena, 2 i tagli verdi, 3 le direzioni rosse](images/05-03-serie-a.it.png)

**1. La forma piena.** Con **Seleziona** scegli la forma da dividere, qui una «k» disegnata con la **Penna** ([3.2](03-02-pen.it.md)), **Forme chiuse: Riempimento**. Premi `K`: in basso sulla tela il programma scrive «Dividi e dirigi · sinistro: taglio, destro: direzione · spostare una fine: clic sulla linea, poi il pallino · Invio applica».

**2. I tagli, tasto sinistro.** Trascina col tasto sinistro attraverso la forma: nasce una linea di taglio, verde. Qui due: fra l'asta e il braccio, fra il braccio e la gamba. Le estremità si attaccano al contorno; un'estremità può anche fermarsi su un altro taglio, a T.

**3. Le direzioni, tasto destro.** Trascina col tasto destro dentro un pezzo: nasce una linea di direzione, rossa, e i punti di quel pezzo prendono il suo angolo. Una per pezzo.

Per spostare un'estremità di una linea, prima clicca la linea, poi trascina il suo pallino col tasto della linea: il sinistro per un taglio, il destro per una linea di direzione. Trascinare fa sempre una linea nuova, anche partendo dall'estremità di una linea che non è selezionata.

![4 la «k» in vista punti; 5 come si cuce: i pezzi numerati nell'ordine, i passaggi nascosti tratteggiati, l'inizio S e la fine E](images/05-03-serie-b.it.png)

**4. Invio.** Accanto alla forma compare «Sto dividendo…» e le linee restano ferme; intanto puoi lavorare sul resto del disegno. Quando il calcolo finisce, la forma è sostituita dalle colonne satin, qui in vista punti (`2`).

**5. Come si cuce.** Qui l'inizio è stato messo in cima all'asta e la fine in fondo alla gamba ([Modificare il gruppo](#modificare-il-gruppo)).

- **S** è l'inizio, **E** la fine: la cucitura del gruppo comincia e finisce esattamente lì.
- Prima di tutto il sottopunto di contorno, tutto intorno alla forma, sotto le colonne.
- **1–5**: i pezzi satin, nell'ordine in cui si cuciono.
- **Tratteggio arancione**: i passaggi in punto dritto, lungo il centro del pezzo che si cuce dopo e che li copre. La freccia dà il verso.

![6 un pezzo rosso col taglio proposto, giallo tratteggiato, e una linea di direzione grigia; 7 sistemati](images/05-03-serie-c.it.png)

**6. Gli errori.** Qui manca il taglio fra il braccio e la gamba, e c'è una linea di direzione di troppo, che passa sopra il taglio dell'asta.

- Il pezzo **rosso** non è una colonna e non si cuce; finché c'è, `Invio` non fa niente. Il taglio **giallo tratteggiato** è quello che propone il programma: clicca il suo «+». Se il pezzo resta rosso, compare un altro taglio proposto: clicca anche quello. Oppure traccia tu il taglio che manca.
- La linea **grigia** non conta: non sta tutta dentro un pezzo. Cliccala e premi `Canc`.
- **7**: sistemati, la linea grigia cancellata e il taglio fra il braccio e la gamba tracciato.

È grigio anche un taglio che non attraversa la forma. Quando applichi, e a ogni modifica del gruppo, il programma dice quante linee di direzione grigie non contano, per esempio «2 linee di direzione grigie non contano: escono dal pezzo.» («1 linea di direzione grigia non conta: esce dal pezzo.» se è una), e quelle linee lampeggiano in bianco sulla tela per un paio di secondi. I messaggi in basso sulla tela stanno sopra la scritta dello strumento.

Se trascini ma le due estremità finiscono quasi nello stesso punto, la linea non si fa. In basso sulla tela compare «Taglio troppo corto: non è fatto» o «Direzione troppo corta: non è fatta», fino al clic successivo.

### Selezionare e cancellare una linea

Un semplice clic su una linea, senza trascinare, la **seleziona**: sotto la linea compare una riga bianca e le sue estremità diventano bianche e più grandi. Il clic non mette nessuna linea nuova.

- `Canc` cancella la linea selezionata. Se la forma è già un gruppo (vedi [Modificare il gruppo](#modificare-il-gruppo)), il gruppo si rifà e un solo `Ctrl+Z` rimette la linea.
- `Backspace` toglie l'ultima linea tracciata, come prima, anche se non è selezionata.
- `Esc`, su un gruppo, toglie la selezione dalla linea.

Trascinare partendo da una linea, invece, ne traccia una nuova da lì: così si fa un taglio a T da un altro taglio. Si sposta solo l'estremità della linea selezionata, trascinata col suo tasto.

### Le linee di direzione sui tagli

Quando sposti un'estremità di una linea di direzione vicino a un taglio, l'estremità si ferma sul taglio, come su un pezzo di contorno. Quando poi sposti quel taglio, le linee di direzione che finiscono su di lui lo seguono e restano attaccate, come i tagli a T. Così un pezzo non resta con una direzione che sconfina nel pezzo accanto.

### Le linee di direzione restano dentro la sagoma

Una linea di direzione va da un bordo all'altro della sagoma: i suoi vertici stanno sul contorno, o su un taglio. Quando tracci una linea di direzione o ne trascini un'estremità, un'estremità che cade entro **2 mm** dal bordo più vicino (il contorno, il bordo di un buco o un taglio) va sul bordo da sola. Più lontano, la linea non si crea: «Punto a più di 2 mm dal bordo: la linea di direzione non è fatta»; se stavi trascinando un'estremità, torna dov'era: «Punto a più di 2 mm dal bordo: il capo torna dov'era».

Nei file fatti con le versioni precedenti una linea di direzione può uscire dalla sagoma: resta com'è, e il gruppo si cuce come prima, finché non la sposti.

### Tasti

| Azione | Come |
|---|---|
| Linea di taglio | Trascina col tasto sinistro |
| Linea di direzione | Trascina col tasto destro |
| Spostare un'estremità | Clic sulla linea, poi trascina il suo pallino: col tasto sinistro un taglio, col destro una linea di direzione |
| Selezionare una linea | Clic sulla linea |
| Cancellare la linea selezionata | `Canc` |
| Togliere l'ultima linea | `Backspace` |
| Togliere tutte le linee (forma non ancora divisa) | `Esc` |
| Applicare | `Invio` |

### Quando qualcosa non va

- **Un pezzo in rosso** ([passo 6](#passo-per-passo-sulla-k)). «Un pezzo non è una colonna (più di due testate, binari che non si guardano, o un buco): è in rosso e non viene cucito. Il taglio giallo tratteggiato lo risolve: clicca il «+» per aggiungerlo.» Se il programma non trova un taglio, lo dice: «… e non trovo un taglio che lo risolva. Controlla le linee di direzione su quel pezzo e quante testate ha: una colonna ne ha due. Poi aggiungi tu un taglio.» Finché c'è un pezzo rosso, `Invio` non fa niente. Prima di colorare un pezzo di rosso il programma prova a salvarlo da solo (vedi [Quando un pezzo diventa rosso](#quando-un-pezzo-diventa-rosso)).
- **Un pezzo senza linea di direzione.** Il programma lo fa lo stesso e avvisa: «Una o più parti non hanno una linea di direzione: i punti seguono la forma, di traverso alla linea di mezzo. Controlla che vada bene.»
- **Una forma che non si può dividere.** «Questa forma non si può trasformare in satin.»

## Quando un pezzo diventa rosso

Un pezzo diventa una colonna satin quando ha due **binari**, i due bordi lungo i quali corrono i punti, e due **testate**, i due capi dove la colonna comincia e finisce. Di solito il programma usa come testate i lati del pezzo fatti dai tagli, e come binari i lati fatti dal contorno della forma. Quanto un taglio deve essere di traverso al bordo per fare da testata lo decide una regola sugli angoli (30°), che resta la stessa.

Se con questa regola un pezzo non è una colonna, il programma prova una **regola allargata**: usa come binari alcuni lati fatti dai tagli, che altrimenti sarebbero testate.

- Comincia dai lati più dritti e ne cambia il meno possibile.
- Fra due possibilità sceglie i binari che si guardano di più.
- Salva il pezzo solo se ne viene una vera colonna: i punti restano dentro il pezzo e non si aprono a ventaglio da un punto solo. Altrimenti il pezzo resta rosso.
- Con le stesse linee il risultato è sempre lo stesso.
- Un pezzo che non tocca nessun taglio non viene toccato: per esempio una «t» senza tagli, con l'asta e la traversa in croce, resta rossa. Lì serve un tuo taglio.

**Tondi e ovali.** Un pezzo tondo o ovale, senza angoli vivi e senza tagli che lo tocchino, si divide in due metà con una linea che passa dal centro: le due metà sono i binari. Se c'è una linea di direzione, comanda lei. Senza linea, un tondo ha le file orizzontali; un ovale le ha di traverso alla sua lunghezza, comunque sia girato.

## Il risultato

Al posto della forma ci sono, in un gruppo:

- un contorno in punto dritto attorno alla forma, cucito per primo, sotto le colonne («… – sottopunto di contorno» nei livelli);
- i pezzi, satin a due binari, chiamati come la forma con un numero («… 1», «… 2»…);
- i collegamenti in punto dritto tra un pezzo e l'altro («… – collegamento 1»…), nascosti sotto le colonne.

Dentro il gruppo gli oggetti sono cuciti uno dopo l'altro senza tagliare il filo. Se la forma ha parti staccate, il filo salta dall'una all'altra senza tagliare fino a **Cucitura dritta fino a**; più lontano, il filo si taglia. Dove due pezzi si toccano, uno entra un poco nell'altro: è il **Sormonto** del gruppo (vedi sotto). Le impostazioni del satin sono quelle iniziali dei satin; si cambiano come per ogni satin ([4.4](04-04-satin.it.md)) e valgono per tutto il gruppo.

## L'ordine di cucitura

Il gruppo si cuce a rami, partendo dall'inizio. Ogni ramo non ancora cucito si raggiunge con un punto dritto lungo il centro del ramo; poi il satin del ramo si cuce tornando indietro e lo copre. Così un collegamento passa sempre sotto un satin cucito dopo, mai sopra un satin già cucito.

La «k» del passo 5 si cuce così ([vedi sopra](#passo-per-passo-sulla-k)).

Dove un collegamento passerebbe comunque sopra un satin già cucito, il programma divide da solo la colonna in quel punto: non devi fare niente.

La cucitura del gruppo comincia esattamente sull'inizio e finisce esattamente sulla fine che hai messo. Se la fine è a metà di un pezzo, il programma taglia il pezzo lì, con un taglio che non vedi tra le linee del gruppo, e lo cuce con la stessa regola dei rami: il satin fino al taglio, un punto dritto nascosto lungo il centro della parte che resta, poi il satin di quella parte, che risale, lo copre e finisce sulla fine.

### Il percorso migliore

L'ordine a rami è il punto di partenza. Ogni volta che il gruppo si fa o si rifà (con `Invio`, spostando una linea, l'inizio o la fine, cambiando il **Sormonto** o gli angoli), il programma mostra subito il gruppo con l'ordine a rami. Poi, senza fermare il lavoro, cerca dentro il gruppo un percorso migliore, con le stesse regole di **Ottimizza disegno** ([8.7](08-07-optimise-design.it.md)):

- una colonna si può cucire in due tratti al massimo, entrando e uscendo anche a metà;
- un tratto di filo in vista si cuce solo fino a **Cucitura dritta fino a**; oltre, il filo si taglia, anche nell'ordine a rami;
- sopra il cucito il filo passa al massimo per **Pezzi sopra il cucito ammessi fino a** (1 mm), come in tutto il disegno;
- mai più rasafili né più salti dell'ordine a rami;
- il percorso comincia sull'inizio e finisce sulla fine che hai messo.

Il percorso nuovo prende il posto di quello a rami **solo se non è peggio in niente ed è meglio in almeno una voce**: filo in vista, filo sopra il cucito, rasafili, salti. Altrimenti resta l'ordine a rami. Le forme, i tagli, le linee, gli stili degli angoli e i contorni non cambiano: cambiano solo l'ordine, il verso dei pezzi e i collegamenti.

Di solito il percorso migliore arriva entro 1 secondo; su un gruppo grande, con più di 10 colonne (un tribale), entro 8 secondi. Se ci mette di più, resta l'ordine a rami. Se nel frattempo cambi di nuovo il gruppo, il programma ricomincia dal gruppo nuovo.

Il gruppo e il suo percorso migliore sono **un solo passo** di `Ctrl+Z`.

## Modificare il gruppo

Il gruppo resta modificabile. Selezionalo e premi `K` (oppure doppio clic su un pezzo, oppure **Modifica linee**): le sue linee tornano sulla tela, con l'**inizio** (cerchio verde) e la **fine** (quadrato viola). La scritta in basso dice: «Dividi e dirigi · un capo: clic sulla linea, poi trascina il pallino · trascina inizio (○) e fine (□) · Canc cancella · Backspace toglie l'ultima». Anche qui, per spostare l'estremità di una linea, prima la clicchi. L'inizio e la fine si trascinano subito, senza scatti: i punti si rifanno quando lasci il tasto.

- Sposta, aggiungi o togli una linea: il gruppo si rifà da solo, senza `Invio`. Le linee nuove restano disegnate e accanto al gruppo compare «Rifaccio il gruppo…»: il gruppo resta com'era finché il calcolo finisce. Intanto `Canc` e `Backspace` non tolgono linee: il programma dice «Sto ancora rifacendo questo gruppo: aspetta che finisca.». Ogni modifica è un passo di `Ctrl+Z`. Per togliere una linea qualsiasi, cliccala e premi `Canc`; `Backspace` toglie l'ultima.
- Trascina l'inizio o la fine in un altro punto della forma: cambiano l'ordine dei pezzi, il verso e i collegamenti. Se non li sposti tu, li sceglie il programma: l'inizio vicino all'oggetto cucito prima, la fine vicino a quello cucito dopo; e li aggiorna quando quegli oggetti cambiano.
- Se un collegamento resta scoperto anche così, il programma avvisa: «Con questo inizio e questa fine un collegamento resta scoperto (cucito sopra un satin già fatto). Il taglio a T giallo tratteggiato lo risolve: clicca il «+» per aggiungerlo, oppure sposta l'inizio o la fine.» Se non c'è un taglio a T che lo risolva, il messaggio lo dice e chiede di spostare l'inizio o la fine, o di controllare le linee di direzione vicino al collegamento.

Il gruppo resta un oggetto solo: selezionato, la barra in alto e la riga in basso contano 1 oggetto. Ha una riga nella **Sequenza** ([8.1](08-01-sequence.it.md)), un inizio e una fine, anche quando sposti l'inizio e la fine o cambi lo stile degli angoli ([5.4](05-04-corners.it.md)). Se sposti o ruoti tutto il gruppo insieme, resta intero e l'inizio e la fine lo seguono.

Il colore che dai al gruppo resta quando sposti l'inizio e la fine, cambi lo stile degli angoli, il **Sormonto** o le linee. Se i pezzi hanno colori diversi, quando il gruppo si rifà prende il colore della maggior parte dei pezzi; in parità, quello del primo pezzo cucito.

Se cambi a mano le impostazioni di un solo pezzo, alla prossima modifica delle linee tornerà come gli altri. Se cancelli o cambi a mano la forma di un pezzo o di un collegamento, il gruppo diventa di satin normali: «Un pezzo del gruppo «Dividi e dirigi» è stato cambiato a mano: il gruppo ora è fatto di satin normali.» Un `Ctrl+Z` rimette il pezzo e il gruppo.

## Solo le linee di direzione: lo strumento Direzioni

Accanto a **Dividi e dirigi** c'è lo strumento **Direzioni** (`D`). Su un gruppo «Dividi e dirigi» lavora solo sulle linee di direzione: i tagli restano visibili ma non si possono spostare, selezionare né cancellare, e non hanno i pallini alle estremità. Serve per correggere l'angolo dei punti senza rischiare di spostare un taglio.

- Trascina, col tasto sinistro o col destro, dentro un pezzo: nasce una linea di direzione.
- Per spostare un'estremità di una linea di direzione, prima clicca la linea, poi trascina il suo pallino; si ferma sul contorno o su un taglio, come in **Dividi e dirigi**. Trascinare da una linea non selezionata ne fa una nuova.
- Clic su una linea di direzione per selezionarla, `Canc` per cancellarla, `Backspace` per togliere l'ultima linea di direzione.

La scritta in basso dice: «Direzioni · trascina una direzione · per spostare una fine: clic sulla linea, poi trascina il pallino · Canc la cancella». Il gruppo si rifà a ogni modifica, come con **Dividi e dirigi**.

Su un satin semplice **Direzioni** mette le guide di direzione della colonna ([4.8](04-08-direction.it.md)). Su un riempimento, o su una forma piena non ancora divisa, non fa niente: dice solo «Le guide di direzione sono per le colonne satin».

## I colori delle linee

| Colore | Cosa è |
|---|---|
| Verde | Linea di taglio |
| Rosso | Linea di direzione |
| Giallo | Estremità di una linea, da trascinare |
| Riga bianca sotto la linea, estremità bianche e più grandi | Linea selezionata |
| Grigio | Linea che non conta: taglio che non attraversa la forma, direzione fuori da un pezzo |
| Giallo tratteggiato, più spesso, con un «+» in mezzo, che lampeggia piano | Taglio proposto dal programma: clicca il «+» per aggiungerlo. Si vede e si clicca con **Dividi e dirigi** e con **Direzioni** |
| Pezzo colorato di rosso | Pezzo che non è una colonna e non viene cucito |
| Cerchio verde, quadrato viola | Inizio e fine di un gruppo |

## Il pannello Dividi e dirigi

Apri **Visualizza ▸ Dividi e dirigi**: il pannello si aggiunge alle schede del pannello di sinistra. Con un gruppo selezionato dice quanti pezzi e collegamenti ha («Gruppo «Dividi e dirigi»: 3 pezzi, 2 collegamenti.»), ricorda come si modificano le linee («… (Canc la linea selezionata, Backspace l'ultima); con «Direzioni» solo le linee di direzione. Il cerchio verde è l'inizio, il quadrato viola la fine…») e avvisa se un pezzo è stato cambiato a mano.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Sormonto (mm)** | Quanto un pezzo entra nell'altro dove si toccano: tutto il valore nel pezzo lungo il cui fianco corre il taglio, metà per parte tra due testate | La sovrapposizione del tessuto, per telai piani o per cappelli ([1.3](01-03-new-design.it.md#il-tessuto)); 0,2 mm senza tessuto | da 0 a 5 mm |

- **Modifica linee**: sceglie lo strumento **Dividi e dirigi** sul gruppo.
- **Scollega**: toglie le linee; i satin e i collegamenti restano come sono, ma non si rifanno più.

## Errori tipici

- **«La linea di direzione non si crea, o torna indietro».** Esce dalla sagoma: tracciala da un bordo all'altro, dentro la forma ([vedi sopra](#le-linee-di-direzione-restano-dentro-la-sagoma)).
- **«Clicco e il programma dice di selezionare una forma».** «Seleziona prima una forma piena da dividere.» Lo strumento lavora su una forma piena selezionata, non su un satin.
- **«La linea è grigia».** Non conta: il taglio deve attraversare la forma, la direzione deve stare dentro un pezzo.
- **«Premo Invio e non succede niente».** C'è un pezzo rosso: clicca il «+» del taglio giallo tratteggiato, o aggiungi un taglio tuo.
- **«Sto ancora dividendo questa forma: aspetta che finisca.»** Hai premuto `Invio` mentre il programma la stava ancora dividendo.
- **«La forma è cambiata mentre la dividevo: non ho applicato niente.»** Hai modificato la forma durante il calcolo. Le linee tornano: premi di nuovo `Invio`.
- **«Il gruppo è cambiato mentre lo rifacevo: non ho applicato niente.»** Hai cambiato il gruppo mentre il programma lo rifaceva. Le sue linee tornano com'erano.
- **«Dividi e dirigi» non è riuscito.** Il messaggio dice perché; la forma resta com'era e le linee tornano.
- **«Dividi e dirigi» non ha ancora finito su «…»: nel file la forma è intera, non divisa.** Hai salvato o esportato durante il calcolo: aspetta che finisca e salva di nuovo. Nel programma installato sul computer, se lo chiudi in quel momento, chiede: «Chiudere comunque? Nel file resta quello che c'è adesso.»
- **«Trascino un'estremità e nasce una linea nuova».** La linea non è selezionata, o hai usato l'altro tasto: clicca la linea, poi trascina il pallino col suo tasto (sinistro per un taglio, destro per una direzione).
- **«I punti di un pezzo vanno storti».** Il pezzo non ha una linea di direzione: tracciane una col tasto destro.
- **«Con Direzioni non riesco a spostare un taglio».** È voluto: **Direzioni** lascia fermi i tagli. Per i tagli usa **Dividi e dirigi** (`K`).
- **«Ho cancellato la linea sbagliata».** Su un gruppo, `Ctrl+Z` la rimette.
- **«Il gruppo non si rifà più».** Hai cambiato a mano un pezzo, o hai premuto **Scollega**: ora sono satin normali.
