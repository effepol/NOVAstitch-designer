# 9.2 Adattare il disegno ai propri fili

Un disegno importato ha i suoi colori, che spesso non sono i rocchetti che hai in laboratorio. Il programma può dare a ogni filo del disegno il rocchetto più vicino **tra quelli che possiedi** (**I miei fili**) o tra quelli di una cartella colori.

Il colore originale di ogni filo resta ricordato: puoi adattare di nuovo, con un'altra scelta, oppure tornare ai colori di partenza quando vuoi.

Come si scelgono i colori uno per uno è spiegato in [9.1](09-01-colours.it.md).

## I miei fili

**I miei fili** è la tua raccolta di rocchetti. Resta nel programma e vale per tutti i disegni.

Si trova nella finestra **Colori dei fili** (**Fili ▸ Colori dei fili…**), a destra, nella scheda **I miei fili**. Il numero accanto al nome dice quanti rocchetti hai. La scheda ha due viste: **La mia raccolta** e **Aggiungi dalle cartelle colori**.

### Passo per passo: inserire i tuoi rocchetti

Nella scheda **I miei fili** clicca **Aggiungi dalle cartelle colori**, scegli la cartella della tua marca e clicca i colori che possiedi: prendono la spunta, un altro clic la toglie. **La mia raccolta** mostra l'elenco.

### Gli altri modi per riempire la raccolta

In alto nella scheda quattro pulsanti aggiungono i fili del disegno aperto, importano o esportano una tavolozza `.gpl` (per portare la raccolta su un altro computer) e svuotano la raccolta, dopo una domanda di conferma.

### La raccolta

In **La mia raccolta** i rocchetti sono divisi per marca. Il campo **Cerca fra … rocchetti** cerca per marca, nome, codice o colore. Un rocchetto che il disegno usa già ha il segno **nel disegno**. La **×** lo toglie dalla raccolta.

Se nell'elenco a sinistra è scelto un filo, in alto compaiono **I più vicini a …**: i quattro rocchetti della raccolta più vicini a quel filo. Un clic su un rocchetto, qui o nell'elenco, lo dà al filo scelto: «Dai a … questo rocchetto».

## Adattare il disegno

### Il modo veloce

**Fili ▸ Adatta il disegno ai miei fili** dà a ogni filo il rocchetto più vicino di tutta la tua raccolta. Il programma dice quanti fili ha adattato: «Adattati … fili ai tuoi rocchetti», con quanti «condividono un rocchetto» e quanti sono «senza un rocchetto vicino».

**Fili ▸ Abbina tutto a …** fa lo stesso con la cartella colori usata per ultima (all'inizio **Madeira Rayon**): il suo nome è scritto nel comando.

Se la raccolta è vuota, il programma lo dice e ricorda dove aggiungere i rocchetti: **Colori dei fili…**, scheda **I miei fili**.

### Nella finestra Colori dei fili

Sotto la striscia della sequenza c'è la riga **Adatta i fili a**.

1. Nell'elenco **Adatta i fili a** scegli dove cercare i rocchetti:
   - **Tutti i miei fili (…)**;
   - una sola marca dei tuoi fili, o una sola linea di prodotto;
   - **… (cartella a destra)**: la cartella scelta nella scheda **Cartelle colori**.
2. Il pulsante accanto mostra le opzioni di abbinamento (vedi sotto). All'inizio è **Fedele**.
3. Clicca **Adatta tutti**: ogni filo non bloccato prende un rocchetto. Per adattare un filo solo, sceglilo nell'elenco e clicca **Adatta il selezionato**.

Tutto l'adattamento è un solo passo di `Ctrl+Z`.

### Il resoconto

Dopo l'adattamento la finestra dice quanti fili sono stati adattati, il ΔE medio e il peggiore, i **Colori uniti** (colori diversi finiti sullo stesso rocchetto: usa **Distinti** o bloccane uno) e i fili **senza un rocchetto vicino** (ΔE oltre 6). Nella striscia della sequenza, **Cucito** è il rocchetto di ogni blocco e **Richiede** i colori originali che cuce.

### Scegliere un rocchetto diverso per un filo

Clicca un filo nell'elenco: sopra compaiono i cinque rocchetti migliori per quel filo, col ΔE. Un clic su un rocchetto lo dà al filo.

### Bloccare un filo

Il lucchetto di una riga blocca il filo: «Blocca: l'adattamento tiene questo rocchetto». Un filo bloccato non cambia con **Adatta tutti** e non viene unito con **Unisci i simili**. Si usa per un colore che il cliente vuole esatto, per esempio il colore del marchio.

## Le opzioni di abbinamento

![Lo stesso disegno con i colori originali e abbinato ai rocchetti di Madeira Rayon con Fedele](images/09-02-prima-dopo.it.png)

Il pulsante accanto a **Adatta i fili a** apre **Abbinamento dei fili**. In fondo c'è l'anteprima: ΔE medio, peggiore, rocchetti, colori uniti e quanti «scarsi» (ΔE oltre 6). Il disegno non cambia finché non clicchi **Adatta tutti**.

Le scelte pronte: **Fedele** (il rocchetto più vicino), **Mantieni la tinta**, **Vivace** (colori saturi), **Distinti** (ogni colore il suo rocchetto, l'ordine dal chiaro allo scuro resta) e **Pochi rocchetti** (i 6 migliori). Cambiando un'opzione, la scelta pronta non vale più:

| Opzione | All'inizio | Valori |
|---|---|---|
| **Luminosità**, **Saturazione**, **Tinta**: quanto contano | 1 | da 0,25 a 3 |
| **Spinta di saturazione** | 0 | da 0 a 0,6 |
| **Un rocchetto ciascuno** | spento | |
| **Distanza min.** fra i colori abbinati | 0 ΔE | da 0 a 20 ΔE |
| **Ordine di luminosità**: le sfumature restano sfumature | spento | |
| **Contrasto tra vicini** | spento | |
| **Rocchetti al massimo** (0 = nessun limite) | 0 | da 0 a 64 |
| **Preferisci i tuoi** / **Preferisci la marca**: nei casi dubbi | spento / **Qualsiasi** | |
| **Attento al tessuto**: evita i rocchetti quasi uguali al tessuto | acceso, 8 ΔE | da 2 a 30 ΔE |

Il programma ricorda le opzioni e le usa anche per **Fili ▸ Adatta il disegno ai miei fili** e **Fili ▸ Abbina tutto a …**; la scelta pronta è anche in **Modifica ▸ Preferenze…**, scheda **Fili**.

## Tornare ai colori originali

- **Un filo**: nell'elenco, il pulsante **Torna al colore originale** accanto al ΔE.
- **Tutti i fili**: **Ripristina tutti** nella riga **Adatta i fili a**: «Tutti i fili tornano ai colori originali (annulla anche le unioni)».
- **Dal menu**: **Fili ▸ Ripristina i colori adattati**. Il programma dice quanti fili sono tornati ai colori originali.

Ogni nuovo adattamento parte sempre dai colori originali, non dal risultato di quello precedente. Così puoi provare la cartella di una marca, poi i tuoi fili, poi un'altra scelta, senza perdere niente.

## Applicare un elenco fili

I file DST ed EXP non salvano i colori ([1.4](01-04-files.it.md#file-di-ricamo-dst-pes)). Spesso arrivano con un elenco dei fili: un file TXT, COL, EDR o INF. Il programma lo applica al disegno.

**Fili ▸ Elenco fili ▸ Applica (TXT, COL, EDR, INF)…**, o il file dell'elenco aperto direttamente ([1.4](01-04-files.it.md#aprire)), apre **Applica l'elenco fili**: il blocco di colore 1 prende il primo filo dell'elenco, il blocco 2 il secondo, e così via. Se l'elenco ha solo i numeri di catalogo, scegli la cartella in **Cerca i numeri in**, poi **Applica**. Se l'elenco è più corto o più lungo dei blocchi, il programma avvisa.

Per salvare l'elenco fili del disegno c'è **Fili ▸ Elenco fili ▸ Esporta (TXT)…**.

## Esempio: un logo sui rocchetti che hai

![Il disegno prima e dopo Pochi rocchetti, con il resoconto](images/09-02-esempio-rocchetti.it.png)

1. Apri **Fili ▸ Colori dei fili…** e clicca la scheda **I miei fili**.
2. Clicca **Aggiungi dalle cartelle colori**, scegli **Madeira Rayon** e clicca i colori che hai in laboratorio.
3. Apri un disegno con i suoi colori, per esempio un file di ricamo importato ([1.4](01-04-files.it.md)).
4. Torna in **Colori dei fili**. In **Adatta i fili a** scegli **Tutti i miei fili**, poi clicca **Adatta tutti**.
5. Leggi il resoconto. Un colore è in **Nessun rocchetto vicino**: clicca quel filo e guarda la striscia dei cinque rocchetti migliori; scegli quello che ti piace di più.
6. Il colore del marchio deve restare quello: clicca il suo lucchetto.
7. Apri le opzioni, scegli **Pochi rocchetti** e clicca **Adatta tutti**: il disegno usa al massimo 6 rocchetti, il filo bloccato non cambia.
8. Non ti convince: clicca **Ripristina tutti** e riprova con **Fedele**.

## Errori tipici

- **«Due colori diversi sono diventati uguali».** Hanno lo stesso rocchetto più vicino. Scegli **Distinti**, accendi **Un rocchetto ciascuno**, o blocca uno dei due.
- **«Il bianco è sparito sulla maglietta bianca».** Accendi **Attento al tessuto**: il programma evita i rocchetti quasi uguali al tessuto.
- **«L'elenco fili ha dato i colori sbagliati».** L'elenco va in ordine di blocco di colore: se hai cambiato l'ordine di cucitura, i blocchi non corrispondono più. Applica l'elenco prima di riordinare.
