# 7.4 Lettere che si cuciono bene

Questa pagina è per chi fa un font nel **Creatore di font** ([7.3](07-03-font-creator.it.md)). Sono consigli per disegnare le lettere in colonne satin perché si cuciano pulite: senza filo in vista, senza buchi, con la forma giusta. Il programma oggi non li applica da solo: li segui tu, mentre disegni.

## Le parole

- **Colonna**: una colonna satin, cioè un tratto della lettera cucito con punti da un bordo all'altro ([5.1](05-01-satin-column.it.md), [5.2](05-02-two-rails.it.md)).
- **Coppia di punti**: un punto che va da un bordo all'altro e quello che torna, cioè uno zig e uno zag. È la **Spaziatura** del satin: con **Spaziatura** 0,4 mm, 3 coppie sono circa 1,2 mm di colonna.
- **Ramo**: un tratto che esce da un altro e finisce libero, come il braccio della «E» o la gamba della «k».
- **Vicolo cieco**: il modo di cucire un ramo. Il filo va fino in fondo al ramo con un punto dritto nascosto lungo il centro, poi torna indietro cucendo il satin, che lo copre.
- **Filo in vista**: un punto di passaggio che resta sopra il tessuto o sopra il cucito, e si vede.

## I valori in breve

| Cosa | Quanto |
|---|---|
| Filo sul tessuto dentro una lettera | Nessuno, tranne fra pezzi staccati (il punto della «i», gli accenti) |
| Filo sopra il cucito dentro una lettera | Al massimo 1 mm |
| Giunta di una stessa colonna | 1 coppia di punti, senza fermatura |
| Colonna che entra sotto un'altra | 3 coppie (almeno 2), contate alla misura a cui disegni |
| Distanza dal bordo opposto | Almeno 0,3 mm |
| Forma vista da fuori | Al massimo 0,15 mm dal contorno |

## Il filo non si vede

Filo sul tessuto dentro una lettera: nessuno, tranne fra pezzi staccati. Sopra il cucito: al massimo 1 mm.

I pezzi staccati sono il punto della «i», un accento. Lì il **Creatore di font** propone **Rasafilo tra i pezzi** ([7.3](07-03-font-creator.it.md#gli-strumenti-della-lettera-aperta)).

Una lettera con dei rami («E», «F», «k», «T») si fa in due modi, e vanno bene tutti e due:

- **Un gruppo Dividi e dirigi** ([5.3](05-03-split-direct.it.md)): è la via più semplice. Il gruppo cuce a rami: ogni ramo si raggiunge lungo il centro e si copre tornando ([5.3](05-03-split-direct.it.md#lordine-di-cucitura)). Guarda la vista dei punti: un collegamento può restare sopra il cucito.
- **Colonne separate**, scegliendo l'inizio e la fine di ognuna ([8.2](08-02-start-end.it.md)) e l'ordine nella **Sequenza** ([8.1](08-01-sequence.it.md)). Così sono fatti i font del programma, e così insegna il manuale «Fare un font, passo per passo».

Se metti tu l'**Inizio della lettera** e la **Fine della lettera**, mettili su una colonna, non su un passaggio fra due pezzi. **Controlla il font** te lo dice ([7.3](07-03-font-creator.it.md#i-controlli)).

## Dove spezzare una colonna

Spezza una colonna solo dove serve al percorso, e il meno possibile.

Se una lettera a colonne intere non viene pulita, taglia in due la colonna dove serve al percorso.

Dove una colonna è spezzata, i due pezzi si sovrappongono di **1 coppia di punti**, senza fermatura. In un gruppo **Dividi e dirigi** la sovrapposizione è il **Sormonto (mm)** del gruppo. Se invece fai due colonne separate, spegni la fermatura fra le due nella **Sequenza** ([8.2](08-02-start-end.it.md#le-fermature)).

## Una colonna che arriva contro un'altra

Quando una colonna finisce contro un'altra, come il braccio della «T» contro l'asta, la colonna che arriva entra sotto l'altra:

- di **3 coppie di punti**, almeno 2;
- le coppie si contano alla misura a cui disegni (i font del programma si disegnano a 15 mm): quando la lettera si ingrandisce, crescono da sole. Se disegni già le maiuscole a 25 mm o più, metti **4 coppie**;
- e si ferma almeno **0,3 mm** prima del bordo opposto della colonna sotto, così non esce dall'altra parte.

**Chi sta sotto si cuce prima.** La colonna che entra sotto va cucita prima di quella che la copre. L'ordine lo vedi e lo cambi nella **Sequenza** ([8.1](08-01-sequence.it.md)). Se questa regola e quella del filo in vista si scontrano, vince quella del filo in vista.

Due eccezioni:

- **Contro una grazia piatta** l'asta non entra: arriva a filo della grazia e si ferma lì (0 coppie).
- **La traversa della «H»** entra di 3 coppie nelle due aste, ma è cucita dopo l'asta di sinistra e le sta sopra: così il filo passa da un pezzo all'altro senza vedersi.

## Gli angoli e le punte

**Un angolo retto fra asta e braccio** («L», «E»): la colonna gira, non si spezza. Con le grazie no: braccio e grazia sono una barra sola, ed è la regola delle grazie. Disegna una colonna sola che fa l'angolo. Nello strumento **Angoli** ([5.4](05-04-corners.it.md)) lo stile **Normale** mette nell'angolo una linea di direzione in diagonale, dal vertice interno a quello esterno, senza tagli.

![Una «L» fatta di una colonna sola che gira nell'angolo, con lo stile Normale, nella vista dei punti](images/07-04-l.it.png)

**Due gambe che si uniscono in punta** («A»): la gamba che sta sotto resta larga fino in cima, non si stringe a punta. La gamba sopra la copre.

**Due colonne strette una accanto all'altra** (i due occhielli della «B» contro l'asta): una sparisce sotto l'altra, e quella sopra si allarga piano piano fino a coprirla.

## Le linee di direzione

Le linee di direzione dicono l'angolo dei punti ([4.8](04-08-direction.it.md)).

- Ogni linea attraversa la colonna da un bordo all'altro. Il programma ne mette le estremità sui bordi.
- Non mettere mai una linea sola sull'ultimo punto della colonna: mettine anche prima.
- Negli angoli la linea va in diagonale, dal vertice interno a quello esterno.

## La forma

Vista da fuori, la lettera cucita deve avere la forma del contorno: al massimo **0,15 mm** di scarto. Carica il contorno nella tappa **Contorni** ([7.3](07-03-font-creator.it.md#tappa-2-contorni)) e ricalca sopra di lui. Il programma non misura lo scarto: controlla tu, ingrandendo la tela e guardando la vista dei punti (`2`).

## Le lettere corsive attaccate

Il programma cuce le lettere di un corsivo unito come sono disegnate ([7.1](07-01-text.it.md#i-corsivi-uniti)). In un corsivo dove le lettere sono attaccate, segui la penna:

- il tratto è unico il più possibile, nell'ordine in cui lo scriveresti;
- dove due tratti si incrociano, sta sotto quello che viene prima nella scrittura;
- una colonna non può passare sopra sé stessa. In un occhiello, spezza la colonna con una giunta di 1 coppia di punti, lontano dall'incrocio.

## Esempi

- **«i»**: l'asta e il punto sono due pezzi staccati. **Rasafilo tra i pezzi** mette un rasafilo fra i due, e vale finché il disegno non è ottimizzato. **Ottimizza disegno** toglie i rasafili scritti nel font e taglia solo dove serve: oltre **Cucitura dritta fino a** ([8.8](08-08-optimise-settings.it.md)). Un rasafilo messo a mano sull'oggetto resta.
- **«T»**: il braccio e l'asta. Una delle due colonne entra sotto l'altra di 3 coppie, e si ferma 0,3 mm prima del bordo opposto. Quella sotto si cuce prima.
- **«E»**: un gruppo **Dividi e dirigi**, oppure colonne separate con l'inizio e la fine scelti. L'asta e il braccio in basso girano nell'angolo, senza tagli. I due bracci in alto e in mezzo sono rami: si cuciono a vicolo cieco.
- **«A»**: la gamba sotto resta larga fino alla punta; la traversa entra sotto le due gambe.
- **«B»**: gli occhielli contro l'asta. Dove sono stretti e vicini, uno sparisce sotto l'altro.

## Errori tipici

- **«Vedo dei fili fra le parti della lettera».** Le colonne non hanno l'inizio e la fine scelti, o l'ordine non copre i passaggi. Scegli l'inizio e la fine di ogni colonna e cambia l'ordine nella **Sequenza**, o fanne un gruppo **Dividi e dirigi**.
- **«Si vede un buco dove le colonne si toccano».** La colonna che arriva non entra abbastanza sotto l'altra: almeno 2 coppie di punti, meglio 3.
- **«La punta della A è sottile e si sfilaccia».** La gamba sotto si stringe a punta: lasciala larga fino in cima.
- **«Il satin esce dall'altra parte della colonna».** La colonna che entra arriva troppo vicino al bordo opposto: fermala almeno 0,3 mm prima.
