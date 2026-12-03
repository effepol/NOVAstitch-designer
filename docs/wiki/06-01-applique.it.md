# 6.1 Applicazione

L'**applicazione** cuce una toppa di tessuto sul capo. È un solo oggetto che fa tutti i passaggi: «Cuce la linea di posizionamento, si ferma per farti appoggiare il tessuto, lo fissa, si ferma per farti rifilare, poi copre il bordo.»

## Come si fa

Ci sono tre modi, tutti su forme chiuse:

- **la scheda**: seleziona la forma e, nel pannello **Proprietà**, **Opzioni del punto**, gruppo **Riempimento**, clicca la scheda **Applicazione** («Toppa di tessuto: posizionamento, fissaggio, copertura»);
- **il menu**: seleziona una o più forme e scegli **Punto ▸ Crea applicazione**. Le scritte vengono saltate, e dagli oggetti scelti si tolgono le linee aperte. Il programma dice quante applicazioni ha fatto;
- **attorno a un disegno**: **Tracciato ▸ Contorni e offset…**, tipo **Applicazione**, crea un'applicazione nuova lungo il contorno del disegno ([3.6](03-06-path.it.md#contorni-e-offset)).

## I passaggi

Nel pannello **Proprietà** le opzioni sono divise in tre sezioni, nell'ordine in cui la macchina le cuce:

1. **1 · Linea di posizionamento**: una linea in punto dritto che mostra dove appoggiare il tessuto. Poi la macchina si ferma.
2. **2 · Fissaggio**: una cucitura un po' dentro il bordo che tiene fermo il tessuto. Poi la macchina si ferma di nuovo, per rifilare il tessuto lungo la cucitura.
3. **3 · Copertura**: un satin o un punto festone sopra il bordo vivo del tessuto.

Con **Fermate della macchina** acceso, posizionamento e fissaggio si cuciono con un filo che il programma aggiunge da sé, «Appliqué», in un colore che il disegno non usa; la copertura si cuce con il filo dell'oggetto. La seconda fermata è questo cambio di filo.

Dove cominciano posizionamento e fissaggio, e dove finisce la copertura, si sceglie nella sezione **Comandi** con **Punto di partenza** e **Punto di arrivo**: il programma comincia nel punto del contorno più vicino a **S** e finisce la copertura nel punto più vicino a **E**.

## Le opzioni

### 1 · Linea di posizionamento

L'interruttore accanto al titolo accende o spegne la linea.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Lunghezza del punto** | La lunghezza dei punti della linea | 2 mm | da 1 a 4 mm |
| **Rientro** | La distanza della linea dentro il bordo | 1,25 mm | da 0 a 3 mm |
| **Bordo libero** | Applicazione a bordo libero: vedi sotto | spento | |

### 2 · Fissaggio

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Punto** | **Zig-zag**, **Punto festone**, **Punto dritto** o **Nessuno** | Punto dritto | |
| **Rientro** | Distanza dentro il bordo | 2 mm | da 0 a 3 mm |
| **Larghezza** | La larghezza dello zig-zag o del punto festone | 1,6 mm | da 0,5 a 4 mm |
| **Spaziatura** | La distanza tra i punti dello zig-zag o del punto festone | 1,2 mm | da 0,4 a 4 mm |

**Larghezza** e **Spaziatura** compaiono solo con **Zig-zag** e **Punto festone**.

### 3 · Copertura

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Punto** | **Satin**, **Punto festone** o **Nessuno (bordo vivo)** | Satin | |
| **Larghezza** | La larghezza della colonna di copertura | 4,5 mm | da 1 a 8 mm |
| **Spaziatura** | La distanza tra i punti: più piccola, più fitta | 0,4 mm | da 0,2 a 2,5 mm |
| **Scostamento** | Sposta la copertura verso l'esterno (+) o verso l'interno (−) dal bordo | 0 mm | da −2 a 2 mm |
| **Comp. pull** | Allarga la colonna di copertura, come nel satin ([4.4](04-04-satin.it.md)) | 0 mm | |
| **Sottopunto** | Un sottopunto centrale sotto la copertura | acceso | |
| **Inverti i denti** | Solo per il **Punto festone**: i denti puntano dentro l'applicazione; acceso, li gira dall'altra parte | spento | |

Con **Nessuno (bordo vivo)** le altre opzioni della copertura spariscono.

### Fermate della macchina

**Fermate della macchina** («Fermati dopo la linea di posizionamento e dopo il fissaggio»), in fondo, è acceso all'inizio. Spento, la macchina cuce tutto senza fermarsi.

## Il bordo libero

**Bordo libero** fa un'applicazione a bordo libero: la linea di posizionamento si cuce 5 mm dentro il bordo, il fissaggio non si cuce (qualunque punto sia scelto in **2 · Fissaggio**), c'è una sola fermata, per la colla spray e il tessuto, poi la copertura. Con il bordo libero acceso, il **Rientro** della linea di posizionamento sparisce: la distanza è sempre 5 mm.

## La cucitura nascosta

Nel pannello **Disegno**, sezione **Cucitura nascosta**, l'opzione **Tessuto dell'applicazione** (accesa all'inizio) dice che il tessuto di un'applicazione nasconde ciò che ha sotto; posizionamento, fissaggio e copertura non si tagliano mai.

## Esempio: una toppa rettangolare

1. Disegna un rettangolo di 60 × 40 mm ([3.3](03-03-shapes.it.md)).
2. Nel pannello **Proprietà**, gruppo **Riempimento**, clicca la scheda **Applicazione**.
3. In **2 · Fissaggio** lascia **Punto dritto** con **Rientro** `2` mm.
4. In **3 · Copertura** lascia **Satin**, **Larghezza** `4,5` mm.
5. Controlla che **Fermate della macchina** sia acceso.
6. Premi `2` per la vista punti e guarda i tre passaggi: la linea di posizionamento, il fissaggio dentro il bordo, il satin sopra il bordo.

## Errori tipici

- **«Non vedo la scheda Applicazione».** La forma è aperta: le schede del gruppo **Riempimento** ci sono solo sulle forme chiuse.
- **«Crea applicazione non fa niente».** Nella selezione non ci sono forme chiuse, o ci sono solo scritte: il programma dice «Seleziona una forma chiusa (riempimento o contorno) da trasformare in applicazione».
- **«Dopo Crea applicazione una linea dell'oggetto è sparita».** Il comando tiene solo i tracciati chiusi dell'oggetto.
- **«Il fissaggio non si cuce».** È acceso **Bordo libero**, oppure il **Punto** del fissaggio è **Nessuno**.
- **«Non trovo il Rientro della linea di posizionamento».** È acceso **Bordo libero**: la linea sta sempre 5 mm dentro il bordo.
- **«La macchina non si ferma per il tessuto».** **Fermate della macchina** è spento.
- **«Nei fili c'è un colore che non ho scelto, Appliqué».** È il filo di posizionamento e fissaggio, che il programma aggiunge quando le fermate sono accese.
