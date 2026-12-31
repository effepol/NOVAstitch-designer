# 5.1 Colonna satin

Lo strumento **Colonna satin** (`S`) disegna una colonna satin come la **Penna** disegna un tracciato ([3.2](03-02-pen.it.md)): clicchi i punti della linea centrale e la colonna si allarga attorno, già in satin. La larghezza si sceglie prima di mettere ogni punto, e può cambiare da un punto all'altro.

Le impostazioni del satin (densità, sottopunto, compensazione…) sono spiegate in [4.4](04-04-satin.it.md).

## Aprire lo strumento

- Tasto `S`;
- **Strumenti ▸ Colonna satin**;
- il pulsante nella barra degli strumenti.

## Passo per passo

1. Premi `S`. Accanto al puntatore il programma scrive la larghezza: «Satin 3,00 mm · clic per gli angoli, trascina per le curve».
2. **Clicca** per mettere un punto d'angolo; **trascina** per mettere un punto di curva, come con la Penna.
3. Prima di mettere il punto successivo puoi cambiare la larghezza con la rotella del mouse o con i tasti `[` e `]`. Sulla tela si vede la colonna come verrà.
4. Per cambiare la larghezza di un punto già messo, porta il puntatore sopra il punto e gira la rotella: «Larghezza del punto … mm».
5. Per finire:
   - **chiudere la colonna**: clicca il primo punto (servono almeno tre punti, oppure due se uno è un punto di curva);
   - **lasciarla aperta**: premi `Invio` o `Esc`, oppure clicca l'ultimo punto.

Dopo aver finito, lo strumento resta attivo per la colonna successiva.

Se tutti i punti hanno la stessa larghezza, la colonna è fatta di **una linea sola**, la linea centrale, e la sua larghezza è l'opzione **Larghezza** del satin. Se le larghezze sono diverse, il programma fa una colonna a **due binari**: i due bordi, alla distanza scelta punto per punto ([4.4](04-04-satin.it.md)).

## Tasti mentre disegni

| Azione | Come |
|---|---|
| Punto d'angolo | Clic |
| Punto di curva | Trascina |
| Angoli di 15° rispetto al punto precedente | `Maiusc`+clic |
| Spezzare le maniglie | `Alt`+trascina mentre metti il punto |
| Spostare il punto mentre lo metti | Mentre trascini, tieni premuto `Spazio` |
| Non agganciarsi ai punti esistenti | Tieni premuto `Ctrl` |
| Larghezza del punto successivo | Rotella, oppure `[` e `]`: 0,1 mm alla volta, con `Maiusc` 0,5 mm |
| Larghezza di un punto già messo | Rotella con il puntatore sopra il punto |
| Togliere l'ultimo punto | `Backspace` |
| Aggiungere un punto sulla colonna | Clic su un tratto già disegnato |
| Spostare un punto già messo | Trascinalo |
| Angolo ↔ morbido | Doppio clic su un punto |
| Eliminare un punto | `Alt`+clic sul punto |
| Finire | `Invio`, `Esc`, o clic sull'ultimo punto |
| Chiudere | Clic sul primo punto |

Con `Ctrl` premuto la rotella non cambia la larghezza ma ingrandisce la vista.

## Le opzioni

Nella barra contestuale, mentre lo strumento è attivo:

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Larghezza** («Larghezza del punto successivo (rotella o [ ])») | La larghezza dei punti che metterai | 3 mm | da 0,3 a 15 mm |

Accanto al campo la barra ricorda i comandi: «Trascina per le curve · rotella su un punto per cambiarne la larghezza · clicca un segmento per aggiungere un punto · Alt-clic per eliminare · clicca il primo punto per chiudere». Il programma ricorda la larghezza.

## Continuare una colonna

Seleziona una colonna satin aperta di una linea sola, scegli la **Colonna satin** e clicca una delle sue estremità («Clicca per continuare questo tracciato»). Il programma dice «Il tracciato continua — Invio per finire». La colonna tiene colore e impostazioni.

## Dopo

- La larghezza di una colonna di una linea sola si cambia nel pannello **Proprietà** ([4.4](04-04-satin.it.md)), oppure con lo strumento **Seleziona**: con la colonna selezionata, `[` e `]` la cambiano di 0,2 mm (con `Maiusc` 0,6 mm).
- I punti si spostano con **Modifica nodi** ([3.4](03-04-nodes.it.md)).
- La direzione dei punti si guida con lo strumento **Direzioni** ([4.8](04-08-direction.it.md)); gli angoli vivi con i pulsanti degli angoli ([5.4](05-04-corners.it.md)).

## La penna satin: una colonna dalla linea di mezzo

Con la **Penna satin** non disegni i due bordi: tracci la linea di mezzo e dai uno spessore a ogni nodo. Esce una colonna satin vera, con i due bordi e i pioli. Varietà, sottopunto, angoli, Dividi e dirigi e Ottimizza valgono come per ogni satin.

Il pulsante **Penna satin** sta nella colonna degli strumenti, subito dopo quello del satin. Non è la **Penna** dei tracciati (`P`, [3.2](03-02-pen.it.md)): quella disegna un tracciato, la penna satin una colonna satin.

| Mentre tracci | Che cosa fa |
|---|---|
| Clic | Un nodo |
| Trascina | Una curva |
| Rotellina o `[` `]` sul nodo | Lo spessore del nodo |
| `Invio`, o un clic sull'ultimo nodo | Fine: esce la colonna |

Il pannello **Penna satin** ha:
- **Spessore**: quello del **Nodo scelto** e quello di **Tutti i nodi**. Fra due nodi lo spessore passa piano dall'uno all'altro;
- **Capi**: **Inizio** e **Fine**, ognuno **Tondo** o **Dritto**. «Dritto» è tagliato in squadra sulla linea di mezzo;
- **Nodo**: **Spigolo vivo**, **Sì** o **No**.

Se a un nodo la curva è più stretta di metà spessore, il pannello lo dice: dentro la curva i punti si accavallano. Allarga la curva o assottiglia.

**Doppio clic** su una colonna fatta con la penna satin la riapre con la penna satin, con i suoi nodi, spessori e capi. Se la colonna è stata cambiata con altri strumenti, prima il programma chiede: **Riapri con la penna satin** (quel lavoro si perde) o **Lascia com'è**. La penna satin si salva nel file `.nsd`, e la colonna si riapre così anche dopo averla salvata e riaperta.

## Esempio: una colonna che si assottiglia

![La colonna da 4 a 1,5 mm, in vista punti e cucita](images/05-01-esempio-assottiglia.it.png)

1. Premi `S`. Con la rotella porta la larghezza a `4` mm.
2. Clicca il primo punto.
3. Trascina il secondo punto per fare una curva.
4. Gira la rotella all'indietro fino a `1,5` mm e clicca il terzo punto.
5. Premi `Invio`: la colonna va da 4 a 1,5 mm, a due binari.
6. Premi `2` per la vista punti e controlla la colonna.

## Errori tipici

- **«Giro la rotella e la vista non si ingrandisce».** Con la **Colonna satin** la rotella cambia la larghezza: per ingrandire tieni premuto `Ctrl`.
- **«Ho cambiato la larghezza ma la colonna già fatta non cambia».** La larghezza nella barra vale per i punti che metterai. Per una colonna finita usa il pannello **Proprietà**, o per una colonna a due binari **Modifica nodi**.
- **«Nel pannello non vedo la Larghezza».** I punti avevano larghezze diverse: la colonna è a due binari, e la larghezza è la distanza tra i binari.
- **«Premo Esc e la colonna resta».** `Esc` finisce la colonna, non la annulla. Per toglierla, dopo averla finita, usa `Ctrl+Z`.
- **«Il punto salta su un altro punto».** È l'aggancio ai punti: tieni premuto `Ctrl` mentre clicchi.
