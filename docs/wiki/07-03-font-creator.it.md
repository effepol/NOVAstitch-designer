# 7.3 Il Creatore di font

<a id="font-creator"></a>

## Che cos'è

Il **Creatore di font** serve a fare un font da ricamo tuo: lettere digitalizzate a mano, una per una, con gli strumenti di sempre. Quando lo salvi, il font compare subito nella finestra **Font** dello strumento **Scritte**, tra i **Caratteri da ricamo** ([7.2](07-02-text-tools.it.md#la-finestra-font)), e si usa come gli altri, senza riavviare il programma.

Il lavoro è diviso in cinque tappe, più una di partenza:

| Tappa | Cosa si fa |
|---|---|
| **0 Apertura** | Si comincia un font nuovo o si riprende uno già salvato |
| **1 Imposta** | Nome, licenza, altezza del font e guide |
| **2 Contorni** | Facoltativa: si caricano i contorni delle lettere da ricalcare |
| **3 Lettere** | Si digitalizzano le lettere, una casella alla volta |
| **4 Spazio e prova** | Facoltativa: lo spazio tra le lettere, un testo di prova, il foglio di prova da cucire |
| **5 Controlla e salva** | I controlli del font, il salvataggio, i file da condividere, la versione da destra a sinistra |

Il font si salva nel programma installato sul computer: nella versione che gira nel browser non c'è la cartella dei font.

### Entrare e uscire

Si entra con **Strumenti ▸ Creatore di font…**, oppure con l'icona del **Creatore di font** in fondo alla barra degli strumenti, nell'angolo sopra la barra in basso ([1.2](01-02-workspace.it.md#5-la-barra-degli-strumenti)); l'icona resta evidenziata finché sei nel Creatore di font. Il programma passa in un modo di lavoro a parte, fatto per disegnare lettere:

- il disegno su cui stavi lavorando è messo da parte, intatto, con la sua storia di `Ctrl+Z` e il suo file. La tela resta vuota finché non apri una lettera;
- a sinistra si apre il pannello del Creatore di font;
- sotto la barra in alto compare una **barra rossa**, che resta finché sei nel Creatore di font: è il segno che quello che fai sulla tela va nel font, non nel tuo disegno.

![La barra rossa del Creatore di font](images/07-03-barra.it.png)

Nella barra rossa, da sinistra, c'è il nome del font, con «modifiche non salvate» se ce ne sono; poi le cinque tappe, che un clic apre (vedi sotto); a destra **Esci**. Prima di aprire o cominciare un font, la barra dice solo «Creatore di font» e ha **Esci**.

**Esci** è l'unico modo per uscire. Rimette nel font la lettera aperta e riporta sulla tela il tuo disegno com'era, salvato o no; spariscono la barra rossa, le guide e il contorno della casella, la cassa e la riga di prova (tappa 3), e il pannello si chiude. Se il font ha modifiche non salvate, prima la barra chiede che cosa fare:

| Scelta | Che cosa succede |
|---|---|
| **Salva** | Salva il font, poi esce. Se il font non si può salvare (per esempio non ha un nome), non esce e il pannello dice perché |
| **Non salvare** | Esce senza salvare il font |
| **Annulla** | Lascia tutto com'era: resti nel Creatore di font, con la lettera aperta |

Aprire un altro pannello o scegliere un altro strumento non fa uscire: la barra rossa resta e la lettera resta aperta. Anche il pannello **Sequenza**, che serve per la partenza e l'arrivo della lettera, si apre senza uscire. Se rientri con il font ancora aperto, ritrovi la tappa in cui eri.

### Salvare con Ctrl+S

Nel Creatore di font, `Ctrl+S` (come **File ▸ Salva** e il pulsante di salvataggio nella barra in alto) salva il font, non il disegno messo da parte. Anche **Salva con nome…** (`Ctrl+Maiusc+S`) salva il font, con il suo nome, senza chiederne un altro: il nome del font si cambia alla tappa 1. Dopo il salvataggio resti dove eri, con la lettera aperta, e la barra in alto dice «Salvato». Un font senza nome o senza licenza non si salva: il pannello dice che cosa manca.

Dopo **Esci**, `Ctrl+S` e `Ctrl+Maiusc+S` salvano di nuovo il tuo disegno.

### Le tappe

Con un font aperto, le tappe da 1 a 5 sono nella barra rossa; quella aperta è bianca. Le tappe sono una traccia, non un obbligo: un clic apre qualsiasi tappa. Il pannello mostra la tappa aperta: il suo titolo, una riga su che cosa fare, i suoi comandi e, in fondo, **Indietro** e **Avanti**, che passano alla tappa precedente e alla successiva. Una tappa prende il segno ✓ quando il font la mostra fatta:

| Tappa | Ha il ✓ quando |
|---|---|
| 1 Imposta | il font ha un nome e una licenza |
| 2 Contorni | almeno una lettera ha un contorno caricato |
| 3 Lettere | tutte le caselle obbligatorie hanno qualcosa (i segni sono facoltativi) |
| 4 Spazio e prova | una lettera ha i margini spostati o una coppia ha la distanza cambiata |
| 5 Controlla e salva | il font è salvato e non è cambiato dopo |

Il **?** accanto al titolo della tappa apre questa pagina del manuale. Il programma ricorda, per ogni font salvato, la tappa in cui eri: riaprendo il font, anche dopo aver chiuso il programma, si riparte da lì.

### Tappa 0: Apertura

È la prima schermata quando non c'è un font aperto. **Nuovo font** comincia un font vuoto e porta alla tappa 1. Sotto ci sono i font già salvati nella cartella dei font: un clic ne riapre uno. Se il font aperto ha modifiche non salvate, il programma chiede prima se lasciarle.

![La tappa 0 del Creatore di font](images/07-03-apertura.it.png)

<a id="tappa-imposta"></a>

## Tappa 1: Imposta

Qui si dà al font il suo nome, la sua licenza e la sua altezza.

- **Il nome** è anche il nome della cartella in cui il font si salva. Senza nome il font non si salva.
- **La licenza** dice a chi riceve il font che cosa ne può fare. Senza licenza il font non si salva. Il campo propone le licenze più usate per i font (SIL Open Font License, CC0, CC BY, CC BY-SA, pubblico dominio), ma puoi scriverne un'altra.
- **Non sono l'autore dei contorni**: va acceso quando le lettere ricalcano un font fatto da altri. Un font fatto dal TTF di un altro eredita la sua licenza: scrivi quella, e il nome del font originale, che diventa obbligatorio. Il programma salva il font originale anche nel file della licenza.
- **La descrizione** e **le parole chiave**, separate da virgole, aiutano a trovare il font nella finestra **Font**, che le cerca.
- **Non ottimizzare**: «Le lettere si cuciono come le hai disegnate, tagli compresi». Si accende da solo quando almeno una lettera su tre è piena; puoi accenderlo e spegnerlo, e la scelta si salva con il font. Acceso, dopo ogni lettera c'è un rasafilo, e una scritta fatta con il font nasce **Non ottimizzare** ([8.4](08-04-organize.it.md#il-lucchetto-a-tre-stati)). Spento, dopo le lettere non è scritto nessun rasafilo: decidono la scritta e Ottimizza.

Sotto **Avanzate** ci sono le misure che servono quando il font si usa:

| Opzione | A cosa serve |
|---|---|
| **Interlinea** | La distanza tra una riga e la successiva in una scritta su più righe |
| **Larghezza dello spazio** | Quanto è largo lo spazio tra due parole |
| **Maiuscole e minuscole** | Se il font ha solo maiuscole o solo minuscole, il testo scritto si converte da solo |
| **Carattere al posto di quelli mancanti** | La lettera che si cuce al posto di una che il font non ha |
| **Righe avanti e indietro** | In una scritta su più righe, una riga può essere cucita da destra a sinistra per accorciare i salti |

Sotto le opzioni il programma dice di quanto il font si potrà rimpicciolire o ingrandire nelle scritte. Lo calcola dalle colonne satin delle lettere: la più stretta non deve scendere sotto 1 mm, la più larga non deve passare 7 mm (vedi la tappa 3).

### Le guide

**Altezza delle maiuscole** è l'altezza a cui digitalizzi, non quella a cui il font sarà cucito: nelle scritte lo ingrandisci o lo rimpicciolisci, nei limiti che il programma ha calcolato. All'inizio vale 15 mm.

Le altre guide (altezza delle minuscole, ascendenti e discendenti, la coda della Q, quanto le lettere tonde sbordano sopra e sotto, gli spessori dei fusti e dei tratti sottili, il margine ai lati delle lettere) partono da misure prese su un carattere classico e seguono l'altezza delle maiuscole in proporzione. Una guida che sposti a mano tiene il suo valore e ha il segno ✎; **Ripristina** la fa tornare a seguire l'altezza. Due guide non cambiano mai: **Larghezza minima del fusto** (1,0 mm) e **Larghezza massima del satin** (7,0 mm), perché sono limiti del filo, non del disegno.

Un font più basso di 5 mm si legge male una volta ricamato: il controllo della tappa 5 lo dice.

![La tappa 1: nome, licenza e guide](images/07-03-imposta.it.png)

<a id="tappa-contorni"></a>

## Tappa 2: Contorni

Tappa facoltativa: carica i contorni delle lettere di un font da ricalcare. **I contorni sono solo un riferimento**: si vedono tratteggiati nella casella della lettera, ma non si cuciono e non si esportano. Il programma non li trasforma in punti: le lettere le digitalizzi tu alla tappa 3.

**Carica contorni…** accetta:

- **SVG**: un file per lettera, con la lettera nel nome (A.svg), oppure un file solo con le lettere in gruppi, ognuno chiamato come la sua lettera (nel nome del gruppo o nel suo identificativo: «A», «GlyphLayer-A», «u0041»). I gruppi in cui il programma non riconosce una lettera vanno nell'elenco **Gruppi da assegnare**: per ognuno scegli tu la casella.
- **TTF o OTF**: il programma mostra i caratteri del font; spunti quelli da caricare (all'inizio sono spuntati quelli delle caselle ancora vuote).
- **Un file di ricamo per lettera** (PES, DST, JEF…), con la lettera alla fine del nome (Font_A.pes).

I contorni si ridimensionano all'altezza delle maiuscole scelta alla tappa 1. Se un SVG contiene cloni o effetti, il programma li trasforma in tracciati semplici; le sfumature le lascia fuori, perché un contorno non ha colore. In tutti e tre i casi lo dice.

Se i contorni non sono tuoi, accendi **Non sono l'autore di questi contorni** prima di caricarli: il font viene segnato così, e se il TTF dice il suo nome e la sua licenza il programma li scrive alla tappa 1. Controlla la licenza prima di salvare.

![La tappa 2: un TTF e i caratteri da caricare](images/07-03-contorni.it.png)

<a id="tappa-lettere"></a>

## Tappa 3: Lettere

Qui si digitalizza. In questa tappa la tela ha sopra la **cassa** dei caratteri e sotto la **riga di prova**: stanno fuori dalla tela, che si accorcia della loro altezza, e nelle altre tappe non ci sono. Il pannello, finché non apri una lettera, dice solo di sceglierne una nella cassa.

![La tappa 3: la cassa, una lettera aperta, la riga di prova](images/07-03-banco.it.png)

### La cassa

La cassa mostra un gruppo di caratteri alla volta; le linguette in alto cambiano gruppo: lettere maestre, maiuscole, minuscole, cifre, accentate (à è é ì ò ù) e segni (`,` `.` `:` `;` `!` `?` `'` `"` `=` `@` `$` `&` `€` `(` `)` `-` `%` `#` `£`). Ogni linguetta dice quante lettere del gruppo sono fatte, per esempio «Maiuscole 6/26». I segni sono facoltativi: una loro casella vuota non è un problema.

Ogni casella mostra la lettera in piccolo, e il suo colore dice a che punto è: bianca da fare, arancione chiaro in corso, verde chiaro fatta. La lettera diventa «in corso» da sola appena ci disegni qualcosa; «fatta» la segni tu, con i tre pulsanti dello stato nel riquadro della lettera aperta. Un bordo arancione vuol dire che la lettera ha un avviso dei controlli (vedi la tappa 5): passa il mouse sulla casella per leggerlo. Il bordo rosso segna la lettera aperta.

**Comincia dalle lettere maestre** (A, H, M, G, o, a, p): danno forma e misure a tutte le altre. Sono la prima linguetta della cassa, e una stellina rossa le segna finché non sono fatte.

### La riga di prova

Sotto la tela, la riga di prova compone un testo con le lettere del font, come lo comporrà lo strumento **Scritte**, con lo spazio di ogni lettera e le coppie regolate alla tappa 4, e si ridisegna mentre digitalizzi. All'inizio il testo è «AVATAR HOHO noon»; nel campo a sinistra scrivi quello che vuoi.

Le lettere fatte sono nere, quelle in corso grigie. Una lettera non ancora digitalizzata è tratteggiata: il suo contorno caricato alla tappa 2, se c'è, altrimenti un rettangolo che le tiene il posto. La riga mostra la forma degli oggetti, non i punti: il testo con i punti veri e il foglio da cucire sono alla tappa 4.

### La lettera aperta

Un clic su una casella della cassa apre la lettera sulla tela; la cassa e la riga di prova restano. La casella fa da telaio, con le guide, il contorno caricato (tratteggiato) e due linee rosse ai lati: sono i margini della lettera (vedi la tappa 4). Nessuna di queste cose fa parte del ricamo. Digitalizza con tutti gli strumenti del programma:

- **colonne satin** per i fusti e i tratti ([5.1](05-01-satin-column.it.md), [5.2](05-02-two-rails.it.md));
- **le grazie staccate dal fusto** e cucite in un'altra direzione, così si vedono;
- **la partenza e l'arrivo** della lettera, con il pannello **Sequenza** ([8.2](08-02-start-end.it.md)): da lì il filo arriva dalla lettera prima e va alla lettera dopo.

Mentre la lettera è aperta, il pannello **Problemi** ([10.1](10-01-issues.it.md)) mostra i suoi avvisi: un clic porta all'oggetto.

**Colonne satin tra 1 e 7 mm.** In una colonna più stretta di 1 mm il punto non copre il tessuto; in una più larga di 7 mm i fili sono lunghi, si allentano e si impigliano. Il programma misura quanto è larga ogni colonna lungo la sua lunghezza, senza contare le punte che si assottigliano, e il suo punto più largo: da queste misure calcola di quanto il font si potrà rimpicciolire o ingrandire nelle scritte.

**L'effetto 3D (schiuma).** Una lettera con la schiuma ([6.2](06-02-foam.it.md)) si cuce bene in NOVAstitch, ma il font non si potrà più usare in Ink/Stitch, che la schiuma non la legge.

Come disegnare le lettere perché si cuciano pulite: [7.4](07-04-letters-that-sew.it.md).

### Gli strumenti della lettera aperta

Nel riquadro della lettera aperta:

- **Applica a tutte**: le impostazioni della lettera aperta (densità, compensazione, sottopunto, lunghezza minima del punto: spunti quali) passano alle altre lettere, per tipo di punto. Serve soprattutto per il sottopunto: se una lettera ha un sottopunto diverso dalle altre, il testo cucito non è uniforme. Quello che hai ritoccato a mano su una lettera resta com'è, e il programma dice quali lettere ha lasciato.
- **Componi accento**, nelle lettere accentate: copia la lettera base (per la «è», la «e») e aggiunge il segno come oggetto a parte, una corta colonna satin inclinata, che sposti a mano dove serve. La lettera base va fatta prima.
- **Rasafilo tra i pezzi**: il programma non mette rasafili nelle lettere. Se una lettera è fatta di pezzi staccati (la «i» con il suo punto), lo dice e propone un rasafilo dopo ogni pezzo tranne l'ultimo.
- **Inizio della lettera** e **Fine della lettera**: un punto messo sulla lettera vale come **Messo da me** e resta. Con **Automatico** il programma sceglie il punto più vicino alle lettere accanto, senza lasciare filo in vista. Conta per i file da condividere. **Messo da me** si sceglie solo quando sulla lettera c'è il punto: lo metti dal pannello **Sequenza**.
- **Versione**, se il font ha la versione destra→sinistra (tappa 5): passa da una versione all'altra della stessa lettera.

### Le guide dell'attacco

Servono ai corsivi continui. Nella lettera aperta, se è una minuscola, c'è la parte **Guide dell'attacco**. L'interruttore mette le guide nel font o le toglie. Le guide dicono dove arriva il tratto della lettera prima e dove parte quello per la lettera dopo. Sono uguali per tutto il font e non cambiano nessun punto.

- **Arriva** e **Parte**: due segni blu sulle linee dei margini, con tre numeri ciascuno. **Altezza** e **Spessore** sono in parti dell'altezza delle minuscole, dalla riga di base; **Inclinazione** è in gradi, positiva se il tratto sale verso destra. Un segno si sposta anche trascinandolo su e giù nella casella, e cambia per tutte le minuscole.
- **Attacco alto**: un terzo segno, con **Aggiungi l'attacco alto**. Le lettere che escono in alto partono da lì, e dopo di loro la lettera ha la sua forma «.alto». Il pannello dice quali lettere escono in alto, se il font lo dice.
- **Corsivo a pennello**: il tratto che arriva cambia con la lettera. Il segno **Arriva** è solo un'indicazione, e **Controlla il font** guarda solo chi parte.
- **Vicine**: una lettera **prima** e una **dopo**, in trasparenza, alla loro distanza.
- **Mostra i segni**: accende e spegne i segni nella casella.

Sotto i segni il pannello scrive dove arriva e dove parte il tratto della lettera aperta, con spessore e gradi, accanto a quelli del segno. Nella casella il tratto vero è grigio; diventa arancio quando fa un gomito, cioè quando i suoi gradi e quelli del segno differiscono di 5° o più.

**Controlla il font** segnala la lettera il cui tratto arriva o parte fuori dalla fascia del segno, cioè dalla sua altezza più o meno metà dello spessore: «il tratto parte a … dell'altezza delle minuscole, il segno dell'attacco è a … ± …». L'inclinazione non si controlla: si vede solo dal gomito arancio.

Se le guide scritte nel font non si leggono, il pannello lo dice; riaccenderle mette quelle di partenza.

**Chiudi la lettera**, in fondo al riquadro, la chiude: quello che hai fatto resta nel font e la tela torna vuota. Il tuo disegno resta da parte fino a **Esci**.

![La tappa 3 nella finestra: la barra rossa, il pannello, la cassa e la riga di prova](images/07-03-lettere.it.png)

<a id="tappa-spazio"></a>

## Tappa 4: Spazio e prova

Tappa facoltativa: lo spazio tra le lettere, e la prova del font prima di salvarlo.

### Lo spazio di ogni lettera

Lo spazio che una lettera occupa nella riga lo fanno i suoi **margini**, le due linee rosse nella sua casella: trascinale per allargarlo o stringerlo. All'inizio i margini valgono quanto la guida **Margine laterale**.

### Le coppie

Certe coppie di lettere stanno meglio più vicine del normale (AV, To, Ta…). Nel **Testo di prova** scrivi un testo; il programma lo compone con le lettere già fatte e mostra le sue coppie. Scegli una coppia e spostala più vicina o più lontana, con il cursore o con il campo in millimetri; **Distanza normale** la riporta com'era. Le coppie già regolate restano elencate sotto.

### Avvicina le lettere

**Avvicina** calcola la larghezza di ogni lettera e le coppie per tutto il font: fra due lettere vicine resta al massimo un decimo dell'altezza della maiuscola.

- Le coppie che hai messo a mano restano al loro posto. Per rifare anche quelle, spunta **Rifai anche le coppie messe a mano**, con il loro numero.
- Alla fine il pannello dice quante larghezze ha cambiato e quante coppie ha scritto. Alcune coppie restano larghe apposta, perché stringendole resterebbe troppo poco bianco: il pannello le elenca.
- In un corsivo legato muove solo maiuscole e cifre: le minuscole restano come sono.
- **Annulla** rimette tutto com'era prima.

Avvicina non parte in questi casi, e il pannello dice perché:
- manca la «H» o la «n» già fatta;
- è un font medaglione: ogni lettera sta nel suo medaglione;
- il font è segnato **Non ottimizzare**;
- il font è da 75 mm in su: fra una lettera e l'altra c'è comunque il taglio;
- tutte le lettere hanno la stessa larghezza (font a passo fisso).

### Inclina il font

**Inclina il font** fa un font nuovo, con le lettere inclinate e lo stesso spessore delle colonne. Il font che hai aperto non cambia.

1. Prima salva il font: aprendo quello inclinato, le modifiche non salvate andrebbero perse.
2. In **Nome** c'è il nome del font seguito da «Inclinato»: puoi cambiarlo. Se in FONT c'è già un font con quel nome, il programma te lo dice.
3. In **Gradi** scegli l'inclinazione, da 5 a 20. All'inizio è 12.
4. Premi **Fai il font inclinato**.

Il programma inclina le lettere, cuce ognuna per controllarla e poi rifà le distanze da solo, come con **Avvicina**. Il font nuovo è salvato in FONT e aperto; quello dritto resta com'era. Sotto c'è l'elenco delle lettere da guardare, e un clic ne apre una. I motivi sono:
- spessore cambiato;
- due colonne staccate;
- una parte della sagoma senza filo;
- lettera non controllata, perché il motore non l'ha potuta cucire.

Se il font ha le grazie, guarda sempre «S», «R» e «a». Dove la grazia sta nella stessa colonna della curva, queste lettere si rompono, e il controllo non sempre lo vede. Le lettere da destra a sinistra sono inclinate allo stesso modo, ma il controllo non le cuce: guardale a mano.

### La prova

**Prova** compone un testo libero come lo comporrà lo strumento **Scritte**, con le lettere digitalizzate finora, e lo mostra con le sue forme: colonne satin, riempimenti, linee.

### Il foglio di prova

Il **Foglio di prova** mette in fila tutte le lettere già fatte, da cucire su un tessuto di prova. Scegli il telaio: se le lettere non entrano tutte, il foglio si divide in più parti, ognuna dentro l'area cucibile del telaio e senza spezzare una lettera. Ogni parte è un ricamo a sé: **Esporta il foglio di prova** salva un file per parte, nel formato scelto. Una lettera più grande dell'area cucibile resta fuori, e il programma lo dice.

![La tappa 4: le coppie e la prova](images/07-03-spazio.it.png)

<a id="tappa-salva"></a>

## Tappa 5: Controlla e salva

### I controlli

**Controlla il font** fa l'elenco dei problemi del font. Un clic su un problema apre la lettera e seleziona l'oggetto. Sono tutti avvisi: si può salvare lo stesso, anche se l'elenco non è vuoto.

| Avviso | Cosa vuol dire |
|---|---|
| Il font è alto meno di 5 mm | Le lettere ricamate così piccole si leggono male |
| Una colonna satin sotto 1,0 mm | Il punto rischia di non coprire il tessuto |
| Una colonna satin oltre 7,0 mm | Punti lunghi, che si allentano e si impigliano |
| Sottopunto diverso dalle altre lettere | Il testo cucito non è uniforme; **Applica a tutte** lo uguaglia |
| Un oggetto con la schiuma | Il font non si potrà usare in Ink/Stitch |
| La fermatura finale sulla punta di una colonna | Sulla punta la fermatura non tiene: finisci la lettera in un punto più largo |
| L'inizio o la fine messi a mano su un passaggio tra due pezzi | Il programma non può tenere quel punto. L'avviso dice: «l'inizio messo a mano è su un passaggio tra due pezzi, non su una colonna: non si può tenere. Mettilo su una colonna, o lascia scegliere al programma.» Lo stesso per la fine |
| Una lettera uguale a un'altra | Forse è finita nella casella sbagliata |
| Caselle vuote | Mancano delle lettere obbligatorie (i segni no) |

#### Come esce dalla macchina

Nella stessa finestra, la parte **Cucitura — come esce dalla macchina** cuce ogni lettera come la cuce il programma, alla grandezza più piccola del font e alla più grande, e qualche fila di lettere. Parte da sola quando apri i controlli; **Ferma** si ferma e tiene quello che ha già guardato.

Ogni riga ha un segno: **Difetto**, **Avviso** o **Non guardato**. Il filo in vista da 0,3 mm è un avviso, da 3 mm un difetto. Un clic su una riga apre la lettera, con il punto in un cerchio rosso. Le righe dicono, per esempio:
- rasafili o salti più di quanti ne bastano;
- un taglio inutile fra colonne che si toccano;
- pezzi senza punti, o un pezzo che non si cuce per una parte;
- filo in vista, anche nel buco della lettera;
- un punto che sporge dal raso;
- in una fila, un segno preso prima del corpo della lettera senza taglio.

Alla fine c'è quante lettere passano. Alcune cose non si guardano, e la finestra lo dice: il filo in vista nelle lettere tutte a punto dritto, dove il filo è la lettera; i punti che sporgono nelle lettere con un riempimento; le file di lettere nei font con le maiuscole sotto i 7 mm o da 75 mm in su.

### Salvare

**Salva font**, o `Ctrl+S` ([vedi sopra](#salvare-con-ctrls)), scrive il font nella cartella **FONT**, nella cartella delle impostazioni del programma, una cartella per font, con il nome del font. Senza nome o senza licenza il programma non scrive niente e dice che cosa manca. **Apri la cartella FONT** la mostra nel gestore dei file del computer.

I file sono quelli dei font di Ink/Stitch, così il font si può usare anche lì: `font.json` (le misure e le impostazioni), `ltr.svg` (le lettere), `rtl.svg` (la versione destra→sinistra, se c'è), `preview.png` (l'anteprima, con il nome del font cucito) e `LICENSE` (la licenza). Salvando, il programma mette su ogni oggetto delle lettere le protezioni dei font di Ink/Stitch: un salto di almeno 3 mm, un punto di almeno 0,5 mm, punti satin lunghi al massimo 7 mm (un limite più corto scelto da te resta), e una fermatura alla fine di ogni lettera, anche quando la lettera dopo segue senza taglio.

Ogni salvataggio scrive accanto anche `font-work.nsd`: le lettere come le hai disegnate, con i contorni. È il tuo lavoro, e il Creatore di font riapre il font da lì. Se i file di Ink/Stitch sono stati cambiati fuori dal programma, il Creatore di font apre quelli e lo dice. Il lavoro di prima non si perde: al salvataggio successivo resta nella cartella, nel file `font-work.old.nsd`.

Due cose che il salvataggio non cambia:
- **Il file `LICENSE`** che c'è già nella cartella del font resta com'è, riga per riga: lo tengono **Salva**, **Esporta font .nsd** e **Esporta zip per Inkscape**. Se non c'è, il programma lo scrive dalla licenza della tappa 1; quello scritto dal programma segue la licenza quando la cambi.
- **La larghezza di ogni lettera:** se in una cartella cambiata fuori dal programma la larghezza di una lettera e i suoi margini non vanno d'accordo, vale la larghezza scritta nel file. La lettera resta dove il file la mette.

Il font salvato è subito nella finestra **Font** delle scritte. Se lo salvi di nuovo, la scritta successiva usa la versione nuova.

### Condividere

![La tappa 5 con i riquadri «Il tuo lavoro», «Da condividere: NOVAstitch» e «Da condividere: Ink/Stitch»](images/07-03-condividi.it.png)

In fondo alla tappa ci sono tre riquadri:

- **Il tuo lavoro**: le lettere come le hai disegnate, con i contorni. Serve a te per continuare. **Apri la cartella FONT** mostra dove sono.
- **Da condividere: NOVAstitch**, con **Esporta font .nsd**: un file solo, per chi usa NOVAstitch Designer. Ogni lettera porta il suo percorso, già calcolato: chi scrive cuce quello, con i tuoi inizi e le tue fini. Chi preme **Ottimizza** ricalcola tutto da capo, anche gli inizi e le fini messi a mano. Prima salva il font: il file si prepara dal font salvato. C'è solo nel programma installato sul computer.
- **Da condividere: Ink/Stitch**, con **Esporta zip per Inkscape**: la cartella del font per Ink/Stitch, con i percorsi già dentro le lettere e senza i contorni. Da qui non si torna alle lettere pulite: tieni il tuo lavoro.

#### Inizio e fine delle lettere

In un font già fatto quasi ogni lettera ha un punto di inizio e uno di fine, e il programma li rispetta. Quando le lettere hanno questi punti, fra i riquadri compare **Inizio e fine delle lettere**, per tutto il font:

- **Messi da me**: i punti restano dove sono;
- **Automatici**: il programma sceglie i punti più vicini alle lettere accanto, senza lasciare filo in vista.

Se quei punti non li hai scelti tu, metti **Automatici**: il programma ha più strade per nascondere il filo. I tuoi punti non si perdono: **Messi da me** li rimette. Puoi scegliere anche lettera per lettera, alla tappa 3 ([Gli strumenti della lettera aperta](#gli-strumenti-della-lettera-aperta)).

#### Il calcolo dei percorsi

Ogni esportazione calcola il percorso di ogni lettera. Si apre la finestra «Esportazione del font in corso…», che mostra a che punto è. La prima volta può durare da qualche minuto a più di mezz'ora, secondo quante lettere ha il font. Poi si ricalcolano solo le lettere cambiate.

**Interrompi** ferma tutto. Il programma dice: «Esportazione interrotta: non è stato scritto nessun file. Le lettere già calcolate restano: la prossima volta si riparte da lì.»

#### Il riquadro alla fine

Dopo l'esportazione compare il riquadro **Font esportato**:

- «Lettere con il loro percorso: …»;
- «Vanno già bene così, senza un percorso apposta: …» e «A pezzi staccati, fra i quali il filo si taglia: …»: queste lettere non hanno bisogno di niente;
- poi, se ci sono, le lettere che vale la pena guardare, ognuna con un pulsante che la apre alla tappa 3:
  - «Verrebbero più pulite tagliando in due una colonna:»;
  - «L'inizio o la fine messi a mano stanno su un passaggio e non restano:»;
  - «Resta del filo in vista o un salto: ridisegnando la lettera si può migliorare:».

Sotto, il riquadro dice: «Il file è completo: queste lettere si cuciono nel modo normale.»

#### Installare un font .nsd

![La finestra Font da installare con un font nuovo: nome, lettere, autore e licenza, Installa e Annulla](images/07-03-installa.it.png)

Per installare un font `.nsd` aprilo con **File ▸ Apri…**, con un doppio clic sul file, o trascinalo sulla finestra. Si apre la finestra **Font da installare**: il nome, quante lettere ha, l'altezza delle maiuscole, l'autore e la licenza. Niente si installa senza un clic.

| Il programma trova | Cosa puoi fare |
|---|---|
| Un font nuovo | **Installa** o **Annulla** |
| Lo stesso font, uguale | Niente: «Questo font c'è già, uguale: non c'è niente da installare.» **Chiudi** |
| Lo stesso font in un'altra versione, o un altro font con lo stesso nome | **Sostituisci**, **Tieni tutti e due** o **Annulla**. Se li tieni tutti e due, quello nuovo prende un altro nome |
| Un font con lo stesso nome nella tua cartella **FONT** | **Installa**: il tuo non viene toccato, quello nuovo si installa accanto con un altro nome |

Il font installato è subito nelle scritte. Le scritte già nei disegni non cambiano da sole. L'installazione c'è solo nel programma installato sul computer.

Se un disegno ha una scritta con un font che non hai, il programma dice: «Il font di questa scritta non è installato (codice …): apri il suo file .nsd per installarlo. La scritta si cuce com'è.» Il file `font-work.nsd` di un font non si installa: si apre dal Creatore di font, con **Apri font…**.

### La versione destra→sinistra

Per le scritte da destra a sinistra, ogni lettera deve partire dal lato da cui arriva il filo, cioè da destra. **Crea la versione da destra a sinistra** la fa per tutte le lettere:

- **la partenza e l'arrivo si specchiano** rispetto alla linea verticale al centro della casella, tra i due margini, e restano alla stessa altezza. Se in quel punto la lettera non c'è, il programma la cerca sulla stessa verticale nella fascia opposta: la lettera è divisa in tre fasce, il quarto più alto, il quarto più basso e il centro, e si passa dall'alto al basso, dal basso all'alto, o dal centro alla più vicina delle due. Se neanche lì c'è la lettera, prende il punto della lettera più vicino nella sua fascia;
- **la lettera è cucita dalla nuova partenza al nuovo arrivo senza salti né rasafili**: una lettera di colonne satin è cucita come un gruppo di **Dividi e dirigi** ([5.3](05-03-split-direct.it.md#lordine-di-cucitura)), raggiungendo ogni ramo con un punto dritto nascosto lungo il suo centro e coprendolo con il satin che torna indietro. In una lettera fatta d'altro, l'oggetto con la partenza va per primo, quello con l'arrivo per ultimo, e gli altri si cuciono al contrario.

Due esempi. Una «Z» cucita da in alto a sinistra a in basso a destra, da destra a sinistra va da in alto a destra a in basso a sinistra, alle stesse altezze. Una «L» cucita dalla cima dell'asta alla punta della base: in alto a destra la L non c'è, così la versione destra→sinistra parte dalla punta destra della base, la cuce verso sinistra, risale l'asta con un punto dritto nascosto e la cuce scendendo, fino in basso a sinistra.

Poi ritocca a mano le lettere che lo chiedono: nella lettera aperta, **Versione** passa dall'una all'altra. Salvando, il font scrive anche `rtl.svg`. Rifare la versione destra→sinistra la ricrea da capo, e i ritocchi si perdono: il programma lo chiede prima.

![La tappa 5: i controlli e il salvataggio](images/07-03-salva.it.png)

## Errori tipici

- **«Salvo e non succede niente».** Manca il nome o la licenza: il messaggio nel pannello dice quale. Tutti e due si scrivono alla tappa 1.
- **«Il font non compare nelle scritte».** Il font non è stato salvato, oppure stai usando la versione nel browser, che non ha la cartella dei font.
- **«Il contorno non si cuce».** È giusto: il contorno è solo un riferimento. Digitalizza la lettera sopra di lui.
- **«Il mio disegno è sparito».** È messo da parte finché sei nel Creatore di font: **Esci**, a destra nella barra rossa, lo riporta sulla tela.
- **«Ctrl+S non salva il mio disegno».** Nel Creatore di font `Ctrl+S` salva il font. Dopo **Esci** salva di nuovo il disegno.
- **«Il font non si ingrandisce quanto voglio nelle scritte».** Una colonna satin passerebbe 7 mm, o scenderebbe sotto 1 mm rimpicciolendo: il limite viene dalla colonna più larga e da quella più stretta del font.
