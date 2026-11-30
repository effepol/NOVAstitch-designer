# NOVAstitch Designer

<p align="center">
  <img src="assets/icon/ns-1024.png" alt="NOVAstitch Designer" width="128">
</p>

<p align="center">
  <b>Embroidery digitizing, with the rules of the trade built in.</b><br>
  
  Open source (GPL-3.0) · italiano and english · Windows and Linux
</p>

**Stato / Status.** Version 0.1 (pre-release), usable, nearly ready, Versione 0.1 (pre-release), utilizzabile, quasi pronta. /  Download: [Releases](../../releases).

**What to expect in the near future:**
**Next release** (first week of december), bug fixes, pathing and **branching tool fixes**, some new stitches.
**1.0 release** (last week of december/first half of january 2027), more bug fixes, dual UI: Smart mode (easier forthe novice) and **Studio** (complete, for the pro or ambitious), **Font Generator** (you can punch (and release) your own fonts (compatible with inkstitch embroidery fonts), **DST to .nsd motor** (see my other repo about that) and integration: **you will be able to edit your DST files** with that, win, linux and macOS.

<p align="center">
  <img src="docs/screenshots/tela-satin.png" alt="Satin a due binari sulla tela / Two-rail satin on the canvas" width="760"><br>
  <img src="docs/screenshots/sequenza-collegamenti.png" alt="Sequenza e collegamenti / Sequence and connections" width="375">
  <img src="docs/screenshots/scheda-di-lavoro.png" alt="Scheda di lavoro PDF / PDF worksheet" width="375">
</p>

---

## English

NOVAstitch Designer is software for **digitizing embroidery from vector artwork**: draw shapes and lines, choose how to stitch them, and the program computes the stitches and exports them for the machine. It is made by people who embroider for a living, to bring professional tools within everyone's reach without hiding the parameters from those who know how to use them.

Like many new projects appearing right now, NOVAstitch Designer was made possible by AI coding assistance. What it sets it apart is simple: most of those pojects are written by programmers who are building a digitizing program, NOVAstitch Designer is the opposite. It is being built by a digitizer who is writing a program.

The aim is to combine the best of the 2 approaches, version 1.0 minimum acceptable product will be:
-complete and powerful enough for a professional digitizer to do real work.
-clear enough for a student (at the moment human only, easy for clankers will probably not come until 2.0) to learn proper digitizing tecnique on.
-easy enough for a hobbist to to turn their own ideas into stitchable embroidery.

That is the immediate goal, longer term goals are more ambitious.

NOVAstitch Designer plans to be one practical stp towards a more open future: less 30 years old propietary formats, more future proof files and workflows for the automation that will come, more details about that can be found (https://github.com/effepol/nsd-format) on this repository.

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
Projects are saved as `.nsd`: readable JSON text with a public schema, meant as an **open standard** for editable embroidery designs. `.

---

## Credits

NOVAstitch Designer is a modified version of benkl's [Filum](https://github.com/benkl/filum) and of the algorithms of [Ink/Stitch](https://inkstitch.org), the embroidery extension for [Inkscape](https://inkscape.org). **Thanks to all their authors.**
  

## License

GPL-3.0. Based on Filum: see `NOTICE`. ,`LICENSE`

Copyright (c) 2026 Poletti Centro Cucito.
