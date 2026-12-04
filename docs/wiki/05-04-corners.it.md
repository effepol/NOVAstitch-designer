# 5.4 Angoli del satin

Quattro pulsanti, **Normale**, **Mitrale**, **A cappuccio** e **Sovrapposto**, scelgono come cucire gli angoli vivi di una colonna satin: tutti gli angoli del satin insieme, con un clic. Mettono linee di direzione e tagli come quelli che tracceresti a mano con **Dividi e dirigi** ([5.3](05-03-split-direct.it.md)).

Un angolo vivo è un punto dove il bordo della colonna gira di almeno 30°. I pulsanti valgono per le colonne di una linea sola e per quelle a due binari.

## Dove sono

I pulsanti compaiono quando è selezionata una colonna satin:

- nel pannello **Proprietà**, alla riga **Direzione**;
- nella barra contestuale dello strumento **Direzione dei punti** (`D`, [4.8](04-08-direction.it.md)).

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
- **«Dice che il satin non ha angoli vivi».** Gli angoli che girano meno di 30° non sono angoli vivi: per guidare i punti lì usa lo strumento **Direzione dei punti** ([4.8](04-08-direction.it.md)).
- **«Dopo Mitrale il satin è diventato un gruppo».** **Mitrale**, **A cappuccio** e **Sovrapposto** fanno un gruppo **Dividi e dirigi**. Con `Ctrl+Z` torni al satin di prima.
- **«Ho cambiato stile e le mie linee sono rimaste».** Un pulsante cambia solo le linee degli angoli: le tue si tolgono con lo strumento **Dividi e dirigi** (`Backspace` toglie l'ultima).
- **«Ho cliccato e non è cambiato niente».** Con quello stile un pezzo non verrebbe una colonna: prova un altro stile.
