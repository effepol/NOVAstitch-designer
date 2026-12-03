# 11.3 Stampa ed elenco fili

NOVAstitch Designer non stampa direttamente sulla stampante: prepara dei **file PDF**, che apri e stampi con il tuo lettore di PDF. Sono due: la scheda di lavoro per chi ricama e l'elenco dei tasti.

L'**elenco fili** è un file di testo con i fili del ricamo, blocco per blocco. Serve a chi ricama, e serve ai programmi che leggono un file senza colori, come un DST.

## Stampare la scheda di lavoro

1. Scegli **File ▸ Stampa / PDF…** (`Ctrl+P`).
2. Scegli dove salvare il PDF. Il programma dice «Scheda di lavoro salvata: …».
3. Apri il PDF e stampalo su un foglio A4.

Cosa c'è nella scheda, e come farla da sola a ogni esportazione, è spiegato in [11.2](11-02-worksheet.it.md).

## Stampare i tasti

**Aiuto ▸ Scorciatoie da tastiera (PDF)** salva in PDF l'elenco dei tasti del programma, da tenere accanto al computer. Il file ha i tasti in inglese e poi in italiano, ognuno dalla sua pagina, in fogli A4: da 2 a 4 pagine. Il nome proposto è `NOVAstitch-scorciatoie.pdf`.

## Tasti

| Azione | Come |
|---|---|
| Salvare la scheda di lavoro in PDF | `Ctrl+P` |

## L'elenco fili

### Dal menu

1. Scegli **Fili ▸ Elenco fili ▸ Esporta (TXT)…**. La voce è grigia quando il disegno è vuoto.
2. Scegli dove salvare. Il file prende il nome del disegno, con l'estensione `.txt`.
3. Il programma dice «Esportato nome.txt».

### Il contenuto

È l'elenco dei fili come lo scrive Ink/Stitch, in inglese:

- **Design Details**: il nome del disegno (Title), la misura in mm (Size), i punti (Stitches) e quanti colori diversi (Colors);
- **Thread Order**: un rigo per ogni blocco di colore, nell'ordine di cucitura, con il numero del blocco;
- **Thread Used**: ogni filo una volta sola.

Ogni filo è scritto così: `nome #codice - marca (#colore)`, con il colore in esadecimale, per esempio `(#ff0000)` per il rosso.

### Dalla finestra Esporta

Nella finestra **Esporta** ([11.1](11-01-export.it.md)), la sezione **Elenchi dei fili e dati dei punti** ha i file per le persone e per i programmi, non per la macchina:

| Pulsante | Accanto al pulsante | Cosa contiene |
|---|---|---|
| **.CSV** | Elenco dei punti (foglio di calcolo) | Ogni punto e comando come foglio di calcolo, per controllare |
| **.TXT** | Elenco dei punti (testo) | Ogni punto e comando come testo semplice, per controllare |
| **.COL** | Colori dei fili (testo) | Solo i colori dei fili, uno per blocco di colore |
| **.EDR** | Colori dei fili (Embird) | Solo i colori dei fili, uno per blocco di colore |
| **.INF** | Colori dei fili (Viking, Pfaff) | Solo i fili (colore, nome, cartella colori), uno per blocco di colore |
| **.TXT** | Elenco dei fili (Ink/Stitch) | Lo stesso file di **Fili ▸ Elenco fili ▸ Esporta (TXT)…** |

Ci sono due pulsanti **.TXT**: guarda la scritta sotto. COL, EDR e INF vanno salvati accanto al file dei punti, con lo stesso nome, così i programmi mostrano i fili giusti.

Con **Più file · ZIP** l'elenco fili entra nell'archivio come `nome_threadlist.txt`, accanto al file della macchina.

### Rileggere un elenco fili

Un elenco fili si applica a un disegno con **Fili ▸ Elenco fili ▸ Applica (TXT, COL, EDR, INF)…**: è spiegato in [9.2](09-02-match-threads.it.md#applicare-un-elenco-fili).

## Esempio: un DST con il suo elenco fili

1. Premi `Ctrl+E` e scegli **Più file · ZIP**.
2. Lascia scelti **.DST** e **.TXT** «Elenco dei fili (Ink/Stitch)»; togli gli altri.
3. A destra controlla l'elenco: `stemma.dst` e `stemma_threadlist.txt`.
4. Clicca **Esporta stemma.zip**.
5. Manda lo ZIP a chi ricama: il DST per la macchina, l'elenco fili per sapere quali rocchetti caricare.
6. Premi `Ctrl+P` e salva anche la scheda di lavoro, da stampare.

## Errori tipici

- **«Cerco la finestra di stampa e non c'è».** Il programma fa solo PDF: apri il PDF e stampalo dal lettore.
- **«L'elenco fili è in inglese».** È l'elenco fili di Ink/Stitch: il programma lo scrive sempre così, in qualunque lingua.
- **«Il DST si apre con i colori sbagliati in un altro programma».** Salva accanto al DST un COL, un EDR o un INF con lo stesso nome.
- **«Fili ▸ Elenco fili ▸ Esporta (TXT)… è grigio».** Il disegno è vuoto.
- **«Ho esportato il TXT sbagliato».** Il primo **.TXT** è l'elenco dei punti, il secondo l'elenco dei fili.
