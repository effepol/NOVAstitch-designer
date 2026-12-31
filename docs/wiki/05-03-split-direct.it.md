# 5.3 Dividi e dirigi

Lo strumento **Dividi e dirigi** (`K`) trasforma una forma piena in colonne satin. Tu tracci le **linee di taglio** (verdi), dove la forma va divisa, e le **linee di direzione** (rosse), che danno l'angolo dei punti nel pezzo in cui stanno. Ogni pezzo diventa un satin a due binari. Il programma taglia solo dove hai tracciato tu.

Si apre col tasto `K`, col pulsante dopo **Satin a due binari** nella barra degli strumenti, oppure, su un gruppo già fatto, con un doppio clic su un suo pezzo o con **Modifica linee** nel pannello.

## Passo per passo, sulla «k»

![1 la forma piena, 2 i tagli verdi, 3 le direzioni rosse](images/05-03-serie-a.it.png)

**1. La forma piena.** Con **Seleziona** scegli la forma, qui una «k» disegnata con la **Penna** ([3.2](03-02-pen.it.md)), **Forme chiuse: Riempimento**, e premi `K`.

**2. I tagli, tasto sinistro.** Trascina attraverso la forma. Qui due: fra l'asta e il braccio, fra il braccio e la gamba. Le estremità si attaccano al contorno, o a un altro taglio, a T.

**3. Le direzioni, tasto destro.** Trascina dentro un pezzo: i punti di quel pezzo prendono l'angolo della linea. Una per pezzo.

![4 la «k» in vista punti; 5 come si cuce: i pezzi numerati nell'ordine, i passaggi nascosti tratteggiati, l'inizio S e la fine E](images/05-03-serie-b.it.png)

**4. Invio.** Mentre il programma divide, accanto alla forma c'è «Sto dividendo…» e puoi lavorare sul resto del disegno. Poi la forma diventa colonne satin.

**5. Come si cuce.** Prima il sottopunto di contorno, sotto le colonne; poi i pezzi, nell'ordine dei numeri da **1** a **7**: due pezzi si cuciono in due volte. I passaggi in punto dritto (tratteggio arancione) corrono lungo il centro di un pezzo cucito dopo, che li copre. La «k» si cuce con 1 rasafilo, quello finale, e 0,4 mm di filo in vista. Qui **S** ed **E** sono messi a mano, a metà della testa dell'asta e a metà del fondo della gamba: la cucitura comincia e finisce da sola su un angolo di quel lato. Un inizio o una fine messi su un angolo restano lì.

![6 un pezzo rosso col taglio proposto, giallo tratteggiato, e una linea di direzione grigia; 7 sistemati](images/05-03-serie-c.it.png)

**6. Gli errori.** Qui manca il taglio fra il braccio e la gamba, e una linea di direzione passa sopra il taglio dell'asta.

- Il pezzo **rosso** non è una colonna e non si cuce; finché c'è, `Invio` non fa niente. Clicca il «+» del taglio **giallo tratteggiato** che propone il programma. Se il pezzo resta rosso, compare un altro taglio proposto: clicca anche quello. Oppure traccia tu il taglio che manca.
- Una zona **viola** tratteggiata resta senza punti: nessuna colonna la copre. Dopo la divisione il programma lo dice: «Una parte della sagoma resta senza punti (segnata in viola): nessuna colonna la copre. Sposta o aggiungi una linea di divisione.»
- La linea **grigia** non conta: non sta tutta dentro un pezzo, o, se è un taglio, non attraversa la forma. Cliccala e premi `Canc`.

**7.** Sistemati.

## Tasti

| Azione | Come |
|---|---|
| Linea di taglio | Trascina col tasto sinistro |
| Linea di direzione | Trascina col tasto destro |
| Selezionare una linea | Clic sulla linea |
| Spostare un'estremità | Clic sulla linea, poi trascina il suo pallino col tasto della linea |
| Cancellare la linea selezionata | `Canc` |
| Togliere l'ultima linea | `Backspace` |
| Togliere tutte le linee (forma non ancora divisa) | `Esc` |
| Applicare | `Invio` |

Trascinare fa sempre una linea nuova, anche partendo da una linea non selezionata: così si fa un taglio a T da un altro taglio.

- **Dentro la sagoma.** L'estremità di una linea di direzione va sempre sul bordo: entro **2 mm** nel punto più vicino, più lontano dove la linea che tracci incontra il bordo. Quello che vedi mentre trascini è quello che resta. Una linea che esce dalla forma non si fa. Nei file delle versioni precedenti una linea che esce resta com'è finché non la sposti.
- **Sui tagli.** Un'estremità di una linea di direzione portata vicino a un taglio si ferma sul taglio, e quando sposti il taglio la linea lo segue.

## Quando un pezzo resta rosso

Prima di colorarlo, il programma prova a salvarlo da solo, usando come binari anche qualche lato fatto dai tagli. Un pezzo che non tocca nessun taglio resta rosso: per esempio una «t» con l'asta e la traversa in croce. Lì serve un tuo taglio. Un pezzo tondo o ovale, senza angoli vivi e senza tagli che lo tocchino, si divide da solo in due metà.

## Il triangolo in cima a un tronco

Dove due tagli si incontrano a punta sopra un tronco, il triangolo fra loro può diventare un pezzo a sé: il tronco si ferma dritto sotto, e il triangolo si cuce da lì fino alla punta. Succede dove senza quel pezzo resterebbe un buco, e dove tutti e due i tagli girano meno di 30 gradi dai fianchi del tronco, come in una T o in una Y piegata. Nella «k» non cambia niente. In un incrocio qualche striscia corta può restare con le file per il lungo: se la vuoi diversa, metti una linea di direzione.

## Il risultato

Al posto della forma c'è un gruppo con il sottopunto di contorno, i pezzi satin («… 1», «… 2»…) e i collegamenti in punto dritto («… – collegamento 1»…). Dentro il gruppo il filo non si taglia. Fra parti staccate il filo salta senza tagliare fino a **Cucitura dritta fino a**; più lontano si taglia. Le impostazioni del satin si cambiano come per ogni satin ([4.4](04-04-satin.it.md)) e valgono per tutto il gruppo.

## L'ordine di cucitura

Il programma cuce a rami e cerca di far passare ogni collegamento sotto un satin cucito dopo.

### Il percorso migliore

Poi, senza fermare il lavoro, il programma cerca un percorso migliore con le regole di **Ottimizza disegno** ([8.7](08-07-optimise-design.it.md)), e lo tiene solo se non è peggio in niente ed è meglio in almeno una cosa. Se lo tiene, i collegamenti diventano passaggi («… · passaggio») e un pezzo può cucirsi in due volte. Il gruppo e il suo percorso sono un solo passo di `Ctrl+Z`.

## Modificare il gruppo

Selezionalo e premi `K`: tornano le linee, l'**inizio** (cerchio verde) e la **fine** (quadrato viola).

- Sposta, aggiungi o togli una linea: il gruppo si rifà da solo, senza `Invio`. Ogni modifica è un passo di `Ctrl+Z`.
- Trascina l'inizio o la fine: cambiano l'ordine dei pezzi, il verso e i collegamenti. Se non li metti tu, li sceglie il programma, vicino all'oggetto cucito prima e a quello cucito dopo.
- Se un collegamento resta scoperto, il programma lo dice e propone un taglio a T giallo tratteggiato: clicca il «+», o sposta l'inizio o la fine.
- Se cambi a mano la forma di un pezzo o di un collegamento, il gruppo diventa di satin normali. `Ctrl+Z` lo rimette.
- Se salvi mentre il programma divide, nel file la forma resta intera: aspetta e salva di nuovo.

## Solo le linee di direzione: lo strumento Direzioni

Lo strumento **Direzioni** (`D`), su un gruppo «Dividi e dirigi», lavora solo sulle linee di direzione: i tagli restano fermi. Serve a correggere l'angolo dei punti senza rischiare di spostare un taglio. Su un satin semplice mette le guide di direzione della colonna ([4.8](04-08-direction.it.md)).

## Il pannello Dividi e dirigi

Si apre da **Visualizza ▸ Dividi e dirigi**. Dice quanti pezzi e collegamenti ha il gruppo.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Sormonto (mm)** | Quanto un pezzo entra nell'altro dove si toccano | La sovrapposizione del tessuto ([1.3](01-03-new-design.it.md#il-tessuto)); 0,2 mm senza tessuto | da 0 a 5 mm |

- **Modifica linee**: sceglie lo strumento **Dividi e dirigi** sul gruppo.
- **Scollega**: toglie le linee; i satin restano, ma non si rifanno più.

## Errori tipici

- **«Trascino un'estremità e nasce una linea nuova».** Prima clicca la linea, poi trascina il pallino col suo tasto.
- **«I punti di un pezzo vanno storti».** Il pezzo non ha una linea di direzione: tracciane una col tasto destro.
