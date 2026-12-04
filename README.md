# NOVAstitch Designer

<p align="center">
  <img src="assets/icon/ns-1024.png" alt="NOVAstitch Designer" width="128">
</p>

<p align="center">
  <b>Embroidery digitizing, with the rules of the trade built in.</b><br>
  Open source (GPL-3.0) · Italian and English · Windows and Linux<br><br>
  <b>Digitalizzazione del ricamo, con le regole del mestiere.</b><br>
  Open source (GPL-3.0) · italiano e inglese · Windows e Linux
</p>

**Version / Versione 0.3** · Windows and Linux / Windows e Linux · macOS from 1.0 / macOS dalla 1.0 · Download / Scarica: [Releases](../../releases) · Manual / Manuale: [Wiki](https://github.com/effepol/novastitch-designer/wiki)

**What to expect in the near future:**
- **1.0 release** (last week of December / first half of January 2027): **Studio** complete, **Font Generator** (with extra fonts; compatible with Ink/Stitch embroidery fonts), **DST to .nsd engine** and integration (**you will be able to edit your DST files**), wiki and PDF manual; Windows, Linux and macOS.
- **1.5 release**: **Smart mode** (easier for the novice) and guided lessons.

**Cosa aspettarsi nel prossimo futuro:**
- **Versione 1.0** (ultima settimana di dicembre / prima metà di gennaio 2027): **Studio** completa, **generatore di font** (con font in più; compatibili con i font da ricamo di Ink/Stitch), **motore da DST a .nsd** e integrazione (**potrete modificare i vostri file DST**), wiki e manuale PDF; Windows, Linux e macOS.
- **Versione 1.5**: **modalità Assistito** (più facile per chi comincia) e lezioni guidate.

**[IMMAGINE 1 — GIF animata: la «k» di prova fatta con Dividi e dirigi; la cucitura avanza in ordine, da una partenza a un arrivo, senza salti. Si fa dopo la correzione del modulo m.]**

---

## English

NOVAstitch Designer is software for **digitizing embroidery from vector artwork**: draw shapes and lines, choose how to stitch them, and the program computes the stitches and exports them for the machine.

Like many new projects appearing right now, NOVAstitch Designer was made possible by AI coding assistance. What sets it apart is simple: most of those projects are written by programmers who are building a digitizing program; NOVAstitch Designer is the opposite. It is being built by a digitizer who is writing a program.

The aim is to combine the best of the 2 approaches, version 1.0 minimum acceptable product will be:
- complete and powerful enough for a professional digitizer to do real work.
- clear enough for a student (at the moment human only, easy for clankers will probably not come until 2.0) to learn proper digitizing technique on.

Version 1.5 (Smart mode and guided lessons) will also make it:
- easy enough for a hobbyist to turn their own ideas into stitchable embroidery.

That is the immediate goal, longer term goals are more ambitious.

NOVAstitch Designer plans to be one practical step towards a more open future: fewer 30-year-old proprietary formats, more future-proof files and workflows for the automation that will come. More about that in this repository: [nsd-format](https://github.com/effepol/nsd-format).

In the meantime, here is what NOVAstitch Designer is today:

### Professional tools

**Powerful, advanced tools**, each with its own page in the [manual](https://github.com/effepol/novastitch-designer/wiki):

| Tool | What it does |
|---|---|
| **Pen and Curvature** (`P`, `U`) | Draw paths point by point: corners and curves where you want them, or smooth curves through the points you click. **[IMMAGINE 2]** |
| **Satin column** (`S`) | Draw a satin column along a centre line, changing the width point by point with the mouse wheel. **[IMMAGINE 3]** |
| **Two-rail satin** (`W`) | Click left rail, right rail, left… with corner or curved nodes; the rails need not be parallel. **[IMMAGINE 4]** |
| **Split and direct** (`K`) | On a filled shape (a letter, a logo) draw the cuts and the stitch directions: the shape becomes satin columns, each with its own angle. **[IMMAGINE 5]** |
| **Satin corners** | One click turns every sharp corner of a satin into a **mitred**, **capped** or **overlapping** corner. **[IMMAGINE 6]** |
| **Stitch direction** (`D`) | Guide lines that turn the stitches of a satin where you need it. **[IMMAGINE 7]** |
| **Gradient** (`G`) | Colour and density gradients, with a density map to check them. **[IMMAGINE 8]** |
| **Shape builder** (`B`) | Join, subtract and split overlapping shapes by clicking their regions. |
| **Lettering** (`T`) | Embroidery fonts and TTF/OTF fonts, on a straight line, on an arc or on a path; batch lettering for lists of names. **[IMMAGINE 9]** |
| **Manual stitch** (`N`) | Place every needle penetration by hand. |
| **Digitize a picture** | Turns a logo or a drawing into fills, satin columns and lines, ready to touch up. **[IMMAGINE 10]** |

**Start and end points under control.** Every object has its start (**S**) and end (**E**): choose them and drag them on the canvas. The **Sequence** list shows the sewing order, the colours, the ties, trims and stops; drag a row to change the order. The **connections** between objects are drawn on the canvas, colour-coded (red trim, blue jump, green sewn through), and change with one click. **[IMMAGINE 11]**

**Branching.** **Split and direct** and the satin corners turn a shape into a single group with one start and one end: the columns are sewn one after the other without cutting the thread, and the running connections between them are hidden under the columns. **[IMMAGINE 12 — la «k» finita, vista punti]**

**A wide variety of stitches, useful and decorative.**
- Lines: run, triple, heavy, stem, motifs (wave, scallop, loops, diamonds…), ripple, zig-zag, S-stitch, blanket.
- Satin with pull compensation, underlays, long-stitch splitting, **Bisatin** for wide columns.
- Fills: tatami and carved, contour, spiral, sunburst, circular, curved, guided, flow, maze, stipple, meander.
- **Stitch varieties** for tatami and satin (brickwork, zig-zag, rotating… and your own), shading and gradients, cross stitch and tartan.
- **Special effects**: satin over **3D foam** with automatic caps, **layered 3D**, **appliqué** with placement, tack-down and cover, free-edge appliqué. **[IMMAGINE 13]**

**Precision.** Cross-hair cursor to a tenth of a millimetre, grids and target grid, **true 1:1 zoom** after a ruler calibration, **needle path** with every penetration, and a **stitch-out simulation**.

### Professional fabric presets

Thirteen presets (cotton, knit, piqué, fleece, towel, denim, leather, cap…) with values from the technical literature of embroidery: pull compensation, **overlap between objects** against gaps, contour, zig-zag and cross-hatched underlays, double contour on knits. Every preset has a **sheet for the embroiderer** (stabilizer, topping, needle), and **warnings** flag what would sew badly: stitches too dense, satins too wide, wrong order on stretch fabrics. Every value can be changed by hand, and the preset then leaves it alone. A **calibration** swatch adapts the values to your own fabric. **[IMMAGINE 14]**

### Easy to use

- Interface **in Italian and English**.
- The right values come from the fabric you choose: start embroidering without knowing every parameter.
- A complete **manual**, in Italian and English, in the [Wiki](https://github.com/effepol/novastitch-designer/wiki) and as a PDF.

### For production

- **PDF worksheet** for the operator: preview to scale, colour table, top and bobbin **thread length**, needle, stabilizer, notes for caps, appliqué, foam and metallic thread. **[IMMAGINE 15]**
- **Your threads**: thread charts, your own thread inventory, and one click to fit the design's colours to the spools you have.
- Export to the common machine formats (DST, PES, JEF, EXP, VP3 and more); machine hoops and your own hoops, cap frames included.
- **Patch grids**: rows and columns of copies, sewn by colour or by copy.

### Open `.nsd` format

Projects are saved as `.nsd`: readable JSON text with a public schema, meant as an **open standard** for editable embroidery designs.

---

## Italiano

NOVAstitch Designer è un programma per **digitalizzare ricami a partire da disegni vettoriali**: si disegnano forme e linee, si sceglie come cucirle, il programma calcola i punti ed esporta per la macchina.

Come molti progetti nuovi che stanno nascendo in questo periodo, NOVAstitch Designer è stato reso possibile dall'aiuto dell'intelligenza artificiale nella programmazione. Ciò che lo distingue è semplice: la maggior parte di quei progetti è scritta da programmatori che costruiscono un programma di digitalizzazione; NOVAstitch Designer è l'opposto. Lo sta costruendo un digitalizzatore che scrive un programma.

L'obiettivo è unire il meglio dei due approcci; il prodotto minimo accettabile della versione 1.0 sarà:
- completo e abbastanza potente perché un digitalizzatore professionista ci faccia lavoro vero;
- abbastanza chiaro perché uno studente (per ora solo umano: la versione facile per le macchine pensanti probabilmente non arriverà prima della 2.0) ci impari la tecnica corretta di digitalizzazione;

La versione 1.5 (modalità Assistito e lezioni guidate) lo renderà anche:
- abbastanza facile perché un hobbista trasformi le proprie idee in ricami che si possono cucire.

Questo è l'obiettivo immediato; quelli a lungo termine sono più ambiziosi.

NOVAstitch Designer vuole essere un passo concreto verso un futuro più aperto: meno formati proprietari vecchi di 30 anni, più file e flussi di lavoro pronti per il futuro e per l'automazione che arriverà. Più dettagli in questo repository: [nsd-format](https://github.com/effepol/nsd-format).

Intanto, ecco cos'è oggi NOVAstitch Designer:

### Strumenti da professionista

**Strumenti potenti e avanzati**, ognuno con la sua pagina nel [manuale](https://github.com/effepol/novastitch-designer/wiki):

| Strumento | Cosa fa |
|---|---|
| **Penna e Curvatura** (`P`, `U`) | Disegnano tracciati punto per punto: angoli e curve dove li vuoi, oppure curve morbide che passano per i punti che clicchi. **[IMMAGINE 2]** |
| **Colonna satin** (`S`) | Disegna una colonna satin lungo una linea centrale; la larghezza cambia punto per punto con la rotella. **[IMMAGINE 3]** |
| **Satin a due binari** (`W`) | Clic sul binario sinistro, sul destro, sul sinistro… con nodi d'angolo o curvi; i binari non devono essere paralleli. **[IMMAGINE 4]** |
| **Dividi e dirigi** (`K`) | Su una forma piena (una lettera, un logo) tracci i tagli e le direzioni dei punti: la forma diventa colonne satin, ognuna con il suo angolo. **[IMMAGINE 5]** |
| **Angoli del satin** | Con un clic tutti gli angoli vivi di un satin diventano **mitrali**, **a cappuccio** o **sovrapposti**. **[IMMAGINE 6]** |
| **Direzione dei punti** (`D`) | Linee guida che girano i punti di un satin dove serve. **[IMMAGINE 7]** |
| **Sfumatura** (`G`) | Sfumature di colore e di densità, con la mappa della densità per controllarle. **[IMMAGINE 8]** |
| **Generatore di forme** (`B`) | Unisce, sottrae e divide forme sovrapposte cliccando le loro zone. |
| **Scritte** (`T`) | Caratteri da ricamo e font TTF/OTF, dritti, ad arco o su un tracciato; scritte in serie per gli elenchi di nomi. **[IMMAGINE 9]** |
| **Punto manuale** (`N`) | Ogni penetrazione dell'ago messa a mano. |
| **Digitalizza un'immagine** | Trasforma un logo o un disegno in riempimenti, colonne satin e linee, pronti da ritoccare. **[IMMAGINE 10]** |

**Partenze e arrivi sotto controllo.** Ogni oggetto ha la sua partenza (**S**) e il suo arrivo (**E**): si scelgono e si trascinano sulla tela. La lista **Sequenza** mostra l'ordine di cucitura, i colori, le fermature, i rasafili e gli stop; si trascina una riga per cambiare l'ordine. I **collegamenti** tra un oggetto e l'altro sono disegnati sulla tela, colorati (rosso rasafilo, blu salto, verde cucito) e si cambiano con un clic. **[IMMAGINE 11]**

**Branching.** **Dividi e dirigi** e gli angoli del satin fanno di una forma un solo gruppo, con una partenza e un arrivo: le colonne si cuciono una dopo l'altra senza tagliare il filo, e i collegamenti in punto dritto tra una e l'altra restano nascosti sotto le colonne. **[IMMAGINE 12 — la «k» finita, vista punti]**

**Tanti punti, utili e decorativi.**
- Linee: punto dritto, triplo, marcato, elastico, motivi (onda, smerlo, anelli, rombi…), ripple, zig-zag, punto S, festone.
- Satin con compensazione della trazione, sottopunti, divisione dei punti lunghi, **Bisatin** per le colonne larghe.
- Riempimenti: tatami e carving, contorno, spirale, raggiera, circolare, curvo, guidato, flusso, labirinto, stipple, meander.
- **Varietà di punto** per tatami e satin (a mattoni, a zig-zag, rotante… e le tue), sfumature, punto croce e tartan.
- **Effetti speciali**: satin su **schiuma 3D** con cappucci automatici, **3D a strati**, **applicazione** con posizionamento, fissaggio e copertura, applicazione a bordo libero. **[IMMAGINE 13]**

**Precisione.** Croce del cursore al decimo di millimetro, griglie e griglia bersaglio, **zoom 1:1 reale** dopo una calibrazione con il righello, **percorso dell'ago** con ogni penetrazione, e la **simulazione della cucitura**.

### Preset professionali per tessuto

Tredici preset (cotone, maglia, piqué, pile, spugna, denim, pelle, cappellino…) con valori presi dalla letteratura tecnica del ricamo: compensazione della trazione, **sovrapposizione tra oggetti** contro le fessure, sottopunti di contorno, a zig-zag e incrociati, doppio contorno sulla maglia. Ogni preset ha una **scheda per chi ricama** (stabilizzatore, topping, ago) e gli **avvisi** segnalano ciò che cucirebbe male: punti troppo fitti, satin troppo larghi, ordine sbagliato sui tessuti elastici. Ogni valore si può ritoccare a mano: il preset non lo sovrascrive più. Un campione di **calibrazione** adatta i valori al tuo tessuto. **[IMMAGINE 14]**

### Facile da usare

- Interfaccia **in italiano e in inglese**.
- I valori giusti arrivano dal tessuto scelto: si comincia a ricamare senza conoscere ogni parametro.
- Un **manuale** completo, in italiano e in inglese, nella [Wiki](https://github.com/effepol/novastitch-designer/wiki) e in PDF.

### Per la produzione

- **Scheda di lavoro PDF** per l'operatore: anteprima in scala, tabella colori, **metri di filo** superiore e spolina, ago, stabilizzatore, avvisi per cappellino, applicazione, schiuma e filo metallico. **[IMMAGINE 15]**
- **I tuoi fili**: cartelle colori, il tuo magazzino di rocchetti, e un clic per adattare i colori del disegno ai fili che hai.
- Esportazione nei formati macchina più diffusi (DST, PES, JEF, EXP, VP3 e altri); telai delle macchine e telai personali, compresi quelli da cappello.
- **Toppe in griglia**: righe e colonne di copie, cucite per colore o per copia.

### Formato aperto `.nsd`

I progetti si salvano in `.nsd`: testo JSON leggibile, con schema pubblico, pensato come **standard aperto** per i disegni da ricamo modificabili.

---

## Credits

NOVAstitch Designer is a modified version of benkl's [Filum](https://github.com/benkl/filum) and of the algorithms of [Ink/Stitch](https://inkstitch.org), the embroidery extension for [Inkscape](https://inkscape.org). **Thanks to all their authors.**

## Crediti

NOVAstitch Designer è una versione modificata di [Filum](https://github.com/benkl/filum) di Benjamin Kleinert e degli algoritmi di [Ink/Stitch](https://inkstitch.org), l'estensione per il ricamo di [Inkscape](https://inkscape.org). **Grazie a tutti i loro autori.**

## License

GPL-3.0. See `LICENSE`. Based on Filum: see `NOTICE`.

## Licenza

GPL-3.0. Vedi `LICENSE`. Basato su Filum: vedi `NOTICE`.

Copyright (c) 2026 Poletti Centro Cucito.
