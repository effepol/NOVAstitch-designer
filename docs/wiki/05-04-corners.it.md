# 5.4 Angoli del satin

Quattro pulsanti, **Normale**, **Mitrale**, **A cappuccio** e **Sovrapposto**, scelgono come cucire gli angoli vivi di una colonna satin: tutti gli angoli del satin insieme. Per dare a ogni angolo il suo stile c'è lo strumento **Angoli** (`L`, [vedi sotto](#lo-strumento-angoli-un-angolo-alla-volta)). Mettono linee di direzione e tagli come quelli che tracceresti a mano con **Dividi e dirigi** ([5.3](05-03-split-direct.it.md)).

Un angolo vivo è un punto dove il bordo della colonna gira di almeno 30°. I pulsanti valgono per le colonne di una linea sola e per quelle a due binari.

## Dove sono

I pulsanti compaiono quando è selezionata una colonna satin, nel pannello **Proprietà**, alla riga **Direzione** ([4.8](04-08-direction.it.md#la-riga-direzione-nel-pannello-proprietà)). Sopra i pulsanti la riga dice «Tutti gli angoli». Dopo i quattro stili ci sono **Rendi modificabile** e **Uno per uno**, che apre lo strumento **Angoli**.

## Passo per passo

1. Seleziona la colonna satin.
2. Nel pannello **Proprietà**, riga **Direzione**, clicca uno dei quattro pulsanti. Tutti gli angoli vivi del satin cambiano insieme.
3. Il pulsante dello stile che gli angoli hanno ora resta evidenziato.
4. Per cambiare stile, clicca un altro pulsante.

Ogni scelta è un passo di `Ctrl+Z`. Se il satin non ha angoli vivi, il programma dice «Questo satin non ha angoli vivi.» e non cambia niente.

## I quattro stili

Il suggerimento di ogni pulsante dice che cosa fa:

| Pulsante | Cosa fa | Il satin diventa |
|---|---|---|
| **Normale** | «In ogni angolo vivo del satin una linea di direzione dal vertice interno a quello esterno, senza tagli» | Resta un satin solo; le linee sono le sue guide di direzione ([4.8](04-08-direction.it.md)) |
| **Mitrale** | «In ogni angolo vivo un taglio dal vertice esterno a quello interno; ogni pezzo prosegue nell'angolo con la direzione del suo braccio» | Un gruppo **Dividi e dirigi** |
| **A cappuccio** | «In ogni angolo vivo un taglio da bordo a bordo per il vertice interno; un triangolo verso il vertice esterno, cucito lungo il taglio, e i due bracci» | Un gruppo **Dividi e dirigi** |
| **Sovrapposto** | «Nessun taglio; in ogni angolo vivo ognuno dei due bracci prosegue fino alla punta esterna e i due si sovrappongono nell'angolo» | Un gruppo **Dividi e dirigi** |

Con **Normale** le guide di direzione che il satin aveva lontano dagli angoli restano.

Con **Mitrale**, **A cappuccio** e **Sovrapposto** il satin diventa un gruppo di satin a due binari, con il contorno e i collegamenti in punto dritto, come con lo strumento **Dividi e dirigi**: il gruppo si modifica come spiegato in [5.3](05-03-split-direct.it.md), con il **Sormonto**, l'inizio e la fine, **Modifica linee** e **Scollega**. È cucito senza salti né rasafili, comincia esattamente sull'inizio e finisce esattamente sulla fine, anche a metà di un braccio, ed è un oggetto solo, con una riga nella **Sequenza**, un inizio e una fine.

## Lo strumento Angoli: un angolo alla volta

Ogni angolo vivo può avere il suo stile. Lo strumento **Angoli** li mostra tutti e li cambia uno per uno, con un clic.

Si sceglie con il tasto `L`, con il suo pulsante nella barra degli strumenti (subito dopo **Direzioni**), con **Strumenti ▸ Angoli**, oppure con il pulsante **Uno per uno** della riga **Direzione**.

### Passo per passo

1. Seleziona la colonna satin (o il gruppo **Dividi e dirigi** che è diventata) e premi `L`. Su ogni angolo vivo compare un segnalino, a metà fra il vertice interno e quello esterno.

   ![Passo 1: i segnalini dei tre angoli di una W in satin](images/05-04-strumento.it.png)

2. Il segnalino dice lo stile con cui l'angolo si cuce, con un colore e una lettera:

   | Segnalino | Stile |
   |---|---|
   | grigio, **N** | Normale |
   | blu, **M** | Mitrale |
   | verde acqua, **C** | A cappuccio |
   | arancio, **S** | Sovrapposto |
   | bianco con l'anello viola e la matita | Modificabile ([vedi sotto](#rendi-modificabile)) |
   | bianco, senza lettera | L'angolo non ha uno stile: i suoi punti seguono le linee di direzione lontane dall'angolo |

3. Clicca un segnalino: l'angolo passa allo stile seguente, **Normale → Mitrale → A cappuccio → Sovrapposto → Normale**. Il segnalino cambia e l'angolo si ricalcola subito.

   ![Passo 3: dopo un clic l'angolo in basso a sinistra è Mitrale (M, blu)](images/05-04-clic.it.png)

4. Continua a cliccare finché l'angolo ha lo stile che vuoi. Ogni clic è un passo di `Ctrl+Z`.
5. Uno stile che quell'angolo non può avere si salta, e la scritta sulla tela dice perché, per esempio «A cappuccio non possibile qui: un pezzo non sarebbe una colonna». Se nessun altro stile è possibile, la scritta dice «Nessun altro stile possibile qui: un pezzo non sarebbe una colonna» e non cambia niente.

   ![Passo 5: uno stile saltato, con la scritta che dice perché](images/05-04-saltato.it.png)

6. Premi `V` per tornare a selezionare. Il primo angolo che diventa **Mitrale**, **A cappuccio** o **Sovrapposto** fa del satin un gruppo **Dividi e dirigi**, che resta selezionato: lo strumento continua a funzionare sul gruppo.

### Rendi modificabile

Le linee che uno stile mette in un angolo sono grigie e tratteggiate e non si spostano a mano: «Linea dell'angolo: per spostarla a mano, prima «Rendi modificabile»».

- **Un angolo:** con lo strumento **Angoli**, clic destro sul suo segnalino. Il segnalino diventa bianco con l'anello viola e la matita. L'angolo esce dal giro: un clic sinistro dice «Angolo modificabile: clic destro per rimetterlo nel giro». Un altro clic destro lo rimette **Normale**.
- **Tutti gli angoli:** il pulsante **Rendi modificabile** nella riga **Direzione**.

Le linee di un angolo modificabile diventano linee normali, da spostare a mano con **Dividi e dirigi**. I punti restano uguali, e i pulsanti su tutti gli angoli non lo toccano più.

![Un angolo reso modificabile con il clic destro](images/05-04-modificabile.it.png)

## Cambiare stile su un gruppo

Su un gruppo già fatto, un altro pulsante sostituisce solo le linee degli angoli. Le linee che hai tracciato a mano con **Dividi e dirigi** restano. Il gruppo resta un gruppo anche se scegli **Normale**: a ogni cambio di stile resta un oggetto solo, con il suo inizio, la sua fine e il suo colore.

Se con lo stile scelto un pezzo non verrebbe una colonna, non cambia niente.

## Esempio: una V in satin

1. Premi `S` e porta la larghezza a `4` mm con la rotella ([5.1](05-01-satin-column.it.md)).
2. Clicca in alto a sinistra, in basso al centro e in alto a destra. Premi `Invio`: la V resta selezionata.
3. Nel pannello **Proprietà**, riga **Direzione**, clicca **Mitrale**.
4. Premi `2` per la vista punti e guarda la punta della V.
5. Clicca **A cappuccio**, poi **Sovrapposto**, e confronta. Scegli lo stile che preferisci.

## Errori tipici

- **«Non vedo i pulsanti».** Seleziona una colonna satin: i pulsanti sono nella riga **Direzione** del pannello **Proprietà**.
- **«Dice che il satin non ha angoli vivi».** Gli angoli che girano meno di 30° non sono angoli vivi: per guidare i punti lì usa lo strumento **Direzioni** ([4.8](04-08-direction.it.md)).
- **«Dopo Mitrale il satin è diventato un gruppo».** **Mitrale**, **A cappuccio** e **Sovrapposto** fanno un gruppo **Dividi e dirigi**. Con `Ctrl+Z` torni al satin di prima.
- **«Ho cambiato stile e le mie linee sono rimaste».** Un pulsante cambia solo le linee degli angoli: le tue si tolgono con lo strumento **Dividi e dirigi** (`Backspace` toglie l'ultima).
- **«Ho cliccato e non è cambiato niente».** Con quello stile un pezzo non verrebbe una colonna: prova un altro stile.
- **«Con lo strumento Angoli non vedo i segnalini».** Non è selezionato un satin o un gruppo **Dividi e dirigi** con angoli vivi: la scritta sulla tela lo dice.
- **«Clicco il segnalino e salta uno stile».** Quello stile non è possibile in quell'angolo: la scritta sulla tela dice quale e perché.
- **«Un segnalino non cambia più con il clic».** È modificabile (bianco con la matita): clic destro per rimetterlo nel giro.
- **«Non riesco a spostare una linea dell'angolo».** Prima **Rendi modificabile**.
