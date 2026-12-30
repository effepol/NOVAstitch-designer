# 9.3 Peso del filo

Il **peso del filo** dice quanto è grosso il filo. Nel programma si chiama **Titolo** e si scrive con un numero: **N. 40** è il filo normale da ricamo, un numero più alto è un filo più fine, un numero più basso un filo più grosso. I titoli sono cinque: 75, 60, 40, 30 e 12. Dopo il 75 gli elenchi hanno anche un filo con un nome: **Amann Serafil 200/2** ([più sotto](#amann-serafil-2002)).

Il titolo serve perché un filo fine copre meno di un filo grosso: con un filo N. 60 i punti devono stare più vicini, con un filo N. 30 più lontani. Il programma lo fa da sé.

Il titolo con cui nascono i fili nuovi, con la tabella di spaziature e aghi, è spiegato in [1.3](01-03-new-design.it.md#il-titolo-del-filo). Questa pagina spiega il titolo di ogni filo.

## Il titolo appartiene al filo

Il titolo è del filo, non del disegno. Nello stesso disegno possono stare un bianco N. 40, un rosso N. 40 e un rosso N. 60: il rosso N. 40 e il rosso N. 60 sono due fili diversi.

Il titolo del disegno, nel pannello **Disegno**, sezione **Tessuto e filo**, riga **Filo**, vale solo per i fili nuovi («Titolo dei fili nuovi.»). Se lo cambi, i fili che ci sono già tengono il loro titolo. Quando i fili del disegno hanno titoli diversi, sotto la riga il programma li elenca, per esempio «Fili del disegno: Filo N. 60, Filo N. 40.».

## Dove si cambia

- **Pannello Selezione**, sezione **Filo**, riga **Titolo**: il titolo del filo degli oggetti selezionati. La scheda del filo, sopra, lo mostra come «Filo N. 40».
- **Finestra Colori dei fili** ([9.1](09-01-colours.it.md#la-finestra-colori-dei-fili)): in ogni riga, l'elenco con il numero del titolo: «Peso del filo — un filo più grosso o più fine di quello del disegno ha la sua spaziatura e conta per il suo spessore nella mappa della densità».

Le due strade non fanno la stessa cosa:

- nella finestra **Colori dei fili** cambi il filo: tutti gli oggetti che lo usano prendono il nuovo titolo;
- nel pannello **Selezione** cambi solo gli oggetti selezionati. Se il filo è usato anche da altri oggetti, il programma fa un filo nuovo uguale (colore, marca, codice) con il nuovo titolo, solo per la selezione: «Filo usato anche da … altri oggetti: cambiando il titolo nasce un filo nuovo solo per la selezione.». Se nel disegno c'è già un filo uguale con quel titolo, usa quello.

### Passo per passo

1. Seleziona gli oggetti.
2. Nel pannello **Selezione**, sezione **Filo**, apri l'elenco **Titolo**.
3. Scegli **Filo N. 75**, **Filo Amann Serafil 200/2**, **Filo N. 60**, **Filo N. 40**, **Filo N. 30** o **Filo N. 12**.

Se gli oggetti selezionati hanno fili di titoli diversi, l'elenco mostra **Titoli diversi**: la scelta li porta tutti allo stesso titolo.

## Le opzioni

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Titolo** (pannello **Selezione**) | «Titolo del filo (N. 40 = normale; più alto = più fine). Appartiene al filo: se il filo è usato anche da altri oggetti, nasce un filo nuovo uguale con questo titolo» | il titolo dei fili nuovi del disegno; all'inizio N. 40 | 75, Amann Serafil 200/2, 60, 40, 30, 12 |
| Il numero del titolo (finestra **Colori dei fili**) | Il titolo del filo, per tutti i suoi oggetti | come sopra | 75, Amann Serafil 200/2, 60, 40, 30, 12 |

## Cosa cambia con il titolo

**La spaziatura dei punti.** Quando calcola i punti, il programma moltiplica la spaziatura del satin ([4.4](04-04-satin.it.md)) e la distanza tra le file dei riempimenti ([4.5](04-05-tatami.it.md)) per un numero che dipende dal titolo del filo dell'oggetto:

| Titolo | La spaziatura diventa |
|---|---|
| N. 75 | × 0,5 (più fitta) |
| Amann Serafil 200/2 | × 0,467 (7 % più fitta del N. 75) |
| N. 60 | × 0,875 |
| N. 40 | × 1 (come scritta) |
| N. 30 | × 1,25 |
| N. 12 | × 2 (più rada) |

Il valore scritto nelle opzioni del punto non cambia: cambia il numero di punti. Con un filo N. 60 l'oggetto ha più punti, con un filo N. 12 circa la metà delle file.

**La vista realistica.** Nella vista realistica (`3`) ogni filo si vede con il suo spessore ([2.3](02-03-viewing.it.md#i-modi-di-visualizzazione)).

**La mappa della densità.** Ogni filo conta per il suo spessore (capitolo 10).

**Le scritte piccole.** Il programma avvisa «Scritta troppo piccola per il filo» quando le lettere sono più basse di quanto il filo permette:

| Titolo | Testo più piccolo (altezza delle maiuscole) |
|---|---|
| N. 75 | 2,5 mm |
| Amann Serafil 200/2 | 2,5 mm |
| N. 60 | 3 mm |
| N. 40 | 5 mm |
| N. 30 | 6,3 mm |
| N. 12 | 10 mm |

Il controllo guarda il titolo del filo della scritta.

## Amann Serafil 200/2

Negli elenchi del titolo, dopo il N. 75, c'è **Amann Serafil 200/2**: nel pannello **Selezione** si legge «Filo Amann Serafil 200/2», nella finestra **Colori dei fili** «Amann Serafil 200/2». È un filo fine come il N. 75, cucito un po' più fitto: la spaziatura diventa × 0,467, il 7 % più fitta del N. 75.

Il file tiene per questo filo il titolo 75, e accanto il nome e il suo numero: così il disegno si cuce uguale anche dove l'elenco cambiasse, e un programma che non conosce il nome legge un filo N. 75. Ago 60/8, testo più piccolo 2,5 mm. Se a un filo Serafil dai un titolo con il numero, torna un filo di quel titolo, senza il nome. I controlli del disegno sono spiegati nel capitolo 10.

## Esempio: una scritta piccola in filo fine

![La scritta di 4 mm, l'avviso e la riga del filo N. 60](images/09-03-esempio-filo-fine.it.png)

1. Scrivi una scritta alta 4 mm ([7.1](07-01-text.it.md)), con un filo N. 40.
2. Nella scheda **Problemi** del pannello di sinistra compare «Scritta troppo piccola per il filo»: il filo N. 40 richiede 5 mm.
3. Apri **Fili ▸ Colori dei fili…**: nella riga del filo della scritta, nell'elenco del titolo (**n.**), scegli **60**. Una scritta selezionata non ha la sezione **Filo** nel pannello: il titolo di una scritta si cambia qui.
4. Il titolo vale per il filo: se lo stesso filo è usato anche da altri oggetti, diventano N. 60 anche loro. Se non lo vuoi, prima dai alla scritta un colore suo.
5. L'avviso sparisce: il filo N. 60 richiede 3 mm. La spaziatura della scritta diventa più fitta da sola.

## Errori tipici

- **«Ho cambiato il titolo nella scheda Disegno ma i fili non cambiano».** Quel titolo vale solo per i fili nuovi. Per i fili che ci sono già usa il pannello **Selezione** o la finestra **Colori dei fili**.
- **«Ho cambiato il titolo di un oggetto e nei fili c'è un colore doppio».** Il filo era usato anche da altri oggetti: il programma ha fatto un filo nuovo con il nuovo titolo. È giusto: sulla macchina sono due rocchetti diversi.
- **«Ho cambiato il titolo nella finestra Colori dei fili e sono cambiati tanti oggetti».** Nella finestra si cambia il filo, quindi tutti i suoi oggetti. Per cambiare solo alcuni oggetti usa il pannello **Selezione**.
- **«La Spaziatura è sempre 0,4 mm ma i punti sono più fitti».** Il filo è più fine di N. 40: il programma moltiplica la spaziatura quando calcola i punti, il valore scritto non cambia.
- **«Il satin in filo N. 12 è rado».** È giusto per un filo così grosso: la spaziatura è doppia. Se lo vuoi più coperto, abbassa la **Spaziatura** dell'oggetto ([4.4](04-04-satin.it.md)).
