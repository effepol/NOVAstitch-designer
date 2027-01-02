# 10.1 Il pannello Problemi

Il pannello **Problemi** è l'elenco di ciò che nel disegno si cucirebbe male: oggetti fuori dal telaio, satin troppo larghi o troppo stretti, riempimenti troppo fitti, linee cucite due volte, forme che non si possono riempire. Per molti problemi c'è un pulsante che lo corregge con un clic.

Il programma controlla il disegno mentre lavori: l'elenco si aggiorna da solo. Ai controlli di base si aggiungono quelli del tessuto scelto, quelli del punto manuale e quelli del 3D.

## Aprire il pannello

- La scheda **Problemi** del pannello di sinistra, subito dopo la **Sequenza** ([1.2](01-02-workspace.it.md#6-il-pannello-di-sinistra)). Il numero accanto al nome dice quanti errori e avvisi ci sono;
- **Punto ▸ Risoluzione problemi…**;
- **Visualizza ▸ Pannelli ▸ Problemi**.

I due comandi dei menu aprono anche il pannello di sinistra, se è nascosto.

Se non c'è niente da segnalare, il pannello dice: «Nessun problema trovato. I segni compaiono sulla tela mentre questa scheda è aperta.»

## Cosa mostra una riga

Ogni riga è un problema. A sinistra c'è un'icona che dice quanto è grave:

| Icona | Livello | Cosa vuol dire |
|---|---|---|
| Ottagono | Errore | Il disegno non si cuce come deve: va corretto |
| Triangolo | Avviso | Si cuce, ma probabilmente male |
| Cerchio con la «i» | Nota | Da guardare; spesso va bene così |

Il numero sulla scheda conta solo gli errori e gli avvisi, non le note.

Accanto all'icona: il titolo del problema in grassetto, poi il nome dell'oggetto e la spiegazione. A destra, quando c'è, il pulsante che corregge il problema.

Gli oggetti nascosti non vengono controllati ([8.4](08-04-organize.it.md#nascondere)).

## Passo per passo

1. Apri la scheda **Problemi**.
2. Sulla tela compare un segno con il punto esclamativo per ogni problema: rosso per gli errori, giallo per gli avvisi, blu per le note.
3. Clicca una riga: il programma seleziona l'oggetto e sposta la vista sul punto del problema.
4. Se la riga ha un pulsante, cliccalo: il programma corregge l'oggetto. Ogni correzione è un passo di `Ctrl+Z`.
5. Se non c'è un pulsante, correggi a mano, come dice la spiegazione. La riga sparisce quando il problema non c'è più.

Anche un clic su un segno della tela seleziona l'oggetto. I segni si vedono solo mentre la scheda **Problemi** è aperta.

## I controlli del disegno

| Problema | Quando compare | Pulsante | Cosa fare a mano |
|---|---|---|---|
| **Fuori dal telaio** (errore) | Una parte dell'oggetto esce dal telaio ([1.3](01-03-new-design.it.md#il-telaio)) | **Sposta dentro**: sposta l'oggetto quanto basta per farlo rientrare | Sposta o rimpicciolisci l'oggetto, o scegli un telaio più grande |
| **Fuori dal telaio ovale** (errore) | Con un telaio ovale, una parte dell'oggetto esce dall'ellisse che la macchina raggiunge | **Sposta al centro**: porta il centro dell'oggetto al centro del telaio | Avvicina l'oggetto al centro o rimpiccioliscilo |
| **Non produce punti** (avviso) | L'oggetto ha un tipo di punto ma non dà nessun punto | — | La forma è troppo piccola o non va bene per quel tipo di punto: ingrandiscila o cambia tipo di punto |
| **Scritta troppo piccola per il filo** (avviso) | Le lettere sono più basse del minimo per il titolo del filo (con il filo N. 40, 5 mm). Una riga per scritta | — | Usa un filo più fine o un testo più grande ([9.3](09-03-thread-weight.it.md)) |
| **Satin troppo largo** (avviso) | Un satin di una linea sola è largo più di 9 mm e **Dividi sopra** è 0. Con una varietà, con **Casuale** o con il **Bisatin** conta anche il punto più lungo cucito: deve superare 9 mm. Se la varietà ha lunghezze sue, l'avviso compare anche con **Dividi sopra** acceso, e il pulsante **Dividi a 7 mm** non c'è | **Dividi a 7 mm**: mette **Dividi sopra** a 7 mm ([4.4](04-04-satin.it.md#dividere-i-punti-lunghi)) | Restringi la colonna o usa un riempimento |
| **Satin troppo stretto** (avviso) | Un satin di una linea sola è largo meno di 0,8 mm | **Usa il punto triplo**: lo trasforma in un punto dritto triplo da 1,8 mm | Allarga la colonna |
| **Le file corrono lungo la sfumatura** (avviso) | In una sfumatura di colore le file vanno nel verso della sfumatura: ogni colore cuce pezzi corti, con molti rasafilo | **Gira le file di traverso**: gira tutti i colori della sfumatura ([4.9](04-09-gradients.it.md)) | Cambia l'**Angolo** dei riempimenti |
| **Riempimento molto piccolo** (nota) | Un riempimento è più piccolo di 2,5 mm anche sul lato più lungo | — | Usa un satin o un punto dritto |
| **Riempimento molto fitto** (avviso) | Un riempimento **Tatami**, **Contorno** o **Spirale** ha la **Distanza tra le file** sotto 0,2 mm | **Imposta 0,25 mm (Ink/Stitch)** | Aumenta la **Distanza tra le file** ([4.5](04-05-tatami.it.md)) |
| **Punti dritti molto corti** (avviso) | Un punto dritto ha la **Lunghezza** sotto 1 mm | **Imposta 1,5 mm** | Aumenta la **Lunghezza** ([4.2](04-02-running.it.md)) |
| **Pezzo più corto del punto minimo** (avviso) | Un oggetto cucito è più corto del **Punto min.** della macchina ([8.2](08-02-start-end.it.md)): la macchina lo cuce in un solo buco, spesso con un rasafilo, un salto e una fermatura tutti per lui | — | Unisci il pezzo a quello vicino o toglilo. In una scritta può venire dal font: correggilo nel Font Creator |
| **Punti lunghi** (avviso) | Un oggetto che non è un satin né un punto manuale ha un punto più lungo di 8 mm. Il segno sta sul punto | — | Accorcia i punti o dividi la forma |
| **Disegno molto grande** (nota) | Il disegno ha più di 100.000 punti | — | Controlla la densità e il tempo di cucitura |

### Linee cucite due volte

Il programma confronta le linee: i punti dritti, i punti manuali e i satin di una linea sola. Se una linea passa a meno di 0,3 mm da un'altra per almeno 2 mm, quel tratto si cuce due volte: il filo si accumula e la linea sembra più grossa. Viene segnalata la linea cucita dopo.

| Problema | Quando compare | Pulsante |
|---|---|---|
| **Linea sopra un'altra linea** (nota) | Quasi tutta la linea sta sopra un'altra: «Si trova su «…»: lì il filo è cucito due volte (… mm).» | **Eliminalo**: toglie la linea |
| **Linee una sopra l'altra** (nota) | Un tratto della linea sta sopra un'altra | **Taglia la parte doppia** |

Sono note perché una linea sopra un'altra spesso è voluta.

### Le forme

| Problema | Quando compare | Cosa fare |
|---|---|---|
| **Non è una forma chiusa** (errore) | Un riempimento non ha nessun contorno chiuso | Chiudi il tracciato o usa un punto dritto |
| **Forma non valida** (errore) | Il contorno non racchiude nessuna area | Ridisegna la forma |
| **Il bordo si incrocia** (avviso) | Il contorno di un riempimento si incrocia; il segno sta sull'incrocio. Parti della forma possono restare vuote o essere cucite due volte | Con **Modifica nodi** (`A`) sposta i punti vicini al segno, finché il bordo non si incrocia più <!-- B88: testo di 0, PR #752 (non ancora unita al 30/12) --> |
| **Riempimento guidato senza linea guida** (avviso) | Un riempimento **Guidato** non ha la linea guida: le file tornano dritte | Disegna la linea guida ([4.6](04-06-fills.it.md#guidato)) |
| **Forma troppo piccola per le sue crocette** (avviso) | Un riempimento a punto croce è più piccolo di mezza cella: non ci sta nessuna crocetta | Usa una cella più piccola ([4.10](04-10-cross-tartan.it.md)) |
| **Il piolo non tocca un binario** (avviso) | Un satin a due binari ha una linea di traverso (un piolo) che non attraversa tutti e due i binari: il programma la ignora | Allunga il piolo attraverso la colonna con **Modifica nodi** ([3.4](03-04-nodes.it.md)) |
| **Binari con un numero diverso di punti** (nota) | I due binari di un satin hanno un numero diverso di punti, e non ci sono pioli né guide: i binari si accoppiano solo per lunghezza | Aggiungi guide di direzione con lo strumento **Direzioni** (`D`, [4.8](04-08-direction.it.md)) |

## I controlli del tessuto

Questi controlli usano i valori del tessuto scelto nel disegno ([1.3](01-03-new-design.it.md#il-tessuto)).

| Problema | Quando compare | Pulsante | Cosa fare a mano |
|---|---|---|---|
| **Punti troppo fitti per filo e tessuto** (avviso) | La **Spaziatura** di un satin è sotto i tre quarti della distanza satin consigliata per il titolo del suo filo: con il filo N. 40, sotto 0,3 mm. Non vale per il satin su schiuma | **Porta a … mm**: mette la spaziatura al minimo | Aumenta la **Spaziatura** ([4.4](04-04-satin.it.md)) |
| **Satin con solo underlay a zigzag** (avviso) | Un satin ha il sottopunto a zig-zag ma non il contorno, e il sottopunto non è **Automatico**: il bordo del satin non è sostenuto | **Aggiungi l'underlay di contorno** | Accendi il **Contorno** nel sottopunto ([4.4](04-04-satin.it.md#il-sottopunto)) |
| **Righe troppo vicine nella zona stretta** (avviso) | In un riempimento **Curvo**, **Flusso** o **Guidato** le file, dove la forma si stringe, si avvicinano più della **Distanza tra le file**. La spiegazione dice dove (x e y in mm) | — | Guarda la zona nella vista punti (`2`) e regola la forma o la **Distanza tra le file** ([4.6](04-06-fills.it.md)) |

Sui tessuti elastici (**Maglia / Jersey**, **Piqué / Polo**, **Pile**, **Spugna**, **Organza / Velo**) ci sono altri due controlli:

| Problema | Quando compare | Cosa fare |
|---|---|---|
| **Riempimenti che cuciono uno verso l'altro** (avviso) | Due riempimenti vicini (a meno di 1 mm) avanzano uno verso l'altro: spingono il tessuto verso il bordo comune | Fai avanzare le file dei due riempimenti nello stesso verso, per esempio spostando partenza e arrivo di uno dei due ([8.2](08-02-start-end.it.md#i-segnalini-s-ed-e)) |
| **Contorno lontano dalla sua forma** (avviso) | Il contorno di un riempimento (un punto dritto o un satin lungo il suo bordo) non è cucito subito dopo il riempimento | Nella **Sequenza** porta il contorno subito dopo la sua forma ([8.1](08-01-sequence.it.md)) |

## Gli altri controlli

Questi controlli compaiono solo in certi casi.

- **Fuori dagli angoli del telaio** (errore): con un telaio dagli angoli stondati, una parte dell'oggetto è cucita fuori dagli angoli ([1.5](01-05-frame-creator.it.md#gli-angoli-stondati-nel-disegno)).
- **Punto manuale troppo lungo per il DST**: un punto manuale più lungo di 12,1 mm ([4.3](04-03-manual.it.md)).
- **Il 3D va cucito per ultimo**: dopo un satin su schiuma si cuciono altri oggetti ([6.2](06-02-foam.it.md)).
- **3D a strati sotto i 6 mm**: la colonna di un 3D a strati è troppo stretta ([6.3](06-03-layered.it.md)).

## Gli oggetti minuscoli

Se nel disegno ci sono oggetti minuscoli o vuoti, in cima al pannello una riga dice quanti sono (riempimenti sotto 3 mm², linee sotto 1,5 mm), con il pulsante **Ripulisci**. La pulizia è spiegata in [10.2](10-02-swatches.it.md#eliminare-gli-oggetti-minuscoli).

## Esempio: un satin troppo largo

![Prima punti di 10 mm, dopo divisi a 7 mm](images/10-01-esempio-satin-largo.it.png)

1. Premi `S` per la **Colonna satin** ([5.1](05-01-satin-column.it.md)) e con la rotella porta la larghezza a `10` mm.
2. Clicca due punti e premi `Invio`.
3. Apri la scheda **Problemi**. C'è la riga **Satin troppo largo**, con un triangolo, e sulla tela un segno giallo sulla colonna.
4. Clicca la riga: la colonna si seleziona e la vista va su di lei.
5. Clicca **Dividi a 7 mm**. La riga sparisce: nel pannello **Proprietà** **Dividi sopra** ora è 7 mm.
6. Premi `3` per la vista realistica e guarda i punti divisi: a metà colonna c’è una riga di punti in più.

## Errori tipici

- **«Non vedo i segni sulla tela».** I segni si vedono solo mentre la scheda **Problemi** è aperta.
- **«La scheda dice 2 ma le righe sono 4».** Il numero conta solo errori e avvisi: le note non entrano nel conto.
- **«Un oggetto ha un problema ma non è nell'elenco».** L'oggetto è nascosto: gli oggetti nascosti non vengono controllati.
- **«Non c'è il pulsante per correggere».** Non tutti i problemi hanno una correzione automatica: segui la spiegazione della riga.
- **«La correzione non mi piace».** Annulla con `Ctrl+Z`.
- **«Sul cotone non compare l'avviso dei riempimenti che cuciono uno verso l'altro».** Quel controllo, e quello del contorno lontano dalla forma, valgono solo sui tessuti elastici.
- **«Il pannello dice Fuori dal telaio ma il disegno mi sembra dentro».** Basta un punto fuori. Clicca la riga per vedere dove, o usa **Sposta dentro**.
