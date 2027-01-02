# 10.4 Simulazione della cucitura

L'**anteprima della cucitura** mostra il ricamo che si forma punto per punto, nell'ordine in cui la macchina lo cuce. Sotto la tela si apre una linea del tempo con una riga per ogni blocco di colore, i rasafilo, i cambi del filo e gli stop.

Serve per controllare l'ordine di cucitura prima di esportare, per trovare un punto preciso del disegno, per sapere quanto tempo resta a un certo punto della cucitura, e per registrare un video da mostrare al cliente.

## Aprire l'anteprima

- Il pulsante **Anima** nella barra in basso («Anima la cucitura, con una linea del tempo dei blocchi di colore», [1.2](01-02-workspace.it.md#10-la-barra-in-basso)).

Il pulsante è spento se il disegno non ha punti. Mentre l'anteprima è aperta il pulsante è evidenziato: un altro clic la chiude.

**Anima** apre l'anteprima e comincia subito a cucire dall'inizio del disegno. Se la tela era nella vista **Vettori**, passa alla vista **Realistico** ([2.3](02-03-viewing.it.md#i-modi-di-visualizzazione)).

## Passo per passo

1. Clicca **Anima**. Sulla tela si vedono solo i punti già cuciti; un pallino segna dove si trova l'ago.
2. Clicca **Pausa** per fermarti, **Riproduci** per ripartire.
3. Per andare in un punto preciso, clicca o trascina sulla linea del tempo.
4. Per andare all'inizio di un blocco di colore, clicca il suo nome nella colonna di sinistra.
5. Per chiudere, clicca la × in alto a destra, premi `Esc` o clicca di nuovo **Anima**.

Anche un clic sulla tela, con l'anteprima in pausa, la chiude.

## La barra in alto

Da sinistra:

| Parte | Cosa mostra o fa |
|---|---|
| **All'inizio (Inizio)** | Porta l'ago al primo punto |
| **Blocco di colore precedente (Maiusc+←)** | All'inizio del blocco di colore; se sei già lì, all'inizio di quello prima |
| **Riproduci** / **Pausa** | Fa partire o ferma la cucitura |
| **Blocco di colore successivo (Maiusc+→)** | All'inizio del blocco di colore dopo |
| **Alla fine (Fine)** | Porta l'ago all'ultimo punto |
| **Punti** | «Punti cuciti finora», e dopo la barra i punti di tutto il disegno |
| **Percentuale** | Quanto del disegno è cucito |
| **Tempo** | Il tempo di macchina fino a quel punto, e dopo la barra il tempo di tutto il disegno (minuti:secondi). È il «Tempo di macchina a … ppm, con rasafilo e cambi del filo» |
| **Rimanenti** | Quanto tempo manca alla fine: «… rimanenti» |
| **Blocco attuale** | Il colore, il numero e il nome del blocco che si sta cucendo |
| **Zoom della linea del tempo** | **Riduci**, **Adatta** («Adatta tutta la cucitura»; con lo zoom mostra il fattore, per esempio 4×), **Ingrandisci**. Con `Ctrl`+rotella sulla linea del tempo |
| **Velocità** | «Velocità di riproduzione (punti al secondo)» |
| **Segui l'ago** | «Segui l'ago: tienilo in vista sulla tela» |
| **Video** | «Registra un video dell'anteprima» |
| **×** | Chiude l'anteprima |

Il tempo usa la velocità della macchina e i tempi del rasafilo e del cambio del filo della macchina del disegno (scheda **Disegno**, sezione **Stima dei tempi**).

## La linea del tempo

**A sinistra**, in alto, ci sono quanti blocchi di colore ha il disegno («… blocchi») e quanti tagli del filo («Tagli del filo: rasafilo e cambi del filo»). Sotto, una riga per blocco: il colore, il numero, il nome del filo, i punti e il tempo del blocco. Il blocco che si sta cucendo è evidenziato. Un clic sulla riga porta l'ago all'inizio del blocco.

I colori di una sfumatura ([4.9](04-09-gradients.it.md)) hanno l'icona della sfumatura, e una parentesi unisce le righe vicine della stessa sfumatura.

**A destra**, in alto c'è un righello che conta i punti, con una striscia dei colori nell'ordine di cucitura: la parte già cucita è a colori pieni. Sotto, ogni blocco è una barra, al suo posto nel tempo:

- le lineette sottili sulla barra sono i rasafilo;
- alla fine della barra un'icona dice cosa succede dopo: «Rasafilo e cambio del filo», oppure «La macchina si ferma»;
- uno stop dentro il blocco ha la sua icona: «Qui la macchina si ferma»;
- la barra si riempie mentre il blocco viene cucito.

Passando con il puntatore sulla linea del tempo, un'etichetta dice quanti punti e quanto tempo ci sono fino a lì. La linea verticale è l'ago.

Il bordo in alto del pannello si trascina per cambiarne l'altezza («Trascina per ridimensionare»). Il programma ricorda l'altezza.

## Le opzioni

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Velocità** | Quanti punti al secondo cuce l'anteprima. **Auto** cuce tutto il disegno in circa 12 secondi, e mai meno di 300 punti al secondo | Auto | **Auto**, oppure sette velocità fisse da 50 a 5000 punti al secondo |
| **Segui l'ago** | Tiene l'ago in vista: quando esce dalla parte centrale della tela, la vista lo segue | spento | acceso, spento |

Il programma ricorda la velocità e **Segui l'ago**.

## Tasti

Mentre l'anteprima è aperta:

| Azione | Come |
|---|---|
| Un punto avanti, un punto indietro | `→` e `←` |
| Blocco di colore successivo, precedente | `Maiusc+→` e `Maiusc+←` |
| All'inizio, alla fine | `Inizio` e `Fine` |
| Chiudere l'anteprima | `Esc` |
| Zoom della linea del tempo | `Ctrl`+rotella sulla linea del tempo |

`←`, `→`, `Inizio` e `Fine` fermano la cucitura. Con l'anteprima aperta `←` e `→` non spostano gli oggetti selezionati; `↑` e `↓` li spostano come sempre.

## Registrare un video

1. Clicca **Video**: nella barra in basso, oppure nella barra in alto dell'anteprima.
2. Il programma dice «Registrazione della cucitura…» e cuce tutto il disegno dall'inizio, alla velocità scelta. Se la tela era nella vista **Vettori**, passa alla vista **Realistico**.
3. Alla fine scegli dove salvare il video: un file WebM, o MP4 dove il WebM non si può registrare.

Il video riprende la tela così come la vedi: prima di registrare, scegli lo zoom e la vista. Una velocità più bassa dà un video più lungo.

Se il sistema non sa registrare video, il programma dice «La registrazione video non è supportata qui».

## Esempio: controllare l'ordine dei colori

![Anima al secondo blocco, con la colonna dei blocchi](images/10-04-esempio-ordine-colori.it.png)

1. Apri un disegno con almeno tre colori.
2. Clicca **Anima** e scegli la velocità **Auto**.
3. Guarda la colonna di sinistra: ogni riga è un blocco di colore. Se lo stesso filo compare in due righe, quel colore si cuce in due volte.
4. Clicca la riga del secondo blocco: l'ago va all'inizio del blocco, e sulla tela vedi cosa è già cucito.
5. Premi `→` qualche volta per avanzare di un punto alla volta.
6. Premi `Esc` per chiudere. Per cambiare l'ordine usa la **Sequenza** ([8.1](08-01-sequence.it.md)) o **Ottimizza** ([8.3](08-03-order.it.md#ottimizzare-lordine)).

## Errori tipici

- **«Il pulsante Anima è grigio».** Il disegno non ha punti.
- **«Premo le frecce e l'oggetto non si sposta».** Con l'anteprima aperta `←` e `→` muovono l'ago. Chiudi l'anteprima con `Esc`.
- **«Ho cliccato sulla tela e l'anteprima si è chiusa».** In pausa, un clic sulla tela la chiude. Riaprila con **Anima**: riparte dall'inizio.
- **«L'anteprima va troppo veloce».** Scegli una velocità più bassa, per esempio 100/s.
- **«L'ago esce dallo schermo».** Accendi **Segui l'ago**.
- **«Il tempo è diverso da quello della mia macchina».** Il tempo dipende dalla velocità e dai tempi di rasafilo e cambio del filo della macchina del disegno: controllali nella scheda **Disegno**, sezione **Stima dei tempi**.
