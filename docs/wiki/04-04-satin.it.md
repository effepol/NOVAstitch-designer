# 4.4 Satin

Il **satin** cuce punti fitti da un bordo all'altro di una colonna: bordi, scritte, contorni lisci e lucidi. Una colonna satin si disegna con lo strumento **Colonna satin** (`S`), con la **Mano libera** ([3.3](03-03-shapes.it.md)) o in altri modi spiegati nel capitolo 5; qui ci sono le sue impostazioni.

Una colonna satin può essere fatta in due modi:

- **una linea sola**, la linea centrale: la larghezza si sceglie con l'opzione **Larghezza**;
- **due binari**, i due bordi della colonna: la larghezza è la distanza tra i binari, e cambia lungo la colonna.

## I tipi di satin

Seleziona la colonna e, nel pannello **Proprietà**, **Opzioni del punto**, scegli una scheda:

| Scheda | Cosa cuce | Spaziatura che mette |
|---|---|---|
| **Satin** | Colonna satin — bordi e scritte lisci e lucidi | 0,4 mm |
| **Zig-zag** | Zig-zag aperto — bordi leggeri, fissaggi | 1,4 mm |
| **Punto S** | Punti corti inclinati con un ritmo a S — un bordo a cordoncino | 0,6 mm |
| **Festone** | Punto festone — bordi delle applicazioni | 2 mm |

Su un oggetto fatto di **una linea sola**, la scheda **Zig-zag** non fa un satin ma una linea a zig-zag, con le sue opzioni: **Larghezza** (da 0,5 a 8 mm, all'inizio 2 mm), **Spaziatura** (la lunghezza di uno zig e di uno zag insieme), **Angolo** (per i raggi), **Comp. pull** e **Ripetizioni**.

## Le opzioni

Valgono per tutti e quattro i tipi. I valori iniziali sono quelli di Ink/Stitch; la preimpostazione del tessuto può cambiarne qualcuno.

| Opzione | Cosa fa | All'inizio | Valori |
|---|---|---|---|
| **Densità** | Tre valori pronti per la spaziatura: **Rado** 0,6 mm (leggero, flessibile), **Normale** 0,4 mm (lo standard), **Fitto** 0,3 mm (copertura piena e lucida). Solo per **Satin** | — | — |
| **Larghezza** | La larghezza della colonna. Solo per le colonne di una linea sola | 3 mm | da 0,5 a 12 mm |
| **Spaziatura** | La distanza tra un punto e l'altro: più piccola, più fitta | 0,4 mm | da 0,2 a 2 mm |
| **Comp. pull** | Allarga la colonna di questa misura in tutto (metà per lato), perché i punti stringono il tessuto | 0 mm | |
| **Comp. pull %** | Allarga la colonna di una parte della sua larghezza | 0 % | |
| **Dividi sopra** | Divide i punti più lunghi di questa misura; 0 = spento | 0 mm | da 0 mm |
| **Punto corto** | Nelle curve strette un punto sì e uno no si accorcia di questa parte, dove i punti si avvicinano più della distanza | 15 %, 0,25 mm | 0–90 %, 0–2 mm |
| **Comp. push** | Tira dentro le estremità della colonna: i satin spingono fuori il tessuto dove cominciano e finiscono | 0 mm | da 0 a 3 mm |
| **Trama** | Larghezza casuale (più larga **%+**, più stretta **%−**) e distanza casuale (**%↔**) per un aspetto fatto a mano; **Mescola** dà un altro motivo | 0 | |
| **Direzione** | Le guide di direzione dei punti: **Attraverso** se non ce ne sono. **Modifica** apre lo strumento **Direzioni** ([4.8](04-08-direction.it.md)) | | |
| **Inverti** | Cuce la colonna nel verso opposto | spento | |

Per le colonne a **due binari** ci sono anche:

- **Scambia i binari**: scambia il primo binario con il secondo;
- **Direzione dei binari**: un binario tracciato nell'altro verso attorciglia il satin. **Automatico** lo riconosce; se un satin si vede strano, imposta a mano **Come disegnato**, **Inverti il primo**, **Inverti il secondo** o **Inverti entrambi**.

### Dividere i punti lunghi

Nelle colonne larghe i punti lunghi si impigliano. Con **Dividi sopra** più di 0, i punti più lunghi vengono divisi e compaiono:

- **Motivo di divisione**: dove si dividono: **Uniforme** (i punti si allineano), **Semplice**, **Sfalsato 3**, **Sfalsato 4** (sfalsati da un punto all'altro), **Casuale**;
- **Variazione della divisione**, solo con **Uniforme**, **Semplice** e **Casuale**: sposta ogni punto di divisione fino a questa parte di un punto diviso (con **Casuale**: varia la lunghezza dei punti divisi).

La **Varietà** e il **Bisatin**, subito sopra il sottopunto, sono spiegati in [4.7](04-07-varieties.it.md).

### Strisce di colore

La sezione **Strisce di colore**, chiusa all'inizio, divide la colonna per il lungo in strisce di fili diversi. Ogni striscia ha il suo filo e la sua larghezza relativa; **Striscia** ne aggiunge una, il cestino la toglie. **Sovrapposizione** dice quanto ogni striscia arriva sotto la vicina (all'inizio 0,2 mm). **Dividi in strisce** sostituisce la colonna con un satin per striscia.

## Il sottopunto

Il sottopunto è cucito prima del satin: tiene fermo il tessuto e solleva i punti. La sezione **Sottopunto** ha cinque scelte pronte:

| Scelta | Quando |
|---|---|
| **Automatico** | Scelto in base alla larghezza della colonna e al tessuto; il pannello dice le misure usate |
| **Nessuno** | Colonne sottili |
| **Centro** | Sottopunto centrale — colonne strette (meno di 2,5 mm) |
| **Bordi** | Sottopunto di contorno — bordi netti (da 2,5 a 4 mm) |
| **Completo** | Contorno + zig-zag di sottopunto — colonne larghe, aspetto in rilievo |

All'inizio il sottopunto è **Nessuno**. Fuori da **Automatico** si possono regolare le parti una per una: **Sottopunto centrale** con la sua **Passata** (quante passate e in che punto della larghezza), **Lunghezza della passata**, **Contorno** con il **Rientro del contorno**, **Zig-zag** con **Distanza ZZ**, **Rientro ZZ** e **Divisione ZZ**.

## Esempio: un bordo satin di 4 mm

![Il bordo satin di 4 mm, con le righe del pannello](images/04-04-esempio-bordo.it.png)

1. Disegna la colonna con lo strumento **Colonna satin** o seleziona una linea e clicca la scheda **Satin**.
2. **Larghezza** `4` mm, **Densità**: **Normale**.
3. **Sottopunto**: **Bordi**.
4. **Comp. pull** `0,2` mm se il tessuto è morbido.
5. Premi `3` per la vista realistica e controlla che i bordi siano netti.

## Errori tipici

- **«Non vedo l'opzione Larghezza».** La colonna è a due binari: la larghezza è la distanza tra i binari. Spostali con **Modifica nodi**.
- **«Il satin si attorciglia a metà colonna».** Un binario va nel verso opposto: imposta a mano **Direzione dei binari**.
- **«Sul ricamo la colonna è più stretta del disegno».** Alza **Comp. pull**.
- **«Nelle colonne larghe i punti sono lenti».** Dai un valore a **Dividi sopra**, o usa il **Bisatin**.
- **«Nelle curve strette il satin si ammucchia».** Controlla **Punto corto**.
- **«Ho scelto Zig-zag e non è un satin».** L'oggetto è una linea sola: diventa una linea a zig-zag.
