# 7.2 Strumenti per le scritte

Una scritta fatta con lo strumento **Scritte** ([7.1](07-01-text.it.md)) ha altri comandi: si può mettere su un tracciato, si può cambiarne il font o importarne uno nuovo, si può fare un file per ogni nome di un elenco, e si può trasformare in forme normali. Questa pagina li spiega uno per uno.

## Testo su tracciato

Mette la scritta lungo una linea: un arco disegnato con la **Penna**, un'onda, il bordo di una forma.

### Passo per passo

1. Disegna la linea, per esempio con la **Penna** ([3.2](03-02-pen.it.md)).
2. Con **Seleziona**, clicca la scritta, poi tieni premuto `Maiusc` e clicca la linea.
3. Nella barra contestuale clicca **Testo su tracciato** («Disponi la scritta lungo la linea selezionata»).

La scritta segue la linea. La linea diventa la guida della scritta: non è più un oggetto del disegno e non viene cucita. Tutto è un solo passo di `Ctrl+Z`.

Se la selezione non va bene, il programma dice: «Seleziona una scritta e una linea».

### Le opzioni

Nella sezione **Su un tracciato** del pannello **Proprietà**: **Posizione** (**Inizio**, **Centro**, **Fine**, **Allunga**; all'inizio **Centro**) e **Lato** (**Sopra** o **Sotto**, il tracciato letto al contrario). **Fuori dal tracciato** riporta la scritta dritta, ma la linea non torna. Su un tracciato l'**Arco** non conta.

## La finestra Font

Si apre con il pulsante del font.

![La finestra Font sui caratteri da ricamo, con le parti numerate](images/07-02-finestra-font.it.png)

1. **Caratteri da ricamo** (i 26 inclusi sono in [7.5](07-05-included-fonts.it.md)), **Font vettoriali** (Nunito, Bebas Neue, Pacifico e quelli che importi, ricamati come riempimento, bordo satin, riempimento + bordo o contorno) e **Font di sistema** (quelli del computer; se il programma non li può elencare lo dice).
2. Di chi sono: **I miei**, **Inclusi**, **Tutti**. Finché non ne scegli uno, la finestra mostra i tuoi, se ne hai.
3. **Cerca font**: nel nome, nella descrizione e nelle parole chiave.
4. I gruppi, con quanti font ha ognuno; un gruppo vuoto non compare. Se i font hanno parole chiave, sotto fanno da filtri: un gruppo o una parola chiave alla volta.
5. Una scheda: una parola cucita con il font («Anna» se il font non ne dice una), nome, descrizione, altezza e glifi. Il puntino ambra dice che i tasti minuscoli danno un'altra cosa; una «Licenza non commerciale» è scritta. **Clicca un font** per darlo alla scritta selezionata: fra caratteri da ricamo resta la proporzione con la grandezza del font, dentro l'intervallo del nuovo.
6. **Importa TTF / OTF…** (ai **Font vettoriali**), **Importa un font Ink/Stitch…** (una cartella con font.json e i file Inkscape del font), **Lettere in font…** (una cartella di file di ricamo, una lettera ciascuno, con la lettera alla fine del nome: Font_A.pes, Font_B.pes …). Il font importato va subito alla scritta selezionata.

Se il testo ha un carattere che il font non ha, compare «Attenzione: carattere non presente in questo font: …»: quel carattere non si cuce; l'avviso non ferma niente.

## La sezione Font

Con una scritta in un carattere da ricamo, il pannello **Proprietà** ha la sezione **Font**, chiusa all'inizio. Dice il nome del font, quanti glifi ha, l'altezza per cui è fatto («mm al 100 %»), le direzioni e se non è reversibile.

- **Inserisci il foglio di prova**: ogni glifo del font come nuova scritta, in righe larghe quanto la **Larghezza del campione** (180 mm all'inizio), per controllare lettere, spaziatura e kerning.
- **Modifica le informazioni del font…**: apre la finestra **Informazioni del font**. Per un font incluso nel programma il pulsante dice **Modifica una copia…**: «I font inclusi sono di sola lettura: modifica una copia installata (questa scritta passa a quella)».

### La finestra Informazioni del font

A sinistra quattro schede, a destra l'**Anteprima** con le coppie di lettere che scrivi:

**Informazioni** (nome, descrizione, licenza, **Parole chiave**), **Impostazioni** (**Dimensione**, scala, direzioni, **Glifo predefinito**), **Spaziatura** (si apre qui) e **Kerning** (due lettere e **Aggiungi una coppia**; positivo avvicina, negativo allontana).

In fondo **Esporta font.json…**, **Togli il font** (dopo una domanda: le scritte che lo usano non si potranno più modificare come testo), **Annulla** e **Applica**, che salva e rifà ogni scritta che usa il font.

## Scritte in serie

Fa **un file di ricamo per ogni testo** di un elenco: nomi, numeri, squadre. Ogni testo prende il posto della scritta selezionata, con il suo font, l'altezza, la spaziatura, i colori e il tracciato; il resto del disegno resta uguale in ogni file.

Nella sezione **Scritte in serie** del pannello **Proprietà** scrivi i testi, uno per riga (o con il **Separatore** che scegli; allora `\n` va a capo dentro un testo), e scegli i **Formati**. **Esporta 3 file come ZIP** fa un archivio con i file «000-Anna.pes, 001-Bruno.pes …».

## Converti in forme

Il pulsante **Converti in forme**, in fondo al pannello **Proprietà**: «Trasforma in forme normali (non più modificabili come testo)». Le lettere restano come sono, con i loro punti, ma diventano oggetti normali: puoi cambiarne i nodi con **Modifica nodi** ([3.4](03-04-nodes.it.md)) e i punti una forma per volta. Il testo non si può più cambiare. Per tornare indietro usa `Ctrl+Z`.

## Scritte da altri file

- Quando apri o importi un SVG ([1.4](01-04-files.it.md#grafica-vettoriale-svg)), i suoi testi diventano scritte modificabili, nell'ultimo font usato, con l'altezza e il colore del file.

## Esempio: tre nomi su un arco

![«Anna» sull'arco, con la sezione Scritte in serie](images/07-02-esempio-tre-nomi.it.png)

1. Disegna un arco con la **Penna**.
2. Premi `T`, clicca vicino all'arco, scrivi `Anna` e premi `Esc`.
3. Tieni premuto `Maiusc` e clicca l'arco: sono selezionati la scritta e l'arco.
4. Clicca **Testo su tracciato** nella barra contestuale.
5. Clicca la scritta. Nel pannello **Proprietà** apri **Scritte in serie** e scrivi `Anna`, `Bruno`, `Carla`, uno per riga.
6. In **Formati** lascia solo **PES** e clicca **Esporta 3 file come ZIP**.

## Errori tipici

- **«Non vedo il pulsante Testo su tracciato».** Compare solo con una scritta **e** una linea selezionate insieme: aggiungi la linea con `Maiusc`+clic.
- **«Manca una lettera e compare un avviso».** Il font non ha quel carattere: cambia font, o scrivi il carattere in un altro modo. Con Polsino, per la lettera col punto usa il tasto minuscolo ([7.5](07-05-included-fonts.it.md#polsino)).
- **«Ho tolto un font e le scritte non si modificano più».** Le scritte che lo usavano non si possono più modificare come testo.
