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

**Stato / Status.** **Version / Versione 0.6** · Windows and Linux / Windows e Linux · macOS from 1.0 / macOS dalla 1.0 · Download / Scarica: [Releases](../../releases) · Manual / Manuale: [Wiki](https://github.com/effepol/novastitch-designer/wiki)

**What to expect in the near future:**
- **1.0 release** (last week of December / first half of January 2027): **Studio** complete, **Font Generator** (with extra fonts; compatible with Ink/Stitch embroidery fonts), **DST to .nsd engine** and integration (**you will be able to edit your DST files**); Windows, Linux and macOS.
- **1.5 release**: **Smart mode** (easier for the novice) and guided lessons.

**Cosa aspettarsi nel prossimo futuro:**
- **Versione 1.0** (ultima settimana di dicembre / prima metà di gennaio 2027): **Studio** completa, **generatore di font** (con font in più; compatibili con i font da ricamo di Ink/Stitch), **motore da DST a .nsd** e integrazione (**potrete modificare i vostri file DST**); Windows, Linux e macOS.
- **Versione 1.5**: **modalità Assistito** (più facile per chi comincia) e lezioni guidate.

<p align="center">
  <img src="docs/readme/readme-01-branching.gif" alt="Split and direct: a k sewn as one group, from the top of the stem to the foot of the leg / Dividi e dirigi: una k cucita come un solo gruppo, dalla cima dell'asta al piede della gamba" width="720">
</p>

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
| **Pen and Curvature** (`P`, `U`) | Draw paths point by point: corners and curves where you want them, or smooth curves through the points you click.<br><img src="docs/readme/readme-02-penna.en.png" alt="Pen" width="420"> |
| **Satin column** (`S`) | Draw a satin column along a centre line, changing the width point by point with the mouse wheel.<br><img src="docs/readme/readme-03-satin.en.png" alt="Satin column" width="420"> |
| **Two-rail satin** (`W`) | Click left rail, right rail, left… with corner or curved nodes; the rails need not be parallel.<br><img src="docs/readme/readme-04-due-binari.en.png" alt="Two-rail satin" width="420"> |
| **Split and direct** (`K`) | On a filled shape (a letter, a logo) draw the cuts and the stitch directions: the shape becomes satin columns, each with its own angle.<br><img src="docs/readme/readme-05-dividi.en.png" alt="Split and direct on a k" width="420"> |
| **Satin corners** | One click turns every sharp corner of a satin into a **mitred**, **capped** or **overlapping** corner.<br><img src="docs/readme/readme-06-angoli.en.png" alt="Mitred satin corners" width="420"> |
| **Stitch direction** (`D`) | Guide lines that turn the stitches of a satin where you need it.<br><img src="docs/readme/readme-07-direzione.en.png" alt="Stitch direction guides" width="420"> |
| **Gradient** (`G`) | Colour and density gradients, with a density map to check them.<br><img src="docs/readme/readme-08-sfumatura.en.png" alt="Colour gradient" width="420"> |
| **Shape builder** (`B`) | Join, subtract and split overlapping shapes by clicking their regions. |
| **Lettering** (`T`) | Embroidery fonts and TTF/OTF fonts, on a straight line, on an arc or on a path; batch lettering for lists of names.<br><img src="docs/readme/readme-09-scritte.en.png" alt="Lettering on an arc" width="420"> |
| **Manual stitch** (`N`) | Place every needle penetration by hand. |
| **Digitize a picture** | Turns a logo or a drawing into fills, satin columns and lines, ready to touch up.<br><img src="docs/readme/readme-10-digitalizza.en.png" alt="Digitize a picture" width="420"> |

**Start and end points under control.** Every object has its start (**S**) and end (**E**): choose them and drag them on the canvas. The **Sequence** list shows the sewing order, the colours, the ties, trims and stops; drag a row to change the order. The **connections** between objects are drawn on the canvas, colour-coded (red trim, blue jump, green sewn through), and change with one click.

<p align="center"><img src="docs/readme/readme-11-sequenza.en.png" alt="Start and end points, Sequence" width="880"></p>

**Branching.** **Split and direct** and the satin corners turn a shape into a single group with one start and one end: the columns are sewn one after the other without cutting the thread, and the running connections between them are hidden under the columns.

<p align="center"><img src="docs/readme/readme-12-k.en.png" alt="The finished k, stitch view" width="640"></p>

**Font Creator.** Make your own embroidery font, letter by letter, with the same tools you digitize with. **Tools ▸ Font Creator…** opens a working mode of its own, with a red bar and five steps: **1 Set up** (name, licence, height and guides), **2 Outlines** (optional: SVG, TTF/OTF or embroidery files to trace; they are a reference and are never sewn), **3 Letters** (the character case above the canvas, and below it a test line redrawn as you digitize; the master letters A H M G o a p first, then «Apply to all»), **4 Spacing and test** (margins, pairs, a test sheet to sew), **5 Check and save**. Once saved, the font appears at once in **Lettering**, among the embroidery fonts, without restarting the program; its files are those of Ink/Stitch fonts. One click makes the **right-to-left version**: every letter starts on the side the thread comes from, and is sewn without jumps or trims. **Exit** brings your design back as you left it. Manual: [7.3 The Font Creator](https://github.com/effepol/novastitch-designer/wiki/07-03-font-creator.en).

<p align="center"><img src="docs/readme/readme-16-font-creator.en.png" alt="Font Creator: the red bar, the character case, a letter open, the test line" width="880"></p>

**A wide variety of stitches, useful and decorative.**
- Lines: run, triple, heavy, stem, motifs (wave, scallop, loops, diamonds…), ripple, zig-zag, S-stitch, blanket.
- Satin with pull compensation, underlays, long-stitch splitting, **Bisatin** for wide columns.
- Fills: tatami and carved, contour, spiral, sunburst, circular, curved, guided, flow, maze, stipple, meander.
- **Stitch varieties** for tatami and satin (brickwork, zig-zag, rotating… and your own), shading and gradients, cross stitch and tartan.
- **Special effects**: satin over **3D foam** with automatic caps, **layered 3D**, **appliqué** with placement, tack-down and cover, free-edge appliqué.

<p align="center"><img src="docs/readme/readme-13-effetti.en.png" alt="Appliqué and 3D foam" width="640"></p>

**Precision.** Cross-hair cursor to a tenth of a millimetre, grids and target grid, **true 1:1 zoom** after a ruler calibration, **needle path** with every penetration, and a **stitch-out simulation**.

### Professional fabric presets

Thirteen presets (cotton, knit, piqué, fleece, towel, denim, leather, cap…) with values from the technical literature of embroidery: pull compensation, **overlap between objects** against gaps, contour, zig-zag and cross-hatched underlays, double contour on knits. Every preset has a **sheet for the embroiderer** (stabilizer, topping, needle), and **warnings** flag what would sew badly: stitches too dense, satins too wide, wrong order on stretch fabrics. Every value can be changed by hand, and the preset then leaves it alone. A **calibration** swatch adapts the values to your own fabric.

<p align="center"><img src="docs/readme/readme-14-tessuto.en.png" alt="Knit fabric preset" width="420"></p>

### Easy to use

- Interface **in Italian and English**.
- The right values come from the fabric you choose: start embroidering without knowing every parameter.
- A complete **manual**, in Italian and English, in the [Wiki](https://github.com/effepol/novastitch-designer/wiki) and as a PDF.

### For production

- **PDF worksheet** for the operator: preview to scale, colour table, top and bobbin **thread length**, needle, stabilizer, notes for caps, appliqué, foam and metallic thread.

<p align="center"><img src="docs/readme/readme-15-scheda.en.png" alt="PDF worksheet" width="420"></p>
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
| **Penna e Curvatura** (`P`, `U`) | Disegnano tracciati punto per punto: angoli e curve dove li vuoi, oppure curve morbide che passano per i punti che clicchi.<br><img src="docs/readme/readme-02-penna.it.png" alt="Penna" width="420"> |
| **Colonna satin** (`S`) | Disegna una colonna satin lungo una linea centrale; la larghezza cambia punto per punto con la rotella.<br><img src="docs/readme/readme-03-satin.it.png" alt="Colonna satin" width="420"> |
| **Satin a due binari** (`W`) | Clic sul binario sinistro, sul destro, sul sinistro… con nodi d'angolo o curvi; i binari non devono essere paralleli.<br><img src="docs/readme/readme-04-due-binari.it.png" alt="Satin a due binari" width="420"> |
| **Dividi e dirigi** (`K`) | Su una forma piena (una lettera, un logo) tracci i tagli e le direzioni dei punti: la forma diventa colonne satin, ognuna con il suo angolo.<br><img src="docs/readme/readme-05-dividi.it.png" alt="Dividi e dirigi su una k" width="420"> |
| **Angoli del satin** | Con un clic tutti gli angoli vivi di un satin diventano **mitrali**, **a cappuccio** o **sovrapposti**.<br><img src="docs/readme/readme-06-angoli.it.png" alt="Angoli mitrali del satin" width="420"> |
| **Direzione dei punti** (`D`) | Linee guida che girano i punti di un satin dove serve.<br><img src="docs/readme/readme-07-direzione.it.png" alt="Guide della direzione dei punti" width="420"> |
| **Sfumatura** (`G`) | Sfumature di colore e di densità, con la mappa della densità per controllarle.<br><img src="docs/readme/readme-08-sfumatura.it.png" alt="Sfumatura di colore" width="420"> |
| **Generatore di forme** (`B`) | Unisce, sottrae e divide forme sovrapposte cliccando le loro zone. |
| **Scritte** (`T`) | Caratteri da ricamo e font TTF/OTF, dritti, ad arco o su un tracciato; scritte in serie per gli elenchi di nomi.<br><img src="docs/readme/readme-09-scritte.it.png" alt="Scritta ad arco" width="420"> |
| **Punto manuale** (`N`) | Ogni penetrazione dell'ago messa a mano. |
| **Digitalizza un'immagine** | Trasforma un logo o un disegno in riempimenti, colonne satin e linee, pronti da ritoccare.<br><img src="docs/readme/readme-10-digitalizza.it.png" alt="Digitalizza un'immagine" width="420"> |

**Partenze e arrivi sotto controllo.** Ogni oggetto ha la sua partenza (**S**) e il suo arrivo (**E**): si scelgono e si trascinano sulla tela. La lista **Sequenza** mostra l'ordine di cucitura, i colori, le fermature, i rasafili e gli stop; si trascina una riga per cambiare l'ordine. I **collegamenti** tra un oggetto e l'altro sono disegnati sulla tela, colorati (rosso rasafilo, blu salto, verde cucito) e si cambiano con un clic.

<p align="center"><img src="docs/readme/readme-11-sequenza.it.png" alt="Partenze e arrivi, Sequenza" width="880"></p>

**Branching.** **Dividi e dirigi** e gli angoli del satin fanno di una forma un solo gruppo, con una partenza e un arrivo: le colonne si cuciono una dopo l'altra senza tagliare il filo, e i collegamenti in punto dritto tra una e l'altra restano nascosti sotto le colonne.

<p align="center"><img src="docs/readme/readme-12-k.it.png" alt="La k finita, vista punti" width="640"></p>

**Creatore di font.** Fai il tuo font da ricamo, lettera per lettera, con gli stessi strumenti con cui digitalizzi. **Strumenti ▸ Creatore di font…** apre un modo di lavoro a parte, con una barra rossa e cinque tappe: **1 Imposta** (nome, licenza, altezza e guide), **2 Contorni** (facoltativa: SVG, TTF/OTF o file di ricamo da ricalcare; sono un riferimento e non si cuciono mai), **3 Lettere** (la cassa dei caratteri sopra la tela e, sotto, una riga di prova che si ridisegna mentre digitalizzi; prima le lettere maestre A H M G o a p, poi «Applica a tutte»), **4 Spazio e prova** (margini, coppie, un foglio di prova da cucire), **5 Controlla e salva**. Appena salvato, il font compare subito nelle **Scritte**, tra i caratteri da ricamo, senza riavviare il programma; i suoi file sono quelli dei font di Ink/Stitch. Con un clic si crea la **versione destra→sinistra**: ogni lettera parte dal lato da cui arriva il filo, ed è cucita senza salti né rasafili. **Esci** riporta il tuo disegno com'era. Manuale: [7.3 Il Creatore di font](https://github.com/effepol/novastitch-designer/wiki/07-03-font-creator.it).

<p align="center"><img src="docs/readme/readme-16-font-creator.it.png" alt="Creatore di font: la barra rossa, la cassa dei caratteri, una lettera aperta, la riga di prova" width="880"></p>

**Tanti punti, utili e decorativi.**
- Linee: punto dritto, triplo, marcato, elastico, motivi (onda, smerlo, anelli, rombi…), ripple, zig-zag, punto S, festone.
- Satin con compensazione della trazione, sottopunti, divisione dei punti lunghi, **Bisatin** per le colonne larghe.
- Riempimenti: tatami e carving, contorno, spirale, raggiera, circolare, curvo, guidato, flusso, labirinto, stipple, meander.
- **Varietà di punto** per tatami e satin (a mattoni, a zig-zag, rotante… e le tue), sfumature, punto croce e tartan.
- **Effetti speciali**: satin su **schiuma 3D** con cappucci automatici, **3D a strati**, **applicazione** con posizionamento, fissaggio e copertura, applicazione a bordo libero.

<p align="center"><img src="docs/readme/readme-13-effetti.it.png" alt="Applicazione e schiuma 3D" width="640"></p>

**Precisione.** Croce del cursore al decimo di millimetro, griglie e griglia bersaglio, **zoom 1:1 reale** dopo una calibrazione con il righello, **percorso dell'ago** con ogni penetrazione, e la **simulazione della cucitura**.

### Preset professionali per tessuto

Tredici preset (cotone, maglia, piqué, pile, spugna, denim, pelle, cappellino…) con valori presi dalla letteratura tecnica del ricamo: compensazione della trazione, **sovrapposizione tra oggetti** contro le fessure, sottopunti di contorno, a zig-zag e incrociati, doppio contorno sulla maglia. Ogni preset ha una **scheda per chi ricama** (stabilizzatore, topping, ago) e gli **avvisi** segnalano ciò che cucirebbe male: punti troppo fitti, satin troppo larghi, ordine sbagliato sui tessuti elastici. Ogni valore si può ritoccare a mano: il preset non lo sovrascrive più. Un campione di **calibrazione** adatta i valori al tuo tessuto.

<p align="center"><img src="docs/readme/readme-14-tessuto.it.png" alt="Preset per la maglia" width="420"></p>

### Facile da usare

- Interfaccia **in italiano e in inglese**.
- I valori giusti arrivano dal tessuto scelto: si comincia a ricamare senza conoscere ogni parametro.
- Un **manuale** completo, in italiano e in inglese, nella [Wiki](https://github.com/effepol/novastitch-designer/wiki) e in PDF.

### Per la produzione

- **Scheda di lavoro PDF** per l'operatore: anteprima in scala, tabella colori, **metri di filo** superiore e spolina, ago, stabilizzatore, avvisi per cappellino, applicazione, schiuma e filo metallico.

<p align="center"><img src="docs/readme/readme-15-scheda.it.png" alt="Scheda di lavoro PDF" width="420"></p>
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
