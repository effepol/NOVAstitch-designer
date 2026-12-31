# NOVAstitch Designer

<p align="center">
  <img src="assets/icon/ns-1024.png" alt="NOVAstitch Designer" width="128">
</p>

<p align="center">
  <b>Digitalizzazione del ricamo, con le regole del mestiere.</b><br>
  Open source (GPL-3.0) · italiano e inglese · Windows e Linux<br>
  <a href="README.md">English</a>
</p>

**Versione 1.0** · Windows e Linux · Scarica: [Releases](../../releases) · Manuale: [Wiki](https://github.com/effepol/novastitch-designer/wiki)

---

## Ottimizza disegno

<p align="center">
  <img src="docs/readme/ottimizza-10s-960x540.gif" alt="Ottimizza disegno su una scritta: il disegno com'era, il pulsante Ottimizza, il disegno ottimizzato" width="880">
</p>

**Un pulsante, sul disegno finito.** **Ottimizza disegno** rifà il percorso dell'ago di tutto il disegno, come lo farebbe un punciatore esperto. Non cambia le forme né i punti, e non cambia l'ordine dei colori: tu scegli l'ordine dei colori nella **Sequenza**, Ottimizza trova la strada. Dentro quell'ordine cambia l'ordine dei pezzi, dove ogni pezzo comincia e finisce, e come la macchina passa da un pezzo all'altro.

**Il criterio del punciatore.** Prima di tutto, due regole che non si scambiano con niente: nessun tratto di filo in vista più lungo di **Cucitura dritta fino a**, e nessun pezzo sopra il cucito oltre **Pezzi sopra il cucito ammessi fino a**. Poi, fra due percorsi, sceglie quello che ha meno, in quest'ordine: **rasafili**, **salti**, **punto dritto in vista**, **strada a vuoto**. Un rasafilo in meno conta più di qualunque quantità di strada a vuoto: per questo il percorso ottimizzato può sembrare più lungo e cucire meglio.

**Quello che fa un punciatore, lo fa il programma:**
- **Colonne cucite in più parti.** Cuce una parte di una colonna satin, va avanti, e torna a finirla quando così risparmia un rasafilo. Il sottopunto si cuce una volta sola, con la prima parte.
- **Passaggi nascosti.** Per andare da un pezzo all'altro senza rasafilo, il filo corre a punto dritto sotto ciò che si cuce dopo. Sotto un riempimento tiene un margine dal bordo.
- **Satin rado lungo le colonne.** Dove il filo deve tornare lungo una colonna già cucita con lo stesso filo, cuce uno zig-zag rado da un bordo all'altro, nel verso del satin sotto, invece di un punto dritto che si vedrebbe.
- **Le lettere come le ha fatte l'autore del font.** Lettera per lettera prova anche la lettera cucita come nel font, e la tiene solo se tutto il disegno viene meglio.

**Mai peggio di prima.** Finito il calcolo, il programma calcola i punti veri del disegno di prima e di quello ottimizzato, e li misura tutti e due. Tiene il disegno ottimizzato **solo se è migliore**; altrimenti il disegno resta com'era. Poi dice che cosa è cambiato, voce per voce, in un messaggio prima → dopo.

<p align="center"><img src="docs/readme/readme-20-ottimizzata.it.png" alt="Dopo Ottimizza disegno: il messaggio prima → dopo, e De-ottimizza nella barra del disegno" width="880"></p>

**Decidi tu.**
- **De-ottimizza** riporta il disegno com'era; funziona anche **Annulla**.
- Un oggetto **bloccato** resta al suo posto nell'ordine, con la sua partenza e il suo arrivo. **Non ottimizzare** lascia un oggetto com'è, punto per punto, e intanto lo puoi ancora spostare e modificare.
- Il calcolo si può fermare in ogni momento: «Ottimizzazione interrotta: il disegno non è cambiato.»
- I parametri sono del disegno e si salvano nel file: **Cucitura dritta fino a**, **Margine sotto i riempimenti**, **Pezzi sopra il cucito ammessi fino a**, **Distanza fra i punti di sosta**, ognuno con il suo intervallo consigliato, e le opzioni dei passaggi nascosti.

Manuale: [8.5 Ottimizza in pratica](https://github.com/effepol/novastitch-designer/wiki/08-05-optimise-in-practice.it) · [8.6 Prima di Ottimizza](https://github.com/effepol/novastitch-designer/wiki/08-06-before-optimise.it) · [8.7 Come ragiona Ottimizza disegno](https://github.com/effepol/novastitch-designer/wiki/08-07-optimise-design.it) · [8.8 I parametri](https://github.com/effepol/novastitch-designer/wiki/08-08-optimise-settings.it) · [8.9 Dopo Ottimizza](https://github.com/effepol/novastitch-designer/wiki/08-09-after-optimise.it)

---

## Strumenti da professionista

**Strumenti potenti e avanzati**, ognuno con la sua pagina nel [manuale](https://github.com/effepol/novastitch-designer/wiki):

| Strumento | Cosa fa |
|---|---|
| **Penna e Curvatura** (`P`, `U`) | Disegnano tracciati punto per punto: angoli e curve dove li vuoi, oppure curve morbide che passano per i punti che clicchi.<br><img src="docs/readme/readme-02-penna.it.png" alt="Penna" width="420"> |
| **Colonna satin** (`S`) | Disegna una colonna satin lungo una linea centrale; la larghezza cambia punto per punto con la rotella.<br><img src="docs/readme/readme-03-satin.it.png" alt="Colonna satin" width="420"> |
| **Penna satin** | Tracci la linea di mezzo e dai uno spessore a ogni nodo: esce una colonna satin vera, con i due bordi e i pioli. Un doppio clic la riapre con i suoi nodi e spessori. |
| **Satin a due binari** (`W`) | Clic sul binario sinistro, sul destro, sul sinistro… con nodi d'angolo o curvi; i binari non devono essere paralleli.<br><img src="docs/readme/readme-04-due-binari.it.png" alt="Satin a due binari" width="420"> |
| **Dividi e dirigi** (`K`) | Su una forma piena (una lettera, un logo) tracci i tagli (verdi) e le direzioni dei punti (rosse): la forma diventa colonne satin, ognuna con il suo angolo, cucite come un solo gruppo. Appena fatto il gruppo, il programma cerca da solo un percorso migliore al suo interno.<br><img src="docs/readme/readme-05-dividi.it.png" alt="Dividi e dirigi su una k" width="420"> |
| **Angoli del satin** | Con un clic gli angoli vivi di un satin diventano **mitrali**, **a cappuccio** o **sovrapposti**: tutti insieme, o un angolo alla volta.<br><img src="docs/readme/readme-06-angoli.it.png" alt="Angoli mitrali del satin" width="420"> |
| **Direzioni** (`D`) | Linee guida che girano i punti di un satin dove serve; il capo va sempre sul bordo.<br><img src="docs/readme/readme-07-direzione.it.png" alt="Direzioni: due guide su un satin" width="420"> |
| **Sfumatura** (`G`) | Sfumature di colore e di densità, con la mappa della densità per controllarle.<br><img src="docs/readme/readme-08-sfumatura.it.png" alt="Sfumatura di colore" width="420"> |
| **Scritte** (`T`) | Caratteri da ricamo e font TTF/OTF, dritti, ad arco o su un tracciato; scritte in serie, un file per ogni nome di un elenco. Ogni lettera di un carattere da ricamo si cuce come un gruppo a rami, con la sua partenza e il suo arrivo.<br><img src="docs/readme/readme-09-scritte.it.png" alt="Scritta ad arco" width="420"> |
| **Punto manuale** (`N`) | Ogni penetrazione dell'ago messa a mano. |
| **Ricostruisci le forme dai punti** | Riporta i punti di un file macchina (per esempio un DST) a forme vere, che si possono ricucire, ridimensionare o riempire in un altro modo. |
| **Forme dalla libreria** | Le forme base delle toppe e degli stemmi (rettangolo, cerchio, ovale, scudo, esagono), già pronte con un riempimento e un bordo a satin. |

**Partenze e arrivi sotto controllo.** Ogni oggetto ha la sua partenza (**S**) e il suo arrivo (**E**): si scelgono e si trascinano sulla tela. La lista **Sequenza** mostra l'ordine di cucitura, i colori, le fermature, i rasafili e gli stop; si trascina una riga per cambiare l'ordine. I **collegamenti** tra un oggetto e l'altro sono disegnati sulla tela, colorati (rosso rasafilo, blu salto, verde cucito) e si cambiano con un clic.

<p align="center"><img src="docs/readme/readme-11-sequenza.it.png" alt="Partenze e arrivi, Sequenza" width="880"></p>

**Gruppi a rami.** **Dividi e dirigi** e gli angoli del satin fanno di una forma un solo gruppo, con una partenza e un arrivo: le colonne si cuciono una dopo l'altra senza tagliare il filo, e i collegamenti fra una e l'altra restano nascosti sotto le colonne. In **Proprietà ▸ Lettere a rami** scegli dove comincia e finisce ogni lettera e che cosa fa la macchina fra una lettera e l'altra (taglio, salto o punto di unione).

<p align="center"><img src="docs/readme/readme-12-k.it.png" alt="La k finita, vista punti" width="640"></p>

**Tanti punti, utili e decorativi.**
- Linee: punto dritto, triplo, marcato, elastico, motivi (onda, smerlo, anelli, rombi…), ripple, zig-zag, punto S, festone.
- Satin con compensazione della trazione, sottopunti, divisione dei punti lunghi, **Bisatin** per le colonne larghe.
- Riempimenti: tatami e carving, contorno, spirale, raggiera, circolare, curvo, guidato, flusso, labirinto, stipple, meander.
- Sfumature, punto croce e tartan.
- **Effetti speciali**: satin su **schiuma 3D** con cappucci automatici, **3D a strati**, **applicazione** con posizionamento, fissaggio e copertura, knockdown e imbastitura.

<p align="center"><img src="docs/readme/readme-13-effetti.it.png" alt="Applicazione e schiuma 3D" width="640"></p>

**Precisione.** Croce del cursore al decimo di millimetro, griglie e griglia bersaglio, **zoom 1:1 reale** dopo una calibrazione con il righello, **percorso dell'ago** con ogni penetrazione, e la **simulazione della cucitura**.

---

## Varietà di punto

<p align="center"><img src="docs/readme/readme-21-varieta.it.png" alt="La finestra Varietà sulla famiglia Geometrie: i riquadri delle varietà cucite" width="520"></p>

**Più di 100 varietà nel programma**, per i tatami e per i satin: cambiano la lunghezza dei punti e il loro spostamento da una fila all'altra. Lo stesso riempimento diventa liscio, a mattoni, a zig-zag, come un tweed. La densità e il sottopunto non cambiano.
- **Si provano prima di sceglierle:** passi il puntatore su un riquadro e vedi la varietà sul tuo disegno.
- **Cinque carving:** rombi, onde, spina di pesce, mattoni e cerchi, da 1 a 40 mm, con i punti d'ago che disegnano il motivo dentro il tatami.
- **Casuale**, con un seme: lo stesso seme dà sempre gli stessi punti.
- **Varietà Creator:** fai le tue, e le salvi in un file da condividere.
- **Il catalogo in PDF**, con misure minime e tessuti: Aiuto ▸ Catalogo delle varietà (PDF).

Manuale: [4.7 Varietà di punto, carving e Bisatin](https://github.com/effepol/novastitch-designer/wiki/04-07-varieties.it) · [4.11 Varietà Creator](https://github.com/effepol/novastitch-designer/wiki/04-11-variety-creator.it)

---

## Font inclusi

**Nel programma ci sono 26 caratteri da ricamo**: non si scaricano. Ogni lettera è digitalizzata a colonne satin o a punto dritto, con la sua partenza, il suo arrivo e il suo ordine di cucitura. Si scelgono nella finestra **Font**, con i gruppi e un'anteprima cucita su ogni scheda.

<p align="center"><img src="docs/readme/07-05-finestra.it.png" alt="La finestra Font: i caratteri da ricamo inclusi, con i gruppi e un'anteprima cucita su ogni scheda" width="720"></p>

| Gruppo | Font |
|---|---|
| **Stampati** | Base (otto pesi e larghezze), Filo Stampato, Lineare, Terminale |
| **Con le grazie** | Lastra, Mattone, Telescrivente, Trave |
| **Corsivi** | Aragosta, Filo Cancelleresco, Filo Corsivo, Risacca, Riviera |
| **Sportivi** | Ateneo, Ateneo Contorno, Ateneo Contorno Filo, Ateneo Contorno Grande |
| **Punto dritto** | Ateneo Contorno Filo, Filo Cancelleresco, Filo Corsivo, Filo Stampato |
| **Iniziali** | Polsino 4 mm, Polsino 6 mm |
| **Piccoli** | Polsino 4 mm, Polsino 6 mm |

Un font può stare in due gruppi, come nella finestra dei font: Ateneo Contorno Filo e i tre Filo sono anche in **Punto dritto**, i due Polsino sono sia in **Iniziali** sia in **Piccoli**. I font sono 26.

**Iniziali da camicia, 4 e 6 mm.** **Polsino** è fatto per le iniziali piccole sulle camicie: il tasto maiuscolo dà la lettera semplice, il tasto minuscolo la lettera con il punto, così scrivendo `mr` esce «M.R.». Nasce **Non ottimizzare**, e la sua descrizione dice ago e filo: ago 60, filo 75 per il 4 mm, filo 60 per il 6 mm. Fra una lettera e l'altra non c'è rasafilo: il filo si taglia a mano.

**Un carattere che il font non ha** non sparisce in silenzio: «Attenzione: carattere non presente in questo font: …».

**Licenze aperte.** 25 font hanno la SIL Open Font License 1.1 e uno (Lastra) la Apache License 2.0. 24 sono fatti da font aperti; i due Polsino sono disegnati da zero. **Aiuto ▸ Licenze…** mostra il testo intero di ogni licenza e il font da cui ognuno è fatto.

Manuale: [7.5 I font inclusi](https://github.com/effepol/novastitch-designer/wiki/07-05-included-fonts.it)

---

## Creatore di font

**Crea il tuo font da ricamo**, lettera per lettera, con gli stessi strumenti con cui digitalizzi. **Strumenti ▸ Creatore di font…** ti guida in cinque tappe (imposta, contorni, lettere, spazio e prova, controlla e salva), con la cassa dei caratteri sopra la tela e una riga di prova che si aggiorna mentre lavori. Con un clic crei anche la **versione da destra a sinistra**.

<p align="center"><img src="docs/readme/07-03-lettere.it.png" alt="Creatore di font: la barra rossa con le cinque tappe, la cassa dei caratteri, una lettera aperta sulla tela, la riga di prova" width="880"></p>

Il font compare subito nelle **Scritte**, senza riavviare. I suoi file sono quelli dei font di Ink/Stitch, così si può usare anche lì: basta copiarne la cartella, o lo zip che il programma prepara, tra i font personalizzati di Ink/Stitch.

Manuale: [7.3 Il Creatore di font](https://github.com/effepol/novastitch-designer/wiki/07-03-font-creator.it) · [7.4 Lettere che si cuciono bene](https://github.com/effepol/novastitch-designer/wiki/07-04-letters-that-sew.it)

---

## Preset

**Tredici preset per tessuto** (cotone, poliestere, denim, maglia, piqué, pile, spugna, organza, seta, tela, pelle, feltro, cappellino) con valori presi dalla letteratura tecnica del ricamo: densità, sottopunto, compensazione della trazione, **sovrapposizione tra oggetti** contro le fessure, sottopunto di contorno sui satin abbastanza larghi. Ogni tessuto ricorda lo stabilizzatore, il topping, l'ago e la scritta più piccola. Ogni valore si può ritoccare a mano, e cambiando tessuto i valori che hai cambiato restano. Un campione di **calibrazione** adatta i valori al tuo tessuto.

<p align="center"><img src="docs/readme/readme-14-tessuto.it.png" alt="Preset per la maglia" width="420"></p>

**I preset in file `.nsd`.** I telai del programma (dall'elenco dei telai e dalle macchine), le varietà, i carving e le tabelle di filati sono scritti come preset `.nsd`. Il **Frame Creator**, la **Varietà Creator** e il **Filati Creator** salvano i tuoi telai, varietà e tabelle di filati come file di preset da condividere; un disegno salvato porta con sé una copia dei tuoi preset che usa, così li ha anche un altro computer.

Manuale: [1.3 Nuovo disegno, telaio e tessuto](https://github.com/effepol/novastitch-designer/wiki/01-03-new-design.it) · [12.4 Il formato .nsd](https://github.com/effepol/novastitch-designer/wiki/12-04-nsd-format.it)

---

## Tutto il resto

**Assistito.** Collega Claude, di Anthropic, al programma e di' a parole che cosa vuoi: il modello lavora con gli strumenti del programma, e ogni modifica è un passo di Annulla. Non sovrascrive mai un file, ed esporta o ottimizza solo dopo la tua conferma. L'Assistito è spento finché non lo accendi, in **Preferenze ▸ Assistito**. Manuale: [13.1 Assistito](https://github.com/effepol/novastitch-designer/wiki/13-01-assisted.it).

**Per la produzione.**
- **Scheda di lavoro PDF** per l'operatore: anteprima in scala, tabella colori, **metri di filo** superiore e spolina, ago, stabilizzatore, avvisi per cappellino, applicazione, schiuma e filo metallico.
- **I tuoi fili**: cartelle colori, i tuoi rocchetti in **I miei fili**, e un clic per dare ai colori del disegno i fili che hai.
- Esportazione nei formati macchina più diffusi (DST, PES, JEF, EXP, VP3 e altri), o in più formati insieme in uno ZIP; telai delle macchine e telai personali, compresi quelli da cappello.
- **Toppe in griglia**: righe e colonne di copie, cucite per colore o per copia.
- Il pannello **Problemi** elenca ciò che si cucirebbe male (oggetti fuori dal telaio, satin troppo larghi, riempimenti troppo fitti, linee cucite due volte), spesso con un pulsante che lo corregge.

<p align="center"><img src="docs/readme/readme-15-scheda.it.png" alt="Scheda di lavoro PDF" width="420"></p>

**Facile da usare.** Interfaccia in italiano e in inglese. I valori giusti arrivano dal tessuto scelto: si comincia a ricamare senza conoscere ogni parametro. Un **manuale** completo, in italiano e in inglese, nella [Wiki](https://github.com/effepol/novastitch-designer/wiki) e in PDF.

**Perché NOVAstitch.** Come molti progetti nuovi che stanno nascendo in questo periodo, NOVAstitch Designer è stato reso possibile dall'aiuto dell'intelligenza artificiale nella programmazione. La maggior parte di quei progetti è scritta da programmatori che costruiscono un programma di digitalizzazione; NOVAstitch Designer è l'opposto: lo sta costruendo un punciatore che scrive un programma.

**Ottimizza disegno nasce da qui.** Il percorso dell'ago è la parte del mestiere che non si vede: da dove entrare in una lettera, che pezzo lasciare a metà, dove far passare il filo perché non si veda, quando invece conviene tagliare. A mano si studia pezzo per pezzo. Qui quel modo di ragionare è diventato un pulsante: GRAND HOTEL passa da 17 rasafili a 1, e se il percorso trovato non è migliore del tuo, il disegno resta com'era.

La versione 1.0 vuole essere completa e abbastanza potente perché un punciatore professionista ci faccia lavoro vero, e abbastanza chiara perché uno studente ci impari la tecnica corretta di digitalizzazione.

---

## Formato aperto `.nsd`

I progetti si salvano in `.nsd`: testo JSON leggibile, con schema pubblico, pensato come **standard aperto** per i disegni da ricamo modificabili, al posto dei formati proprietari vecchi di 30 anni. Più dettagli in [nsd-format](https://github.com/effepol/nsd-format).

## Crediti

NOVAstitch Designer è una versione modificata di [Filum](https://github.com/benkl/filum) di benkl e degli algoritmi di [Ink/Stitch](https://inkstitch.org), l'estensione per il ricamo di [Inkscape](https://inkscape.org). **Grazie a tutti i loro autori.** I font aperti da cui sono fatti quelli inclusi sono elencati, con le loro licenze, in **Aiuto ▸ Licenze…** e in `NOTICE`.

## Licenza

GPL-3.0. Vedi `LICENSE`. Basato su Filum: vedi `NOTICE`.

Copyright (c) 2026 Poletti Centro Cucito.
