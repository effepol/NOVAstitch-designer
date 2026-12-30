# 1.3 Nuovo disegno, telaio e tessuto

Prima di disegnare si decidono tre cose: **il telaio**, cioè lo spazio che la macchina può ricamare; **il tessuto**, da cui dipendono densità, sottopunto e compensazioni; **il titolo del filo**. Si possono cambiare anche dopo, ma è meglio partire giusti: i valori che il programma dà agli oggetti nuovi dipendono dal tessuto.

## Un disegno nuovo

1. Scegli **File ▸ Nuovo disegno** (`Ctrl+N`).
2. Se il disegno aperto ha modifiche non salvate, il programma chiede se vuoi perderle. Rispondi di no se prima vuoi salvarle.
3. Si apre una tela vuota, con il nome «Senza titolo».

Un disegno nuovo parte con:

- il telaio e la macchina scelti nelle preferenze (vedi più sotto «La macchina per i nuovi disegni»); se non hai scelto niente, un telaio di 100 × 100 mm;
- il tessuto **Cotone**;
- le fermature all'inizio e alla fine del disegno di tipo **Avanti e indietro**.

## Il telaio

Il telaio del disegno è il rettangolo (o l'ovale) tratteggiato sulla tela. Il disegno deve stare tutto dentro: quello che esce viene segnalato nel pannello **Problemi** come «Fuori dal telaio».

### Scegliere un telaio dall'elenco

1. Apri l'elenco **Telaio** nella barra del disegno (in alto, accanto al tessuto). Lo stesso elenco è nel pannello delle proprietà, scheda **Disegno**, sezione **Telaio**, alla voce **Preimpostazione**.
2. Scegli il telaio. L'elenco ha:
   - **I miei telai**: quelli che hai creato con **Nuovo telaio** (vedi più sotto);
   - **I miei telai (preset)**: quelli che hai creato con il **Frame Creator** ([1.5](01-05-frame-creator.it.md));
   - **Generic**: misure comuni, da 100 × 100 mm a 360 × 200 mm, più un telaio per cappellino (Cap 130 × 60 mm) e uno piccolo (Mini 70 × 70 mm);
   - i telai delle macchine, divisi per marca.

Il cambio di telaio si annulla con `Ctrl+Z` come ogni altra modifica.

![La scheda Disegno con le sezioni Telaio e Tessuto e filo](images/01-03-disegno.it.png)

### Un telaio su misura per questo disegno

Nella sezione **Telaio** della scheda **Disegno**:

- **W** e **H**: larghezza e altezza in millimetri;
- **Forma**: **Rettangolo** oppure **Ovale**. Quando larghezza e altezza sono uguali, il pulsante **Ovale** si chiama **Tondo**: il telaio è un cerchio.

Le misure valgono solo per questo disegno. Se usi spesso un telaio che non è in elenco, crealo tra i tuoi telai: con **Nuovo telaio** qui sotto, oppure con il **Frame Creator** ([1.5](01-05-frame-creator.it.md)), che aggiunge angoli stondati, misura esterna, marca e codice.

### I miei telai

I tuoi telai restano nel programma e compaiono in **I miei telai** in ogni disegno.

**Creare un telaio**

1. Nella sezione **Telaio** della scheda **Disegno** premi **Nuovo telaio**.
2. Compila la finestra:
   - **Nome**: obbligatorio; senza nome il pulsante **Salva** resta spento;
   - **Larghezza** e **Altezza**: in millimetri, come il telaio sta montato sulla macchina (minimo 10 mm);
   - **Forma**: **Rettangolare** oppure **Ovale**;
   - **Tipo**: **Piano** oppure **Per cappelli**.
3. Premi **Salva** (oppure `Invio` nel campo del nome).

Il telaio nuovo entra in **I miei telai** e diventa subito il telaio del disegno.

![La finestra Nuovo telaio](images/01-03-nuovo-telaio.it.png)

**Modificare o eliminare un telaio**

Quando il telaio del disegno è uno dei tuoi, accanto a **Nuovo telaio** c'è **Modifica telaio**. Apre la stessa finestra con i dati del telaio e il pulsante **Elimina**, che chiede conferma.

Modificare o eliminare un telaio non cambia i disegni già fatti: ogni disegno tiene le sue misure.

**Il tipo «Per cappelli»**

Un telaio per cappelli dice al programma che il disegno va su un cappellino. Il programma ne tiene conto:

- la sovrapposizione dei riempimenti usa il valore del tessuto previsto per i cappellini: 0,4 mm con ogni tessuto, mentre sui telai piani è 0,2 o 0,4 mm secondo il tessuto;
- la scheda di lavoro per chi ricama mostra il riquadro **CAPPELLINO**.

## Il tessuto

### Scegliere il tessuto

Apri l'elenco del tessuto nella barra del disegno, oppure **Tessuto** nella sezione **Tessuto e filo** della scheda **Disegno**. I tessuti sono tredici:

Cotone · Poliestere · Denim · Maglia / Jersey · Piqué / Polo · Pile · Spugna · Organza / Velo · Seta / Raso · Tela · Pelle / Vinile · Feltro · Cappellino / Rigido

### Cosa cambia con il tessuto

Ogni tessuto ha i suoi valori di partenza, presi dai testi tecnici del ricamo: densità, sottopunto, compensazione della trazione, sovrapposizione tra gli oggetti, sottopunto di contorno sui satin abbastanza larghi.

- **Gli oggetti nuovi** partono dai valori del tessuto scelto. Se hai tarato il tessuto (vedi sotto), i tuoi valori misurati vanno sopra.
- **Quando cambi tessuto**, i valori del nuovo tessuto vanno su tutti gli oggetti del disegno, **tranne i valori che hai cambiato a mano**: quelli restano come li hai messi. La forma degli oggetti non cambia.

Il cambio di tessuto è un solo passo da annullare con `Ctrl+Z`.

### Il riquadro sotto il tessuto

Sotto il tessuto c'è un riquadro. La prima riga dice cosa fa il tessuto ai punti, per esempio «Spaziatura più larga (denim / twill pesante)». Per **Cotone** e **Poliestere** dice **Impostazioni standard**.

Poi il riquadro ricorda cosa serve per ricamare su quel tessuto:

- **Stabilizzatore**;
- **Topping** (il velo sopra il tessuto, per esempio sulla spugna);
- **Ago**;
- **Testo più piccolo**: l'altezza minima delle lettere che si leggono ancora bene.

Stabilizzatore, topping e ago finiscono anche nella scheda di lavoro per chi ricama.

### Tarare il tessuto

Nella sezione **Tessuto e filo**, il pulsante accanto all'elenco **Tessuto** (**Tara questo tessuto**) serve a tarare il tessuto: cuci un campione, lo misuri, e gli oggetti nuovi partono dalla tua compensazione della trazione. È spiegato nel capitolo 10.

## Il titolo del filo

Nella sezione **Tessuto e filo**, la riga **Filo** sceglie il titolo con cui nascono i fili nuovi del disegno («Titolo dei fili nuovi»):

| Titolo | Filo | Distanza satin | Ago |
|---|---|---|---|
| 75 | extra fine | 0,20 mm | 60/8 |
| 60 | fine | 0,35 mm | 60/8–65/9 |
| 40 | standard | 0,40 mm | 65/9–75/11 |
| 30 | grosso | 0,50 mm | 75/11–80/12 |
| 12 | molto grosso | 0,80 mm | 100/16 |

Più alto è il numero, più fine è il filo. Il titolo appartiene al filo, non al disegno: nello stesso disegno possono esserci fili di titoli diversi. Il titolo del filo degli oggetti selezionati si cambia nella scheda **Selezione** (capitolo 9).

## La macchina per i nuovi disegni

Se lavori sempre con la stessa macchina e lo stesso telaio, fai partire così ogni disegno nuovo:

1. Apri **Modifica ▸ Preferenze…** (`Ctrl+,`) e scegli **Esportazione**.
2. In **Macchina per i nuovi disegni**, alla voce **Nuovi disegni**, scegli la macchina.
3. Alla voce **Telaio** scegli il telaio con cui partono i disegni nuovi (la voce compare quando la macchina ha dei telai).

![Le preferenze: Esportazione e Macchina per i nuovi disegni](images/01-03-macchina-nuovi.it.png)

La scelta vale per i disegni nuovi. Ogni disegno tiene la sua macchina e il suo telaio, che si cambiano nella scheda **Disegno** (sezioni **Telaio** e **Macchina**).

## La scheda Disegno

Nel pannello delle proprietà, la scheda **Disegno** ha le impostazioni di tutto il disegno. Le sezioni sono, in quest'ordine:

| Sezione | Dove è spiegata |
|---|---|
| **Telaio** | [sopra](#il-telaio) |
| **Tessuto e filo** | [sopra](#il-tessuto) e [Il titolo del filo](#il-titolo-del-filo) |
| **Elaborazione dei punti** | **Imbastitura** e **Knockdown**, in [6.4](06-04-knockdown.it.md#tutto-il-disegno) |
| **Macchina** | [11.1](11-01-export.it.md#la-macchina) |
| **Cucitura** | [8.8](08-08-optimise-settings.it.md) e [8.2](08-02-start-end.it.md) |
| **Stima dei tempi** | qui sotto |
| **Ottimizzatore del percorso** | [8.8](08-08-optimise-settings.it.md) |
| **Aspetto del tessuto** | qui sotto |
| **Informazioni sul disegno** | qui sotto |

Tutte le sezioni si salvano con il disegno, tranne **Aspetto del tessuto**.

### Stima dei tempi

![La scheda Disegno con Stima dei tempi e Informazioni sul disegno aperte](images/01-03-scheda.it.png)

Servono a calcolare il tempo di cucitura che il programma scrive in basso ([10.4](10-04-simulation.it.md)).

| Campo | Unità | Cosa fa |
|---|---|---|
| **Velocità** | ppm (punti al minuto), almeno 100 | Quanti punti al minuto cuce la macchina |
| **Tempo del rasafilo** | s | Quanto dura ogni taglio del filo |
| **Cambio colore** | s | Quanto dura ogni cambio di colore |

I valori cambiano quando scegli una macchina nella sezione **Macchina**. La **Velocità** diventa quella dichiarata della macchina: 800 ppm se non è nota. Con una macchina a più aghi il rasafilo dura 3 s e il cambio colore 4 s. Con una macchina a un ago il rasafilo dura 6 s e il cambio colore 40 s, perché il filo lo cambi tu. Con la scelta **Ink/Stitch** i valori sono 700 ppm, 10 s e 10 s.

Sotto i campi il programma scrive: «La velocità massima dichiarata: i disegni fitti con punti corti vanno più piano. Una macchina a un ago aspetta che tu cambi il filo a ogni cambio colore.»

### Aspetto del tessuto

Cambia solo come vedi il tessuto sulla tela: non va nel file e non si esporta. Resta su questo computer, per tutti i disegni. All'inizio la sezione è chiusa.

| Campo | Cosa fa |
|---|---|
| **Colore del tessuto** | Otto colori da un clic: **Naturale**, **Bianco**, **Grigio chiaro**, **Antracite**, **Nero**, **Blu navy**, **Bordeaux**, **Verde bosco**. L'ultimo quadratino apre un colore qualsiasi. All'inizio è **Naturale** |
| **Trama** | La trama nella vista realistica. **Automatico — …** usa quella del tessuto del disegno. Le altre sono **Cotone**, **Tela fine**, **Tela**, **Organza**, **Twill**, **Jersey**, **Piqué**, **Pile**, **Feltro**, **Spugna**, **Pelle** e **Nessuna (tinta unita)** |
| **Trama visibile** | Acceso (all'inizio): la trama è abbastanza grossa da vederla da lontano. Spento: la trama ha la misura vera del filo, e si vede solo da vicino |
| **In ogni vista** | Acceso (all'inizio): il colore del tessuto si vede anche nelle viste vettori e punti |

### Informazioni sul disegno

I numeri di tutto il disegno. All'inizio la sezione è chiusa. Mentre il programma conta, scrive «Conteggio…».

- **Oggetti** e **Dimensioni** (larghezza × altezza in mm).
- **Colori**, **Cambi colore**, **Salti**, **Rasafili**, **Fermate** e **Punti**.
- **Punti piccoli (tolti)**: i punti più corti del **Punto min.** della sezione **Cucitura**, che il programma non cuce.
- **Lunghezza minima del punto** e **Lunghezza massima del punto**.
- **Filtra i punti più piccoli di**: il **Punto min.** della sezione **Cucitura**.

Con fino a 40 oggetti, **Ogni oggetto (…)** mostra gli stessi numeri per ogni oggetto. **Copia la tabella** copia le informazioni di ogni oggetto come tabella, da incollare in un foglio di calcolo.

## Esempio: un logo su un cappellino

![Il telaio 130×60 e il riquadro del tessuto Cappellino](images/01-03-esempio-cappellino.it.png)

1. `Ctrl+N` per un disegno nuovo.
2. Nell'elenco del tessuto scegli **Cappellino / Rigido**.
3. Se il tuo telaio per cappellini non è in elenco: **Nuovo telaio**, nome «Cappellino 130×60», larghezza 130, altezza 60, forma **Rettangolare**, tipo **Per cappelli**, **Salva**.
4. Leggi il riquadro sotto il tessuto: ti dice stabilizzatore, topping e ago da preparare.
5. Comincia a disegnare: gli oggetti nascono con i valori del cappellino.

L'ordine di cucitura di un cappello si fa a mano nella **Sequenza**: **Ottimizza disegno** non ne tiene conto ([Ottimizza e i cappelli](08-05-optimise-in-practice.it.md#ottimizza-e-i-cappelli)).

## Errori tipici

- **Cambiare tessuto alla fine del lavoro.** I valori cambiati a mano restano, gli altri cambiano tutti: controlla di nuovo il disegno. Meglio scegliere il tessuto prima di disegnare.
- **Scegliere un telaio piccolo e disegnare oltre il bordo.** Le parti fuori sono segnalate in **Problemi** come «Fuori dal telaio».
- **Scrivere le misure del telaio al contrario.** Larghezza e altezza sono come il telaio sta montato sulla macchina.
- **Cercare un telaio appena creato in un elenco diverso.** I tuoi telai sono in cima all'elenco, nei gruppi **I miei telai** e **I miei telai (preset)**.
