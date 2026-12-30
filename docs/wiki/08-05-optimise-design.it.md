# 8.5 Come ragiona Ottimizza disegno

**Ottimizza disegno** rifà il percorso dell'ago di tutto il disegno, come lo farebbe un punciatore esperto. Non cambia le forme né i punti, e non cambia l'ordine dei colori: quello lo scegli tu nella **Sequenza** ([Prima di Ottimizza: l'ordine dei fili](#prima-di-ottimizza-lordine-dei-fili)). Dentro quell'ordine cambia l'ordine dei pezzi, dove ogni pezzo comincia e finisce, e come la macchina passa da un pezzo all'altro.

Si usa una volta, sul disegno finito. Prima di cominciare il programma chiede conferma: «Ottimizza riordina e cambia tutto il disegno. Si può tornare indietro con De-ottimizza o Annulla.» Su un disegno già ottimizzato non parte: «Il disegno è già ottimizzato: prima De-ottimizza.» I parametri che lo guidano sono nella [8.6](08-06-optimise-settings.it.md); cosa succede dopo (Sequenza, **De-ottimizza**, tessuto cambiato) è nella [8.7](08-07-after-optimise.it.md).

## Il criterio del punciatore

Prima di tutto, due regole che non si scambiano con niente: nessun tratto di filo in vista più lungo di **Cucitura dritta fino a**, e nessun pezzo sopra il cucito oltre **Pezzi sopra il cucito ammessi fino a** ([Sopra il cucito](#sopra-il-cucito-ammesso-e-non-ammesso)). Un rasafilo in meno non vale un filo che si vede.

Poi, fra due percorsi, **Ottimizza disegno** sceglie quello che ha meno, in quest'ordine:

1. **rasafili**: ogni rasafilo ferma la macchina, taglia il filo e chiede le fermature;
2. **salti**: fili che corrono sul tessuto senza punti, da tagliare a mano;
3. **punto dritto in vista**: un collegamento che niente copre;
4. **strada a vuoto**: i movimenti dell'ago fra un pezzo e l'altro.

Un rasafilo in meno conta più di qualunque quantità di strada a vuoto. Per questo il percorso ottimizzato può sembrare più lungo e cucire meglio.

## Avviarlo

**Ottimizza disegno** parte da due posti:

- il pulsante **Ottimizza** nella barra del disegno;
- il menu **Punto ▸ Ottimizza**.

Il programma chiede conferma, con un avviso: «Il calcolo può durare a lungo, anche alcuni minuti su un disegno grande. Durante il calcolo il disegno non si può modificare; puoi interromperlo in qualsiasi momento.» Se una **fermata** sta su un pezzo libero, la conferma ha una riga in più: «C'è una fermata su un pezzo libero. Per tenerla ferma, blocca il pezzo.» Ottimizza lavora lo stesso: una fermata tiene il suo posto solo su un pezzo bloccato.

Clicca **Ottimizza** per partire, **Annulla** per lasciar perdere.

![La conferma prima di Ottimizza disegno](images/08-05-conferma.it.png)

## Prima di Ottimizza: l'ordine dei fili

L'ordine dei fili lo decidi tu, nella **Sequenza** ([8.1](08-01-sequence.it.md)). **Ottimizza disegno** lavora dentro quell'ordine: non decide quale colore va sopra e quale sotto. Tu scegli l'ordine dei colori, Ottimizza trova la strada.

1. **Il colore che cuci prima sta sotto.** Ottimizza tiene i colori nell'ordine della Sequenza; cambia l'ordine dei pezzi di un colore, non quello dei colori.
2. **Pensalo prima di ottimizzare:** chi va sopra, chi va sotto, chi deve coprire i passaggi. Un passaggio nascosto passa sotto un pezzo che si cuce dopo ([I passaggi nascosti](#i-passaggi-nascosti)), mai sotto uno già cucito.
3. **Un esempio: due colonne blu ai lati di un riempimento rosso.** Il rosso è largo 30 mm; sui punti, fra le due colonne ci sono 31,8 mm, e ogni colonna sta a 0,9 mm dal rosso.
   - **Blu prima del rosso** (Sequenza: Blu, Blu, Rosso): il blu passa sotto il rosso, che non è ancora cucito, e si collega all'altra colonna; il rosso lo copre. **1 rasafilo**; restano in vista i due pezzetti da 0,9 mm fra colonna e rosso (il programma conta 1,2 mm).
   - **Rosso prima del blu** (Sequenza: Rosso, Blu, Blu): il rosso è già cucito, e il blu non può passargli sotto. I 31,8 mm fra le colonne sono più di **Cucitura dritta fino a** (3 mm), e il filo si taglia: **2 rasafili**, uno in più.
4. **Se il risultato non è quello che vuoi:** **De-ottimizza** ([8.7](08-07-after-optimise.it.md#de-ottimizza)), cambia l'ordine nella Sequenza e ottimizza di nuovo.

![Prima il blu: un rasafilo. Prima il rosso: due rasafili](images/08-05-ordine-dei-fili.it.png)

Un caso da sapere: un oggetto **nascosto** (con l'occhio spento) non si cuce e non separa i colori. Due oggetti dello stesso colore con in mezzo solo un oggetto nascosto sono per Ottimizza un pezzo di colore unico, e li può cucire in qualsiasi ordine; l'oggetto nascosto torna dopo quello che lo precedeva nel disegno.

## Cosa resta com'è e cosa cambia

- Le forme, i punti, i colori e i tipi di punto non cambiano. Fanno eccezione le lettere delle scritte cucite come le ha fatte l'autore del font ([Le scritte](#le-scritte)).
- Un oggetto **bloccato** con il lucchetto resta al suo posto nell'ordine, con la sua partenza e il suo arrivo.
- Un oggetto **Non ottimizzare** (il terzo stato del lucchetto della Sequenza, [8.1](08-01-sequence.it.md)) esce punto per punto com'era; Ottimizza lavora il resto intorno.
- I **riempimenti** tatami, con le loro varianti, anche quelli con partenza e arrivo messi a mano: il programma sceglie dove cominciano e dove finiscono, sul bordo. Quando il filo lascia il riempimento con un passaggio, senza rasafilo, il riempimento finisce proprio sul bordo; negli altri casi partenza e arrivo stanno 0,3 mm all'interno. Partenza e arrivo messi a mano non restano: **De-ottimizza** li riporta.
- Gli altri riempimenti (gli altri metodi, i livelli di una sfumatura o di un tartan, quelli con la densità che cambia) restano come sono, come un oggetto bloccato: il loro posto nell'ordine, la loro partenza, il loro arrivo e i loro punti.

## I gruppi «Dividi e dirigi»

Un gruppo fatto con **Dividi e dirigi** ([5.3](05-03-split-direct.it.md)) entra in **Ottimizza disegno** come **un pezzo solo**, come un riempimento tatami: Ottimizza sceglie il suo posto nell'ordine, dove entrarci e da dove uscire, e può passare sotto di lui. Dentro, il gruppo si cuce col suo percorso, dall'entrata all'uscita scelte.

- L'inizio e la fine messi a mano sul gruppo non si guardano, come in un tatami; **De-ottimizza** li riporta.
- Un gruppo **Non ottimizzare** resta punto per punto com'è.
- Dentro il gruppo, un collegamento fino a **Cucitura dritta fino a** si cuce, anche quello del puntino di una «i»; oltre, il filo si taglia. Mai un salto.
- Un gruppo disegnato sopra un riempimento del suo filo resta sopra.
- Un gruppo in più fili, o con un altro colore fra i suoi pezzi, si ottimizza colonna per colonna.

## Colonne cucite in più parti

Un punciatore non cuce sempre una colonna satin tutta di seguito. Ne cuce un tratto, passa a un'altra forma, poi torna a finire la colonna. **Ottimizza disegno** fa lo stesso: divide una colonna in più parti quando così risparmia un rasafilo.

Il sottopunto di una colonna si cuce una volta sola, con la prima parte.

## I passaggi nascosti

Per andare da un pezzo al successivo senza rasafilo, il filo corre a punto dritto **sotto ciò che si cuce dopo**. Quando il pezzo dopo è cucito, il passaggio non si vede più.

- Un tratto di filo **in vista** si cuce fino a **Cucitura dritta fino a**; oltre, il filo si taglia lì, con le fermature dai due lati. Vale per tutto il disegno, scritte comprese, e anche per un tratto che c'era già nel disegno o nel font. Restano solo quelli scelti a mano.
- Il tratto si misura da un bordo all'altro: la parte che corre sopra un pezzo già cucito, o sotto uno che si cuce dopo, non è sul tessuto. Due passaggi di fila senza niente cucito in mezzo sono un tratto solo. Un filo che corre esattamente lungo una linea dello stesso filo non è in vista.
- Dove un tratto in vista resterebbe entro **Cucitura dritta fino a**, Ottimizza cuce e non mette un rasafilo.
- Sotto un **riempimento** il passaggio sta lontano dal bordo di **Margine sotto i riempimenti**.
- Lungo una **linea di punto dritto o triplo** cucita dopo, il passaggio può essere più lungo di **Cucitura dritta fino a**: la linea lo copre. Due opzioni lo decidono per le linee dello stesso colore e di altri colori ([8.6](08-06-optimise-settings.it.md)).

## Il satin rado lungo le colonne

A volte il filo deve tornare indietro **lungo una colonna già cucita dello stesso filo**. Un punto dritto sopra il satin si vedrebbe. Il punciatore, lì, cuce uno zig-zag rado da un binario all'altro, nella direzione dei punti del satin sotto: il **satin rado**. **Ottimizza disegno** fa lo stesso.

- Due punti sullo stesso binario distano 0,9 mm.
- Il satin rado resta dentro la colonna: non cuce sul bordo della testata.
- Sotto 1 mm il passaggio resta punto dritto.
- Sopra una colonna di un **altro colore** non si usa: lì resta il rasafilo.
- Il satin rado è ammesso: non è «sopra il cucito non ammesso».

## Le scritte

- **Le lettere come le ha fatte l'autore del font.** Lettera per lettera, nell'ordine di cucitura, Ottimizza prova anche la lettera cucita come nel font: il suo ordine, il suo verso e le sue ripetizioni. La tiene solo se il disegno intero viene meglio, mai con un rasafilo in più, e mai con un tratto in vista più lungo di **Cucitura dritta fino a** oltre quello che c'era già.
- Non prova una lettera con un oggetto bloccato o nascosto, una lettera con la S o la E spostata a mano, né una lettera in più di un filo. Una lettera che il font fa in più colori resta com'è. Se il font della scritta non c'è più, le sue lettere non si provano: Ottimizza va avanti senza.
- **Partenze e arrivi delle colonne.** La partenza e l'arrivo che il font dà alle colonne satin di una lettera non legano il percorso. Quelli messi a mano, e quelli di un oggetto bloccato, restano.
- **Le fermature.** Una scritta ottimizzata comincia e finisce sempre con una fermatura, anche quando Ottimizza cambia l'ordine delle sue colonne.
- **I rasafili scritti nel font** (per esempio prima di un puntino o di un accento) dicono solo da dove la lettera può cominciare: Ottimizza li tiene se servono. Restano sempre quelli messi a mano, quello scelto fra le lettere, le fermate e quelli di un oggetto bloccato.
- **Le lettere con un riempimento** restano come sono disegnate: Ottimizza non le cambia, e la scritta che ne ha una resta ferma.
- **Rasafilo oltre.** Ottimizza usa le regole del disegno, non il **Rasafilo oltre** scelto per una scritta ([7.1](07-01-text.it.md#nel-pannello-proprietà)). Il valore resta scritto nella scritta, ma non vale finché non modifichi la scritta; le scritte con un oggetto bloccato non cambiano.

Una linea di punto dritto cucita un numero pari di volte finisce dove comincia: il percorso la lascia da quel punto, mai dall'altro capo.

## Sopra il cucito: ammesso e non ammesso

Un passaggio può correre **sopra il cucito** (sopra punti già fatti) solo a pezzi corti. Ogni pezzo continuo sopra il cucito deve stare entro **Pezzi sopra il cucito ammessi fino a** del disegno: di base 1 mm.

- Entro il valore: **sopra il cucito ammesso**. Il filo sparisce fra i punti.
- Oltre il valore: **sopra il cucito non ammesso**. Il filo si vede sopra il ricamo.

- Le fermature non contano come filo sopra il cucito: i loro punti avanti e indietro, e l'ultimo mezzo punto della colonna prima della sua fermatura, sul bordo, nello stesso filo e nella stessa direzione. Il filo che ci arriva conta.
- Se il percorso migliore ha un solo pezzo sopra il cucito oltre il valore, Ottimizza taglia il filo lì e tiene il resto. Non taglia dove la fermatura del taglio cadrebbe su una colonna già cucita, né dove lascerebbe un tratto in vista oltre **Cucitura dritta fino a**.

Lo stesso vale per un passaggio che **attraversa** una colonna: di traverso è ammesso solo sotto 1 mm. Oltre, **Ottimizza disegno** preferisce correre lungo la colonna con il satin rado, o mettere un rasafilo.

Conta come peggio anche un pezzo di punto dritto **a vista sopra il riempimento di un altro colore** più lungo di **Cucitura dritta fino a**.

## La rete: mai peggio di prima

Finito il calcolo, il programma calcola i punti veri del disegno di prima e di quello ottimizzato, e li misura tutti e due. Tiene l'ottimizzato **solo se è meglio**. Decide la prima voce che cambia, in quest'ordine:

1. una parte **scucita**: se l'ottimizzato lascia scucita una parte del disegno, non si tiene mai;
2. un **tratto in vista** più lungo di **Cucitura dritta fino a** che il disegno di prima non aveva: l'ottimizzato non si tiene. Se lo aveva il disegno di prima e l'ottimizzato no, vince l'ottimizzato;
3. **pezzi sopra il cucito** oltre il valore ammesso: prima quanti sono, poi quanto sono lunghi;
4. **pezzi a vista sopra il riempimento di un altro colore**: quanti, poi quanto lunghi;
5. **rasafili**;
6. **salti senza rasafilo**;
7. **filo in vista**;
8. **rado sopra le colonne**;
9. **sopra il cucito ammesso**;
10. **viaggio a filo tagliato**: la strada dell'ago da ogni rasafilo o cambio colore al primo punto cucito dopo.

Due lunghezze che differiscono meno di 0,1 mm contano come uguali. Se l'ottimizzato non è meglio, il disegno resta com'era e non c'è niente da annullare.

## Il messaggio prima → dopo

**Ottimizza disegno** dice sempre com'è andata:

- applicato: dice cosa è cambiato, voce per voce, nello stesso ordine della rete, per esempio «Ottimizza disegno: Rasafili da 14 a 1.» Compare anche «Ottimizzato in 0:42».
- lasciato com'è, per qualunque motivo: «Nessun miglioramento trovato · 0:42», con il tempo del calcolo in minuti e secondi.

## Durante il calcolo

Il calcolo può durare, anche alcuni minuti su un disegno grande. Intanto il disegno non si può modificare. La finestra **Ottimizzazione in corso…** mostra:

- le fasi: **Lettura del disegno**, **Ordine dei pezzi**, **Collegamenti e salti**, **Controllo**, **Applicazione**;
- la barra di avanzamento;
- «Tempo trascorso: …» e «Tempo restante: circa …» (all'inizio «Tempo restante: stima in corso»).

**Interrompi** ferma il calcolo: «Ottimizzazione interrotta: il disegno non è cambiato.»

![La finestra «Ottimizzazione in corso…» con le fasi](images/08-05-avanzamento.it.png)

## Tornare indietro

- `Ctrl+Z` annulla **Ottimizza disegno**.
- **De-ottimizza** riporta il disegno com'era prima di **Ottimizza disegno** ([8.7](08-07-after-optimise.it.md)).
- Un disegno ottimizzato è bloccato: non si sposta, non si cambia e non si riordina ([8.7](08-07-after-optimise.it.md#un-disegno-ottimizzato-è-bloccato)).
- Per cambiare un disegno ottimizzato: **De-ottimizza**, fai le modifiche, poi di nuovo **Ottimizza disegno**.

## Errori tipici

- **«Ottimizza disegno non ha cambiato niente».** Il programma non ha trovato un percorso migliore di quello che c'era. Gli oggetti bloccati o **Non ottimizzare** e i riempimenti che non sono tatami restano come sono.
- **«Il percorso è più lungo di prima».** È voluto: meno rasafili e meno filo in vista valgono più della strada a vuoto.
- **«Ho ottimizzato e poi modificato il disegno».** Prima **De-ottimizza**, poi modifica, poi di nuovo **Ottimizza disegno**.
