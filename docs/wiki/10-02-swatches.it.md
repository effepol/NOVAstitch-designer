# 10.2 Campioni di prova e calibrazione del tessuto

Prima di ricamare un disegno vero conviene provare. Il programma ha due strumenti per farlo:

- i **Campioni di prova**: copie di un oggetto in una griglia, con un'impostazione che cambia da una copia all'altra. Le cuci una volta e tieni la migliore;
- la **calibrazione del tessuto**: cuci un campione fisso, lo misuri, e il programma calcola quanta compensazione della trazione serve su quel tessuto. Gli oggetti nuovi su quel tessuto partono dai tuoi numeri.

In fondo alla pagina c'è la pulizia degli oggetti minuscoli.

## Campioni di prova

### Aprire la finestra

Seleziona un oggetto e scegli **Punto ▸ Campioni di prova…**. Senza selezione la voce è spenta.

La finestra lavora su un oggetto solo: con più oggetti selezionati usa il primo nell'ordine di cucitura. L'oggetto deve essere un punto dritto, un satin o un riempimento; altrimenti la finestra dice «Seleziona un punto dritto, un satin o un riempimento di cui fare i campioni.»

### Passo per passo

1. Seleziona l'oggetto da provare e apri **Punto ▸ Campioni di prova…**.
2. In **Impostazione** scegli cosa cambiare da una copia all'altra.
3. In **Da · passo** scrivi il valore della prima copia e di quanto cresce a ogni copia.
4. In **Griglia** scegli quante colonne e quante righe, e la distanza tra le copie.
5. Sotto, «Valori:» mostra i valori che avranno le copie (i primi otto).
6. Clicca **Crea N campioni**.

Le copie **prendono il posto dell'oggetto**: la prima sta dove era l'oggetto, le altre vanno verso destra e poi verso il basso. Nell'ordine di cucitura stanno dove era l'oggetto. Il nome di ogni copia è il nome dell'oggetto seguito dall'impostazione e dal suo valore, così sulla stoffa sai qual è. Le copie restano selezionate e il programma dice quanti campioni ha fatto e da quale valore a quale.

Tutto è un passo solo di `Ctrl+Z`.

### Le opzioni

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Impostazione** | L'impostazione che cambia da una copia all'altra (vedi la tabella sotto) | la prima dell'elenco | |
| **Da · passo** | Il primo campo è il valore della prima copia, il secondo di quanto cambia a ogni copia | il valore attuale dell'oggetto; il passo dell'impostazione | |
| **Griglia** | Colonne × righe, e la distanza tra le copie | 3 × 2, 5 mm | colonne e righe da 1 a 10; distanza da 0 a 50 mm |

Le impostazioni che si possono provare:

| Oggetto | Impostazione | Passo all'inizio |
|---|---|---|
| Punto dritto | **Lunghezza del punto** | 0,5 mm |
| Punto dritto | **Ripetizioni del punto triplo** | 2 |
| Satin | **Spaziatura (densità)** | 0,05 mm |
| Satin | **Compensazione della trazione** (la **Comp. pull** del pannello) | 0,1 mm |
| Satin | **Larghezza**: solo per i satin di una linea sola | 0,5 mm |
| Satin | **Punto corto** | 10 % |
| Riempimento | **Distanza tra le file (densità)** | 0,05 mm |
| Riempimento | **Compensazione della trazione** | 0,1 mm |
| Riempimento | **Angolo** | 15° |
| Riempimento | **Lunghezza del punto** (il **Punto massimo** del pannello) | 0,5 mm |
| Riempimento | **Spaziatura del sottopunto** | 0,25 mm |

Le impostazioni sono spiegate in [4.2](04-02-running.it.md), [4.4](04-04-satin.it.md) e [4.5](04-05-tatami.it.md).

## Calibrare il tessuto

Quanto tirano i punti dipende insieme dal tessuto, dallo stabilizzatore, da come si intelaia e dalla macchina. La calibrazione misura quanto tirano davvero sul tuo tessuto: cuci un campione, lo misuri, e i nuovi satin e riempimenti su quel tessuto partono dalla compensazione calcolata, sopra i valori del tessuto ([1.3](01-03-new-design.it.md#cosa-cambia-con-il-tessuto)).

La calibrazione si salva **su questo dispositivo**, una per tessuto: non sta nel file del disegno.

### Aprire la finestra

- **Punto ▸ Calibra il tessuto…**;
- il pulsante con il righello accanto al **Tessuto**, nella scheda **Disegno**, sezione **Tessuto e filo** ([1.3](01-03-new-design.it.md#tarare-il-tessuto)). Il pulsante è acceso se il tessuto è già calibrato.

La finestra si chiama **Calibra un tessuto**. In alto c'è l'elenco dei tessuti, con il tessuto del disegno già scelto; una ✓ segna i tessuti già calibrati. Accanto, lo stato: «Calibrato» con la data, o «Numeri standard».

La finestra ha tre passi, **Cuci il campione**, **Misuralo**, **Salva**. Si passa da uno all'altro con i pulsanti in basso o cliccando il nome del passo.

### Il campione

Il campione è di 100 × 100 mm, con quattro pezzi, ognuno con la sua lettera cucita in punto dritto:

| Pezzo | Cos'è | Misura disegnata lungo i punti | Misura disegnata di traverso |
|---|---|---|---|
| **A** | Disco, file orizzontali: un riempimento tatami tondo | 24 mm | 24 mm |
| **B** | Disco, file verticali | 24 mm | 24 mm |
| **C** | Barra sdraiata: una colonna satin | 4 mm (la larghezza) | 30 mm (la lunghezza) |
| **D** | Barra in piedi | 4 mm | 30 mm |

I pezzi usano le impostazioni del tessuto ma **senza compensazione della trazione**, così il tessuto mostra cosa fa. Il titolo del filo è quello dell'oggetto selezionato (senza selezione, quello dei fili nuovi); la macchina è quella del disegno.

### Passo per passo

1. Apri **Punto ▸ Calibra il tessuto…** e controlla il tessuto in alto.
2. Passo **Cuci il campione**: a sinistra vedi il campione, a destra cosa usare: **Stabilizzatore** (quello che usi sempre, con quello consigliato), **Topping**, **Ago**, **Intelaiatura** («come intelai i disegni veri, con le lettere diritte»).
3. Scegli il formato della tua macchina nell'elenco e clicca **Scarica il campione**. Salva il file e cucilo.
4. Togli il campione dal telaio e lascialo riposare un minuto. Clicca **L'ho cucito**.
5. Passo **Misuralo**: con un righello o un calibro, al decimo di millimetro, misura ogni pezzo nelle due direzioni, **Lungo i punti** e **Di traverso**. Misura solo la parte cucita, da bordo esterno a bordo esterno.
6. Scrivi le misure in millimetri; vanno bene sia `23,6` sia `23.6`. In grigio nel campo c'è la misura disegnata; sotto, la differenza («come disegnato», o quanto in più o in meno). Il disegno a sinistra mostra quale misura stai scrivendo.
7. Clicca **Vedi il risultato**.
8. Passo **Salva**: controlla i numeri e clicca **Salva per** seguito dal nome del tessuto.

Bastano un disco e una barra, misurati nelle due direzioni; con tutti e quattro i pezzi il risultato è più affidabile. Senza le misure di almeno un disco o una barra, il passo **Salva** lo dice e il pulsante resta spento.

### Il risultato

| Riquadro | Valore | Da dove viene |
|---|---|---|
| **Colonne satin** | **Compensazione della trazione** | Quanto le barre sono venute più strette di 4 mm: la colonna viene allargata di tanto in tutto |
| **Colonne satin** | **Estremità tirate dentro** | Metà di quanto le barre sono venute più lunghe di 30 mm: ogni estremità comincia di tanto più all'interno |
| **Riempimenti** | **Compensazione della trazione** (per lato) | Metà di quanto i dischi si sono ristretti lungo le file, più metà di quanto sono cresciuti di traverso: ogni fila arriva di tanto più in là |
| **Riempimenti** | **Forma** | Metà di quanto i dischi sono cresciuti di traverso alle file: la forma si cuce più piccola di tanto per lato |

I valori sono arrotondati a 0,05 mm. Accanto a ogni valore c'è quello di prima («prima», o «standard» se il tessuto non era calibrato). Un riquadro senza misure dice «Non misurati: mantengono i numeri attuali.»

Sotto i riquadri possono comparire delle note: per esempio che le barre sono venute più larghe del disegno (su quel tessuto i satin non vogliono compensazione), o che un disco si è ristretto più dell'altro (il tessuto cede di più in una direzione: intela nello stesso modo, o usa uno stabilizzatore più rigido).

Una misura molto lontana da quella disegnata (più di 1,5 mm e più del 15 %) è quasi sempre un errore di battitura: il campo si colora, una nota dice «Controlla …» e il pulsante **Salva per** resta spento finché non la correggi.

Se il tessuto della finestra è quello del disegno, compare anche **Aggiorna anche … oggetti in questo disegno (annulla con Ctrl+Z)**: acceso, dà i nuovi valori anche ai satin e ai riempimenti che ci sono già.

### Tornare ai numeri standard

Se il tessuto è calibrato, in basso a sinistra c'è **Numeri standard**: dimentica la calibrazione di quel tessuto, e i nuovi oggetti ripartono dai valori del tessuto.

## Eliminare gli oggetti minuscoli

Un disegno importato o modificato molte volte può avere oggetti così piccoli che non si cuciono bene, o vuoti. Il programma li toglie tutti insieme:

- **Punto ▸ Elimina gli oggetti minuscoli**;
- oppure, nel pannello **Problemi** ([10.1](10-01-issues.it.md#gli-oggetti-minuscoli)), il pulsante **Ripulisci** nella riga in cima.

Vengono tolti:

| Oggetto | Quando |
|---|---|
| Oggetti vuoti | Non hanno nessuna linea con almeno due punti |
| Riempimenti | L'area è sotto 3 mm² |
| Punti dritti e satin | La lunghezza di tutte le linee è sotto 1,5 mm |

Gli oggetti bloccati e le scritte non vengono mai tolti; quelli nascosti sì. La pulizia è un passo solo di `Ctrl+Z`. Il programma dice quanti oggetti ha tolto, o «Niente da eliminare».

## Esempio: trovare la densità giusta di un satin

1. Disegna una colonna satin larga 4 mm e lunga 30 mm ([5.1](05-01-satin-column.it.md)).
2. Selezionala e scegli **Punto ▸ Campioni di prova…**.
3. In **Impostazione** scegli **Spaziatura (densità)**.
4. In **Da · passo** scrivi `0,3` e `0,05`.
5. In **Griglia** lascia 3 × 2 e 5 mm. «Valori:» mostra sei valori, da 0,3 a 0,55 mm.
6. Clicca **Crea 6 campioni** e cuci il disegno.
7. Scegli la colonna migliore: il suo nome dice la spaziatura. Dalla a tutti i satin con il pannello **Proprietà** ([4.1](04-01-properties.it.md#più-oggetti-selezionati)).

## Esempio: calibrare la maglia

1. Scegli il tessuto **Maglia / Jersey** per il disegno ([1.3](01-03-new-design.it.md#scegliere-il-tessuto)).
2. Apri **Punto ▸ Calibra il tessuto…**, scegli il formato e clicca **Scarica il campione**.
3. Cuci il campione con lo stabilizzatore e l'ago che usi sempre. Lascialo riposare un minuto.
4. Clicca **L'ho cucito**. Misura il disco A e la barra C nelle due direzioni e scrivi le misure.
5. Clicca **Vedi il risultato**, poi **Salva per Maglia / Jersey**.
6. Disegna un satin nuovo: nel pannello **Proprietà** la **Comp. pull** è quella misurata.

## Errori tipici

- **«Campioni di prova è grigio».** Non c'è niente di selezionato.
- **«Dopo i campioni l'oggetto originale è sparito».** Le copie prendono il suo posto: la prima copia sta dove era l'oggetto, con il primo valore. Per riaverlo, `Ctrl+Z`.
- **«Nell'elenco non c'è Larghezza».** La colonna è a due binari: la larghezza la fanno i binari.
- **«Salva per è grigio».** Manca un disco o una barra misurati nelle due direzioni, o una misura è troppo lontana da quella disegnata: guarda la nota «Controlla …».
- **«Ho calibrato ma gli oggetti del disegno non sono cambiati».** La calibrazione vale per gli oggetti nuovi. Per quelli che ci sono già, accendi **Aggiorna anche … oggetti in questo disegno** prima di salvare.
- **«Su un altro computer la calibrazione non c'è».** Si salva sul dispositivo, non nel disegno: rifalla anche lì.
- **«La pulizia non ha tolto una scritta piccola».** Le scritte e gli oggetti bloccati non vengono mai tolti.
