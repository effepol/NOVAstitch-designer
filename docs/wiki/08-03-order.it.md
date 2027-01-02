# 8.3 Ordine di cucitura

La macchina cuce gli oggetti uno dopo l'altro, nell'ordine della **Sequenza** ([8.1](08-01-sequence.it.md)): il primo in alto è il primo cucito. Ciò che è cucito dopo va **sopra** ciò che è cucito prima. Per questo l'ordine decide cosa si vede, quanti cambi colore ci sono e quanti salti e tagli fa la macchina.

L'ordine si cambia a mano, oppure lo rifà il programma con **Ottimizza**.

## Cambiare l'ordine a mano

Ci sono tre modi:

- **trascina** la riga nella **Sequenza** ([8.1](08-01-sequence.it.md#passo-per-passo-cambiare-lordine));
- seleziona gli oggetti e scegli **Oggetto ▸ Ordine di cucitura**;
- clic destro su un oggetto: anche lì c'è **Ordine di cucitura**.

**Oggetto ▸ Ordine di cucitura** ha quattro voci:

| Voce | Tasto | Cosa fa |
|---|---|---|
| **Cuci per ultimo (in primo piano)** | `Ctrl+Maiusc+]` | La selezione va in fondo alla sequenza: è cucita per ultima, sopra tutto |
| **Cuci dopo** | `Ctrl+]` | Ogni oggetto selezionato passa dopo l'oggetto non selezionato che lo segue |
| **Cuci prima** | `Ctrl+[` | Ogni oggetto selezionato passa prima dell'oggetto non selezionato che lo precede |
| **Cuci per primo (in fondo)** | `Ctrl+Maiusc+[` | La selezione va in cima alla sequenza: è cucita per prima, sotto tutto |

Gli oggetti selezionati restano nel loro ordine tra loro. Le voci sono grigie se non c'è niente selezionato. Ogni comando si annulla con `Ctrl+Z`.

Il programma non cambia l'ordine se il comando sposterebbe un oggetto bloccato ([8.4](08-04-organize.it.md#bloccare)): lo dice con un messaggio («Bloccato: non si sposta, non si modifica e Ottimizza non lo riordina…»). Su un disegno ottimizzato non lo cambia se il comando sposta un oggetto di cui Ottimizza ha scelto l'ordine, o mette un oggetto fra due di questi: apre la finestra **Disegno ottimizzato**: «È bloccato. Per spostarlo, cambiarlo, cancellarlo o cambiare l'ordine, De-ottimizza prima…» ([8.9](08-09-after-optimise.it.md#un-disegno-ottimizzato-è-bloccato)).

## Ottimizzare l'ordine

**Ottimizza** rifà il percorso dell'ago di tutto il disegno, come un punciatore esperto: l'ordine dei pezzi, dove cominciano e finiscono, come la macchina passa dall'uno all'altro. Parte dal pulsante **Ottimizza** nella barra del disegno e da **Punto ▸ Ottimizza**, sempre con una conferma.

Si usa una volta, sul disegno finito. Come ragiona è nella [8.7](08-07-optimise-design.it.md), i suoi parametri nella [8.8](08-08-optimise-settings.it.md).

Dopo **Ottimizza** l'ordine non si cambia più a mano: per cambiarlo, prima **De-ottimizza** ([8.9](08-09-after-optimise.it.md)).

## Vedere l'ordine

- **Partenza e arrivo** e **Collegamenti**, nella barra del disegno, mostrano dove ogni oggetto comincia e finisce e come si passa al successivo ([8.2](08-02-start-end.it.md)).
- **Percorso ago** mostra la strada dell'ago nella vista punti ([2.3](02-03-viewing.it.md#il-percorso-dellago)).
- La barra in basso, con **Sequenza dei colori**, dà una tinta a ogni blocco di colore ([2.3](02-03-viewing.it.md#i-colori-dei-punti)).

## Tasti

| Azione | Tasto |
|---|---|
| Cuci per ultimo | `Ctrl+Maiusc+]` |
| Cuci dopo | `Ctrl+]` |
| Cuci prima | `Ctrl+[` |
| Cuci per primo | `Ctrl+Maiusc+[` |

## Esempio: un logo a tre colori

![Il logo e la barra dei colori prima e dopo](images/08-03-esempio-tre-colori.it.png)

1. Apri un disegno in cui i colori si alternano nella **Sequenza**: rosso, blu, rosso, blu, e un bordo nero.
2. Guarda i colori nella barra in basso: ci sono più blocchi dello stesso colore.
3. Nella **Sequenza** trascina gli oggetti dello stesso colore uno vicino all'altro, dove la sovrapposizione lo permette.
4. Il bordo nero deve essere cucito per ultimo: selezionalo e premi `Ctrl+Maiusc+]`.
5. Premi `2` e accendi **Percorso ago** per controllare.
6. A disegno finito clicca **Ottimizza** e conferma: il programma rifà il percorso di tutto il disegno ([8.7](08-07-optimise-design.it.md)).

## Errori tipici

- **«Non riesco più a cambiare l'ordine».** Il disegno è ottimizzato: prima **De-ottimizza** ([8.9](08-09-after-optimise.it.md)).
- **«Ho premuto Cuci dopo e l'oggetto si è spostato di un posto solo».** **Cuci dopo** sposta di un posto; per mandarlo in fondo usa **Cuci per ultimo (in primo piano)**.
- **«Il contorno è sparito sotto il riempimento».** È cucito prima del riempimento: portalo dopo.
