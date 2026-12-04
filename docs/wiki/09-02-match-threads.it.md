# 9.2 Adattare il disegno ai propri fili

Un disegno importato o digitalizzato da un'immagine ha i suoi colori, che spesso non sono i rocchetti che hai in laboratorio. Il programma può dare a ogni filo del disegno il rocchetto più vicino **tra quelli che possiedi** (**I miei fili**) o tra quelli di una cartella colori.

Il colore originale di ogni filo resta ricordato: puoi adattare di nuovo, con un'altra scelta, oppure tornare ai colori di partenza quando vuoi.

Come si scelgono i colori uno per uno è spiegato in [9.1](09-01-colours.it.md).

## I miei fili

**I miei fili** è la tua raccolta di rocchetti. Resta nel programma e vale per tutti i disegni.

Si trova nella finestra **Colori dei fili** (**Fili ▸ Colori dei fili…**), a destra, nella scheda **I miei fili**. Il numero accanto al nome dice quanti rocchetti hai. La scheda ha due viste: **La mia raccolta** e **Aggiungi dalle cartelle colori**.

### Passo per passo: inserire i tuoi rocchetti

1. Apri **Fili ▸ Colori dei fili…** e clicca la scheda **I miei fili**.
2. Clicca **Aggiungi dalle cartelle colori**.
3. Scegli la cartella della tua marca e clicca i colori che possiedi: «Clicca i colori che possiedi — ricevono un segno di spunta; clicca di nuovo per toglierli. Cerca per codice o nome.»
4. Ripeti con le altre cartelle, se hai fili di più marche.
5. Clicca **La mia raccolta** per vedere l'elenco.

Nella scheda **Cartelle colori** i colori che sono nei tuoi fili hanno la spunta.

### Gli altri modi per riempire la raccolta

In alto nella scheda ci sono quattro pulsanti:

| Pulsante | Cosa fa |
|---|---|
| **Aggiungi i fili del disegno ai miei fili** | Mette nella raccolta i fili del disegno aperto. Quelli che ci sono già vengono saltati |
| **Importa rocchetti da una tavolozza .gpl** | Aggiunge i rocchetti di un file `.gpl` |
| **Esporta i miei fili come tavolozza .gpl** | Salva la raccolta in un file `.gpl`, per esempio per portarla su un altro computer |
| **Togli tutti i rocchetti dai miei fili** | Svuota la raccolta, dopo una domanda di conferma |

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

Dopo l'adattamento la finestra mostra:

- un riquadro con quanti fili sono stati adattati e il ΔE medio;
- **Colori uniti:** i colori diversi (ΔE da 3 in su) finiti sullo stesso rocchetto, «— usa «Distinti» o bloccane uno per tenerli separati»;
- **Nessun rocchetto vicino (ΔE > 6):** i fili per cui il rocchetto migliore è lontano;
- a destra della riga, **ΔE medio … · peggiore …**: «Differenza di colore tra i colori originali e i rocchetti (CIEDE2000)».

Nella striscia della sequenza compaiono due file: **Cucito**, il rocchetto di ogni blocco, e **Richiede**, i colori originali che quel rocchetto cuce.

Nell'elenco, ogni filo adattato mostra il colore originale, la freccia e il ΔE. Se più fili hanno lo stesso rocchetto, un segno con il numero lo dice: «… altri fili su questo rocchetto — cuciti come un solo colore».

### Scegliere un rocchetto diverso per un filo

Clicca un filo nell'elenco. Sopra l'elenco compare una striscia: a sinistra il colore voluto, con il suo nome, poi i cinque rocchetti migliori per quel filo, con il codice, il ΔE e, se c'è, lo spostamento di tinta (in gradi) e di saturazione (in percentuale). Un clic su un rocchetto lo dà al filo.

### Bloccare un filo

Il lucchetto di una riga blocca il filo: «Blocca: l'adattamento tiene questo rocchetto». Un filo bloccato non cambia con **Adatta tutti** e non viene unito con **Unisci i simili**. Si usa per un colore che il cliente vuole esatto, per esempio il colore del marchio.

## Le opzioni di abbinamento

Il pulsante accanto all'elenco **Adatta i fili a** apre il riquadro **Abbinamento dei fili**: «Come i colori vengono abbinati ai rocchetti». In fondo al riquadro c'è l'anteprima del risultato con le opzioni scelte: ΔE medio, peggiore, quanti rocchetti, quanti colori uniti e quanti «scarsi» (ΔE oltre 6). Il disegno non cambia finché non clicchi **Adatta tutti**.

In alto ci sono cinque scelte pronte:

| Scelta | Cosa fa |
|---|---|
| **Fedele** | «Il rocchetto più vicino per ogni colore (CIEDE2000)» |
| **Mantieni la tinta** | «Gli spostamenti di tinta pesano di più: l'arancio resta arancio, semmai più chiaro o più scuro» |
| **Vivace** | «Mantiene i colori saturi: il filo sul tessuto sembra più spento che sullo schermo» |
| **Distinti** | «Ogni colore il suo rocchetto, ben separati, con l'ordine dal chiaro allo scuro e il contrasto mantenuti» |
| **Pochi rocchetti** | «I 6 rocchetti migliori per tutto il disegno — meno cambi colore» |

Sotto, le opzioni una per una. Se ne cambi una, la scelta pronta non vale più e restano le tue impostazioni.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Luminosità** | «Quanto contano le differenze di luminosità» | 1 | da 0,25 a 3 |
| **Saturazione** | «Quanto contano le differenze di saturazione (croma)» | 1 | da 0,25 a 3 |
| **Tinta** | «Quanto contano gli spostamenti di tinta (l'arancio che diventa rosso)» | 1 | da 0,25 a 3 |
| **Spinta di saturazione** | «Abbina a colori più saturi: il filo sul tessuto sembra più spento che sullo schermo» | 0 | da 0 a 0,6 |
| **Un rocchetto ciascuno** | «Colori diversi prendono rocchetti diversi (se ce ne sono abbastanza)» | spento | |
| **Distanza min.** | «I colori abbinati restano almeno a questa distanza» | 0 ΔE | da 0 a 20 ΔE |
| **Ordine di luminosità** | «Un colore più chiaro non prende mai un rocchetto più scuro di uno più scuro (le sfumature restano sfumature)» | spento | |
| **Contrasto tra vicini** | «I colori che si toccano nel disegno mantengono più o meno il loro contrasto» | spento | |
| **Rocchetti al massimo** | «Usa al massimo questi rocchetti per tutto il disegno (0 = nessun limite) — meno cambi colore» | 0 | da 0 a 64 |
| **Preferisci i tuoi** | «Con una cartella colori come obiettivo: nei casi dubbi vincono i rocchetti dei miei fili» | spento | |
| **Preferisci la marca** | «Nei casi dubbi vincono i rocchetti di questa marca» | **Qualsiasi** | le marche dei tuoi fili |
| **Attento al tessuto** | «Evita i rocchetti quasi uguali al colore del tessuto (spariscono)»; acceso, mostra la distanza minima dal tessuto | acceso, 8 ΔE | da 2 a 30 ΔE |

Il programma ricorda le opzioni, e le usa anche per **Fili ▸ Adatta il disegno ai miei fili** e **Fili ▸ Abbina tutto a …**. La scelta pronta si cambia anche in **Modifica ▸ Preferenze…**, scheda **Fili**, sezione **Abbinamento**, riga **Adatta i fili**. Nella stessa scheda, la sezione **I miei fili** dice quanti rocchetti hai e apre **Colori dei fili…**.

## Tornare ai colori originali

- **Un filo**: nell'elenco, il pulsante **Torna al colore originale** accanto al ΔE.
- **Tutti i fili**: **Ripristina tutti** nella riga **Adatta i fili a**: «Tutti i fili tornano ai colori originali (annulla anche le unioni)».
- **Dal menu**: **Fili ▸ Ripristina i colori adattati**. Il programma dice quanti fili sono tornati ai colori originali.

Ogni nuovo adattamento parte sempre dai colori originali, non dal risultato di quello precedente. Così puoi provare la cartella di una marca, poi i tuoi fili, poi un'altra scelta, senza perdere niente.

## Applicare un elenco fili

I file DST ed EXP non salvano i colori ([1.4](01-04-files.it.md#file-di-ricamo-dst-pes)). Spesso arrivano con un elenco dei fili: un file TXT, COL, EDR o INF. Il programma lo applica al disegno.

1. Scegli **Fili ▸ Elenco fili ▸ Applica (TXT, COL, EDR, INF)…**, oppure apri direttamente il file dell'elenco ([1.4](01-04-files.it.md#aprire)).
2. Si apre la finestra **Applica l'elenco fili**: «Il blocco di colore 1 prende il primo filo dell'elenco, il blocco 2 il secondo, e così via».
3. Controlla le righe: a sinistra il blocco del disegno con il suo colore, a destra il filo dell'elenco. «mantiene il suo colore» vuol dire che per quel blocco l'elenco non ha un filo.
4. Se l'elenco ha solo i numeri di catalogo, senza colori, scegli la cartella in **Cerca i numeri in**.
5. Clicca **Applica**.

Se l'elenco è più corto o più lungo dei blocchi di colore, il programma avvisa: «L'elenco è più corto: …» oppure «L'elenco è più lungo: … — è l'elenco di questo disegno?». **Altro file…** sceglie un altro elenco.

Per salvare l'elenco fili del disegno c'è **Fili ▸ Elenco fili ▸ Esporta (TXT)…**.

## Esempio: un logo sui rocchetti che hai

1. Apri **Fili ▸ Colori dei fili…** e clicca la scheda **I miei fili**.
2. Clicca **Aggiungi dalle cartelle colori**, scegli **Madeira Rayon** e clicca i colori che hai in laboratorio.
3. Apri un disegno con i suoi colori, per esempio un logo digitalizzato da un'immagine ([3.8](03-08-digitize.it.md)).
4. Torna in **Colori dei fili**. In **Adatta i fili a** scegli **Tutti i miei fili**, poi clicca **Adatta tutti**.
5. Leggi il resoconto. Un colore è in **Nessun rocchetto vicino**: clicca quel filo e guarda la striscia dei cinque rocchetti migliori; scegli quello che ti piace di più.
6. Il colore del marchio deve restare quello: clicca il suo lucchetto.
7. Apri le opzioni, scegli **Pochi rocchetti** e clicca **Adatta tutti**: il disegno usa al massimo 6 rocchetti, il filo bloccato non cambia.
8. Non ti convince: clicca **Ripristina tutti** e riprova con **Fedele**.

## Errori tipici

- **«Adatta il disegno ai miei fili non fa niente».** La raccolta è vuota: aggiungi prima i tuoi rocchetti nella scheda **I miei fili**.
- **«Due colori diversi sono diventati uguali».** Hanno lo stesso rocchetto più vicino. Scegli **Distinti**, accendi **Un rocchetto ciascuno**, o blocca uno dei due.
- **«Un filo non cambia».** È bloccato: guarda il lucchetto nella sua riga.
- **«Il bianco è sparito sulla maglietta bianca».** Accendi **Attento al tessuto**: il programma evita i rocchetti quasi uguali al tessuto.
- **«Ho adattato due volte e i colori si sono allontanati sempre di più».** Non succede: ogni adattamento parte dai colori originali. Se i colori sono lontani, la tua raccolta non ha rocchetti vicini: guarda il ΔE **peggiore**.
- **«Ho perso i colori originali».** Non sono persi: **Ripristina tutti** o **Fili ▸ Ripristina i colori adattati** li rimettono.
- **«L'elenco fili ha dato i colori sbagliati».** L'elenco va in ordine di blocco di colore: il blocco 1 prende il primo filo, il blocco 2 il secondo. Se hai cambiato l'ordine di cucitura, i blocchi non corrispondono più all'elenco: applica l'elenco prima di riordinare.
