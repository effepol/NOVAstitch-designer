# 12.4 Il formato .nsd

NOVAstitch Designer salva i progetti in file **`.nsd`** ([1.4](01-04-files.it.md)). Questa pagina spiega che cosa c'è dentro e perché è un formato aperto.

## Il sorgente del ricamo

Un file `.nsd` è il **sorgente** di un disegno: le forme, il tipo di punto e i parametri di ogni oggetto, l'ordine di cucitura, i fili, il telaio, il tessuto e i dati di produzione.

I punti non sono nel file: il programma li ricalcola dai parametri. Un file per la macchina (DST, PES…) contiene solo i punti ed è un risultato. Il `.nsd` è quello che si modifica.

## Aperto

- La specifica è pubblica, con licenza CC BY 4.0: chiunque può leggerla e scrivere un programma che apre e salva i `.nsd`.
- Uno schema pubblico (JSON Schema) dice esattamente quando un file è valido. Lo schema e il codice d'esempio hanno licenza MIT: si possono usare anche in programmi chiusi.
- Il formato non appartiene a un solo programma. NOVAstitch Designer ne è l'implementazione di riferimento; le decisioni le prende un gruppo aperto.

Specifica, schema ed esempi sono su [github.com/effepol/nsd-format](https://github.com/effepol/nsd-format).

## Leggibile

- È testo JSON (UTF-8), con i rientri: si apre con un editor di testo e si capisce.
- Le lunghezze sono in millimetri, gli angoli in gradi.
- I numeri hanno al massimo 6 decimali: `11.4`, non `11.399999999999999`.
- L'origine è l'angolo in alto a sinistra del telaio; la y cresce verso il basso, come in SVG.

## Cosa contiene

| Campo | Cosa dice |
|---|---|
| `objects` | Gli oggetti del disegno, **nell'ordine di cucitura**: il primo è il primo cucito |
| `threads` | I fili |
| `hoop` | Il telaio: nome, larghezza, altezza, forma. Un telaio rettangolare può avere gli angoli arrotondati, e anche questo si salva nel file |
| `fabric` | Il tipo di tessuto |
| `machine` | I valori della macchina che il motore usa: limiti dei punti, distanza del rasafilo, fermature, velocità, tagliafilo |
| `options` | Le opzioni del motore per tutto il disegno |
| `name`, `references` | Il titolo e le immagini di riferimento |
| `nova` | La versione del formato e il programma che ha scritto il file. In un disegno ottimizzato, anche il disegno di prima e il tessuto con cui è stato ottimizzato (`nova.optimizations`): servono a **De-ottimizza** e all'avviso **Tessuto cambiato** ([8.7](08-07-after-optimise.it.md)). Le guide tirate fuori dai righelli (`nova.guides`, [2.5](02-05-guides.it.md)): sono dati del programma, mai nel file di ricamo |

### Gli angoli del satin

Lo stile degli angoli di un satin ([5.4](05-04-corners.it.md)) è scritto in due posti:

- `stitch.cornerStyle` (`normal`, `mitred`, `capped`, `overlap`) è lo stile di tutti gli angoli vivi del satin;
- `corner` su un nodo dà a un angolo uno stile diverso, oppure `free` quando le linee dell'angolo sono state rese modificabili. Il nodo è quello più vicino al vertice interno dell'angolo: sul satin, oppure, in un gruppo **Dividi e dirigi**, sulla forma da cui il gruppo è fatto.

Il motore non legge questi campi: gli angoli si cuciono dalle loro linee. Servono al programma per sapere che stile mostrare e quali linee può rifare.

### Oggetti senza punto

Un oggetto con `stitch: {"type": "none"}` si vede e non si cuce. Così arrivano i tracciati di un SVG importato ([1.4](01-04-files.it.md#grafica-vettoriale-svg)) e le guide fatte con **Nessun punto (guida)**. Ogni oggetto, anche senza punto, ha il suo filo.

### File di preset

La specifica prevede anche file `.nsd` che contengono **preset** invece di un disegno: impostazioni con un nome, da salvare e condividere. Lo dice il campo `content`, che vale `"presets"`. I tipi della specifica sono punto (`stitch`), varietà (`variety`), parametri di Ottimizza (`optimizer`), telaio (`hoop`), tessuto (`fabric`) e tabella di filati (`threadChart`). Un file di preset ha `threads` e `objects` vuoti, così un programma più vecchio lo apre come un disegno vuoto.

Nel programma:

- **I preset di base.** Il programma ha i suoi telai (dell'elenco dei telai e delle macchine), le sue varietà e i suoi carving, e le sue tabelle di filati, scritti come preset `.nsd`. Non si cambiano: per farne una versione tua apri una copia.
- **I tuoi preset.** Il Frame Creator ([1.5](01-05-frame-creator.it.md)), la Varietà Creator ([4.11](04-11-variety-creator.it.md)) e il Filati Creator salvano telai, varietà e tabelle di filati come file di preset, nella cartella `preset` dei dati del programma (nella versione web, nella memoria del browser). Un file di preset avuto da un'altra persona si apre con **Apri un file…** nel passo **Apri** del creator.
- **Nel disegno.** Un disegno salvato porta con sé una copia dei tuoi preset che usa, nella versione che usa: così anche un altro computer li ha. I punti non dipendono dalle copie: i valori sono scritti nel disegno, e aprirlo non aggiunge niente ai tuoi preset.
- **Aperto dal menu File.** Se apri un file di preset con **File ▸ Apri…** o lo trascini sulla finestra, il programma non lo apre come disegno: chiede quali preset installare, nella finestra **Installa preset** ([1.4](01-04-files.it.md#un-file-di-preset)). Il disegno aperto non cambia.

### File di font

Un file `.nsd` può contenere anche un **font** per le scritte: il campo `content` vale `"font"`, e il font è nel campo `font`, con `threads` e `objects` vuoti. Il font ha un identificativo che non cambia mai (`id`), una revisione che cresce a ogni modifica (`rev`), il nome, l'altezza delle maiuscole e le lettere, con i percorsi già calcolati. Può avere anche la descrizione, le parole chiave, il font da cui le lettere sono state disegnate (`original`, mai i suoi contorni) e la scelta **Non ottimizzare** (`noOptimize`, [7.3](07-03-font-creator.it.md#tappa-1-imposta)). Il file dice chi l'ha fatto e con che licenza (`author`, `license`). Non contiene i contorni da cui le lettere sono state disegnate. Il Creatore di font lo esporta ([7.3](07-03-font-creator.it.md#condividere)); aprendolo, il programma lo installa nella cartella **FONT**. Una scritta in un disegno nomina il font con il suo identificativo.

## Modificabile da altri programmi

La specifica chiede questo: un programma che legge un `.nsd` e trova un campo che non conosce non si ferma: lo tiene così com'è e lo riscrive uguale quando salva. Un programma che aggiunge dati suoi li mette sotto un nome che comincia con un suo dominio rovesciato (per esempio `com.example.paillettes`): così non disturba gli altri. Questi dati stanno nel campo `ext`: quello del disegno (`nova.ext`), quello di ogni oggetto (`objects[].nova.ext`) e quello del font (`font.ext`).

## Versioni

Ogni file dice la versione del formato con cui è scritto. Un file scritto da una versione più recente si apre in sola lettura, perché riscriverlo potrebbe perdere dati: vedi [1.4](01-04-files.it.md).

## Errori tipici

- **Consegnare solo il DST.** Il DST contiene solo i punti: le forme e i parametri sono nel `.nsd`. Tieni sempre il `.nsd`.
- **Correggere a mano un `.nsd` e romperlo.** Se modifichi il testo, il file deve restare valido secondo lo schema. Lavora su una copia.
