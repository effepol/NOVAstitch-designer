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

**New in 0.6:**
- **Font Creator**: make your own embroidery font, letter by letter, and use it in Ink/Stitch too ([more below](#font-creator); manual: [7.3](https://github.com/effepol/novastitch-designer/wiki/07-03-font-creator.en)).
- **Carving in Variety**: the patterns carved into a tatami fill (diamonds, waves, chevrons, bricks, circles) are chosen in the **Variety** panel, with a preview and the size in mm, as an alternative to the stitch varieties ([more below](#carving); manual: [4.7](https://github.com/effepol/novastitch-designer/wiki/04-07-varieties.en#carving)).
- **Split and direct renewed**: green cuts and red directions, direction lines that stop on the cuts and follow them, fewer red pieces, and the new **Directions** tool (`D`) for the direction lines alone.

**Novità della 0.6:**
- **Creatore di font**: crea il tuo font da ricamo, lettera per lettera, e usalo anche in Ink/Stitch ([più sotto](#creatore-di-font); manuale: [7.3](https://github.com/effepol/novastitch-designer/wiki/07-03-font-creator.it)).
- **Carving nelle Varietà**: i motivi in rilievo del tatami (rombi, onde, spina di pesce, mattoni, cerchi) si scelgono nel pannello **Varietà**, con l'anteprima e la misura in mm, in alternativa alle varietà di punto ([più sotto](#carving-it); manuale: [4.7](https://github.com/effepol/novastitch-designer/wiki/04-07-varieties.it#carving)).
- **Dividi e dirigi rinnovato**: tagli verdi e direzioni rosse, linee di direzione che si fermano sui tagli e li seguono, meno pezzi rossi, e il nuovo strumento **Direzioni** (`D`) per le sole linee di direzione.

**What to expect in the near future:**
- **1.0 release** (last week of December / first half of January 2027): **Studio** complete, **extra fonts** (compatible with Ink/Stitch embroidery fonts), **DST to .nsd engine** and integration (**you will be able to edit your DST files**); Windows, Linux and macOS.
- **1.5 release**: **Smart mode** (easier for the novice) and guided lessons.

**Cosa aspettarsi nel prossimo futuro:**
- **Versione 1.0** (ultima settimana di dicembre / prima metà di gennaio 2027): **Studio** completa, **font in più** (compatibili con i font da ricamo di Ink/Stitch), **motore da DST a .nsd** e integrazione (**potrete modificare i vostri file DST**); Windows, Linux e macOS.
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
| **Split and direct** (`K`) | On a filled shape (a letter, a logo) draw the cuts (green) and the stitch directions (red): the shape becomes satin columns, each with its own angle. A click selects a line, `Del` deletes it.<br><img src="docs/readme/readme-05-dividi.en.png" alt="Split and direct on a k" width="420"> |
| **Satin corners** | One click turns every sharp corner of a satin into a **mitred**, **capped** or **overlapping** corner.<br><img src="docs/readme/readme-06-angoli.en.png" alt="Mitred satin corners" width="420"> |
| **Directions** (`D`) | Guide lines that turn the stitches of a satin where you need it; on a **Split and direct** group, its direction lines alone, with the cuts left where they are.<br><img src="docs/readme/readme-07-direzione.en.png" alt="Directions: two guides on a satin" width="420"> |
| **Gradient** (`G`) | Colour and density gradients, with a density map to check them.<br><img src="docs/readme/readme-08-sfumatura.en.png" alt="Colour gradient" width="420"> |
| **Shape builder** (`B`) | Join, subtract and split overlapping shapes by clicking their regions. |
| **Lettering** (`T`) | Embroidery fonts and TTF/OTF fonts, on a straight line, on an arc or on a path; batch lettering for lists of names. Each letter of an embroidery font is sewn as a branching group, with its own start and end.<br><img src="docs/readme/readme-09-scritte.en.png" alt="Lettering on an arc" width="420"> |
| **Manual stitch** (`N`) | Place every needle penetration by hand. |
| **Digitize a picture** | Turns a logo or a drawing into fills, satin columns and lines, ready to touch up.<br><img src="docs/readme/readme-10-digitalizza.en.png" alt="Digitize a picture" width="420"> |

**Start and end points under control.** Every object has its start (**S**) and end (**E**): choose them and drag them on the canvas. The **Sequence** list shows the sewing order, the colours, the ties, trims and stops; drag a row to change the order. The **connections** between objects are drawn on the canvas, colour-coded (red trim, blue jump, green sewn through), and change with one click.

<p align="center"><img src="docs/readme/readme-11-sequenza.en.png" alt="Start and end points, Sequence" width="880"></p>

**Branching.** **Split and direct** and the satin corners turn a shape into a single group with one start and one end: the columns are sewn one after the other without cutting the thread, and the running connections between them are hidden under the columns. Letterings too: with an embroidery font each letter is sewn as a branching group, with its own S and E. In **Properties ▸ Branching letters** you choose where each letter starts and ends (as in the font, near the letters beside or away from them) and what the machine does between letters (trim, jump or joining stitch); you can drag a letter's S and E on the canvas, and they stay even when the text changes. In the **Sequence** a lettering can be split into one row per letter. Manual: [7.1 Branching letters](https://github.com/effepol/novastitch-designer/wiki/07-01-text.en#branching-letters-how-the-letters-are-sewn).

<p align="center"><img src="docs/readme/readme-12-k.en.png" alt="The finished k, stitch view" width="640"></p>

<a id="font-creator"></a>**Font Creator.** Make your own embroidery font, letter by letter, with the same tools you digitize with, and use it in Ink/Stitch too: the font is saved in Ink/Stitch's font format, so you just copy its folder, or the zip the program makes, into Ink/Stitch's custom fonts. In NOVAstitch it appears at once in **Lettering**, without restarting. **Tools ▸ Font Creator…** guides you through five steps, from setting up to the final check, with the character case above the canvas and a test line that updates as you work. One click also makes the **right-to-left version**. Manual: [7.3 The Font Creator](https://github.com/effepol/novastitch-designer/wiki/07-03-font-creator.en).

<p align="center"><img src="docs/readme/readme-16-font-creator.en.png" alt="Font Creator: the red bar, the character case, a letter open, the test line" width="880"></p>

<a id="carving"></a>**Carving.** A carving lines up the needle points of a tatami fill into a pattern, for an embossed design inside the fill: **diamonds**, **waves**, **chevrons**, **bricks**, **circles**. You choose it in **Variety**, together with the stitch varieties, each card with a preview of its stitches, and **Carving size** sets the pattern from 1 to 40 mm. Variety and carving are one choice: picking one takes the other away. Files with a carving open with it already chosen. Manual: [4.7 Stitch varieties, carving and Bisatin](https://github.com/effepol/novastitch-designer/wiki/04-07-varieties.en#carving).

<p align="center"><img src="docs/readme/readme-17-carving.en.png" alt="Carving: a tatami with 10 mm diamonds and the Variety row" width="880"></p>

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
| **Dividi e dirigi** (`K`) | Su una forma piena (una lettera, un logo) tracci i tagli (verdi) e le direzioni dei punti (rosse): la forma diventa colonne satin, ognuna con il suo angolo. Un clic seleziona una linea, `Canc` la cancella.<br><img src="docs/readme/readme-05-dividi.it.png" alt="Dividi e dirigi su una k" width="420"> |
| **Angoli del satin** | Con un clic tutti gli angoli vivi di un satin diventano **mitrali**, **a cappuccio** o **sovrapposti**.<br><img src="docs/readme/readme-06-angoli.it.png" alt="Angoli mitrali del satin" width="420"> |
| **Direzioni** (`D`) | Linee guida che girano i punti di un satin dove serve; su un gruppo **Dividi e dirigi**, le sole linee di direzione, senza toccare i tagli.<br><img src="docs/readme/readme-07-direzione.it.png" alt="Direzioni: due guide su un satin" width="420"> |
| **Sfumatura** (`G`) | Sfumature di colore e di densità, con la mappa della densità per controllarle.<br><img src="docs/readme/readme-08-sfumatura.it.png" alt="Sfumatura di colore" width="420"> |
| **Generatore di forme** (`B`) | Unisce, sottrae e divide forme sovrapposte cliccando le loro zone. |
| **Scritte** (`T`) | Caratteri da ricamo e font TTF/OTF, dritti, ad arco o su un tracciato; scritte in serie per gli elenchi di nomi. Ogni lettera di un carattere da ricamo si cuce come un gruppo a rami, con la sua partenza e il suo arrivo.<br><img src="docs/readme/readme-09-scritte.it.png" alt="Scritta ad arco" width="420"> |
| **Punto manuale** (`N`) | Ogni penetrazione dell'ago messa a mano. |
| **Digitalizza un'immagine** | Trasforma un logo o un disegno in riempimenti, colonne satin e linee, pronti da ritoccare.<br><img src="docs/readme/readme-10-digitalizza.it.png" alt="Digitalizza un'immagine" width="420"> |

**Partenze e arrivi sotto controllo.** Ogni oggetto ha la sua partenza (**S**) e il suo arrivo (**E**): si scelgono e si trascinano sulla tela. La lista **Sequenza** mostra l'ordine di cucitura, i colori, le fermature, i rasafili e gli stop; si trascina una riga per cambiare l'ordine. I **collegamenti** tra un oggetto e l'altro sono disegnati sulla tela, colorati (rosso rasafilo, blu salto, verde cucito) e si cambiano con un clic.

<p align="center"><img src="docs/readme/readme-11-sequenza.it.png" alt="Partenze e arrivi, Sequenza" width="880"></p>

**Branching.** **Dividi e dirigi** e gli angoli del satin fanno di una forma un solo gruppo, con una partenza e un arrivo: le colonne si cuciono una dopo l'altra senza tagliare il filo, e i collegamenti in punto dritto tra una e l'altra restano nascosti sotto le colonne. Anche le scritte: con un carattere da ricamo ogni lettera si cuce come un gruppo a rami, con la sua S e la sua E. In **Proprietà ▸ Lettere a rami** scegli dove comincia e finisce ogni lettera (come nel font, vicino alle lettere accanto o lontano) e che cosa fa la macchina fra una lettera e l'altra (taglio, salto o punto di unione); la S e la E di una lettera si trascinano sulla tela e restano anche se il testo cambia. Nella **Sequenza** una scritta si può spezzare in una riga per lettera. Manuale: [7.1 Lettere a rami](https://github.com/effepol/novastitch-designer/wiki/07-01-text.it#lettere-a-rami-come-si-cuciono-le-lettere).

<p align="center"><img src="docs/readme/readme-12-k.it.png" alt="La k finita, vista punti" width="640"></p>

<a id="creatore-di-font"></a>**Creatore di font.** Crea il tuo font da ricamo, lettera per lettera, con gli stessi strumenti con cui digitalizzi, e usalo anche in Ink/Stitch: il font si salva nel formato dei font di Ink/Stitch, quindi basta copiarne la cartella, o lo zip che il programma prepara, tra i font personalizzati di Ink/Stitch. In NOVAstitch compare subito nelle **Scritte**, senza riavviare. **Strumenti ▸ Creatore di font…** ti guida in cinque tappe, dall'impostazione al controllo finale, con la cassa dei caratteri sopra la tela e una riga di prova che si aggiorna mentre lavori. Con un clic crei anche la **versione destra→sinistra**. Manuale: [7.3 Il Creatore di font](https://github.com/effepol/novastitch-designer/wiki/07-03-font-creator.it).

<p align="center"><img src="docs/readme/readme-16-font-creator.it.png" alt="Creatore di font: la barra rossa, la cassa dei caratteri, una lettera aperta, la riga di prova" width="880"></p>

<a id="carving-it"></a>**Carving.** Il carving allinea i punti d'ago di un riempimento tatami in un motivo, per un disegno in rilievo dentro il riempimento: **rombi**, **onde**, **spina di pesce**, **mattoni**, **cerchi**. Lo scegli in **Varietà**, insieme alle varietà di punto, ogni scheda con l'anteprima dei suoi punti, e **Misura del carving** dà la grandezza del motivo, da 1 a 40 mm. Varietà e carving sono una scelta sola: sceglierne uno toglie l'altro. I file con un carving si aprono con quel carving già scelto. Manuale: [4.7 Varietà di punto, carving e Bisatin](https://github.com/effepol/novastitch-designer/wiki/04-07-varieties.it#carving).

<p align="center"><img src="docs/readme/readme-17-carving.it.png" alt="Carving: un tatami a rombi di 10 mm e la riga Varietà" width="880"></p>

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
