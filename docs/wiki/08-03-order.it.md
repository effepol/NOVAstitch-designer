# 8.3 Ordine e percorsi

La macchina cuce gli oggetti uno dopo l'altro, nell'ordine della **Sequenza** ([8.1](08-01-sequence.it.md)): il primo in alto è il primo cucito. Ciò che è cucito dopo va **sopra** ciò che è cucito prima. Per questo l'ordine decide cosa si vede, quanti cambi colore ci sono e quanti salti e tagli fa la macchina.

L'ordine si cambia a mano, oppure lo fa il programma con **Ottimizza**. I comandi del menu **Tracciato ▸ Percorso** uniscono invece linee e colonne in un solo percorso, per togliere salti.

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

## Ottimizzare l'ordine

**Ottimizza** riordina tutto il disegno per avere meno cambi colore e meno spostamenti dell'ago.

- Il pulsante **Ottimizza** nella barra del disegno («Riordina per ridurre cambi colore e salti (mantiene la sovrapposizione)»);
- **Punto ▸ Ottimizza l'ordine di cucitura** («Meno cambi colore, salti e rasafilo»).

### Passo per passo

1. Clicca **Ottimizza**.
2. Il programma riordina gli oggetti e dice cosa ha guadagnato, per esempio: «Ottimizzato: cambi colore 5 → 2, spostamenti 310 → 140 mm».
3. Controlla il risultato nella **Sequenza** e nella vista punti (`2`). Se non ti piace, `Ctrl+Z`.

### Cosa non cambia

**Ottimizza** non cambia cosa sta sopra a cosa. Due oggetti che si sovrappongono restano nel loro ordine:

- se hanno fili diversi;
- se hanno lo stesso filo ma l'ordine si vede: tipi di punto diversi, oppure quello sopra è una linea, un satin, un oggetto a punti manuali o un'applicazione, oppure uno dei due ha lo stop dopo.

Gli altri oggetti dello stesso filo si possono spostare liberamente. Il programma tiene insieme lo stesso filo il più a lungo possibile e, dentro un filo, sceglie l'oggetto più vicino. Due fili con lo stesso colore, la stessa marca e lo stesso codice contano come un colore solo.

Gli oggetti nascosti vanno in fondo, nel loro ordine.

## I percorsi automatici

Il menu **Tracciato ▸ Percorso** ha tre voci. Tutte aprono la finestra **Percorso**, ognuna sulla sua scheda: **Punto dritto**, **Colonne satin**, **Salti**.

### Punto dritto

**Percorso automatico del punto dritto…** (attiva solo se tra gli oggetti selezionati c'è una linea in punto dritto): «Un solo tracciato attraverso le linee in punto dritto selezionate, cucito due volte dove passa».

Le linee con lo stesso filo e le stesse impostazioni diventano **un solo oggetto**, al posto della prima. Le linee con filo o impostazioni diverse fanno un percorso a parte.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Andata e ritorno** | «Redwork: ogni linea cucita due volte, una per verso — un solo tracciato, senza salti». Il tracciato finisce dove è iniziato | spento | acceso, spento |

Spento: «Le linee vengono unite nel minor numero possibile di tracciati; dove il percorso deve passare, cuce due volte sopra una linea.» Il pulsante **Percorso** esegue.

### Colonne satin

**Percorso automatico delle colonne satin…** (attiva solo se tra gli oggetti selezionati c'è un satin): «Un solo ordine di cucitura attraverso i satin selezionati, tagliati dove il percorso gira, con percorsi a punto dritto sotto invece dei salti». «Le linee a punto dritto nella selezione indicano dove il percorso può passare.»

Il risultato è un gruppo nuovo, al posto delle colonne.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Rasafilo** | «Rasafilo tra le parti che non si toccano, invece di un salto» | spento | acceso, spento |
| **Mantieni l'ordine** | «Mantieni l'ordine della selezione — dividi solo i satin e aggiungi i percorsi sotto» | spento | acceso, spento |
| **Tieni gli originali** | «Tieni i satin originali (nascosti) per modificarli in seguito» | spento | acceso, spento |

### Salti

**Salti in punto dritto…**: «I salti corti tra oggetti dello stesso colore diventano punti dritti». Tra due oggetti dello stesso filo, cuciti uno dopo l'altro, il programma aggiunge una linea in punto dritto che va dalla fine del primo all'inizio del secondo. Non lo fa dopo un oggetto con **Rasafilo dopo** o **Stop dopo**.

Vale per gli oggetti selezionati, o per tutto il disegno se non c'è selezione. Il pulsante è **Converti i salti**.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Più corto** | «I salti più corti di così restano salti (la macchina li cuce comunque)» | 1 mm | da 0 mm a **Più lungo** |
| **Più lungo** | «I salti più lunghi restano salti e vengono tagliati» | 15 mm | da **Più corto** a 100 mm |

La finestra ricorda le opzioni.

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

1. Apri un disegno in cui i colori si alternano nella **Sequenza**: rosso, blu, rosso, blu, e un bordo nero.
2. Guarda i colori nella barra in basso: ci sono più blocchi dello stesso colore.
3. Clicca **Ottimizza**. Il programma dice quanti cambi colore ha tolto.
4. Nella **Sequenza** gli oggetti dello stesso colore ora sono vicini, dove la sovrapposizione lo permette.
5. Il bordo nero deve essere cucito per ultimo: selezionalo e premi `Ctrl+Maiusc+]`.
6. Premi `2` e accendi **Percorso ago** per controllare.

## Errori tipici

- **«Ottimizza non mette insieme tutti i rossi».** Un oggetto rosso si sovrappone a uno di un altro colore: per non cambiare cosa sta sopra, deve restare dov'è.
- **«Ho premuto Cuci dopo e l'oggetto si è spostato di un posto solo».** **Cuci dopo** sposta di un posto; per mandarlo in fondo usa **Cuci per ultimo (in primo piano)**.
- **«Il contorno è sparito sotto il riempimento».** È cucito prima del riempimento: portalo dopo.
- **«Percorso automatico è grigio».** Nella selezione non ci sono linee in punto dritto (o satin, per le colonne).
- **«Salti in punto dritto dice che non ci sono salti».** «Nessun salto tra 1 e 15 mm nello stesso filo»: gli oggetti hanno fili diversi, o i salti sono più corti o più lunghi dei limiti.
