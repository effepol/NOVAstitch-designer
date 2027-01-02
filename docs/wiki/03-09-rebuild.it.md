# 3.9 Ricostruisci le forme dai punti

**Ricostruisci le forme dai punti…** riporta i punti di un ricamo a forme vere: riempimenti o contorni che si possono ricucire, ridimensionare o riempire in un altro modo. Serve soprattutto con i disegni aperti da un file macchina (per esempio un DST), dove ogni colore è un oggetto **Punti manuali**: ogni nodo è una penetrazione dell'ago, e quei punti non si possono ricalcolare.

## Aprire la finestra

1. Seleziona gli oggetti da ricostruire (per esempio i colori di un DST importato).
2. Apri **Tracciato ▸ Converti ▸ Ricostruisci le forme dai punti…**. La voce è attiva solo con una selezione.

Con un oggetto **Punti manuali** selezionato, la stessa finestra si apre anche dal collegamento **ricostruisci le forme dai punti…** nel pannello delle proprietà.

Si apre la finestra **Ricostruisci le forme dai punti**. A destra l'anteprima mostra i punti in grigio chiaro e, sopra, le forme ricostruite nel colore del loro filo.

## Come funziona

Il programma ingrossa le linee dei punti finché le file vicine si toccano e diventano una forma sola, poi la restringe di nuovo, toglie i pezzetti e ammorbidisce il contorno. Ogni cambiamento si vede nell'anteprima dopo un attimo.

## Le opzioni

In alto tre preimpostazioni:

| Preimpostazione | Per cosa | Sormonto | Rientro | Morbidezza | Soglia |
|---|---|---|---|---|---|
| **Zone piene** | Riempimenti e satin con le file fino a 0,6 mm di distanza | 0,3 mm | 0,3 mm | 0,3 mm | 10 mm² |
| **Riempimenti radi** | Riempimenti leggeri e file larghe, fino a 1,2 mm di distanza | 0,6 mm | 0,6 mm | 0,4 mm | 10 mm² |
| **Linee chiuse** | Contorni e punto dritto: solo gli anelli chiusi di punti diventano forme | 0,001 mm | 0 mm | 0,3 mm | 10 mm² |

All'inizio è scelta **Zone piene**. Poi i campi, che si possono cambiare uno per uno:

| Opzione | Cosa fa | Valori |
|---|---|---|
| **Sormonto** | Di quanto si ingrossano le linee dei punti. Metà della distanza tra le file, o più, unisce le file di un riempimento in una forma sola | da 0,001 a 2 mm |
| **Rientro** | Di quanto si restringono di nuovo le forme. Di solito quanto il sormonto, così le forme tengono la loro misura | da 0 a 5 mm |
| **Morbidezza** | Quanto il contorno può allontanarsi dai punti: di più dà tracciati più semplici e tondi | da 0,01 a 5 mm |
| **Soglia** | Le forme e i fori più piccoli di quest'area vengono omessi | da 0 a 100 mm² |
| **Cuci come** | **Riempimento** (un oggetto che era già un riempimento tiene le sue impostazioni) o **Contorno** (un punto dritto lungo i contorni) | Riempimento |
| **Tieni l'originale** | Aggiunge le forme e tiene anche gli oggetti cuciti | spento |

Il programma ricorda Sormonto, Rientro, Morbidezza e Soglia per la volta successiva.

## Passo per passo

1. Seleziona gli oggetti e apri la finestra.
2. Scegli la preimpostazione più vicina al ricamo.
3. Guarda l'anteprima e, in basso, quante forme ne escono. Se il riempimento resta a strisce, alza **Sormonto** (e **Rientro** con lui).
4. Scegli **Cuci come** e, se vuoi tenere anche i punti originali, accendi **Tieni l'originale**.
5. Premi **Sostituisci con le forme** (o **Aggiungi le forme**, con **Tieni l'originale** acceso).

Ogni oggetto viene sostituito al suo posto nella sequenza, con il suo filo; con **Tieni l'originale** la forma nuova entra subito dopo l'oggetto originale. Gli oggetti nuovi restano selezionati e il programma dice quante forme ha ricostruito da quanti oggetti. Tutto si annulla con un solo `Ctrl+Z`.

Il punto d'inizio e di fine dell'oggetto restano se cadono sulla forma nuova, o entro 2 mm da essa.

## Esempio: rifare il riempimento di un DST

![Il DST prima e dopo Ricostruisci le forme dai punti](images/03-09-esempio-dst.it.png)

1. **File ▸ Apri…** e scegli il file DST: ogni colore è un oggetto **Punti manuali**.
2. Seleziona il colore del fondo.
3. **Tracciato ▸ Converti ▸ Ricostruisci le forme dai punti…**, preimpostazione **Zone piene**.
4. Nell'anteprima la forma è piena e senza strisce: premi **Sostituisci con le forme**.
5. Ora il fondo è un riempimento: nel pannello delle proprietà puoi cambiare densità e angolo delle file, oppure ridimensionarlo e il programma ricalcola i punti.

## Errori tipici

- **«Un oggetto non ha dato nessuna forma».** In basso compare «prova un sormonto maggiore»: alza **Sormonto**, o scegli **Riempimenti radi**.
- **«La forma è a strisce».** Il sormonto è minore di metà della distanza tra le file: alzalo.
- **«La forma è più grande del ricamo».** Il **Rientro** è più piccolo del **Sormonto**: mettili uguali.
- **«Mancano i dettagli piccoli».** Abbassa **Soglia**; per contorni più fedeli abbassa **Morbidezza**.
- **«Il pulsante è spento».** Nessuna forma ricostruita: controlla di aver selezionato oggetti con dei punti.
