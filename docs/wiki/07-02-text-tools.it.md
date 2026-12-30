# 7.2 Strumenti per le scritte

Una scritta fatta con lo strumento **Scritte** ([7.1](07-01-text.it.md)) ha altri comandi: si può mettere su un tracciato, si può cambiarne il font o importarne uno nuovo, si può fare un file per ogni nome di un elenco, e si può trasformare in forme normali. Questa pagina li spiega uno per uno.

## Dove sono i comandi

| Comando | Dove |
|---|---|
| **Testo su tracciato** | Barra contestuale, con una scritta e una linea selezionate; oppure **Strumenti ▸ Testo su tracciato** |
| Finestra **Font** | Il pulsante del font, nella barra contestuale o nel pannello **Proprietà** (riga **Font**); oppure **Strumenti ▸ Caratteri da ricamo** |
| **Inserisci il foglio di prova**, **Modifica le informazioni del font…** | Pannello **Proprietà**, sezione **Font** (solo caratteri da ricamo) |
| **Scritte in serie** | Pannello **Proprietà**, sezione **Scritte in serie**; oppure **Strumenti ▸ Scritte in serie**, con una scritta selezionata |
| **Converti in forme** | Pannello **Proprietà**, in fondo |

## Testo su tracciato

Mette la scritta lungo una linea: un arco disegnato con la **Penna**, un'onda, il bordo di una forma.

### Passo per passo

1. Disegna la linea, per esempio con la **Penna** ([3.2](03-02-pen.it.md)).
2. Con **Seleziona**, clicca la scritta, poi tieni premuto `Maiusc` e clicca la linea.
3. Nella barra contestuale clicca **Testo su tracciato** («Disponi la scritta lungo la linea selezionata»).

La scritta segue la linea. La linea diventa la guida della scritta: non è più un oggetto del disegno e non viene cucita. Tutto è un solo passo di `Ctrl+Z`.

Se la selezione non va bene, il programma dice: «Seleziona una scritta e una linea».

### Le opzioni

Con la scritta selezionata, nel pannello **Proprietà** compare la sezione **Su un tracciato**:

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Posizione** | «Dove sta il testo lungo il tracciato» | **Centro** | **Inizio**, **Centro**, **Fine**, **Allunga** |
| **Lato** | «Lettere sopra il tracciato, o sotto (il tracciato letto al contrario)» | **Sopra** | **Sopra**, **Sotto** |

**Fuori dal tracciato** toglie la scritta dalla linea: «Torna al testo dritto sull'ancora». La linea non torna.

Finché la scritta è su un tracciato, l'**Arco** non conta. Se sposti o ingrandisci la scritta, la linea guida si sposta con lei.

## La finestra Font

Si apre con il pulsante del font. In alto ci sono tre schede e la casella **Cerca font**, che cerca nel nome, nella descrizione e nelle parole chiave.

| Scheda | Cosa contiene |
|---|---|
| **Caratteri da ricamo** (con il numero dei font) | «Font da ricamo inclusi nel programma. Ognuno ha la sua licenza (Aiuto > Licenze).» Quelli inclusi sono 26, elencati in [7.5](07-05-included-fonts.it.md). Sotto la ricerca, le parole chiave più comuni dei font mostrati fanno da filtri: clicca una per vedere solo quei font |
| **Font vettoriali** | «Font normali, ricamati come riempimento, bordo satin, riempimento + bordo o contorno.» Inclusi: Nunito, Bebas Neue, Pacifico, più quelli che importi |
| **Font di sistema** | I font installati sul computer. Se il programma non li può elencare lo dice: «Questo browser non può elencare i font di sistema — importa invece un file TTF/OTF.» |

Sopra la ricerca tre pulsanti scelgono di chi sono i font: **I miei** (con il numero), cioè quelli che hai fatto o installato tu; **Inclusi**, quelli che vengono col programma; **Tutti**. Finché non ne scegli uno, la finestra mostra i tuoi, se ne hai.

Sui caratteri da ricamo, sotto la frase, una riga mette i font in gruppi: **Tutti**, **Stampati**, **Con le grazie**, **Corsivi**, **Sportivi**, **Gotici**, **Fantasia**, **Piccoli**, **Punto dritto**, **Iniziali**. Accanto a ogni gruppo c'è quanti font ha, fra quelli mostrati; un gruppo vuoto non compare, e un font può stare in più gruppi. Il gruppo lo scrive chi fa il font. Clicca un gruppo per vedere solo quei font. Le parole chiave stanno nella riga sotto: vale un gruppo o una parola chiave, una cosa alla volta.

Un font i cui tasti minuscoli danno un'altra cosa (una seconda forma, la lettera col punto) lo dice con un puntino ambra e la frase scritta dal font, qui e dove scrivi.

Ogni font è una scheda con l'anteprima e il nome. Un font che non porta un'immagine di anteprima mostra una parola cucita davvero con quel font, nei suoi colori: la parola che il font dice di scrivere, se ne dice una, altrimenti «Anna». Il programma la fa la prima volta che la scheda entra in vista e poi la tiene. Per i caratteri da ricamo la scheda dice anche per quale altezza è fatto e quante lettere ha (per esempio «11–33 mm · 86 glifi»; un font fatto per una sola altezza ne dice una), e avvisa se ha una «Licenza non commerciale». Il font della scritta è evidenziato.

**Clicca un font** per darlo alla scritta selezionata. Passando da un carattere da ricamo a un altro, il programma tiene la proporzione con la grandezza del font, dentro l'intervallo per cui è fatto il nuovo font.

Se il testo della scritta ha un carattere che il font non ha, compare un avviso che sparisce da solo: «Attenzione: carattere non presente in questo font: …», con i caratteri che mancano, una volta ciascuno. Succede quando scrivi una scritta nuova, quando cambi il testo e quando dai un altro font a una scritta già fatta, per ogni font. Lo spazio e l'a capo non contano; un carattere che il font scrive con un altro che ha non manca. L'avviso non ferma niente e non cambia i punti: il carattere che manca non si cuce. Scrivendo una lettera alla volta l'avviso compare una volta sola, e torna solo per un carattere nuovo.

### Importare un font

In fondo alla finestra:

| Pulsante | Cosa fa |
|---|---|
| **Importa TTF / OTF…** | Aggiunge un font da computer ai **Font vettoriali** |
| **Importa un font Ink/Stitch…** | «Una cartella con font.json e i file Inkscape del font (ltr.svg / →.svg, e le altre direzioni se ci sono), come nella cartella dei font di Ink/Stitch». Il font va tra i **Caratteri da ricamo** |
| **Lettere in font…** | Fa un carattere da ricamo da «una cartella di file di ricamo (PES, DST, JEF … o SVG), una lettera ciascuno, con la lettera alla fine del nome — Font_A.pes, Font_B.pes …» |
| **Chiudi** | Chiude la finestra |

Il font importato viene subito dato alla scritta selezionata. I font installati compaiono per primi tra i **Caratteri da ricamo**.

## La sezione Font

Con una scritta in un carattere da ricamo, il pannello **Proprietà** ha la sezione **Font**, chiusa all'inizio. Dice il nome del font, quanti glifi ha, l'altezza per cui è fatto («mm al 100 %»), le direzioni e se non è reversibile.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Larghezza del campione** | La larghezza delle righe del foglio di prova | 180 mm | da 20 a 1000 mm |

- **Inserisci il foglio di prova**: «Ogni glifo del font come nuova scritta a questa dimensione, per controllare lettere, spaziatura e kerning». Il foglio è una scritta normale, in alto nel telaio.
- **Modifica le informazioni del font…**: apre la finestra **Informazioni del font**. Per un font incluso nel programma il pulsante dice **Modifica una copia…**: «I font inclusi sono di sola lettura: modifica una copia installata (questa scritta passa a quella)».

### La finestra Informazioni del font

A sinistra quattro schede, a destra l'**Anteprima**: una casella dove scrivi le coppie di lettere da controllare, e il disegno delle lettere con i valori che stai cambiando.

| Scheda | Cosa contiene |
|---|---|
| **Informazioni** | Nome, descrizione, licenza, **Parole chiave** (separate da virgole: diventano i filtri della finestra **Font**), il font da cui deriva e il suo indirizzo |
| **Impostazioni** | **Dimensione** (l'altezza delle maiuscole al 100 %), **Scala min.** e **Scala max.** (1 = 100 %), **Direzione predefinita**, **Direzione del testo** (**Da sinistra a destra**, **Da destra a sinistra**), **Maiuscole e minuscole** (**Come scritto**, **Maiuscole**, **Minuscole**), **Glifo predefinito** (per le lettere che il font non ha), **Avanti e indietro** e **Riordina i colori** (cosa permette il font) |
| **Spaziatura** | **Altezza della riga**, la larghezza dello spazio, **Avanzamento** (spento: la larghezza di ogni glifo) e l'avanzamento di ogni glifo, con **Filtra i glifi**. Le misure sono in px, le unità del font |
| **Kerning** | «Il kerning avvicina il glifo di destra di una coppia (positivo, px) o lo allontana (negativo). Prima le coppie dell'anteprima.» Scrivi due lettere e clicca **Aggiungi una coppia**; il cestino toglie la coppia |

La finestra si apre sulla scheda **Spaziatura**. In fondo:

- **Esporta font.json…**: salva il file con questi valori, da mettere nella cartella del font;
- **Togli il font**: toglie il font dai font installati, dopo una domanda. Le scritte del disegno che lo usano non si potranno più modificare come testo;
- **Annulla**;
- **Applica**: salva il font e rifà ogni scritta che lo usa («… salvato · 2 scritte aggiornate»).

## Scritte in serie

Fa **un file di ricamo per ogni testo** di un elenco: nomi, numeri, squadre. Ogni testo prende il posto della scritta selezionata, con il suo font, l'altezza, la spaziatura, i colori e il tracciato; il resto del disegno resta uguale in ogni file.

La sezione **Scritte in serie** del pannello **Proprietà** è chiusa all'inizio.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| La casella dei testi | I testi, uno per riga | vuota | |
| **Separatore** | «Cosa separa i testi.» Con un separatore diverso dall'a capo, scrivi `\n` per andare a capo dentro un testo | **Nuova riga** | **Nuova riga**, **Punto e virgola ;**, **Virgola ,**, **Barra \|** |
| **Formati** | I formati dei file: ogni testo viene esportato in ciascuno. Clicca un formato per sceglierlo o toglierlo; **Altro…** ne aggiunge altri | il formato dell'ultima esportazione; PES la prima volta | PES, DST, JEF, EXP, VP3, XXX, SVG e gli altri |

Il pulsante sotto dice quanti file farà: **Esporta 3 file come ZIP**. I file vanno in un unico archivio ZIP e si chiamano come in Ink/Stitch: «000-Anna.pes, 001-Bruno.pes …». Il programma ricorda i testi, il separatore e i formati.

## Converti in forme

Il pulsante **Converti in forme**, in fondo al pannello **Proprietà**: «Trasforma in forme normali (non più modificabili come testo)». Le lettere restano come sono, con i loro punti, ma diventano oggetti normali: puoi cambiarne i nodi con **Modifica nodi** ([3.4](03-04-nodes.it.md)) e i punti una forma per volta. Il testo non si può più cambiare. Per tornare indietro usa `Ctrl+Z`.

## Scritte da altri file

- Quando apri o importi un SVG ([1.4](01-04-files.it.md#grafica-vettoriale-svg)), i suoi testi diventano scritte modificabili, nell'ultimo font usato, con l'altezza e il colore del file.

## Esempio: tre nomi su un arco

1. Disegna un arco con la **Penna**.
2. Premi `T`, clicca vicino all'arco, scrivi `Anna` e premi `Esc`.
3. Tieni premuto `Maiusc` e clicca l'arco: sono selezionati la scritta e l'arco.
4. Clicca **Testo su tracciato** nella barra contestuale.
5. Clicca la scritta. Nel pannello **Proprietà** apri **Scritte in serie** e scrivi `Anna`, `Bruno`, `Carla`, uno per riga.
6. In **Formati** lascia solo **PES** e clicca **Esporta 3 file come ZIP**.

## Errori tipici

- **«Non vedo il pulsante Testo su tracciato».** Compare solo con una scritta **e** una linea selezionate insieme: aggiungi la linea con `Maiusc`+clic.
- **«La linea è sparita».** È diventata la guida della scritta e non si cuce. Con **Fuori dal tracciato** la scritta torna dritta, ma la linea no: usa `Ctrl+Z`.
- **«Le lettere stanno sotto la linea, capovolte».** Il **Lato** è **Sotto**: scegli **Sopra**.
- **«Manca una lettera e compare un avviso».** Il font non ha quel carattere: cambia font, o scrivi il carattere in un altro modo. Con Polsino, per la lettera col punto usa il tasto minuscolo ([7.5](07-05-included-fonts.it.md#polsino)).
- **«Non vedo la sezione Font».** C'è solo per i caratteri da ricamo.
- **«Dopo Converti in forme non posso più cambiare il testo».** È voluto: usa `Ctrl+Z`, o rifai la scritta.
- **«Ho tolto un font e le scritte non si modificano più».** Le scritte che lo usavano non si possono più modificare come testo.
