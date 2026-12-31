# 8.6 Prima di Ottimizza: come preparare il disegno

**Ottimizza disegno** trova la strada, ma la trova dentro il disegno che gli dai: l'ordine dei colori, le distanze fra i pezzi, i tipi di riempimento, i pezzi bloccati. Queste dieci regole preparano il disegno perché Ottimizza possa fare il suo lavoro. Come ragiona è spiegato nella [8.7](08-07-optimise-design.it.md); gli esempi veri sono nella [8.5](08-05-optimise-in-practice.it.md).

I **3 mm** delle regole 3 e 4 sono il valore di base di **Cucitura dritta fino a** ([8.8](08-08-optimise-settings.it.md#cucitura-dritta-fino-a)): un collegamento più corto si cuce sempre. Se nel tuo disegno quel valore è diverso, conta il tuo.

Nelle figure: lo stesso disegno, ottimizzato col programma, così e così no. In blu le quote misurate sui punti; in rosso il filo in vista, con la sua lunghezza sulla stoffa; i rasafili numerati, contando anche quello in fondo al disegno; in azzurro a tratti il filo nascosto sotto un pezzo cucito dopo. Il totale del filo in vista, in alto, è quello del programma, che misura a quinti di tratto: per questo può essere un poco diverso dalla somma dei numeri rossi.

## 1. Decidi prima chi sta sotto e chi sta sopra

L'ordine dei fili lo decidi tu, nella **Sequenza** ([8.1](08-01-sequence.it.md)). **Ottimizza disegno** lavora dentro quell'ordine: non decide quale colore va sopra e quale sotto. Tu scegli l'ordine dei colori, Ottimizza trova la strada.

- **Il colore che cuci prima sta sotto.** Ottimizza tiene i colori nell'ordine della Sequenza; cambia l'ordine dei pezzi di un colore, non quello dei colori.
- **Pensalo prima di ottimizzare:** chi va sopra, chi va sotto, chi deve coprire i passaggi. Un passaggio nascosto passa sotto un pezzo che si cuce dopo ([I passaggi nascosti](08-07-optimise-design.it.md#i-passaggi-nascosti)), mai sotto uno già cucito.
- **Un esempio: due colonne blu ai lati di un riempimento rosso.** Il rosso è largo 30 mm; sui punti, fra le due colonne ci sono 31,8 mm, e ogni colonna sta a 0,9 mm dal rosso.
  - **Blu prima del rosso** (Sequenza: Blu, Blu, Rosso): il blu passa sotto il rosso, che non è ancora cucito, e si collega all'altra colonna; il rosso lo copre. **1 rasafilo**; restano in vista i due pezzetti da 0,9 mm fra colonna e rosso (il programma conta 1,2 mm).
  - **Rosso prima del blu** (Sequenza: Rosso, Blu, Blu): il rosso è già cucito, e il blu non può passargli sotto. I 31,8 mm fra le colonne sono più di **Cucitura dritta fino a**, e il filo si taglia: **2 rasafili**, uno in più.

![Prima il blu: un rasafilo. Prima il rosso: due rasafili](images/08-06-regola-1.it.png)

Un caso da sapere: un oggetto **nascosto** (con l'occhio spento) non si cuce e non separa i colori. Due oggetti dello stesso colore con in mezzo solo un oggetto nascosto sono per Ottimizza un pezzo di colore unico, e li può cucire in qualsiasi ordine; l'oggetto nascosto torna dopo quello che lo precedeva nel disegno.

## 2. Tieni vicini nella Sequenza i pezzi dello stesso filo

Due colonne blu e un riempimento rosso fra le due, come nella regola 1.

- **Così** (Sequenza: Blu, Blu, Rosso): i due blu sono di seguito. Il blu passa sotto il rosso, che si cuce dopo, e si unisce all'altra colonna: **1 rasafilo, 1 cambio colore**.
- **Così no** (Sequenza: Blu, Rosso, Blu): il rosso sta in mezzo. La macchina cambia filo **2 volte** e il secondo blu si riprende da capo.

![Regola 2: i due blu di seguito, un cambio colore; il rosso in mezzo, due](images/08-06-regola-2.it.png)

## 3. Chi copre deve arrivare vicino: meno di 3 mm di tessuto

Il passaggio nascosto corre sotto il pezzo che si cuce dopo; dove quel pezzo non arriva, il filo resta in vista.

- **Così:** fra la colonna blu e il rosso ci sono **1,9 mm** di tessuto, meno di 3. Il blu cuce dritto e si infila sotto il rosso, che ne copre la gran parte: **1 rasafilo**, 3,2 mm di filo in vista.
- **Così no:** il rosso è più stretto e fra colonna e rosso ci sono **4,9 mm**, più di 3. Il filo resterebbe in vista, e Ottimizza taglia: **2 rasafili**.

![Regola 3: 1,9 mm di tessuto, un rasafilo; 4,9 mm, due](images/08-06-regola-3.it.png)

## 4. Pezzi dello stesso filo entro 3 mm, anche fra le righe di una scritta

Quattro colonne blu, una accanto all'altra.

- **Così:** fra una colonna e l'altra ci sono **2,3 mm**, meno di 3. Ottimizza le cuce tutte di seguito: **1 rasafilo**; i tratti corti fra le colonne restano in vista (6,6 mm in tutto).
- **Così no:** **3,8 mm**, più di 3: un rasafilo dopo ogni colonna, **4 rasafili**.

Vale per ogni collegamento, anche quello dalla fine di una riga di una scritta alla riga dopo.

![Regola 4: 2,3 mm fra le colonne, un rasafilo; 3,8 mm, quattro](images/08-06-regola-4.it.png)

## 5. Un blu solo, non due quasi uguali

Due blu quasi uguali, per la macchina, sono due fili.

- **Così:** le quattro colonne nello stesso blu si cuciono di seguito: **1 rasafilo, nessun cambio colore**.
- **Così no:** **Blu** e **Blu simile** alternati. La macchina cambia filo **3 volte**.

![Regola 5: un blu solo, nessun cambio colore; due blu quasi uguali, tre cambi](images/08-06-regola-5.it.png)

## 6. Il contorno per ultimo

Due colonne blu dentro un contorno rosso a punto dritto.

- **Così** (Sequenza: Blu, Blu, Rosso): il blu corre lungo il contorno, a 0,9 mm dalle colonne, e il contorno cucito dopo lo copre: **1 rasafilo**, 1,3 mm di filo in vista.
- **Così no** (Sequenza: Rosso, Blu, Blu): il contorno è già cucito e non copre più niente. Fra le colonne ci sono 9,8 mm, più di 3: si taglia, **2 rasafili**.

![Regola 6: il contorno per ultimo, un rasafilo; per primo, due](images/08-06-regola-6.it.png)

## 7. Blocca solo ciò che deve restare fermo

Un pezzo bloccato ([8.4](08-04-organize.it.md#bloccare)) resta com'è: Ottimizza non lo riordina e non cambia dove comincia e dove finisce.

- **Così:** niente di bloccato. Ottimizza sceglie ordine, partenze e arrivi e cuce le quattro colonne di seguito: **1 rasafilo**.
- **Così no:** le stesse colonne, tutte bloccate. Ognuna resta com'era, e si taglia ogni volta: **4 rasafili**.

![Regola 7: niente di bloccato, un rasafilo; tutto bloccato, quattro](images/08-06-regola-7.it.png)

## 8. Per i collegamenti scegli il tatami

Di un riempimento **Tatami** Ottimizza sceglie da dove entrare e da dove uscire. Gli altri riempimenti restano come sono.

- **Così:** due colonne blu e, in mezzo, un riempimento **Tatami** dello stesso blu. Un filo solo: **1 rasafilo**.
- **Così no:** lo stesso riempimento in **Contorno**. Resta com'è: **3 rasafili**, due in più.

![Regola 8: il tatami, un rasafilo; il riempimento Contorno, tre](images/08-06-regola-8.it.png)

## 9. Ottimizza alla fine

**Ottimizza disegno** si usa una volta, sul disegno finito. Un disegno ottimizzato è bloccato: per cambiarlo, prima **De-ottimizza** ([8.9](08-09-after-optimise.it.md#de-ottimizza)), poi modifica, poi ottimizza di nuovo.

## 10. Non ti piace il risultato? De-ottimizza, cambia l'ordine, ottimizza di nuovo

**De-ottimizza** ([8.9](08-09-after-optimise.it.md#de-ottimizza)) riporta il disegno com'era prima di Ottimizza. Cambia l'ordine nella **Sequenza** ([8.1](08-01-sequence.it.md)), o il disegno secondo le regole qui sopra, e ottimizza di nuovo.
