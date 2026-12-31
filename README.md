# NOVAstitch Designer

<p align="center">
  <img src="assets/icon/ns-1024.png" alt="NOVAstitch Designer" width="128">
</p>

<p align="center">
  <b>Embroidery punching, with the rules of the trade built in.</b><br>
  Open source (GPL-3.0) · Italian and English · Windows and Linux<br>
  <a href="README.it.md">Italiano</a>
</p>

**Version 1.0** · Windows and Linux · Download: [Releases](../../releases) · Manual: [Wiki](https://github.com/effepol/novastitch-designer/wiki)

---

## Optimise design

<p align="center">
  <img src="docs/readme/ottimizza-10s-960x540.gif" alt="Optimise design on a lettering: the design as it was, the Optimise button, the optimised design" width="880">
</p>

**One button, on the finished design.** **Optimise design** works out the needle path of the whole design again, the way an expert digitiser would. It does not change the shapes or the stitches, and it does not change the order of the colours: you choose the order of the colours in the **Sequence**; Optimise finds the route. Within that order it changes the order of the pieces, where each piece starts and ends, and how the machine gets from one piece to the next.

**The digitiser's criterion.** First of all, two rules that are not traded for anything: no stretch of thread in sight longer than **Sew through up to**, and no piece over the sewing beyond **Pieces over the sewing allowed up to**. Then, between two paths, it chooses the one with fewer, in this order: **trims**, **jumps**, **straight stitch in sight**, **empty travel**. One trim fewer counts for more than any amount of empty travel: that is why the optimised path can look longer and sew better.

**What a digitiser does, the program does:**
- **Columns sewn in parts.** It sews part of a satin column, moves on, and comes back to finish it, when that saves a trim. The underlay is sewn only once, with the first part.
- **Hidden passages.** To get from one piece to the next without a trim, the thread runs in straight stitch under what is sewn later. Under a fill it keeps a margin from the edge.
- **Sparse satin along the columns.** Where the thread must go back along a column already sewn in the same thread, it sews a sparse zigzag from rail to rail, in the direction of the satin underneath, instead of a straight stitch that would show.
- **Letters as the font's author made them.** Letter by letter it also tries the letter sewn as in the font, and keeps it only if the whole design comes out better.

**Never worse than before.** When the calculation ends, the program works out the real stitches of the design before and after, and measures both. It keeps the optimised design **only if it is better**; otherwise the design stays as it was. Then it says what changed, item by item, in a before → after message.

<p align="center"><img src="docs/readme/readme-20-ottimizzata.en.png" alt="After Optimise design: the before → after message, and De-optimise in the design bar" width="880"></p>

**You stay in charge.**
- **De-optimise** brings back the design as it was; **Undo** works too.
- A **locked** object keeps its place in the order, with its start and its end. **Don't optimise** leaves an object stitch for stitch as it is, while you can still move and change it.
- The calculation can be stopped at any time: «Optimisation stopped: the design has not changed.»
- The settings belong to the design and are saved in the file: **Sew through up to**, **Margin under fills**, **Pieces over the sewing allowed up to**, **Distance between stops**, each with its recommended range, and the options for hidden passages.

Manual: [8.5 Optimise in practice](https://github.com/effepol/novastitch-designer/wiki/08-05-optimise-in-practice.en) · [8.6 Before you optimise](https://github.com/effepol/novastitch-designer/wiki/08-06-before-optimise.en) · [8.7 How Optimise design thinks](https://github.com/effepol/novastitch-designer/wiki/08-07-optimise-design.en) · [8.8 The settings](https://github.com/effepol/novastitch-designer/wiki/08-08-optimise-settings.en) · [8.9 After Optimise](https://github.com/effepol/novastitch-designer/wiki/08-09-after-optimise.en)

---

## Professional tools

**Powerful, advanced tools**, each with its own page in the [manual](https://github.com/effepol/novastitch-designer/wiki):

| Tool | What it does |
|---|---|
| **Pen and Curvature** (`P`, `U`) | Draw paths point by point: corners and curves where you want them, or smooth curves through the points you click.<br><img src="docs/readme/readme-02-penna.en.png" alt="Pen" width="420"> |
| **Satin column** (`S`) | Draw a satin column along a centre line, changing the width point by point with the mouse wheel.<br><img src="docs/readme/readme-03-satin.en.png" alt="Satin column" width="420"> |
| **Satin pen** | Draw the centre line and give each node a width: a real satin column comes out, with its two rails and rungs. A double-click opens it again with its nodes and widths. |
| **Two-rail satin** (`W`) | Click left rail, right rail, left… with corner or curved nodes; the rails need not be parallel.<br><img src="docs/readme/readme-04-due-binari.en.png" alt="Two-rail satin" width="420"> |
| **Split and direct** (`K`) | On a filled shape (a letter, a logo) draw the cuts (green) and the stitch directions (red): the shape becomes satin columns, each with its own angle, sewn as one group. As soon as the group is made, the program looks for a better route inside it.<br><img src="docs/readme/readme-05-dividi.en.png" alt="Split and direct on a k" width="420"> |
| **Satin corners** | One click turns the sharp corners of a satin into **mitred**, **capped** or **overlapping** corners: all of them, or one corner at a time.<br><img src="docs/readme/readme-06-angoli.en.png" alt="Mitred satin corners" width="420"> |
| **Directions** (`D`) | Guide lines that turn the stitches of a satin where you need it; their ends always go onto the edge.<br><img src="docs/readme/readme-07-direzione.en.png" alt="Directions: two guides on a satin" width="420"> |
| **Gradient** (`G`) | Colour and density gradients, with a density map to check them.<br><img src="docs/readme/readme-08-sfumatura.en.png" alt="Colour gradient" width="420"> |
| **Lettering** (`T`) | Embroidery fonts and TTF/OTF fonts, straight, on an arc or on a path; batch lettering, a file for each name of a list. Each letter of an embroidery font is sewn as a branching group, with its own start and end.<br><img src="docs/readme/readme-09-scritte.en.png" alt="Lettering on an arc" width="420"> |
| **Manual stitch** (`N`) | Place every needle penetration by hand. |
| **Rebuild shapes from stitches** | Turns the stitches of a machine file (for example a DST) back into real shapes that can be re-stitched, resized or given another fill. |
| **Shape library** | Base shapes for patches and badges (rectangle, circle, oval, shield, hexagon), ready with a fill and a satin border. |

**Start and end points under control.** Every object has its start (**S**) and end (**E**): choose them and drag them on the canvas. The **Sequence** list shows the sewing order, the colours, the ties, trims and stops; drag a row to change the order. The **connections** between objects are drawn on the canvas, colour-coded (red trim, blue jump, green sewn through), and change with one click.

<p align="center"><img src="docs/readme/readme-11-sequenza.en.png" alt="Start and end points, Sequence" width="880"></p>

**Branching.** **Split and direct** and the satin corners turn a shape into a single group with one start and one end: the columns are sewn one after the other without cutting the thread, and the connections between them are hidden under the columns. In **Properties ▸ Branching letters** you choose where each letter starts and ends and what the machine does between letters (trim, jump or joining stitch).

<p align="center"><img src="docs/readme/readme-12-k.en.png" alt="The finished k, stitch view" width="640"></p>

**A wide variety of stitches, useful and decorative.**
- Lines: run, triple, heavy, stem, motifs (wave, scallop, loops, diamonds…), ripple, zig-zag, S-stitch, blanket.
- Satin with pull compensation, underlays, long-stitch splitting, **Bisatin** for wide columns.
- Fills: tatami and carved, contour, spiral, sunburst, circular, curved, guided, flow, maze, stipple, meander.
- Shading and gradients, cross stitch and tartan.
- **Special effects**: satin over **3D foam** with automatic caps, **layered 3D**, **appliqué** with placement, tack-down and cover, knockdown and basting.

<p align="center"><img src="docs/readme/readme-13-effetti.en.png" alt="Appliqué and 3D foam" width="640"></p>

**Precision.** Cross-hair cursor to a tenth of a millimetre, grids and target grid, **true 1:1 zoom** after a ruler calibration, **needle path** with every penetration, and a **stitch-out simulation**.

---

## Stitch varieties

<p align="center"><img src="docs/readme/readme-21-varieta.en.png" alt="The Variety window on the Geometric family: tiles of the stitched varieties" width="520"></p>

**More than 100 varieties in the program**, for tatami and satin: they change the length of the stitches and how far each row is shifted from the one before. The same fill can be smooth, brickwork, zig-zag or tweed-like. Density and underlay stay as they are.
- **Try them before you choose:** hover over a tile and the variety appears on your own design.
- **Five carvings:** diamonds, waves, chevrons, bricks and circles, from 1 to 40 mm, with the needle points drawing the pattern inside the tatami.
- **Random**, with a seed: the same seed always gives the same stitches.
- **Variety Creator:** make your own and save them to a file you can share.
- **The catalogue as a PDF**, with minimum sizes and fabrics: Help ▸ Variety catalogue (PDF).

Manual: [4.7 Stitch varieties, carving and Bisatin](https://github.com/effepol/novastitch-designer/wiki/04-07-varieties.en) · [4.11 Variety Creator](https://github.com/effepol/novastitch-designer/wiki/04-11-variety-creator.en)

---

## Included fonts

**26 embroidery fonts are included in the program**: they are not downloaded. Each letter is punched as satin columns or running stitch, with its own start, end and sewing order. You choose them in the **Fonts** window, with groups and a stitched preview on every card.

<p align="center"><img src="docs/readme/07-05-finestra.en.png" alt="The Fonts window: the included embroidery fonts, with the groups and a stitched preview on every card" width="720"></p>

| Group | Fonts |
|---|---|
| **Block** | Base (eight weights and widths), Filo Stampato, Lineare, Terminale |
| **Serif** | Lastra, Mattone, Telescrivente, Trave |
| **Script** | Aragosta, Filo Cancelleresco, Filo Corsivo, Risacca, Riviera |
| **Sports** | Ateneo, Ateneo Contorno, Ateneo Contorno Filo, Ateneo Contorno Grande |
| **Running stitch** | Ateneo Contorno Filo, Filo Cancelleresco, Filo Corsivo, Filo Stampato |
| **Initials** | Polsino 4 mm, Polsino 6 mm |
| **Small** | Polsino 4 mm, Polsino 6 mm |

A font can be in two groups, as in the font window: Ateneo Contorno Filo and the three Filo fonts are also in **Running stitch**, and the two Polsino fonts are in both **Initials** and **Small**. There are 26 fonts.

**Shirt initials, 4 and 6 mm.** **Polsino** is made for small initials on shirts: the upper-case key gives the plain letter, the lower-case key the letter with the dot, so typing `mr` gives «M.R.». It is born **Don't optimise**, and its description gives the needle and thread: needle 60, thread 75 for the 4 mm, thread 60 for the 6 mm. There is no trim between the letters: the thread is cut by hand.

**A character the font does not have** does not disappear in silence: «Warning: character not in this font: …».

**Open licences.** 25 fonts are under the SIL Open Font License 1.1 and one (Lastra) under the Apache License 2.0. 24 are made from open fonts; the two Polsino fonts are drawn from scratch. **Help ▸ Licences…** shows the whole text of every licence and the font each one is made from.

Manual: [7.5 The included fonts](https://github.com/effepol/novastitch-designer/wiki/07-05-included-fonts.en)

---

## Font Creator

**Make your own embroidery font**, letter by letter, with the same tools you punch with. **Tools ▸ Font Creator…** guides you through five steps (set up, outlines, letters, spacing and test, check and save), with the character case above the canvas and a test line that updates as you work. One click also makes the **right-to-left version**.

<p align="center"><img src="docs/readme/07-03-lettere.en.png" alt="Font Creator: the red bar with the five steps, the character case, a letter open on the canvas, the test line" width="880"></p>

The font appears at once in **Lettering**, without restarting. Its files are those of Ink/Stitch's fonts, so it can be used there too: copy its folder, or the zip the program makes, into Ink/Stitch's custom fonts.

Manual: [7.3 The Font Creator](https://github.com/effepol/novastitch-designer/wiki/07-03-font-creator.en) · [7.4 Letters that sew well](https://github.com/effepol/novastitch-designer/wiki/07-04-letters-that-sew.en)

---

## Presets

**Thirteen fabric presets** (cotton, polyester, denim, knit, piqué, fleece, towel, organza, silk, canvas, leather, felt, cap) with values from the technical literature of embroidery: density, underlay, pull compensation, **overlap between objects** against gaps, contour underlay on satins wide enough. Each fabric reminds you of the backing, topping, needle and smallest text. Every value can be changed by hand, and changing fabric leaves the values you changed alone. A **calibration** swatch adapts the values to your own fabric.

<p align="center"><img src="docs/readme/readme-14-tessuto.en.png" alt="Knit fabric preset" width="420"></p>

**Presets as `.nsd` files.** The program's own hoops (from the hoop list and from the machines), varieties, carvings and thread charts are written as `.nsd` presets. The **Frame Creator**, the **Variety Creator** and the **Thread Creator** save your hoops, varieties and thread charts as preset files you can share; a saved design carries a copy of the presets of yours that it uses, so another computer has them too.

Manual: [1.3 New design, hoop and fabric](https://github.com/effepol/novastitch-designer/wiki/01-03-new-design.en) · [12.4 The .nsd format](https://github.com/effepol/novastitch-designer/wiki/12-04-nsd-format.en)

---

## Everything else

**Assisted.** Connect Claude, by Anthropic, to the program and say in words what you want: the model works with the program's own tools, and every change is one Undo step. It never overwrites a file, and it exports or optimises only after you confirm. Assisted is off until you switch it on, in **Preferences ▸ Assisted**. Manual: [13.1 Assisted](https://github.com/effepol/novastitch-designer/wiki/13-01-assisted.en).

**For production.**
- **PDF work sheet** for the operator: preview to scale, colour table, top and bobbin **thread length**, needle, stabiliser, notes for caps, appliqué, foam and metallic thread.
- **Your threads**: thread charts, your own spools in **My threads**, and one click to fit the design's colours to the spools you have.
- Export to the common machine formats (DST, PES, JEF, EXP, VP3 and more), or several formats at once in a ZIP; machine hoops and your own hoops, cap frames included.
- **Patch grids**: rows and columns of copies, sewn by colour or by copy.
- The **Issues** panel lists what would sew badly (objects outside the hoop, satins too wide, fills too dense, lines sewn twice), often with a button that fixes it.

<p align="center"><img src="docs/readme/readme-15-scheda.en.png" alt="PDF work sheet" width="420"></p>

**Easy to use.** Interface in Italian and English. The right values come from the fabric you choose: start embroidering without knowing every parameter. A complete **manual**, in Italian and English, in the [Wiki](https://github.com/effepol/novastitch-designer/wiki) and as a PDF.

**Why NOVAstitch.** Like many new projects appearing right now, NOVAstitch Designer was made possible by AI coding assistance. Most of those projects are written by programmers who are building a punching program; NOVAstitch Designer is the opposite: it is being built by a digitiser who is writing a program.

**This is where Optimise design comes from.** The needle path is the part of the trade nobody sees: where to go into a letter, which piece to leave half-sewn, where to run the thread so that it stays hidden, and when it is better to trim instead. By hand you work it out piece by piece. Here that way of thinking has become a button: GRAND HOTEL goes from 17 trims to 1, and if the path it finds is no better than yours, the design stays as it was.

Version 1.0 is meant to be complete and powerful enough for a professional digitiser to do real work, and clear enough for a student to learn proper punching technique on.

---

## Open `.nsd` format

Projects are saved as `.nsd`: readable JSON text with a public schema, meant as an **open standard** for editable embroidery designs, instead of 30-year-old proprietary formats. More in [nsd-format](https://github.com/effepol/nsd-format).

## Credits

NOVAstitch Designer is a modified version of benkl's [Filum](https://github.com/benkl/filum) and of the algorithms of [Ink/Stitch](https://inkstitch.org), the embroidery extension for [Inkscape](https://inkscape.org). **Thanks to all their authors.** The open fonts the included ones are made from are listed, with their licences, in **Help ▸ Licences…** and in `NOTICE`.

## Licence

GPL-3.0. See `LICENSE`. Based on Filum: see `NOTICE`.

Copyright (c) 2026 Poletti Centro Cucito.
