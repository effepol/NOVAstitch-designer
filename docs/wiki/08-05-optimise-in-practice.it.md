# 8.5 Ottimizza in pratica

Disegni veri, prima e dopo **Ottimizza disegno**: i rasafili segnati sul disegno, le misure, la strada dell'ago e due righe su che cosa ha fatto. Le misure sono del programma (Ottimizza); come preparare un disegno tuo è nella [8.6](08-06-before-optimise.it.md), come ragiona Ottimizza nella [8.7](08-07-optimise-design.it.md).

<!-- B99 secondo giro: «File ▸ Apri un esempio…» tolto, perché sulla testa di r-motore 146b484d quel comando non c'è. Quando i disegni degli esempi entrano nel programma, va rimesso. -->

## GRAND HOTEL

«GRAND HOTEL DE LA LUNEL» su quattro righe, in **Mattone**, lettere di 7,6 mm, un filo solo. **Rasafili da 17 a 1**: prima quasi ogni lettera finisce con un taglio; dopo, l'unico rasafilo è quello finale, alla fine della E di LUNEL.

![GRAND HOTEL prima e dopo Ottimizza: 17 rasafili e 2,2 mm di filo in vista prima, 1 rasafilo e 26,0 mm dopo](images/08-05-grand-hotel-coppia.it.png)

Il prezzo è il filo in vista, da 2,2 a 26,0 mm, in tratti corti fra le lettere. I punti scendono da 3579 a 3419.

![La strada dell'ago in GRAND HOTEL, sei pannelli nell'ordine in cui cuce](images/08-05-grand-hotel-percorso.it.png)

Per passare da una riga all'altra senza tagliare, Ottimizza lascia alcune lettere a metà e le finisce al ritorno: la E di DE e la A di LA sono cucite in più riprese ([Colonne cucite in più parti](08-07-optimise-design.it.md#colonne-cucite-in-più-parti), nella 8.7).

![La E di DE, cucita in due riprese](images/08-05-grand-hotel-lettera-e.it.png)

![La A di LA, cucita in due riprese](images/08-05-grand-hotel-lettera-a.it.png)

## La bandiera

Cinque fili: righe bianche, righe rosse, campo blu, stelle bianche, bordo oro. **Rasafili da 29 a 1**: le righe, il campo e il bordo vanno di seguito, e le stelle sono cucite da una all'altra senza tagliare.

![La bandiera prima e dopo Ottimizza: 29 rasafili e 3,9 mm di filo in vista prima, 1 rasafilo e 77,8 mm dopo](images/08-05-bandiera-coppia.it.png)

Il prezzo dei 28 rasafili in meno è il **filo bianco fra stella e stella, che si vede** sul blu: 77,8 mm in tutto, in tratti più corti di **Cucitura dritta fino a** (3 mm). Chi non lo vuole abbassa quel valore: a 1,5 mm il filo in vista scende a 1,2 mm, con 28 rasafili.

![La strada dell'ago nella bandiera, un pannello per filo](images/08-05-bandiera-percorso.it.png)

## Dieci patch nello stesso telaio

Dieci cornici satin, ognuna con una stella in tatami, un filo solo, disegnate un oggetto dopo l'altro. **Rasafili da 50 a 10**: ogni patch è cucita tutta di fila.

![Le dieci patch prima e dopo Ottimizza (50 rasafili prima, 10 dopo) e la strada dell'ago](images/08-05-dieci-patch-coppia.it.png)

Fra una patch e l'altra ci sono 11 mm o più, oltre i 3 mm di **Cucitura dritta fino a**: lì si taglia, ed è giusto così. Dentro ogni patch, fra la stella e la cornice, si vedono circa 2,7 mm di punto dritto (26,8 mm in tutto) invece di un rasafilo.

## Un disegno già a posto

Quattro righe a punto dritto, ognuna comincia dove finisce la precedente: un rasafilo solo, alla fine. Ottimizza non trova una strada migliore, dice «Nessun miglioramento trovato» e **lascia il disegno com'è. Non è un errore.**

![Le quattro righe prima e dopo: 1 rasafilo, niente cambia](images/08-05-gia-a-posto-coppia.it.png)

## Dividi e dirigi, poi Ottimizza
<!-- B106.3, da attivare quando è unita la correzione della «k» di m (sua B189, ramo claude/m-k-angolo; non unita in r-motore 5ab58de1): sostituire la frase sotto e i numeri, rimisurati, con «Qui Ottimizza non migliora quasi più niente: la «k» divisa con Dividi e dirigi si cuce già bene, con 1 rasafilo e [n] mm di filo in vista prima di Ottimizza.» Oggi i numeri sono 18,1 → 0,4 mm, quindi la frase non vale ancora. -->

La «k» di [5.3](05-03-split-direct.it.md), alta 70 mm, divisa con **Dividi e dirigi**. Ottimizza tiene l'unico rasafilo, quello finale, e nasconde i passaggi sotto le colonne cucite dopo: **filo in vista da 18,1 a 0,4 mm**, pezzi sopra il cucito oltre 1 mm da 3 a 0. Costa 22 punti in più.

![La «k» dopo Dividi e dirigi e dopo Ottimizza, e la strada dell'ago](images/08-05-dividi-e-dirigi-coppia.it.png)

## AUTO trasporti

Due parole in **Trave** e una linea a colonna satin in mezzo, un filo solo. **Rasafili da 15 a 2**: le lettere sono cucite di seguito, passando dentro le colonne e sotto la linea. Il filo in vista va da 0,0 a 18,4 mm, in tratti corti fra le lettere.

![AUTO trasporti prima e dopo Ottimizza: 15 rasafili prima, 2 dopo](images/08-05-auto-trasporti-coppia.it.png)

Restano due rasafili: quello finale e uno fra il puntino della «i» e la linea. Il puntino sta a 1 mm dalla linea, ma il filo esce dal fondo del puntino e la linea comincia da un capo: il salto è di 4,47 mm, oltre i 3 mm di **Cucitura dritta fino a**.

![La strada dell'ago in AUTO trasporti, in tre pannelli](images/08-05-auto-trasporti-percorso.it.png)

## Ottimizza e i cappelli

**Ottimizza non tiene conto dei cappelli.** Un cappello si cuce dal centro verso i lati e dal basso verso l'alto, per non spostare il tessuto. **Ottimizza disegno** cerca la strada con meno tagli e non guarda quell'ordine. Per un cappello non è lo strumento giusto: l'ordine si fa ancora a mano, nella **Sequenza** ([8.1](08-01-sequence.it.md)). È un limite dello strumento, non un difetto.
