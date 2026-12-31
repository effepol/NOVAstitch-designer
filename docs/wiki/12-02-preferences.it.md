# 12.2 Preferenze

La finestra **Preferenze** raccoglie le impostazioni del programma che valgono per tutti i disegni: l'aspetto, i passi dei tasti freccia, la macchina dei disegni nuovi, i download facoltativi e altro. Le impostazioni di un singolo disegno (tessuto, telaio, macchina) sono invece nella scheda **Disegno** ([1.3](01-03-new-design.it.md)).

## Aprire la finestra

- **Modifica ▸ Preferenze…**;
- `Ctrl+,`;
- **Aiuto ▸ Download facoltativi…** apre la finestra direttamente alla scheda **Download**.

La prima volta la finestra si apre sulla scheda **Aspetto**; poi, finché il programma resta aperto, riapre l'ultima scheda che hai scelto. Le schede sono a sinistra: **Aspetto**, **Modifica**, **Esportazione**, **Ottimizza**, **Fili**, **Download**, **File e dati**, **Tastiera**, **Assistito**.

Le scelte valgono subito, senza un pulsante di conferma, e il programma le ricorda agli avvii successivi.

## Aspetto

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Tema ▸ Interfaccia** | **Chiaro** o **Scuro**. È lo stesso di **Visualizza ▸ Tema** | **Chiaro** |
| **Colore di evidenziazione** | Il colore di selezioni, strumenti attivi, pulsanti e maniglie: **Rosso**, **Cremisi**, **Arancio**, **Verde acqua**, **Verde**, **Blu**, **Lampone**, **Grafite**, oppure **Personalizzato** («Un tuo colore»), che apre il selettore dei colori | **Rosso**, il colore di NOVAstitch Designer |

## Modifica

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Aggancio ▸ Guide intelligenti** | Aggancia agli altri oggetti e al telaio mentre sposti e scali. Con `Ctrl` premuto mentre trascini l'aggancio non c'è ([2.5](02-05-guides.it.md#aggancia-a)) | Acceso |
| **Aggancio ▸ Aggancia ai punti** | Con la **Penna** e **Modifica nodi**, i punti nuovi e spostati si agganciano ai punti esistenti; tieni premuto `Ctrl` per ignorarli | Acceso |
| **Tasti freccia ▸ Oggetti** | Di quanto le frecce spostano gli oggetti selezionati; il secondo campo è il passo con `Maiusc` | 0,5 mm; con `Maiusc` 5 mm |
| **Tasti freccia ▸ Punti** | Di quanto le frecce spostano i punti selezionati con **Modifica nodi**; il secondo campo è il passo con `Maiusc` | 0,1 mm; con `Maiusc` 1 mm |
| **Strumenti di disegno ▸ Ripristina le impostazioni di tutti gli strumenti** | Ogni strumento ricorda le sue impostazioni della barra contestuale: il pulsante le riporta tutte ai valori iniziali | — |

Gli stessi due interruttori dell'aggancio sono anche in **Visualizza ▸ Aggancia a** e nella barra del disegno, dopo la calamita, con il nome **Bordi e centri degli oggetti** (Guide intelligenti) e **Nodi** (Aggancia ai punti), insieme a guide, griglia e telaio ([2.5](02-05-guides.it.md#aggancia-a)).

Tra i due campi dei tasti freccia la finestra scrive «Shift» invece di «Maiusc».

## Esportazione

La sezione **Esportazione** dice con cosa parte la finestra **Esporta ricamo** ([11.1](11-01-export.it.md#il-formato-di-partenza)): «La finestra di esportazione parte con questo formato e ricorda ciò che scegli lì.»

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Formato** | Il formato con cui parte l'esportazione | **.PES** |
| **Versione PES** | **v1 · colori Brother** («La più compatibile») oppure **v6 · fili esatti** («Aggiunge l'elenco esatto dei fili») | **v1 · colori Brother** |

La sezione **Macchina per i nuovi disegni** sceglie la macchina e il telaio con cui nasce ogni disegno nuovo ([1.3](01-03-new-design.it.md#la-macchina-per-i-nuovi-disegni)):

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Nuovi disegni** | La macchina dei disegni nuovi, scelta da un elenco diviso per marca | **Telaio del disegno** (nessuna macchina: il disegno è controllato rispetto al suo telaio) |
| **Telaio** | Il telaio dei disegni nuovi. La riga c'è solo se la macchina scelta ha dei telai | **Predefinito (100 × 100 mm)** |

Sotto, una riga dice a quali modelli corrisponde la macchina scelta. Ogni disegno tiene la sua macchina e il suo telaio: la scelta qui vale solo per i disegni nuovi.

## Ottimizza

La scheda **Ottimizza**, subito dopo **Esportazione**, ha due sezioni:

- **Valori di base per i disegni nuovi**: i valori con cui parte **Ottimizza disegno** in ogni disegno nuovo. Ogni disegno tiene i suoi, che si cambiano nella scheda **Disegno**, sezione **Macchina**: qui si sceglie solo con quali parte un disegno nuovo ([8.8](08-08-optimise-settings.it.md#valore-di-base-e-valore-del-disegno)). **Ripristina i valori di NOVAstitch** rimette quelli del programma; i disegni aperti e salvati non cambiano.
- **Ottimizza disegno**: l'interruttore **Suono a fine ottimizzazione**, il suono del logo quando **Ottimizza disegno** ha migliorato il disegno. Se non trova miglioramenti, nessun suono.

## Fili

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Abbinamento ▸ Adatta i fili** | Il modo in cui il programma sceglie i rocchetti quando adatta il disegno: **Fedele**, **Mantieni la tinta**, **Vivace**, **Distinti**, **Pochi rocchetti**. Sotto l'elenco c'è la spiegazione della scelta ([9.2](09-02-match-threads.it.md#le-opzioni-di-abbinamento)) | **Fedele** |
| **I miei fili ▸ Rocchetti** | Quanti rocchetti hai nella raccolta **I miei fili**. Il pulsante **Colori dei fili…** apre la finestra dei fili ([9.2](09-02-match-threads.it.md#i-miei-fili)) | — |

Se hai cambiato a mano le opzioni di abbinamento nella finestra **Colori dei fili**, l'elenco mostra **Personalizzato**.

## Download

Qui si scaricano le cartelle colori che il programma non può includere per via della licenza ([9.1](09-01-colours.it.md#le-cartelle-colori)). I font da ricamo non si scaricano: quelli inclusi sono già nel programma ([7.5](07-05-included-fonts.it.md)).

Oggi c'è un pacchetto, **Cartelle colori Embroidery Nerds**. Mostra la licenza, quanti elementi contiene, da dove arriva e se è **Installato** o **Non installato**. Il pulsante **Accetta e scarica** lo scarica dopo che hai letto la licenza; **Togli** lo toglie dal computer. Se c'è una versione nuova compare «Aggiornamento disponibile». Per scaricare serve la connessione a internet.

In fondo, **Incluso in NOVAstitch Designer** elenca ciò che è già nel programma: i caratteri da ricamo (con il loro numero), i 3 font vettoriali e le cartelle colori, con le loro licenze.

## File e dati

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Salvataggio automatico** | Tiene il disegno nella memoria del programma mentre lavori e lo riapre all'avvio successivo. Non sostituisce **File ▸ Salva** ([1.1](01-01-installation.it.md#il-salvataggio-automatico)) | Acceso |
| **Cancella il disegno salvato automaticamente** | Toglie la copia automatica; dopo il clic il pulsante dice «Salvataggio automatico cancellato» | — |
| **Ripristina ▸ Ripristina le preferenze** | Riporta ai valori iniziali il tema (chiaro), le **Guide intelligenti** (accese), il colore di evidenziazione, i suggerimenti delle scorciatoie, l'aggancio ai punti, i passi dei tasti freccia e il salvataggio automatico. Disegni, fili e **I miei fili** restano | — |

## Tastiera

| Opzione | Cosa fa | All'inizio |
|---|---|---|
| **Scorciatoie ▸ Suggerimenti delle scorciatoie** | La barra di stato in basso mostra i tasti e i clic dello strumento attivo ([1.2](01-02-workspace.it.md#11-la-barra-di-stato)). È lo stesso di **Visualizza ▸ Suggerimenti delle scorciatoie** | Acceso |

Sotto ci sono due pulsanti: **Tutte le scorciatoie da tastiera…** apre l'elenco dei tasti ([12.1](12-01-shortcuts.it.md)), **Cerca comandi…** apre la ricerca dei comandi ([1.2](01-02-workspace.it.md#cerca-comandi)). I tasti non si possono cambiare.

## Assistito

La scheda **Assistito** accende l'assistente (**Consenti il collegamento**, spento all'inizio), mostra la cartella **ASSISTENTE**, copia la configurazione per Claude for desktop e la riga per Claude Code, e sceglie il modello della chat nel programma, con la chiave API. Tutto in [13.1](13-01-assisted.it.md).

## Dove sono le altre impostazioni

- La lingua: **Modifica ▸ Lingua: italiano** / **Lingua: inglese** ([1.1](01-01-installation.it.md#la-lingua)).
- La griglia, i salti, il sottopunto e i colori dei punti: il menu **Visualizza** ([2.2](02-02-grids.it.md), [2.3](02-03-viewing.it.md)).
- Il tessuto, il telaio e la macchina del disegno aperto: la scheda **Disegno** ([1.3](01-03-new-design.it.md)).
