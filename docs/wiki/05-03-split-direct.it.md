# 5.3 Dividi e dirigi

Lo strumento **Dividi e dirigi** (`K`) trasforma una forma piena in colonne satin. Tu tracci le **linee di taglio** (marroni), dove la forma va divisa, e le **linee di direzione** (rosse), che danno l'angolo dei punti nel pezzo in cui stanno. Ogni pezzo diventa un satin a due binari. Il programma non sceglie dove tagliare: taglia dove hai tracciato tu.

Serve per le lettere, i loghi e le forme che vanno cucite a colonne satin e non con un riempimento.

## Aprire lo strumento

- Tasto `K`;
- il pulsante nella barra degli strumenti, dopo **Satin a due binari**. Il suo suggerimento dice: «Dividi e dirigi: trascina col tasto sinistro le linee di taglio (marroni), col destro le linee di direzione (rosse); Invio applica, Esc annulla (K)»;
- su un gruppo già fatto: doppio clic su un suo pezzo, oppure **Modifica linee** nel pannello **Dividi e dirigi** (vedi sotto).

## Passo per passo

1. Con **Seleziona** scegli la forma piena da dividere.
2. Premi `K`. In basso sulla tela il programma scrive: «Dividi e dirigi · trascina col sinistro un taglio, col destro una direzione · Invio applica».
3. **Trascina col tasto sinistro** attraverso la forma: nasce una linea di taglio, marrone. Le sue estremità si attaccano al contorno della forma; un'estremità può anche fermarsi su un altro taglio, a T.
4. **Trascina col tasto destro** dentro un pezzo: nasce una linea di direzione, rossa. I punti di quel pezzo prendono il suo angolo.
5. Per spostare una linea, trascina una sua estremità: scorre lungo il contorno.
6. Premi `Invio`: la forma è sostituita dalle colonne satin.

Una linea grigia non conta: è un taglio che non attraversa la forma, o una direzione fuori da un pezzo. Un semplice clic, senza trascinare, non mette nessuna linea.

### Tasti

| Azione | Come |
|---|---|
| Linea di taglio | Trascina col tasto sinistro |
| Linea di direzione | Trascina col tasto destro |
| Spostare una linea | Trascina una sua estremità |
| Togliere l'ultima linea | `Backspace` |
| Togliere tutte le linee | `Esc` |
| Applicare | `Invio` |

### Quando qualcosa non va

- **Un pezzo in rosso.** «Un pezzo non è una colonna (più di due testate, binari che non si guardano, o un buco): è in rosso e non viene cucito. Il taglio grigio tratteggiato lo risolve: cliccalo per aggiungerlo.» Finché c'è un pezzo rosso, `Invio` non fa niente.
- **Un pezzo senza linea di direzione.** Il programma lo fa lo stesso e avvisa: «Una o più parti non hanno una linea di direzione: i punti seguono la forma, di traverso alla linea di mezzo. Controlla che vada bene.»
- **Una forma che non si può dividere.** «Questa forma non si può trasformare in satin.»

## Il risultato

Al posto della forma ci sono, in un gruppo:

- un contorno in punto dritto attorno alla forma, cucito per primo, sotto le colonne («… – sottopunto di contorno» nei livelli);
- i pezzi, satin a due binari, chiamati come la forma con un numero («… 1», «… 2»…);
- i collegamenti in punto dritto tra un pezzo e l'altro («… – collegamento 1»…), nascosti sotto le colonne.

Dentro il gruppo gli oggetti sono cuciti uno dopo l'altro senza tagliare il filo: non ci sono salti né rasafili. Dove due pezzi si toccano, uno entra un poco nell'altro: è il **Sormonto** del gruppo (vedi sotto). Le impostazioni del satin sono quelle iniziali dei satin; si cambiano come per ogni satin ([4.4](04-04-satin.it.md)) e valgono per tutto il gruppo.

## L'ordine di cucitura

Il gruppo si cuce a rami, partendo dall'inizio. Ogni ramo non ancora cucito si raggiunge con un punto dritto lungo il centro del ramo; poi il satin del ramo si cuce tornando indietro e lo copre. Così un collegamento passa sempre sotto un satin cucito dopo, mai sopra un satin già cucito.

Per esempio una «k» con l'inizio in cima all'asta e la fine in fondo alla gamba: la parte alta dell'asta, fino a dove si attacca il braccio; un punto dritto giù per il centro della parte bassa dell'asta, che poi si cuce risalendo; il pezzo che unisce l'asta al braccio; un punto dritto su per il centro del braccio, che poi si cuce ridiscendendo; infine la gamba, fino alla fine.

Dove un collegamento passerebbe comunque sopra un satin già cucito, il programma divide da solo la colonna in quel punto: non devi fare niente.

La cucitura del gruppo comincia esattamente sull'inizio e finisce esattamente sulla fine che hai messo. Se la fine è a metà di un pezzo, il programma taglia il pezzo lì, con un taglio che non vedi tra le linee del gruppo, e lo cuce con la stessa regola dei rami: il satin fino al taglio, un punto dritto nascosto lungo il centro della parte che resta, poi il satin di quella parte, che risale, lo copre e finisce sulla fine.

## Modificare il gruppo

Il gruppo resta modificabile. Selezionalo e premi `K` (oppure doppio clic su un pezzo, oppure **Modifica linee**): le sue linee tornano sulla tela, con l'**inizio** (cerchio verde) e la **fine** (quadrato viola). La scritta in basso dice: «Dividi e dirigi · trascina le linee, l'inizio (cerchio) e la fine (quadrato) · Backspace toglie l'ultima linea».

- Sposta, aggiungi o togli una linea: il gruppo si rifà subito, senza `Invio`. Ogni modifica è un passo di `Ctrl+Z`.
- Trascina l'inizio o la fine in un altro punto della forma: cambiano l'ordine dei pezzi, il verso e i collegamenti. Se non li sposti tu, li sceglie il programma: l'inizio vicino all'oggetto cucito prima, la fine vicino a quello cucito dopo; e li aggiorna quando quegli oggetti cambiano.
- Se un collegamento resta scoperto anche così, il programma avvisa: «Con questo inizio e questa fine un collegamento resta scoperto (cucito sopra un satin già fatto). Se c'è, il taglio a T grigio lo risolve: cliccalo per aggiungerlo; altrimenti sposta l'inizio o la fine.»

Il gruppo resta un oggetto solo, con una riga nella **Sequenza** ([8.1](08-01-sequence.it.md)), un inizio e una fine, anche quando sposti l'inizio e la fine o cambi lo stile degli angoli ([5.4](05-04-corners.it.md)). Se sposti o ruoti tutto il gruppo insieme, resta intero e l'inizio e la fine lo seguono.

Il colore che dai al gruppo resta quando sposti l'inizio e la fine, cambi lo stile degli angoli, il **Sormonto** o le linee. Se i pezzi hanno colori diversi, quando il gruppo si rifà prende il colore della maggior parte dei pezzi; in parità, quello del primo pezzo cucito.

Se cambi a mano le impostazioni di un solo pezzo, alla prossima modifica delle linee tornerà come gli altri. Se cancelli o cambi a mano la forma di un pezzo o di un collegamento, il gruppo diventa di satin normali: «Un pezzo del gruppo «Dividi e dirigi» è stato cambiato a mano: il gruppo ora è fatto di satin normali.» Un `Ctrl+Z` rimette il pezzo e il gruppo.

## Il pannello Dividi e dirigi

Apri **Visualizza ▸ Dividi e dirigi**: il pannello si aggiunge alle schede del pannello di sinistra. Con un gruppo selezionato dice quanti pezzi e collegamenti ha («Gruppo «Dividi e dirigi»: 3 pezzi, 2 collegamenti.»), ricorda come si modificano le linee e avvisa se un pezzo è stato cambiato a mano.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Sormonto (mm)** | Quanto un pezzo entra nell'altro dove si toccano: tutto il valore nel pezzo lungo il cui fianco corre il taglio, metà per parte tra due testate | La sovrapposizione del tessuto, per telai piani o per cappelli ([1.3](01-03-new-design.it.md#il-tessuto)); 0,2 mm senza tessuto | da 0 a 5 mm |

- **Modifica linee**: sceglie lo strumento **Dividi e dirigi** sul gruppo.
- **Scollega**: toglie le linee; i satin e i collegamenti restano come sono, ma non si rifanno più.

## Esempio: una lettera L

1. Disegna una L piena con la **Penna** ([3.2](03-02-pen.it.md)), **Forme chiuse: Riempimento**.
2. Selezionala e premi `K`.
3. Col tasto sinistro trascina un taglio nell'angolo della L, dall'angolo interno a quello esterno.
4. Col tasto destro trascina una linea di direzione nell'asta, di traverso, e una nella base, di traverso.
5. Premi `Invio`: la L diventa due colonne satin, con il contorno sotto.
6. Premi `2` per la vista punti e controlla le colonne.

## Errori tipici

- **«Clicco e il programma dice di selezionare una forma».** «Seleziona prima una forma piena da dividere.» Lo strumento lavora su una forma piena selezionata, non su un satin.
- **«La linea è grigia».** Non conta: il taglio deve attraversare la forma, la direzione deve stare dentro un pezzo.
- **«Premo Invio e non succede niente».** C'è un pezzo rosso: clicca il taglio grigio tratteggiato, o aggiungi un taglio tuo.
- **«I punti di un pezzo vanno storti».** Il pezzo non ha una linea di direzione: tracciane una col tasto destro.
- **«Il gruppo non si rifà più».** Hai cambiato a mano un pezzo, o hai premuto **Scollega**: ora sono satin normali.
