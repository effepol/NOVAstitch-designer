# 2.2 Griglie, bersaglio e croce del cursore

Sono aiuti per disegnare dritto e alla misura giusta: la **griglia** dà le misure sulla tela, il **bersaglio** mostra il centro del telaio, la **croce del cursore** dice quando il punto che stai mettendo è allineato al precedente, l'**aggancio** fa combaciare oggetti e punti. Nessuno di questi aiuti cambia il disegno né si cuce.

I pulsanti sono nella barra del disegno, in alto: sono pulsantini con un'icona, e il nome (**Griglia 10 mm**, **Bersaglio**, **Croce: no**) compare passando con il mouse. Quando un aiuto è acceso, il suo pulsante ha un altro colore ([1.2](01-02-workspace.it.md#2-la-barra-del-disegno)).

![La tela con la griglia da 5 mm, il bersaglio e la croce del cursore](images/02-02-aiuti.it.png)

![La croce del cursore accesa, due guide tirate dai righelli e la croce rosa dell'aggancio](images/02-05-croci.it.png)

1. **Righello**: segna i centimetri, con lo zero al centro del telaio; c'è sempre, ed è da qui che si tirano fuori le guide ([2.5](02-05-guides.it.md)).
2. **Guida**: la linea azzurra tirata fuori da un righello; resta nel disegno finché non la riporti sul righello.
3. **Croce del cursore**: le due linee che seguono il puntatore, quando la accendi con il pulsante della croce; grigia, rossa con **Seleziona**, verde dove è allineata all'ultimo punto, rosa mentre il puntatore è agganciato.
4. **Croce rosa dell'aggancio** (ingrandita nel riquadro): compare nel punto agganciato mentre metti un punto, sposti un nodo, trascini una guida o un oggetto, anche con la croce del cursore spenta; sparisce quando l'aggancio finisce.

## La griglia

La griglia è una rete di linee sottili, ogni tanti millimetri, che passa per il centro del telaio. Insieme alla griglia la tela mostra le due linee del centro del telaio.

- **Mostrarla o nasconderla:** **Visualizza ▸ Mostra ▸ Griglia**. All'inizio è accesa; il programma ricorda la scelta.
- **Cambiare il passo:** clicca il pulsante della griglia nella barra del disegno: accanto all'icona c'è il passo in uso (per esempio 10). Ogni clic passa al passo successivo: 1, 2, 5, 10 mm, poi di nuovo 1. Il programma ricorda il passo scelto.

Se lo zoom è così basso che le linee sarebbero più vicine di 4 punti dello schermo, la tela mostra una griglia da 10 mm (da 5 mm se lo zoom è alto): la griglia non diventa mai una macchia grigia.

Nel menu **Visualizza ▸ Mostra ▸ Passo della griglia** ci sono anche **Automatico (5 / 10 mm)** e **2.5 mm**. Anche il passo scelto dal menu il programma lo ricorda.

Nella vista realistica la griglia non si vede.

## Il bersaglio

Il bersaglio è una griglia fatta per centrare: due assi rossi che passano per il centro del telaio e attraversano tutta la tela, e un cerchio ogni 10 mm, dal centro fino all'angolo più lontano del telaio. Non ha numeri.

- **Mostrarlo o nasconderlo:** clicca **Bersaglio** nella barra del disegno. Quando è acceso il pulsante è evidenziato.
- Il bersaglio si spegne quando chiudi il programma.
- Con uno zoom molto basso i cerchi non si disegnano (sarebbero una macchia); gli assi restano.
- Nella vista realistica il bersaglio non si vede.

Serve per mettere al centro un disegno simmetrico, per controllare a colpo d'occhio quanto un oggetto è lontano dal centro, per disporre oggetti in cerchio.

## La croce del cursore

La croce del cursore sono due linee, una orizzontale e una verticale, che seguono il puntatore. Mentre disegni un tracciato, ogni linea della croce diventa **verde e più spessa** quando il puntatore è allineato con l'ultimo punto messo:

- la linea **verticale** diventa verde quando il puntatore è sulla stessa verticale dell'ultimo punto;
- la linea **orizzontale** diventa verde quando è sulla stessa orizzontale.

Allineato vuol dire uguale al decimo di millimetro, la precisione di un file DST. Così fai tratti perfettamente dritti senza cercare.

Fuori dall'allineamento la croce è grigia; con lo strumento **Seleziona** è rossa. Quando il puntatore si aggancia a una guida, a un nodo, alla griglia, a un oggetto o al telaio, la croce è rosa.

**Le tre modalità**

Clicca il pulsante della croce nella barra del disegno: ogni clic passa alla modalità successiva. Le stesse modalità sono nel menu **Visualizza**.

| Pulsante | Voce del menu Visualizza | Cosa fa |
|---|---|---|
| **Croce: no** | Cursore normale | Il puntatore normale, senza croce |
| **Croce: tela** | Croce del cursore sulla tela | Le linee attraversano la tela |
| **Croce: finestra** | Croce del cursore su tutta la finestra | Le linee attraversano tutta la finestra, anche i righelli e i pannelli |

Quando la croce è accesa, sopra la tela il puntatore normale sparisce: il punto è l'incrocio delle due linee. Il programma ricorda la modalità scelta.

## L'aggancio

Il menu **Visualizza ▸ Aggancia a** (e i cinque pulsantini dopo la calamita, nella barra del disegno) ha cinque interruttori: **Guide**, **Nodi**, **Griglia**, **Bordi e centri degli oggetti** e **Telaio (bordi e centro)**. Con **Griglia** acceso, i punti che metti si agganciano alle sue linee, ma solo mentre la griglia si vede. Tutto l'aggancio, con le guide tirate fuori dai righelli, è spiegato in [2.5](02-05-guides.it.md#aggancia-a). Per non agganciare una volta, tieni premuto `Ctrl` mentre trascini o clicchi.

## Esempio: un rettangolo dritto al centro del telaio

![Il rettangolo dritto al centro, con gli aiuti accesi](images/02-02-esempio-rettangolo-dritto.it.png)

1. Clicca **Bersaglio**: vedi gli assi del centro del telaio.
2. Clicca **Griglia** fino a **Griglia 5 mm**.
3. Clicca la croce fino a **Croce: tela**.
4. Con la penna (`P`) clicca il primo punto su un asse del bersaglio.
5. Sposta il puntatore verso destra: quando la linea orizzontale della croce diventa verde, il nuovo punto è alla stessa altezza del primo. Clicca.
6. Continua così per gli altri lati, guardando la linea verticale per i tratti in verticale.

## Errori tipici

- **«La griglia è sparita».** Sei nella vista realistica (`3`), oppure la griglia è spenta in **Visualizza ▸ Mostra ▸ Griglia**.
- **«Il bersaglio non mostra i cerchi».** Lo zoom è troppo basso: ingrandisci.
- **«L'oggetto salta mentre lo sposto».** Si aggancia a un altro oggetto o al telaio: tieni premuto `Ctrl` mentre trascini, o spegni **Visualizza ▸ Aggancia a ▸ Bordi e centri degli oggetti** ([2.5](02-05-guides.it.md#aggancia-a)).
- **«La croce non diventa mai verde».** Diventa verde solo mentre disegni un tracciato, rispetto all'ultimo punto messo.
