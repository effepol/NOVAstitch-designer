# 8.4 Organizzare gli oggetti

Un disegno può avere decine di oggetti. Per lavorare con ordine puoi **raggrupparli**, **nasconderli** mentre lavori su altro, **bloccarli** perché non si spostino per sbaglio, e **selezionarli per colore**. Tutto si fa dal menu **Oggetto**, dal menu del tasto destro e dalla **Sequenza** ([8.1](08-01-sequence.it.md)).

## I gruppi

Un gruppo tiene insieme più oggetti: un clic sulla tela li seleziona tutti, e si spostano insieme ([3.1](03-01-select.it.md)). I gruppi possono stare dentro altri gruppi.

### Passo per passo

1. Seleziona due o più oggetti (o gruppi).
2. Scegli **Oggetto ▸ Raggruppa** (`Ctrl+G`). Il programma dice: «Raggruppati 2 elementi · Alt-clic ne sceglie uno all'interno».
3. Nella **Sequenza** compare l'intestazione del gruppo, con il nome «Gruppo 1», e gli oggetti sotto.
4. Per rinominarlo, fai doppio clic sul nome nell'intestazione (o premi `F2` sull'intestazione), scrivi e premi `Invio`. `Esc` annulla. Con il nome vuoto il gruppo torna al nome automatico.
5. Per chiuderlo o aprirlo, clicca la freccia accanto al nome.

**Raggruppa cambia l'ordine di cucitura**: gli oggetti del gruppo vanno uno dopo l'altro, al posto dell'ultimo cucito tra loro. Per questo **Raggruppa** non si fa quando sposterebbe un oggetto bloccato, o, su un disegno ottimizzato, un oggetto di cui Ottimizza ha scelto l'ordine: come per **Ordine di cucitura** ([8.3](08-03-order.it.md#cambiare-lordine-a-mano)). Controlla la **Sequenza** dopo aver raggruppato.

Per un solo oggetto dentro un gruppo: `Alt`+clic sulla tela.

### Separare

**Oggetto ▸ Separa** (`Ctrl+Maiusc+G`) apre un livello di gruppo: ciò che era dentro passa nel gruppo di sopra. Un oggetto scelto dentro un gruppo con `Alt`+clic esce dal gruppo. Se non c'è niente da separare il programma dice «Niente da separare».

Gli strati di colore di una sfumatura o di un tartan sono un gruppo che resta sempre insieme ([4.9](04-09-gradients.it.md)): **Separa** non li divide.

### Il gruppo nella Sequenza

L'intestazione mostra il nome, quante righe ha il gruppo e fino a cinque colori dei suoi fili. L'occhio e il lucchetto dell'intestazione valgono per tutti gli oggetti del gruppo. Trascinando l'intestazione si sposta tutto il gruppo nell'ordine di cucitura.

## Nascondere

Un oggetto nascosto **non si cuce** e non si vede sulla tela. Serve per lavorare su ciò che sta sotto, o per provare il disegno senza un pezzo.

- Nella **Sequenza**: clic sull'occhio della riga. Il nome diventa sbiadito.
- **Oggetto ▸ Nascondi** (`Ctrl+3`): nasconde la selezione. Il programma dice «Nascosto 1 oggetto · Oggetto ▸ Mostra tutto lo riporta».
- **Oggetto ▸ Mostra tutto** (`Ctrl+Alt+3`): mostra di nuovo tutti gli oggetti nascosti, e li seleziona.
- `Alt`+clic sull'occhio di una riga: mostra **solo** quell'oggetto e nasconde tutti gli altri. Un altro `Alt`+clic sullo stesso occhio mostra di nuovo tutto.

Gli oggetti nascosti non si selezionano con il riquadro né con **Seleziona tutto** ([3.1](03-01-select.it.md)).

## Bloccare

Un oggetto bloccato si vede e si cuce, ma **non si seleziona sulla tela**: «Gli oggetti bloccati non si possono selezionare sulla tela». Serve per non spostare per sbaglio un fondo o un oggetto già finito.

Un oggetto bloccato:

- si seleziona solo dalla **Sequenza**, dove la sua riga mostra il lucchetto;
- non si sposta, non si modifica e **Elimina** non lo toglie: se è nella selezione insieme ad altri, cambiano solo gli altri;
- nella **Sequenza** non si trascina: gli altri oggetti si spostano intorno a lui;
- **Ottimizza disegno** non lo riordina e non ne cambia partenza e arrivo ([8.5](08-05-optimise-design.it.md)).

Sul lucchetto di un oggetto bloccato si legge: «Bloccato: non si sposta, non si modifica e Ottimizza non lo riordina. Clic per sbloccare».

- Nella **Sequenza**: clic sul lucchetto della riga.
- **Oggetto ▸ Blocca** (`Ctrl+2`): blocca la selezione.
- **Oggetto ▸ Sblocca tutto** (`Ctrl+Alt+2`): sblocca tutti gli oggetti bloccati, e li seleziona.

Un oggetto bloccato non mostra i segnalini S ed E ([8.2](08-02-start-end.it.md)). Le immagini da ricalcare si bloccano dalla sezione **Immagini** ([1.4](01-04-files.it.md#la-sezione-immagini)).

**Mostra tutto** e **Sblocca tutto** ci sono anche nel menu del tasto destro, cliccando sulla tela vuota.

## Selezionare per colore

- **Modifica ▸ Seleziona uguali ▸ Colore** seleziona tutti gli oggetti con lo stesso filo del primo oggetto selezionato; **▸ Tipo di punto** quelli con lo stesso tipo di punto ([4.1](04-01-properties.it.md#selezionare-gli-oggetti-uguali)). Il programma dice quanti oggetti ha selezionato.
- **Visualizza ▸ Colori dei punti ▸ Solo il colore attivo** rende tenui gli altri colori, per guardarne uno alla volta ([2.3](02-03-viewing.it.md#solo-il-colore-attivo)).

## I nomi

Il nome di ogni oggetto si vede nella sua riga della **Sequenza** e in cima al pannello **Proprietà**. Una scritta prende il nome dalla sua prima riga di testo. Il nome di un gruppo si cambia come spiegato sopra.

## Tasti

| Azione | Tasto |
|---|---|
| Raggruppa | `Ctrl+G` |
| Separa | `Ctrl+Maiusc+G` |
| Scegliere un oggetto dentro un gruppo | `Alt`+clic sulla tela |
| Nascondi | `Ctrl+3` |
| Mostra tutto | `Ctrl+Alt+3` |
| Mostrare solo un oggetto | `Alt`+clic sul suo occhio nella **Sequenza** |
| Blocca | `Ctrl+2` |
| Sblocca tutto | `Ctrl+Alt+2` |
| Rinominare un gruppo | Doppio clic sul nome, oppure `F2` sull'intestazione |
| Chiudere o aprire un gruppo | Clic sulla freccia, oppure `←` e `→` sull'intestazione |

## Esempio: un logo con il fondo

1. Il logo ha un fondo in riempimento e tre lettere in satin sopra.
2. Seleziona il fondo e premi `Ctrl+2`: ora non lo prendi più cliccando sulle lettere.
3. Seleziona le tre lettere e premi `Ctrl+G`. Nella **Sequenza** fai doppio clic su «Gruppo 1» e scrivi `Lettere`.
4. Per lavorare sul fondo senza le lettere davanti, clicca l'occhio dell'intestazione «Lettere».
5. Quando hai finito, clicca di nuovo l'occhio, e premi `Ctrl+Alt+2` per sbloccare il fondo.
6. Controlla nella **Sequenza** che il fondo sia cucito prima delle lettere.

## Errori tipici

- **«Ho nascosto un oggetto e non è nel file esportato».** Gli oggetti nascosti non si cuciono: mostralo con l'occhio o con **Oggetto ▸ Mostra tutto**.
- **«Non riesco a selezionare un oggetto sulla tela».** È bloccato: sbloccalo dal lucchetto nella **Sequenza**, o con **Oggetto ▸ Sblocca tutto**.
- **«Dopo Raggruppa l'ordine di cucitura è cambiato».** Gli oggetti del gruppo vengono messi uno dopo l'altro, al posto dell'ultimo cucito: rimetti l'ordine nella **Sequenza**.
- **«Raggruppa è grigio».** Serve selezionare almeno due oggetti.
- **«Clicco un oggetto e si seleziona tutto il gruppo».** È così per i gruppi: usa `Alt`+clic per un solo oggetto.
- **«Tutti gli altri oggetti sono spariti».** Hai fatto `Alt`+clic su un occhio: rifallo sullo stesso occhio per mostrare tutto.
