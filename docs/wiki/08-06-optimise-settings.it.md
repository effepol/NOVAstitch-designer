# 8.6 I parametri di Ottimizza disegno

**Ottimizza disegno** sceglie l'ordine dei pezzi e come la macchina passa dall'uno all'altro: con una cucitura dritta, con un passaggio nascosto, con un salto o con un rasafilo. Come ragiona è spiegato nella [8.5](08-05-optimise-design.it.md). Quattro parametri dicono fin dove può spingersi; tre opzioni dicono quali linee entrano nel calcolo; due righe riguardano i passaggi. I valori di NOVAstitch sono prudenti: preferiscono un rasafilo in più a un filo che si vede.

## Dove sono

Tutti i valori sono del disegno: si salvano nel file e si cambiano nella scheda **Disegno**, sezioni **Cucitura** e **Ottimizzatore del percorso**.

| Dove | Righe |
|---|---|
| Sezione **Cucitura** | **Cucitura dritta fino a**, **Rasafilo sui salti oltre**, i pulsanti **Usa come base per i disegni nuovi** e **Ripristina i valori di NOVAstitch**, **Salti senza rasafilo fino a** e, se è sopra 0, **Fermapunti sui salti oltre** |
| Sezione **Ottimizzatore del percorso**, chiusa all'inizio: cliccala per aprirla | **Passaggi nascosti**, **Ottimizza anche punto dritto e triplo**, **Passaggi nascosti lungo le linee**, **Anche lungo linee di altri colori**, **Punto dei passaggi**, **Margine sotto i riempimenti**, **Pezzi sopra il cucito ammessi fino a** |

Accanto ai quattro parametri la riga scrive l'intervallo consigliato, per esempio «consigliato 2–4 mm».

![Scheda Disegno, sezione Ottimizzatore del percorso aperta](images/08-06-ottimizzatore.it.png)

## I quattro parametri

| Parametro | Cosa fa | Valore di NOVAstitch | Intervallo consigliato |
|---|---|---|---|
| **Cucitura dritta fino a** | Un collegamento più corto si cuce sempre a punto dritto. Uno più lungo, fino al rasafilo, si cuce solo se lo copre ciò che si cuce dopo | 3 mm | 2–4 mm |
| **Rasafilo sui salti oltre** | Un salto più lungo di così si taglia con il rasafilo. Uno più corto resta un salto | 10 mm | 6–12 mm |
| **Margine sotto i riempimenti** | Quanto l'ottimizzatore cerca di stare lontano dal bordo di un riempimento quando fa passare un collegamento sotto di esso | 1 mm | 0,8–1,5 mm |
| **Pezzi sopra il cucito ammessi fino a** | Una linea di collegamento può passare sopra punti già cuciti solo a pezzi corti: ogni pezzo continuo sopra il cucito non supera questa lunghezza | 1 mm | 0,5–1,5 mm |

### Cucitura dritta fino a

La lunghezza si misura fra il punto in cui l'ago esce da un pezzo e il punto in cui entra nel successivo: i punti veri, non le linee di centro delle forme. Due colonne satin vicine, per esempio, hanno i bordi a 1–2 mm anche quando le linee di centro distano più di 3 mm.

- Più alto: meno rasafili e meno salti, ma un collegamento lungo che resta scoperto si vede.
- Più basso: più rasafili, cucitura più lenta, ma nessun filo dritto in vista.

### Rasafilo sui salti oltre

Un salto è un filo che corre sopra il tessuto senza punti. Sotto questa lunghezza la macchina salta e basta; sopra, taglia il filo e lo riprende con le fermature.

- Più alto: meno tagli e meno fermature, ma più fili da tagliare a mano a fine lavoro.
- Più basso: più tagli; ogni taglio costa tempo e una fermatura in più.

### Margine sotto i riempimenti

Il programma può far passare un collegamento a punto dritto sotto un riempimento che si cuce dopo, al posto di un salto. Il riempimento copre il passaggio fino al bordo: il margine non decide cosa si vede. Decide quanto l'ottimizzatore cerca di stare lontano dal bordo quando sceglie la strada sotto il riempimento.

- Più alto: più prudenza. Serve sui tessuti leggeri o chiari.
- Più basso: più strade possibili sotto i riempimenti, a volte meno rasafili.

### Pezzi sopra il cucito ammessi fino a

Una linea di collegamento che passa sopra colonne già cucite si conta pezzo per pezzo: ogni pezzo continuo sopra il cucito deve stare entro questa lunghezza. Un collegamento che tocca il cucito solo ai due capi, entro lo spessore del filo (0,2 mm), va sempre bene.

- Più alto: più collegamenti ammessi, ma un filo sopra il satin si vede.
- Più basso: collegamenti più puliti, qualche rasafilo in più.

## Le tre opzioni

Sono interruttori, accesi all'inizio. Si salvano nel disegno, come i quattro parametri.

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Ottimizza anche punto dritto e triplo** | «Riordina e collega anche le linee di punto dritto e di punto triplo (non bloccate), non solo satin e riempimenti» | acceso |
| **Passaggi nascosti lungo le linee** | «Il filo può correre nascosto lungo una linea di punto dritto o triplo dello stesso colore, cucita dopo, anche oltre «Cucitura dritta fino a». Spento: lungo le linee solo fino a quella distanza, come ogni passaggio.» | acceso |
| **Anche lungo linee di altri colori** | «Il filo può correre nascosto anche lungo una linea di punto dritto o triplo di un altro colore cucita dopo, anche oltre «Cucitura dritta fino a». Vale solo con «Passaggi nascosti lungo le linee» acceso. Spento: lungo quelle linee solo fino a quella distanza.» | acceso |

I testi fra virgolette sono quelli che il programma mostra al passaggio del mouse.

### Ottimizza anche punto dritto e triplo

Acceso, **Ottimizza disegno** tratta le linee di punto dritto e di punto triplo come i satin e i riempimenti: le mette nell'ordine migliore e le collega. Una linea bloccata resta dov'è, anche con l'opzione accesa.

Spento, le linee restano nell'ordine del disegno.

### Passaggi nascosti lungo le linee

Una linea di punto dritto o triplo cucita dopo copre il filo che corre esattamente sulla sua strada. Acceso, il passaggio può seguire una linea **dello stesso colore** per tutta la lunghezza che serve, anche oltre **Cucitura dritta fino a**.

Spento, lungo le linee il passaggio nascosto si ferma a **Cucitura dritta fino a**, come ogni altro passaggio. Oltre, c'è il rasafilo.

### Anche lungo linee di altri colori

Fa lo stesso lungo le linee di **un altro colore** cucite dopo.

Vale solo con **Passaggi nascosti lungo le linee** acceso. Con la prima spenta, questa riga è rientrata, grigia e non si può cambiare; il suo valore resta salvato e torna quando riaccendi la prima.

## I passaggi

| Riga | Cosa fa | All'inizio |
|---|---|---|
| **Passaggi nascosti** | «Punto dritto sotto ciò che si cuce dopo, per togliere rasafili e salti» | acceso |
| **Punto dei passaggi** | «Lunghezza del punto dei passaggi che aggiunge l'ottimizzatore (al massimo 2,5 mm)». Va da 1 a 2,5 mm | 2,5 mm |

Spento **Passaggi nascosti**, al posto di un passaggio c'è un salto o un rasafilo.

## Salti senza rasafilo

Due righe della sezione **Cucitura** decidono cosa succede a un collegamento che verrebbe tagliato:

- **Salti senza rasafilo fino a**: «Un collegamento fra due forme che verrebbe tagliato diventa un salto senza rasafilo fino a questa lunghezza; 0: spento». All'inizio è 0.
- **Fermapunti sui salti oltre**: c'è solo se la riga sopra è più di 0. «Un salto senza rasafilo fino a questa lunghezza non ha fermapunti; più lungo, li ha prima e dopo».

## Perché i valori sono prudenti

Gli intervalli consigliati sono stretti di proposito. Un rasafilo in più costa qualche secondo; un filo dritto che si vede rovina il pezzo. I valori di NOVAstitch vanno bene per la maggior parte dei tessuti. Cambiali dopo una prova cucita, non prima.

## Quando cambiarli

| Tessuto o lavoro | Cosa cambiare |
|---|---|
| Tessuto leggero o chiaro (camicia, seta, jersey fine), dove i fili si vedono in trasparenza | **Margine sotto i riempimenti** verso 1,5 mm, **Cucitura dritta fino a** verso 2 mm |
| Spugna, pile, velluto | **Rasafilo sui salti oltre** verso 6 mm, perché i salti si impigliano nel pelo; **Cucitura dritta fino a** verso 4 mm, perché il punto dritto affonda nel pelo |
| Satin chiari con fili di collegamento scuri, o lavori da vicino (stemmi, scritte piccole) | **Pezzi sopra il cucito ammessi fino a** verso 0,5 mm |
| Tessuti fermi (denim, twill, cappelli) e lavori in serie, dove conta la velocità | **Rasafilo sui salti oltre** verso 12 mm, se i salti si tagliano bene a mano |

Fuori dall'intervallo consigliato il valore si può mettere: la riga scrive «⚠ fuori dall'intervallo consigliato (…)».

## Valore di base e valore del disegno

Ogni parametro ha due posti:

- **Nelle Preferenze**, scheda **Ottimizza**, sezione **Valori di base per i disegni nuovi**, c'è il valore di base: con questo partono i **disegni nuovi**.
- **Nel disegno** c'è il suo valore: si salva nel file e si cambia nella scheda **Disegno**, sezioni **Cucitura** e **Ottimizzatore del percorso**. **Ottimizza disegno** usa sempre il valore del disegno.

Il pulsante **Usa come base per i disegni nuovi**, nella sezione **Cucitura**, fa diventare valori di base quelli del disegno aperto (cucitura dritta, rasafilo, margine sotto i riempimenti, pezzi sopra il cucito).

Cambiare le Preferenze non tocca i disegni già fatti: tengono i loro valori. Così lo stesso file dà lo stesso risultato su ogni computer.

Il pulsante **Ripristina i valori di NOVAstitch** rimette i quattro valori di base della tabella: «I disegni nuovi ripartono da 3 mm, 10 mm, 1 mm e 1 mm». I disegni aperti e salvati non cambiano.

Accanto ai valori il programma ricorda che valgono per **Ottimizza disegno**.

## Cosa non c'entra

Il sottopunto di contorno e la sovrapposizione non sono fra questi parametri: dipendono dal tessuto, come prima ([1.3](01-03-new-design.it.md#il-tessuto)).

## Esempio: una toppa su spugna

1. Apri le **Preferenze** e lascia i valori di NOVAstitch.
2. Nella scheda **Disegno**, sezione **Cucitura**, porta **Rasafilo sui salti oltre** a 6 mm: vale solo per questo disegno.
3. Clicca **Ottimizza** nella barra del disegno e conferma.
4. Premi `2`, accendi **Percorso ago** e guarda i salti: quelli oltre 6 mm ora hanno il rasafilo.

## Errori tipici

- **«Ho cambiato le Preferenze ma Ottimizza disegno fa come prima».** Le Preferenze valgono per i disegni nuovi; per quello aperto cambia il valore nella scheda **Disegno**.
- **«La riga dice fuori dall'intervallo consigliato».** Il valore si può usare, ma fai una prova cucita.
- **«Su un altro computer viene uguale anche se lì le Preferenze sono diverse».** È voluto: il disegno porta i suoi valori.
