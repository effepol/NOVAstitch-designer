# 10.3 Toppe in griglia

Una **griglia di toppe** ripete un disegno in righe e colonne nello stesso telaio, per cucire più toppe in una volta sola. Il disegno selezionato resta dov'è, come primo pezzo in alto a sinistra; le copie si mettono accanto, verso destra e verso il basso.

Ogni copia è un oggetto normale e indipendente: puoi cambiarla senza toccare le altre. La griglia ricorda solo quali oggetti stanno in quale pezzo, per decidere l'ordine di cucitura: quale pezzo prima, e se cucire un colore alla volta su tutti i pezzi o un pezzo intero alla volta.

## Aprire il pannello

La griglia si fa nel pannello **Toppe**:

- **Visualizza ▸ Toppe**: il pannello si aggiunge alle schede del pannello di sinistra, con l'icona di uno scudo. La × sulla scheda lo chiude.

In alto nel pannello ci sono le **Forme base** della libreria ([3.7](03-07-library.it.md)); sotto, la sezione **Griglia di toppe**.

C'è anche **Oggetto ▸ Crea toppe dalla selezione**, in fondo al menu: fa la griglia con le impostazioni scritte nel pannello **Toppe**. Senza selezione la voce è spenta.

## Passo per passo

1. Seleziona tutti gli oggetti del disegno da ripetere: per esempio il fondo, il bordo e la scritta di una toppa.
2. Apri **Visualizza ▸ Toppe**. La sezione **Griglia di toppe** dice: «Seleziona il disegno da ripetere: resta fermo come primo pezzo, in alto a sinistra.»
3. Scrivi le **Righe** e le **Colonne**. Sotto, il programma dice quanti pezzi saranno: «… pezzi in tutto, compreso l'originale».
4. Scrivi la **Distanza orizzontale** e la **Distanza verticale**: lo spazio tra i bordi di due pezzi vicini.
5. Scegli l'**Ordine dei pezzi** e i **Colori** (vedi sotto).
6. Clicca **Crea le toppe**.

Le copie prendono il nome dell'oggetto seguito dal posto nella griglia, riga e colonna: per esempio «Fondo 2.3» è la copia del Fondo nella seconda riga, terza colonna. Un clone collegato, copiato nella griglia, diventa un oggetto normale.

La griglia è un passo solo di `Ctrl+Z`.

Se la griglia esce dal telaio, nel pannello compare: «La griglia di toppe esce dal telaio di … mm in orizzontale e … mm in verticale. Vuoi centrarla?», con i pulsanti **Centra nel telaio** e **Lascia così**.

## Le opzioni

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Righe** | Quanti pezzi in verticale, compreso l'originale | 2 | da 1 a 20 |
| **Colonne** | Quanti pezzi in orizzontale, compreso l'originale | 2 | da 1 a 20 |
| **Distanza orizzontale** | Lo spazio tra il bordo destro di un pezzo e il bordo sinistro del successivo | 5 mm | da 2 mm in su |
| **Distanza verticale** | Lo spazio tra il bordo in basso di un pezzo e il bordo in alto di quello sotto | 5 mm | da 2 mm in su |
| **Ordine dei pezzi** | In che ordine la macchina passa da un pezzo all'altro | **Per righe** | **Per righe**, **A serpentina** |
| **Colori** | Come si raggruppano i colori | **Un colore alla volta su tutti i pezzi** | **Un colore alla volta su tutti i pezzi**, **Un pezzo intero alla volta** |

Servono almeno due pezzi: con 1 riga e 1 colonna **Crea le toppe** resta spento.

### L'ordine dei pezzi

- **Per righe**: la prima riga da sinistra a destra, poi la seconda da sinistra a destra, e così via.
- **A serpentina**: la prima riga da sinistra a destra, la seconda da destra a sinistra, la terza di nuovo da sinistra a destra. La macchina non deve tornare a sinistra a ogni riga.

### I colori

- **Un colore alla volta su tutti i pezzi**: il primo colore su tutti i pezzi, poi il secondo su tutti i pezzi, e così via. I colori sono in fila nell'ordine in cui compaiono la prima volta. Meno cambi colore.
- **Un pezzo intero alla volta**: un pezzo con tutti i suoi colori, poi il pezzo successivo.

In tutti e due i casi i pezzi si seguono nell'**Ordine dei pezzi** scelto. Nella **Sequenza** ([8.1](08-01-sequence.it.md)) gli oggetti della griglia stanno tutti insieme, dove stava il primo di loro.

## Le griglie del disegno

Sotto **Crea le toppe**, il pannello elenca le **Griglie di toppe nel disegno**. Per ogni griglia:

| Parte | Cosa mostra o fa |
|---|---|
| «Griglia … × …» | Le righe e le colonne della griglia |
| **Ordine dei pezzi** | Cambia l'ordine dei pezzi di questa griglia |
| Le due scelte dei colori | **Un colore alla volta su tutti i pezzi** e **Un pezzo intero alla volta**, ognuna con quanti cambi colore fa la griglia («… cambi colore») e il tempo di cucitura del disegno con quella scelta («circa … min»). Il clic sceglie |
| **Centra nel telaio** | Sposta tutta la griglia al centro del telaio |

Ogni cambio è un passo di `Ctrl+Z`, e rimette in ordine gli oggetti della griglia nella **Sequenza**.

Quando cambi l'ordine o i colori di una griglia, o la centri:

- gli oggetti della griglia che hai eliminato escono dalla griglia; una griglia rimasta senza oggetti sparisce;
- un oggetto che non è in nessuna griglia, cucito dopo il primo oggetto della griglia e con il centro dentro la griglia, entra nel pezzo dove sta il suo centro. Così puoi aggiungere a un pezzo, per esempio, un nome diverso per ogni toppa.

Righe, colonne e distanze di una griglia già fatta non si cambiano: annulla con `Ctrl+Z` e rifai la griglia.

## Esempio: sei toppe rotonde

![Sei toppe rotonde al centro del telaio](images/10-03-esempio-sei-toppe.it.png)

1. Disegna un cerchio di 30 mm con un bordo satin, oppure prendi il **Cerchio** dalle **Forme base** con **Larghezza** e **Altezza** `30` ([3.7](03-07-library.it.md)). Scegli un telaio abbastanza grande per sei cerchi ([1.3](01-03-new-design.it.md#il-telaio)).
2. Seleziona il fondo e il bordo.
3. Apri **Visualizza ▸ Toppe**. In **Griglia di toppe** scrivi **Righe** `2`, **Colonne** `3`: «6 pezzi in tutto, compreso l'originale».
4. Lascia le distanze a 5 mm, **Per righe** e **Un colore alla volta su tutti i pezzi**.
5. Clicca **Crea le toppe**. A destra e sotto il cerchio compaiono le copie.
6. In **Griglie di toppe nel disegno** confronta i cambi colore delle due scelte dei colori.
7. Clicca **Centra nel telaio**.

## Errori tipici

- **«Crea le toppe è grigio».** Non c'è niente di selezionato, oppure righe e colonne fanno un pezzo solo.
- **«Il programma dice: Non posso creare le toppe».** Un oggetto selezionato è già in un'altra griglia di toppe: un oggetto può stare in una griglia sola.
- **«La griglia esce dal telaio».** Clicca **Centra nel telaio**. Se esce lo stesso, la griglia è più grande del telaio: togli una riga o una colonna, riduci le distanze, o scegli un telaio più grande.
- **«Ho cambiato un pezzo e gli altri non sono cambiati».** Le copie sono oggetti indipendenti, non cloni: cambia gli altri pezzi uno per uno, o selezionali tutti insieme.
- **«Ho cambiato le Righe ma la griglia già fatta non cambia».** I campi valgono per le griglie nuove. Annulla con `Ctrl+Z` e rifai la griglia.
- **«Oggetto ▸ Crea toppe dalla selezione ha fatto una griglia 2 × 2».** Il comando usa le impostazioni del pannello **Toppe**: scrivile lì prima.
