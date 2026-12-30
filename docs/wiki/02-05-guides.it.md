# 2.5 Righelli e guide

I **righelli** sono le due strisce graduate sul bordo della tela, in alto e a sinistra. Segnano i centimetri, con lo zero al centro del telaio. Dai righelli si tirano fuori le **guide**: linee azzurre che attraversano tutta la tela, in orizzontale o in verticale. I punti che metti e gli oggetti che sposti si agganciano alle guide, così allinei più cose alla stessa misura senza cercarla.

Le guide non si cuciono e non finiscono mai nel file di ricamo. Restano nel file `.nsd` del disegno: quando lo riapri le ritrovi dove le avevi lasciate.

![La croce del cursore accesa, due guide tirate dai righelli e la croce rosa dell'aggancio](images/02-05-croci.it.png)

1. **Righello**: segna i centimetri, con lo zero al centro del telaio; c'è sempre, ed è da qui che si tirano fuori le guide.
2. **Guida**: la linea azzurra tirata fuori da un righello; resta nel disegno finché non la riporti sul righello.
3. **Croce del cursore**: le due linee che seguono il puntatore, quando la accendi con il pulsante della croce; grigia, rossa con **Seleziona**, verde dove è allineata all'ultimo punto, rosa mentre il puntatore è agganciato.
4. **Croce rosa dell'aggancio** (ingrandita nel riquadro): compare nel punto agganciato mentre metti un punto, sposti un nodo, trascini una guida o un oggetto, anche con la croce del cursore spenta; sparisce quando l'aggancio finisce.

## Tirare fuori una guida

1. Porta il puntatore sul **righello in alto** (per una guida orizzontale) o sul **righello a sinistra** (per una guida verticale).
2. Premi il tasto sinistro e trascina verso la tela. Finché sei ancora sul righello la guida è tratteggiata e chiara: se lasci lì, non si crea niente.
3. Sulla tela la guida diventa piena. Mentre la trascini si aggancia alle altre guide, alla griglia, ai bordi e ai centri degli oggetti e al telaio, come scelto in **Visualizza ▸ Aggancia a** ([vedi sotto](#aggancia-a)). Dove si aggancia compare una **croce rosa**.
4. Lascia il tasto: la guida resta. È un passo di **Annulla** (`Ctrl+Z`).

![Passo 2: la guida trascinata fuori dal righello in alto](images/02-05-trascina.it.png)

1. Il righello in alto, da dove parte il trascinamento.
2. La guida, ancora in mano: si è agganciata al centro del telaio, e la croce rosa lo segna.

Per non agganciare, tieni premuto `Ctrl` mentre trascini: la guida va esattamente dove la lasci.

## Spostare e togliere una guida

- **Spostare:** con lo strumento **Seleziona** (`V`) prendi la guida (basta stare a pochi punti dello schermo dalla linea) e trascinala. Anche qui si aggancia, e con `Ctrl` no.
- **Togliere una guida:** trascinala di nuovo sul suo righello e lascia: sparisce.
- **Togliere tutte le guide:** **Visualizza ▸ Cancella tutte le guide**. La voce è grigia quando il disegno non ha guide.
- **Nasconderle:** **Visualizza ▸ Mostra guide** le spegne e le riaccende. Nascoste non si vedono e non si prendono con il mouse, ma restano nel disegno. Il programma ricorda la scelta.

Ogni spostamento e ogni guida tolta è un passo di **Annulla**.

## Aggancia a

Il menu **Visualizza ▸ Aggancia a** ha cinque interruttori, ognuno acceso o spento:

| Voce | A cosa si aggancia |
|---|---|
| **Guide** | Le guide tirate fuori dai righelli |
| **Nodi** | I punti esistenti dei tracciati |
| **Griglia** | Le linee della griglia. Solo con la griglia visibile ([2.2](02-02-grids.it.md)) |
| **Bordi e centri degli oggetti** | I bordi e i centri degli altri oggetti visibili |
| **Telaio (bordi e centro)** | I bordi e il centro del telaio |

![Il menu Visualizza ▸ Aggancia a](images/02-05-menu.it.png)

Gli stessi cinque interruttori sono nella barra del disegno, dopo la calamita: un pulsantino per ognuno, colorato quando è acceso; il nome compare passando con il mouse.

All'inizio sono tutti accesi. **Nodi** e **Bordi e centri degli oggetti** sono gli stessi interruttori di **Modifica ▸ Preferenze…**, sezione **Aggancio** (**Aggancia ai punti** e **Guide intelligenti**). Il programma ricorda gli altri tre.

Cosa si aggancia:

- **i punti che metti** con **Penna**, **Curvatura** e **Colonna satin**, e i nodi che sposti con **Modifica nodi**: a tutti e cinque. Se c'è un nodo vicino vince il nodo; altrimenti il punto si aggancia in orizzontale e in verticale, ognuna per conto suo, alla linea più vicina;
- **gli oggetti che sposti o ridimensioni**: alle guide, agli altri oggetti e al telaio (non alla griglia).

La **croce rosa** segna il punto agganciato e sparisce quando l'aggancio finisce. `Ctrl` mentre trascini o clicchi: niente aggancio per quella volta.

![Passo 3: un punto della penna agganciato all'incrocio di due guide, con la croce rosa](images/02-05-aggancio.it.png)

## Esempio: tre cerchi sulla stessa riga

1. Trascina una guida dal righello in alto fino a metà del telaio: con **Telaio** acceso si aggancia al centro (croce rosa).
2. Trascina una guida dal righello a sinistra a 3 cm dal centro, una al centro e una a 3 cm dall'altra parte: leggi la misura sul righello in alto.
3. Disegna un cerchio e spostalo: il suo centro si aggancia all'incrocio della guida orizzontale con la prima verticale.
4. Duplica il cerchio (`Ctrl+D`) e porta le copie sugli altri due incroci.
5. Quando hai finito, **Visualizza ▸ Mostra guide** per vedere il disegno pulito.

![Passo 4: tre cerchi allineati sulle guide](images/02-05-esempio.it.png)

## Errori tipici

- **«Trascino dal righello e non compare niente».** Hai lasciato sopra il righello: la guida si crea solo sulla tela.
- **«Non riesco a prendere la guida».** Le guide sono nascoste (**Visualizza ▸ Mostra guide**), oppure non è attivo lo strumento **Seleziona** (`V`).
- **«La guida non si ferma dove voglio».** Si aggancia a qualcosa di vicino: tieni premuto `Ctrl` mentre trascini, o spegni la voce in **Visualizza ▸ Aggancia a**.
- **«Con la griglia accesa in Aggancia a i punti non vanno sulla griglia».** La griglia aggancia solo quando si vede: accendila in **Visualizza ▸ Mostra ▸ Griglia**, e non nella vista realistica.
- **«Ho esportato il ricamo e le guide non ci sono».** È giusto: le guide servono solo per disegnare e restano nel file `.nsd`.
