# 4.8 Direzione dei punti

In una colonna satin i punti vanno dritti da un bordo all'altro. Con lo strumento **Direzioni** (`D`) metti delle **guide di direzione**: linee attraverso la colonna che danno lì l'angolo dei punti. Tra una guida e l'altra l'angolo cambia piano piano. Servono nelle curve, nelle punte e nelle lettere, dove i punti dritti si vedono male.

**Direzioni** prende il posto dello strumento **Direzione dei punti** delle versioni precedenti, con lo stesso tasto. Le guide sono per le colonne satin. Su un gruppo «Dividi e dirigi» lo stesso strumento lavora sulle linee di direzione del gruppo ([5.3](05-03-split-direct.it.md#solo-le-linee-di-direzione-lo-strumento-direzioni)). Per i riempimenti la direzione si dà in altri modi (vedi sotto).

## Aprire lo strumento

- Tasto `D`;
- il pulsante nella barra degli strumenti, dopo **Dividi e dirigi**. Il suo suggerimento dice: «Direzioni: sul satin, clic o trascinamento di traverso per una guida (Maiusc: passi di 15°); per girarla: clic sulla guida, poi trascina i capi; Alt-clic la cancella; su un gruppo «Dividi e dirigi» le sue linee di direzione. Canc cancella la linea scelta (D)»;
- la stessa voce nel menu **Strumenti**;
- dal pannello **Proprietà** di un satin, riga **Direzione**, pulsante **Modifica**.

## Passo per passo

1. Con **Seleziona** scegli la colonna satin e premi `D`. In basso sulla tela il programma scrive: «Direzioni · clic o trascina: una guida · per spostarla: clic, poi trascina pallino o mezzo · Maiusc 15° · Alt-clic cancella».
2. Trascina attraverso la colonna: nasce una guida, con ogni estremità sul bordo della colonna più vicino al punto in cui l'hai cominciata e finita. Con `Maiusc` la guida tiene l'angolo del trascinamento, a passi di 15°, e le estremità vanno dove quella linea incontra i bordi. Un semplice clic mette una guida dritta attraverso la colonna in quel punto, da un bordo all'altro. La guida appena messa non è selezionata: se non va bene, `Backspace` la toglie.
3. Per cambiare una guida, prima cliccala: la selezioni. Trascina una sua estremità (i pallini) per girarla attorno all'altra estremità: l'estremità scorre lungo i bordi. Con `Maiusc` la guida gira a passi di 15° e l'estremità va dove incontra un bordo.
4. Trascina il mezzo della guida selezionata per spostarla lungo la colonna: le estremità restano sui bordi. Trascinare da una guida non selezionata fa una guida nuova.
5. Premi `2` per la vista punti e guarda come girano i punti.

Le guide sono rosse, le loro estremità gialle, come le linee di direzione di **Dividi e dirigi**.

Una guida ha i vertici sui bordi della colonna. Quando tracci una guida o ne trascini un'estremità, un'estremità entro **2 mm** dal bordo va sul bordo da sola. Più lontano, la guida non si crea: «Punto a più di 2 mm dal bordo: la linea di direzione non è fatta»; se stavi trascinando un'estremità, torna dov'era: «Punto a più di 2 mm dal bordo: il capo torna dov'era». Un clic attraverso la colonna mette una guida, come prima.

Nei file fatti con le versioni precedenti le guide possono sporgere un poco oltre i bordi: restano come sono finché non tocchi la guida. Quando giri o sposti una di quelle guide, tutte e due le sue estremità vanno sui bordi.

Se premi `D` senza un satin selezionato, la scritta dice «Direzioni · seleziona un satin o un gruppo «Dividi e dirigi»». Un clic su una colonna satin la sceglie e mette subito una guida in quel punto; lo stesso succede cliccando un altro satin mentre ne hai uno scelto.

Con un satin scelto, ogni clic o trascinamento che non cade su un altro satin vale per quello scelto: puoi cominciare a trascinare anche fuori dalla colonna.

Se nessun satin è scelto e clicchi un riempimento o un altro oggetto che non è un satin, il programma lo seleziona e dice solo «Le guide di direzione sono per le colonne satin»: lo strumento non fa altro.

## Selezionare e cancellare una guida

| Azione | Come |
|---|---|
| Selezionare una guida | Clic sulla guida: sotto compare una riga bianca e le sue estremità diventano bianche e più grandi |
| Cancellare la guida selezionata | `Canc` |
| Cancellare una guida senza selezionarla | `Alt`+clic sulla guida |
| Togliere l'ultima guida | `Backspace` |
| Togliere la selezione | `Esc` |
| Togliere tutte le guide | Il cestino nel pannello **Proprietà**, riga **Direzione** |

## La riga Direzione nel pannello Proprietà

Nel pannello **Proprietà** di un satin, la riga **Direzione** dice quante guide ha il satin, o **Attraverso** se non ne ha. Ha:

- **Modifica** («Modifica le guide sulla tela (D)»): sceglie lo strumento **Direzioni**; mentre lo strumento è attivo il pulsante non compare;
- i pulsanti degli angoli (**Normale**, **Mitrale**, **A cappuccio**, **Sovrapposto**), che mettono guide e tagli in tutti gli angoli vivi del satin, poi **Rendi modificabile** e **Uno per uno**, che apre lo strumento **Angoli** (`L`) per cambiare un angolo alla volta ([5.4](05-04-corners.it.md));
- il cestino, se ci sono guide: «Togli tutte le guide: di nuovo punti dritti attraverso la colonna».

## La direzione dei riempimenti

- **Tatami** e quasi tutti i riempimenti: l'**Angolo** nel pannello **Proprietà**, il campo **Angolo del riempimento** nella barra contestuale, o la maniglia dell'angolo sulla tela ([4.5](04-05-tatami.it.md)).
- **Guidato**: le file seguono una linea guida; una linea tua si usa con **Tracciato ▸ Usa la linea come guida del riempimento** ([4.6](04-06-fills.it.md)).
- **Raggiera** e **Circolare**: il centro ([4.6](04-06-fills.it.md)).

## Esempio: una curva a U in satin

![La U prima e dopo le tre guide](images/04-08-esempio-curva-u.it.png)

1. Disegna una colonna satin a forma di U e lasciala selezionata.
2. Premi `D`.
3. In fondo alla curva trascina una guida dal bordo interno a quello esterno, puntata verso il centro della curva.
4. Clicca all'inizio e alla fine della curva: due guide dritte attraverso la colonna.
5. Premi `2` per la vista punti: i punti si aprono a ventaglio nella curva.

## Errori tipici

- **«La guida non si crea, o torna indietro».** Una guida va da un bordo all'altro della colonna, senza uscirne: tracciala attraverso la colonna.
- **«Lo strumento non fa niente sul riempimento».** Le guide sono solo per i satin: per un riempimento usa l'**Angolo**.
- **«Ho cliccato e mi è comparsa una guida».** Un clic sulla colonna mette una guida dritta in quel punto: per toglierla premi `Backspace`, o cliccala e premi `Canc`.
- **«Trascino una guida e ne nasce un'altra».** La guida non è selezionata: cliccala, poi trascinala.
- **«I punti girano dove non volevo».** Tra due guide l'angolo cambia piano piano: aggiungi una guida dove la direzione deve restare ferma.
- **«Non trovo più Direzione dei punti».** Ora si chiama **Direzioni**: stesso tasto `D`; nella barra degli strumenti è dopo **Dividi e dirigi**.
