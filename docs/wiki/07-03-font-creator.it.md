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
| **5 Controlla e salva** | I controlli del font, il salvataggio, lo zip, la versione destra→sinistra |

Il font si salva nel programma installato sul computer: nella versione che gira nel browser non c'è la cartella dei font.

### Entrare e uscire

Si entra con **Strumenti ▸ Creatore di font…**: il pannello del Creatore di font si apre a sinistra, tra le schede del pannello laterale. Il disegno su cui stai lavorando resta com'è.

Quando apri una lettera (tappa 3), la lettera prende il posto del tuo disegno sulla tela; il disegno è messo da parte, intatto, con la sua storia di `Ctrl+Z`. Torna sulla tela quando chiudi la lettera (**Torna al disegno**, nel pannello o nella barra in alto) o quando chiudi il Creatore di font.

**Chiudi il Creatore di font**, in cima al pannello, rimette nel font la lettera aperta, riporta il tuo disegno sulla tela e chiude il pannello. Se il font ha modifiche non salvate, prima chiede se salvarle: **Salva**, **Non salvare** o **Annulla**, che lascia tutto com'era.

### Le tappe nel pannello

Con un font aperto, in cima al pannello c'è la fila delle tappe da 1 a 5. Le tappe sono una traccia, non un obbligo: un clic apre qualsiasi tappa, e **Indietro** e **Avanti**, in fondo, passano alla precedente e alla successiva. Una tappa prende il segno ✓ quando il font la mostra fatta:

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

Qui si digitalizza. Il pannello mostra tutte le caselle del font, per gruppi: maiuscole, minuscole, cifre, accentate (à è é ì ò ù) e segni. I segni sono facoltativi: una loro casella vuota non è un problema. In cima c'è quante lettere sono fatte.

Il colore del bordo dice a che punto è la lettera: grigio da fare, arancione in corso, verde fatta; la lettera aperta ha il bordo rosso. La lettera diventa «in corso» da sola appena ci disegni qualcosa; «fatta» la segni tu, con i tre pulsanti dello stato nel riquadro della lettera aperta.

**Comincia dalle lettere maestre** (A, H, M, G, o, a, p), che il pannello mette in cima: danno forma e misure a tutte le altre.

### La lettera aperta

Un clic su una casella apre la lettera sulla tela. La casella fa da telaio, con le guide, il contorno caricato (tratteggiato) e due linee rosse ai lati: sono i margini della lettera (vedi la tappa 4). Nessuna di queste cose fa parte del ricamo. Digitalizza con tutti gli strumenti del programma:

- **colonne satin** per i fusti e i tratti ([5.1](05-01-satin-column.it.md), [5.2](05-02-two-rails.it.md));
- **le grazie staccate dal fusto** e cucite in un'altra direzione, così si vedono;
- **la partenza e l'arrivo** della lettera, con il pannello **Sequenza** ([8.2](08-02-start-end.it.md)): da lì il filo arriva dalla lettera prima e va alla lettera dopo.

Mentre la lettera è aperta, il pannello **Problemi** ([10.1](10-01-issues.it.md)) mostra i suoi avvisi: un clic porta all'oggetto.

**Colonne satin tra 1 e 7 mm.** In una colonna più stretta di 1 mm il punto non copre il tessuto; in una più larga di 7 mm i fili sono lunghi, si allentano e si impigliano. Il programma misura quanto è larga ogni colonna lungo la sua lunghezza, senza contare le punte che si assottigliano, e il suo punto più largo: da queste misure calcola di quanto il font si potrà rimpicciolire o ingrandire nelle scritte.

**L'effetto 3D (schiuma).** Una lettera con la schiuma ([6.2](06-02-foam.it.md)) si cuce bene in NOVAstitch, ma il font non si potrà più usare in Ink/Stitch, che la schiuma non la legge.

### Gli strumenti della lettera aperta

Nel riquadro della lettera aperta:

- **Applica a tutte**: le impostazioni della lettera aperta (densità, compensazione, sottopunto, lunghezza minima del punto: spunti quali) passano alle altre lettere, per tipo di punto. Serve soprattutto per il sottopunto: se una lettera ha un sottopunto diverso dalle altre, il testo cucito non è uniforme. Quello che hai ritoccato a mano su una lettera resta com'è, e il programma dice quali lettere ha lasciato.
- **Componi accento**, nelle lettere accentate: copia la lettera base (per la «è», la «e») e aggiunge il segno come oggetto a parte, una corta colonna satin inclinata, che sposti a mano dove serve. La lettera base va fatta prima.
- **Rasafilo tra i pezzi**: il programma non mette rasafili nelle lettere. Se una lettera è fatta di pezzi staccati (la «i» con il suo punto), lo dice e propone un rasafilo dopo ogni pezzo tranne l'ultimo.
- **Versione**, se il font ha la versione destra→sinistra (tappa 5): passa da una versione all'altra della stessa lettera.

**Torna al disegno** chiude la lettera: quello che hai fatto resta nel font.

![La tappa 3: le caselle e una lettera aperta](images/07-03-lettere.it.png)

<a id="tappa-spazio"></a>

## Tappa 4: Spazio e prova

Tappa facoltativa: lo spazio tra le lettere, e la prova del font prima di salvarlo.

### Lo spazio di ogni lettera

Lo spazio che una lettera occupa nella riga lo fanno i suoi **margini**, le due linee rosse nella sua casella: trascinale per allargarlo o stringerlo. All'inizio i margini valgono quanto la guida **Margine laterale**.

### Le coppie

Certe coppie di lettere stanno meglio più vicine del normale (AV, To, Ta…). Nel **Testo di prova** scrivi un testo; il programma lo compone con le lettere già fatte e mostra le sue coppie. Scegli una coppia e spostala più vicina o più lontana, con il cursore o con il campo in millimetri; **Distanza normale** la riporta com'era. Le coppie già regolate restano elencate sotto.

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
| Una lettera uguale a un'altra | Forse è finita nella casella sbagliata |
| Caselle vuote | Mancano delle lettere obbligatorie (i segni no) |

### Salvare

**Salva font** scrive il font nella cartella **FONT**, nella cartella delle impostazioni del programma, una cartella per font, con il nome del font. Senza nome o senza licenza il programma non scrive niente e dice che cosa manca. **Apri la cartella FONT** la mostra nel gestore dei file del computer.

I file sono quelli dei font di Ink/Stitch, così il font si può usare anche lì: `font.json` (le misure e le impostazioni), `ltr.svg` (le lettere), `rtl.svg` (la versione destra→sinistra, se c'è), `preview.png` (l'anteprima, con il nome del font cucito) e `LICENSE` (la licenza). Salvando, il programma mette su ogni oggetto delle lettere le protezioni dei font di Ink/Stitch: un salto di almeno 3 mm, un punto di almeno 0,5 mm, punti satin lunghi al massimo 7 mm (un limite più corto scelto da te resta), e una fermatura alla fine di ogni lettera, anche quando la lettera dopo segue senza taglio.

Il font salvato è subito nella finestra **Font** delle scritte. Se lo salvi di nuovo, la scritta successiva usa la versione nuova.

**Esporta come zip** mette gli stessi file in un archivio, per dare il font a qualcun altro.

### La versione destra→sinistra

Per le scritte da destra a sinistra, ogni lettera deve partire dal lato da cui arriva il filo, cioè da destra. **Crea la versione destra→sinistra** la fa per tutte le lettere:

- **la partenza e l'arrivo si specchiano** rispetto alla linea verticale al centro della casella, tra i due margini, e restano alla stessa altezza. Se in quel punto la lettera non c'è, il programma la cerca sulla stessa verticale nella fascia opposta: la lettera è divisa in tre fasce, il quarto più alto, il quarto più basso e il centro, e si passa dall'alto al basso, dal basso all'alto, o dal centro alla più vicina delle due. Se neanche lì c'è la lettera, prende il punto della lettera più vicino nella sua fascia;
- **la lettera è cucita dalla nuova partenza al nuovo arrivo senza salti né rasafili**: una lettera di colonne satin è cucita come un gruppo di **Dividi e dirigi** ([5.3](05-03-split-direct.it.md#lordine-di-cucitura)), raggiungendo ogni ramo con un punto dritto nascosto lungo il suo centro e coprendolo con il satin che torna indietro. In una lettera fatta d'altro, l'oggetto con la partenza va per primo, quello con l'arrivo per ultimo, e gli altri si cuciono al contrario.

Due esempi. Una «Z» cucita da in alto a sinistra a in basso a destra, da destra a sinistra va da in alto a destra a in basso a sinistra, alle stesse altezze. Una «L» cucita dalla cima dell'asta alla punta della base: in alto a destra la L non c'è, così la versione destra→sinistra parte dalla punta destra della base, la cuce verso sinistra, risale l'asta con un punto dritto nascosto e la cuce scendendo, fino in basso a sinistra.

Poi ritocca a mano le lettere che lo chiedono: nella lettera aperta, **Versione** passa dall'una all'altra. Salvando, il font scrive anche `rtl.svg`. Rifare la versione destra→sinistra la ricrea da capo, e i ritocchi si perdono: il programma lo chiede prima.

![La tappa 5: i controlli e il salvataggio](images/07-03-salva.it.png)

## Errori tipici

- **«Salvo e non succede niente».** Manca il nome o la licenza: il messaggio nel pannello dice quale. Tutti e due si scrivono alla tappa 1.
- **«Il font non compare nelle scritte».** Il font non è stato salvato, oppure stai usando la versione nel browser, che non ha la cartella dei font.
- **«Il contorno non si cuce».** È giusto: il contorno è solo un riferimento. Digitalizza la lettera sopra di lui.
- **«Il mio disegno è sparito».** È messo da parte mentre una lettera è aperta: **Torna al disegno** lo riporta sulla tela.
- **«Il font non si ingrandisce quanto voglio nelle scritte».** Una colonna satin passerebbe 7 mm, o scenderebbe sotto 1 mm rimpicciolendo: il limite viene dalla colonna più larga e da quella più stretta del font.
