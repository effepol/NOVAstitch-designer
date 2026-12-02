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

**Stato / Status.** Version 0.2 (pre-release), usable. / Versione 0.2 (pre-release), utilizzabile. Download / Scarica: [Releases](../../releases).

**What to expect in the near future:**
- **Next release** (December): interface fixes (left panel, Sequence and Layers in one panel, thread colour bar, toolbar layout) and satin corners: normal, capped, mitred.
- **1.0 release** (last week of December / first half of January 2027): **Studio** complete, **Font Generator** (with extra fonts; compatible with Ink/Stitch embroidery fonts), **DST to .nsd engine** and integration (**you will be able to edit your DST files**), wiki and PDF manual; Windows, Linux and macOS.
- **1.5 release**: **Smart mode** (easier for the novice) and guided lessons.

**Cosa aspettarsi nel prossimo futuro:**
- **Prossima versione** (dicembre): correzioni dell'interfaccia (pannello sinistro, Sequenza e Livelli in un solo pannello, barra dei colori dei fili, disposizione dei pulsanti) e angoli del satin: normale, capped, mitred.
- **Versione 1.0** (ultima settimana di dicembre / prima metà di gennaio 2027): **Studio** completa, **generatore di font** (con font in più; compatibili con i font da ricamo di Ink/Stitch), **motore da DST a .nsd** e integrazione (**potrete modificare i vostri file DST**), wiki e manuale PDF; Windows, Linux e macOS.
- **Versione 1.5**: **modalità Assistito** (più facile per chi comincia) e lezioni guidate.

<p align="center">
  <img src="docs/screenshots/tela-satin.png" alt="Satin a due binari sulla tela / Two-rail satin on the canvas" width="760"><br>
  <img src="docs/screenshots/sequenza-collegamenti.png" alt="Sequenza e collegamenti / Sequence and connections" width="375">
  <img src="docs/screenshots/scheda-di-lavoro.png" alt="Scheda di lavoro PDF / PDF worksheet" width="375">
</p>

---

## English

NOVAstitch Designer is software for **digitizing embroidery from vector artwork**: draw shapes and lines, choose how to stitch them, and the program computes the stitches and exports them for the machine.

Like many new projects appearing right now, NOVAstitch Designer was made possible by AI coding assistance. What sets it apart is simple: most of those projects are written by programmers who are building a digitizing program, NOVAstitch Designer is the opposite. It is being built by a digitizer who is writing a program.

The aim is to combine the best of the 2 approaches, version 1.0 minimum acceptable product will be:
- complete and powerful enough for a professional digitizer to do real work.
- clear enough for a student (at the moment human only, easy for clankers will probably not come until 2.0) to learn proper digitizing technique on.

Version 1.5 (Smart mode and guided lessons) will also make it:
- easy enough for a hobbyist to turn their own ideas into stitchable embroidery.

That is the immediate goal, longer term goals are more ambitious.

NOVAstitch Designer plans to be one practical step towards a more open future: less 30 years old proprietary formats, more future proof files and workflows for the automation that will come, more details about that can be found on this repository: [nsd-format](https://github.com/effepol/nsd-format).

In the meantime, here is what NOVAstitch Designer is today:

### Professional tools
- **Two-rail satin by alternate clicks**: left rail, right rail, left… with corner or curved nodes; rails need not be parallel.
- **Split and direct**: on an imported shape (a letter, for example) draw the cuts and the stitch directions, and get satin columns, each with its own angle.
- **Sewing sequence under control**: drag to reorder, ties, trims, stops; start and end points shown for the whole design; **connections** between objects colour-coded (red trim, blue jump, green sewn) and changed with one click.
- **Cross-hair cursor to a tenth of a millimetre**, grid and target grid, **true 1:1 zoom** after a ruler calibration.
- **Needle path** and **stitch-out simulator** to check every penetration.
- **Special effects**: satin over **3D foam** with automatic caps, **layered 3D**, **appliqué** with placement, tack-down and cover, and frayed-edge appliqué.
- **Patches and library**: grids of independent copies, sewn by colour or by copy.

### Professional fabric presets
Thirteen presets (cotton, knit, piqué, fleece, towel, denim, leather, cap…) with values from the technical literature of embroidery: pull compensation, **overlap between objects** against gaps, contour, zig-zag and cross-hatched underlays, double contour on knits. Every preset has a **sheet for the embroiderer** (stabilizer, topping, needle), and **warnings** flag what would sew badly: stitches too dense, satins too wide, wrong order on stretch fabrics. Every value can be changed by hand, and the preset then leaves it alone.

### Easy to use
- Interface **in Italian and English**.
- The right values come from the fabric you choose: start embroidering without knowing every parameter.

### For production
- **PDF worksheet** for the operator: preview to scale, colour table, top and bobbin **thread length**, needle, stabilizer, notes for caps, appliqué, foam and metallic thread.
- Export to the common machine formats (DST, PES, JEF, EXP, VP3 and more); machine hoops and your own hoops, cap frames included.

### Open `.nsd` format
Projects are saved as `.nsd`: readable JSON text with a public schema, meant as an **open standard** for editable embroidery designs. `.filum` files open too.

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

NOVAstitch Designer vuole essere un passo concreto verso un futuro più aperto: meno formati proprietari vecchi di 30 anni, più file e flussi di lavoro pronti per il futuro e per l'automazione che arriverà; più dettagli in questo repository: [nsd-format](https://github.com/effepol/nsd-format).

Intanto, ecco cos'è oggi NOVAstitch Designer:

### Strumenti da professionista
- **Satin a due binari a click alternati**: binario sinistro, destro, sinistro… con nodi dritti o curvi; i binari non devono essere paralleli.
- **Dividi e dirigi**: su una forma importata (per esempio una lettera) si tracciano i tagli e le direzioni dei punti, e si ottengono le colonne di satin, ciascuna con il suo angolo.
- **Sequenza di cucitura sotto controllo**: ordine degli oggetti trascinabile, fermature, rasafili, stop; partenze e arrivi visibili su tutto il disegno; i **collegamenti** tra un oggetto e l'altro colorati (rosso rasafilo, blu salto, verde cucitura) e modificabili con un clic.
- **Croce del cursore al decimo di millimetro**, griglia e griglia bersaglio, **zoom 1:1 reale** dopo una calibrazione con il righello.
- **Percorso ago** e **simulatore della cucitura** per controllare ogni penetrazione.
- **Effetti speciali**: satin su **schiuma 3D** con cappucci automatici, **3D a strati**, **appliqué** con posizionamento, tack-down e copertura, e appliqué a bordo libero.
- **Patch e libreria**: griglie di copie indipendenti con ordine per colore o per copia.

### Preset professionali per tessuto
Tredici preset (cotone, maglia, piqué, pile, spugna, denim, pelle, cappellino…) con valori presi dalla letteratura tecnica del ricamo: compensazione della trazione, **sovrapposizione tra oggetti** contro le fessure, sottopunti di contorno, a zigzag e incrociati, doppio contorno sulla maglia. Ogni preset ha una **scheda per chi ricama** (stabilizzatore, topping, ago) e gli **avvisi** segnalano ciò che cucirebbe male: punti troppo fitti, satin troppo larghi, ordine sbagliato sui tessuti elastici. Ogni valore si può ritoccare a mano: il preset non lo sovrascrive più.

### Facile da usare
- Interfaccia **in italiano e in inglese**.
- I valori giusti arrivano dal tessuto scelto: si comincia a ricamare senza conoscere ogni parametro.

### Per la produzione
- **Scheda di lavoro PDF** per l'operatore: anteprima in scala, tabella colori, **metri di filo** superiore e spolina, ago, stabilizzatore, avvisi per cappellino, appliqué, schiuma e filo metallico.
- Esportazione nei formati macchina più diffusi (DST, PES, JEF, EXP, VP3 e altri); telai delle macchine e telai personali, compresi quelli da cappello.

### Formato aperto `.nsd`
I progetti si salvano in `.nsd`: testo JSON leggibile, con schema pubblico, pensato come **standard aperto** per i disegni da ricamo modificabili. I file `.filum` si aprono.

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
