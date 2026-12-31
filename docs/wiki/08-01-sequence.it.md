# 8.1 Il pannello Sequenza

Il pannello **Sequenza** è l'elenco degli oggetti del disegno **nell'ordine in cui la macchina li cuce**: il primo in alto è il primo cucito. Ogni riga dice quanti punti ha l'oggetto, se ha le fermature, cosa succede dopo (rasafilo, salto, cucitura, stop), e ha l'occhio e il lucchetto.

Serve per vedere e cambiare l'ordine di cucitura, e per regolare fermature e collegamenti senza aprire il pannello **Proprietà**.

L'ordine dei colori lo decidi qui, prima di **Ottimizza disegno**: tu scegli l'ordine dei colori, Ottimizza trova la strada ([8.6](08-06-before-optimise.it.md#1-decidi-prima-chi-sta-sotto-e-chi-sta-sopra)).

## Aprire il pannello

La **Sequenza** è la prima scheda del pannello di sinistra, con l'icona di un elenco numerato ([1.2](01-02-workspace.it.md)). È sempre lì: non si chiude.

Se il pannello di sinistra è nascosto, rimettilo con **Visualizza ▸ Pannelli ▸ Pannello sequenza e problemi**, oppure con `Ctrl+\`, che nasconde e rimostra tutti e due i pannelli insieme.

Senza oggetti il pannello dice: «Nessun oggetto: la sequenza di cucitura appare qui.» In fondo c'è sempre la sezione **Immagini**, con le immagini da ricalcare ([1.4](01-04-files.it.md#la-sezione-immagini)).

## Cosa mostra una riga

Una riga è un oggetto. Una scritta è **una riga sola**, con il nome preso dalla sua prima riga di testo e una piccola **T** davanti; con un carattere da ricamo si può spezzare in una riga per lettera ([vedi sotto](#le-scritte)). Anche un gruppo **Dividi e dirigi** è una riga sola ([5.3](05-03-split-direct.it.md)).

Sulla prima riga, da sinistra:

| Parte | Cosa mostra o fa |
|---|---|
| **Maniglia** (i puntini) | «Trascina per cambiare l'ordine di cucitura» |
| **Occhio** | Nasconde o mostra l'oggetto: «Nascondi … (Alt+clic: mostra solo questo)». Gli oggetti nascosti non si cuciono ([8.4](08-04-organize.it.md)) |
| **Lucchetto** | Tre stati: **Libero**, **Bloccato**, **Non ottimizzare**. Il clic passa al prossimo; il tasto destro apre il menu per scegliere ([8.4](08-04-organize.it.md#bloccare)) |
| **Numero** | Il posto dell'oggetto nell'ordine di cucitura, da 1 |
| **Anteprima** | La forma dell'oggetto, nel colore del suo filo |
| **Nome** | Il nome dell'oggetto. Un triangolo davanti al nome avvisa: «La cucitura verso l'oggetto successivo resta scoperta» ([8.2](08-02-start-end.it.md)) |

Sulla seconda riga, a destra:

| Parte | Cosa mostra o fa |
|---|---|
| **Punti** | Quanti punti ha la riga: «… punti in questa riga». Mentre il programma calcola si vede «…» |
| **Segnaposto di partenza** | C'è solo se hai scelto a mano dove l'oggetto comincia. Il clic lo rimette automatico: «Partenza scelta a mano: clic per tornare ad automatica» |
| **Segnaposto di arrivo** | Lo stesso per la fine: «Arrivo scelto a mano: clic per tornare ad automatico» |
| **Fermatura d'inizio** | Verde accesa, rossa spenta. Il clic la accende o la spegne: «Fermatura d'inizio: accesa (clic per spegnerla)» |
| **Fermatura di fine** | Come la fermatura d'inizio, per la fine dell'oggetto |
| **Collegamento dopo** | Cosa fa la macchina tra questo oggetto e il successivo. Il clic apre il menu **Rasafilo**, **Salto**, **Cucitura**, **Automatico** ([8.2](08-02-start-end.it.md#i-collegamenti-tra-gli-oggetti)) |
| **Stop dopo** | La macchina si ferma dopo l'oggetto. Il clic lo mette o lo toglie: «Stop dopo: no (clic per metterlo)» |

Il colore dell'icona del collegamento è quello della sua linea sulla tela: rosso rasafilo, blu salto, verde cucitura; tenue se l'ha scelto il programma.

Ogni clic su queste icone è un passo di `Ctrl+Z`.

Una scritta occupa più posti nell'ordine di cucitura, uno per ogni suo oggetto: per questo i numeri delle righe possono saltare.

## Passo per passo: cambiare l'ordine

1. Porta il puntatore sulla riga dell'oggetto da spostare.
2. Trascina la riga in su o in giù.
3. Lasciala sulla metà alta di un'altra riga: l'oggetto sarà cucito **prima** di quella. Sulla metà bassa: **dopo**.
4. Il numero delle righe cambia subito, e il disegno si ricalcola.

Trascinando la riga di un gruppo si sposta tutto il gruppo. Per gli altri modi di cambiare l'ordine vedi [8.3](08-03-order.it.md).

## Selezionare dalla sequenza

- Un **clic** su una riga seleziona l'oggetto, come un clic sulla tela.
- `Ctrl`+clic o `Maiusc`+clic aggiunge la riga alla selezione, o la toglie se è già selezionata.
- Quando selezioni un oggetto sulla tela, la sua riga si illumina e il pannello scorre fino a lei.
- Un oggetto **bloccato** si seleziona solo da qui; la sua riga non si trascina.

## Dopo Ottimizza

Su un disegno ottimizzato ([8.7](08-07-optimise-design.it.md)) c'è una riga per ogni oggetto, anche se Ottimizza lo cuce in più tratti: il segno sulla riga dice «Diviso da Ottimizza in 3 tratti», e un clic seleziona tutti i pezzi. L'ordine di Ottimizza non si trascina: il programma apre la finestra **Disegno ottimizzato** («È bloccato. Per spostarlo, cambiarlo, cancellarlo o cambiare l'ordine, De-ottimizza prima…»), con **De-ottimizza** e **Chiudi**. Tutto in [8.9](08-09-after-optimise.it.md).

## I gruppi

Un gruppo ha una riga di intestazione: la freccia per aprirlo e chiuderlo, il nome, quante righe contiene, fino a cinque colori dei suoi fili, l'occhio e il lucchetto. Le righe del gruppo stanno sotto, rientrate. I gruppi sono spiegati in [8.4](08-04-organize.it.md#i-gruppi).

## Tasti

Con una riga scelta con il tasto `Tab`:

| Azione | Come |
|---|---|
| Selezionare la riga | `Invio`; sulle righe degli oggetti anche `Spazio` |
| Chiudere o aprire un gruppo (sulla sua intestazione) | `←` e `→` |
| Rinominare un gruppo (sulla sua intestazione) | `F2` |
| Mostrare solo un oggetto | `Alt`+clic sul suo occhio |

## Esempio: cucire il contorno dopo il riempimento

![Il contorno cucito prima e dopo il riempimento, con la Sequenza sotto](images/08-01-esempio-contorno.it.png)

1. Disegna un cerchio pieno e poi, sul suo bordo, un cerchio in punto dritto ([3.3](03-03-shapes.it.md)).
2. Nella **Sequenza** il riempimento è la riga 1, il contorno la riga 2.
3. Per prova, trascina la riga del contorno sulla metà alta della riga 1: ora il contorno è cucito per primo, e il riempimento lo copre.
4. Premi `Ctrl+Z`: il contorno torna dopo il riempimento.
5. Guarda la seconda riga del riempimento: l'icona del collegamento dice cosa fa la macchina prima del contorno.

## Le scritte

Una scritta è una riga sola. Con un carattere da ricamo la si può spezzare in caratteri:

1. Clicca col tasto destro la riga della scritta.
2. Scegli **Spezza in caratteri**.
3. Al posto della riga della scritta ci sono le righe delle sue lettere, una per lettera, chiamate con la lettera e il testo, per esempio «A» · Anna.

È un passo di `Ctrl+Z`. Una scritta spezzata resta spezzata: anche se cambi il testo non torna a una riga sola, e il comando non compare più nel menu. Le lettere si cuciono come prima, ognuna con la sua S e la sua E ([7.1](07-01-text.it.md#lettere-a-rami-come-si-cuciono-le-lettere)). I font vettoriali non hanno **Spezza in caratteri**.

## Errori tipici

- **«L'ordine nel pannello è al contrario».** Nella **Sequenza** il primo in alto è il primo cucito: ciò che sta più in basso è cucito dopo, quindi sopra.
- **«I numeri saltano».** C'è una scritta: una riga sola, ma un posto per ogni suo oggetto.
- **«Clicco le fermature e non cambia niente».** Le fermature si fanno solo se sono accese per tutto il disegno: pannello **Disegno**, sezione **Cucitura**, **Fermatura iniziale / finale**.
- **«Una riga ha il nome sbiadito».** L'oggetto è nascosto: clicca il suo occhio.
- **«Non riesco a trascinare una riga».** Il disegno è ottimizzato, oppure l'oggetto è bloccato: **De-ottimizza** ([8.9](08-09-after-optimise.it.md)) o sbloccalo.
