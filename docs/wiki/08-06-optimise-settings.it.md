# 8.6 I parametri di Ottimizza disegno

**Ottimizza disegno** sceglie l'ordine dei pezzi e come la macchina passa dall'uno all'altro: con una cucitura dritta, con un passaggio nascosto o con un rasafilo. Come ragiona è spiegato nella [8.5](08-05-optimise-design.it.md). Qui ci sono le righe che lo guidano. I valori di NOVAstitch sono prudenti: preferiscono un rasafilo in più a un filo che si vede.

## Dove sono

Tutti i valori sono del disegno: si salvano nel file e si cambiano nella scheda **Disegno**.

| Dove | Righe |
|---|---|
| Sezione **Cucitura** | **Cucitura dritta fino a**, i pulsanti **Usa come base per i disegni nuovi** e **Ripristina i valori di NOVAstitch** |
| Sezione **Ottimizzatore del percorso**, chiusa all'inizio: cliccala per aprirla | **Impostazioni**, **Ottimizza anche punto dritto e triplo**, **Passaggi nascosti lungo le linee**, **Anche lungo linee di altri colori**, **Margine sotto i riempimenti**, **Pezzi sopra il cucito ammessi fino a**, **Distanza fra i punti di sosta** |

Nella sezione **Cucitura** ci sono anche **Rasafilo sui salti oltre**, **Salti senza rasafilo fino a** e **Fermapunti sui salti oltre**: sono spiegati nella [8.2](08-02-start-end.it.md#automatico). **Rasafilo sui salti oltre** vale per i disegni non ottimizzati; sotto la riga il programma lo scrive: «Vale per i disegni non ottimizzati: «Ottimizza disegno» taglia sempre oltre «Cucitura dritta fino a»».

Accanto ad alcune righe il programma scrive l'intervallo consigliato, per esempio «consigliato 0,8–1,5 mm».

![Scheda Disegno, sezione Ottimizzatore del percorso aperta](images/08-06-ottimizzatore.it.png)

## Prima e dopo: sei esempi

Lo stesso disegno, ottimizzato due volte con un solo valore cambiato. Nelle figure: in blu le quote misurate sui punti; in rosso il filo in vista, col numero che gli dà il programma; i rasafili numerati, contando anche quello in fondo al disegno; sotto ogni versione, la riga che dice perché cambia. I numeri rossi sono la misura del programma, che guarda cinque punti per tratto: per questo un passaggio di 3,5 mm può leggere 3,6.

| Valore | Le due versioni | Rasafili | Filo in vista | Perché |
|---|---|---|---|---|
| [Cucitura dritta fino a](#cucitura-dritta-fino-a) | 3 mm / 4 mm | 4 / 1 | 0,0 / 10,5 mm | fra le colonne ci sono 3,5 mm: più di 3, taglia; meno di 4, cuce dritto |
| [Distanza fra i punti di sosta](#distanza-fra-i-punti-di-sosta) | 1 mm / 5 mm | 1 / 1 | 7,1 / 7,6 mm | 196 posti per fermarsi contro 60; con 5 mm Ottimizza ci mette circa la metà del tempo |
| [Pezzi sopra il cucito ammessi fino a](#pezzi-sopra-il-cucito-ammessi-fino-a) | 0,5 mm / 1,5 mm | 2 / 1 | 0,0 / 1,3 mm | il filo passerebbe 1,3 mm sopra la colonna blu già cucita: più di 0,5, taglia; meno di 1,5, ci passa |
| [Margine sotto i riempimenti](#margine-sotto-i-riempimenti) | 0 mm / 1,5 mm | 1 / 1 | 0,8 / 0,8 mm | il passaggio corre 0,5 mm dentro il bordo del riempimento, oppure 1,5 mm, più coperto |
| [Passaggi nascosti lungo le linee](#passaggi-nascosti-lungo-le-linee), con [Anche lungo linee di altri colori](#anche-lungo-linee-di-altri-colori) | spenti / accesi | 2 / 1 | 0,0 / 1,6 mm | 7,0 mm fra le colonne: spenti, taglia; accesi, il filo corre nascosto 17,9 mm sotto il contorno verde, cucito dopo |
| [Ottimizza anche punto dritto e triplo](#ottimizza-anche-punto-dritto-e-triplo) | spento / acceso | 3 / 1 | 2,5 / 7,5 mm | spento, le linee restano nell'ordine disegnato (1, 3, 2, 4); acceso, vanno in fila e la vicina è a 2,5 mm: ci arriva cucendo |

![Cucitura dritta fino a: 3 mm e 4 mm](images/08-06-coppia-cucitura-dritta.it.png)

![Distanza fra i punti di sosta: 1 mm e 5 mm](images/08-06-coppia-punti-di-sosta.it.png)

![Pezzi sopra il cucito ammessi fino a: 0,5 mm e 1,5 mm](images/08-06-coppia-pezzi-sopra-cucito.it.png)

![Margine sotto i riempimenti: 0 mm e 1,5 mm](images/08-06-coppia-margine-riempimenti.it.png)

![Passaggi nascosti lungo le linee: spenti e accesi](images/08-06-coppia-passaggi-lungo-linee.it.png)

![Ottimizza anche punto dritto e triplo: spento e acceso](images/08-06-coppia-punto-dritto-triplo.it.png)

Quale versione è meglio dipende dal disegno e dal tessuto: i numeri dicono che cosa cambia, non quale scegliere.

## Su un disegno ottimizzato

Un disegno ottimizzato è bloccato ([8.7](08-07-after-optimise.it.md)). Le righe della sezione **Cucitura**, il tessuto e le opzioni del disegno non si cambiano: prima **De-ottimizza**. Le righe dell'**Ottimizzatore del percorso** si possono cambiare, ma contano solo alla prossima **Ottimizza disegno**, che parte dopo **De-ottimizza**.

## Cucitura dritta fino a

Al passaggio del mouse: «Un collegamento più corto si cuce sempre; più lungo, fino al rasafilo, solo se lo copre ciò che si cuce dopo». Valore di NOVAstitch: 3 mm, consigliato 2–4 mm.

In **Ottimizza disegno** è il limite di ogni tratto di filo in vista: fino a questa lunghezza si cuce, oltre il filo si taglia ([8.5](08-05-optimise-design.it.md#i-passaggi-nascosti)). Il tratto si misura da un bordo all'altro, sui punti veri e non sulle linee di centro delle forme.

- Più alto: meno rasafili, ma tratti dritti più lunghi in vista.
- Più basso: più rasafili e una cucitura più lenta, tratti in vista più corti.

## Impostazioni salvate

La prima riga dell'**Ottimizzatore del percorso** è **Impostazioni**: «Le impostazioni di Ottimizza salvate con un nome. Scegliendone una, il disegno prende i suoi valori».

- Nel menu ci sono **Valori del programma** e le impostazioni che hai salvato. Quando le righe non sono uguali a nessuna delle due, c'è **Cambiate**.
- **Salva come…** chiede un **Nome**; **Salva** tiene le righe dell'**Ottimizzatore del percorso** come sono nel disegno. Con un nome che c'è già, quella salvata prende i valori nuovi.
- Con un'impostazione scelta c'è anche **Elimina**.

Le impostazioni salvate stanno nella tua cartella, come gli altri preset ([12.4](12-04-nsd-format.it.md)), e valgono per tutti i disegni.

## Le opzioni

Sono interruttori, accesi all'inizio. Si salvano nel disegno.

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Ottimizza anche punto dritto e triplo** | «Riordina e collega anche le linee di punto dritto e di punto triplo (non bloccate), non solo satin e riempimenti» | acceso |
| **Passaggi nascosti lungo le linee** | «Il filo può correre nascosto lungo una linea di punto dritto o triplo dello stesso colore, cucita dopo, anche oltre «Cucitura dritta fino a». Spento: lungo le linee solo fino a quella distanza, come ogni passaggio.» | acceso |
| **Anche lungo linee di altri colori** | «Il filo può correre nascosto anche lungo una linea di punto dritto o triplo di un altro colore cucita dopo, anche oltre «Cucitura dritta fino a». Vale solo con «Passaggi nascosti lungo le linee» acceso. Spento: lungo quelle linee solo fino a quella distanza.» | acceso |

I testi fra virgolette sono quelli che il programma mostra al passaggio del mouse.

### Ottimizza anche punto dritto e triplo

Acceso, **Ottimizza disegno** tratta le linee di punto dritto e di punto triplo come i satin e i riempimenti: le mette nell'ordine migliore e le collega. Una linea bloccata resta dov'è, anche con l'opzione accesa. Spento, le linee restano nell'ordine del disegno.

### Passaggi nascosti lungo le linee

Una linea di punto dritto o triplo cucita dopo copre il filo che corre esattamente sulla sua strada. Acceso, il passaggio può seguire una linea **dello stesso colore** per tutta la lunghezza che serve, anche oltre **Cucitura dritta fino a**. Spento, lungo le linee il passaggio si ferma a **Cucitura dritta fino a**, come ogni altro passaggio.

### Anche lungo linee di altri colori

Fa lo stesso lungo le linee di **un altro colore** cucite dopo. Vale solo con **Passaggi nascosti lungo le linee** acceso. Con la prima spenta, questa riga è rientrata, grigia e non si può cambiare; il suo valore resta salvato e torna quando riaccendi la prima.

## I valori

| Riga | Al passaggio del mouse | Valore di NOVAstitch | Consigliato |
|---|---|---|---|
| **Margine sotto i riempimenti** | «Un passaggio sotto un riempimento cucito dopo resta, quando può, almeno così lontano dal suo bordo» | 1 mm | 0,8–1,5 mm |
| **Pezzi sopra il cucito ammessi fino a** | «Un tratto di punto dritto può passare sopra una parte già cucita al massimo per questa lunghezza, tutto di fila» | 1 mm | 0,5–1,5 mm |
| **Distanza fra i punti di sosta** | «Ogni quanti millimetri, lungo una colonna, Ottimizza può fermarsi, andare a cucire altro e tornare.» | 1 mm, da 1 a 5 mm | — |

**Il punto dei passaggi.** I passaggi di Ottimizza prendono la lunghezza del punto della prima linea di punto dritto semplice del disegno. Se il disegno non ne ha, prendono il punto dritto con cui partono gli oggetti nuovi: 2,5 mm, se il tessuto e il preset non lo cambiano. Non c'è una riga per sceglierlo.

### Margine sotto i riempimenti

Il programma può far passare un collegamento a punto dritto sotto un riempimento che si cuce dopo. Il riempimento copre il passaggio fino al bordo: il margine non decide cosa si vede, ma quanto Ottimizza cerca di stare lontano dal bordo quando sceglie la strada sotto il riempimento.

- Più alto: più prudenza.
- Più basso: più strade possibili sotto i riempimenti.

### Pezzi sopra il cucito ammessi fino a

Un passaggio che corre sopra colonne già cucite si conta pezzo per pezzo: ogni pezzo di fila sopra il cucito deve stare entro questa lunghezza. Le fermature non contano ([8.5](08-05-optimise-design.it.md#sopra-il-cucito-ammesso-e-non-ammesso)).

- Più alto: più collegamenti ammessi, ma un filo sopra il satin si vede.
- Più basso: collegamenti più puliti, qualche rasafilo in più.

### Distanza fra i punti di sosta

Ottimizza può cucire una colonna in più parti ([8.5](08-05-optimise-design.it.md#colonne-cucite-in-più-parti)). Questa riga dice ogni quanti millimetri, lungo la colonna, può fermarsi. Il programma consiglia: «La base è 1 mm. Su forme grandi e lunghe prova circa 3 mm: di solito meno filo in vista e meno tempo. Nelle scritte cambia poco.»

## Fuori dall'intervallo consigliato

Il valore si può mettere: la riga scrive «⚠ fuori dall'intervallo consigliato (…)». Fai una prova cucita.

## Valore di base e valore del disegno

Quattro valori hanno due posti: **Cucitura dritta fino a**, **Rasafilo sui salti oltre**, **Margine sotto i riempimenti** e **Pezzi sopra il cucito ammessi fino a**.

- **Nelle Preferenze**, scheda **Ottimizza**, sezione **Valori di base per i disegni nuovi**, c'è il valore di base: con questo partono i **disegni nuovi**.
- **Nel disegno** c'è il suo valore: si salva nel file e si cambia nella scheda **Disegno**. **Ottimizza disegno** usa sempre il valore del disegno.

Il pulsante **Usa come base per i disegni nuovi**, nella sezione **Cucitura**, fa diventare valori di base quelli del disegno aperto (cucitura dritta, rasafilo, margine sotto i riempimenti, pezzi sopra il cucito).

Cambiare le Preferenze non tocca i disegni già fatti: tengono i loro valori. Così lo stesso file dà lo stesso risultato su ogni computer.

Il pulsante **Ripristina i valori di NOVAstitch** rimette i quattro valori di base: «I disegni nuovi ripartono da 3 mm, 10 mm, 1 mm e 1 mm». I disegni aperti e salvati non cambiano.

## Cosa non c'entra

Il sottopunto di contorno e la sovrapposizione non sono fra questi parametri: dipendono dal tessuto ([1.3](01-03-new-design.it.md#il-tessuto)).

## Esempio: una forma grande e lunga

1. Nella scheda **Disegno**, sezione **Ottimizzatore del percorso**, porta **Distanza fra i punti di sosta** a 3 mm: vale solo per questo disegno.
2. Clicca **Ottimizza** nella barra del disegno e conferma.
3. Leggi il messaggio prima → dopo ([8.5](08-05-optimise-design.it.md#il-messaggio-prima--dopo)). Se il valore ti va bene anche per altri disegni, salvalo con **Salva come…**.

## Errori tipici

- **«Ho cambiato le Preferenze ma Ottimizza disegno fa come prima».** Le Preferenze valgono per i disegni nuovi; per quello aperto cambia il valore nella scheda **Disegno**.
- **«Non riesco a cambiare Cucitura dritta fino a».** Il disegno è ottimizzato: prima **De-ottimizza**.
- **«La riga dice fuori dall'intervallo consigliato».** Il valore si può usare, ma fai una prova cucita.
- **«Su un altro computer viene uguale anche se lì le Preferenze sono diverse».** È voluto: il disegno porta i suoi valori.
