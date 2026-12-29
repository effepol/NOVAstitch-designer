# 11.1 Exporting the embroidery

**Exporting** means writing the file the embroidery machine reads: a DST, a PES, a JEF… The machine file holds only the stitches. The design with its shapes stays in the `.nsd` project, which you save with **File ▸ Save** ([1.4](01-04-files.en.md)): always keep it.

The **Export** window does it all in one place: you choose the machine and the format, and on the right you see straight away what the machine will make of the file, with the checks against its limits and the colour sequence.

## Opening the window

- **File ▸ Export embroidery…** (`Ctrl+E`);
- the **Export** button in the design bar ([1.2](01-02-workspace.en.md)).

## Step by step

1. Open the window with `Ctrl+E`.
2. In **Machine** choose your machine. Its hoops appear underneath: click the one you will use.
3. In **Format** leave **One file** and click the format, for example **.PES**.
4. In **File** type the file name, without extension.
5. Read the right-hand column: the figures of the embroidery, the checks and the **Colour sequence on the machine**.
6. At the bottom left the program gives its verdict: «Ready for the machine», or how many notes or problems there are.
7. Click **Export name.pes** and choose where to save. The program says «Exported name.pes».

## Keys

| Action | How |
|---|---|
| Open the **Export** window | `Ctrl+E` |

## The machine

The **Machine** list holds first **Design hoop** («Checks against the hoop set in the document»), then the machines grouped by brand: Brother, Baby Lock, Janome, Bernina, Pfaff / Viking, Singer, Commercial. Under the list the program writes the models of the chosen machine.

The machine chosen here is **the design's machine**: it is the same as in the **Machine** section of the **Design** tab, and changing it here changes it there too. With the machine, the design's machine values change as well, for example the speed, the thread cutter and the longest stitch. The machine new designs start with is chosen in the preferences ([1.3](01-03-new-design.en.md#the-machine-for-new-designs)).

If the machine does not read the chosen format, the program switches to the first format the machine reads.

**The hoops.** Under the machine are its hoops, as buttons. A click on a hoop makes it the design's hoop. Hoops for special uses (caps, cylinders…) are gathered under **Special frames**. If the design's hoop is not one of the machine's hoops, the checks use a hoop of the machine that the embroidery fits.

## The format

At the top, two buttons: **One file** («Save one file») and **Several · ZIP** (see below).

### Files for the machine

| Format | Next to the button |
|---|---|
| **.DST** | Tajima — every machine |
| **.PES** | Brother, Baby Lock |
| **.JEF** | Janome, Elna |
| **.EXP** | Melco, Bernina |
| **.VP3** | Pfaff, Husqvarna Viking |
| **.PEC** | Brother (stitches only) |
| **.XXX** | Singer, Compucon |
| **.U01** | Barudan |
| **.TBF** | Tajima, with colours |
| **.SEW** | Janome (older machines) |
| **.GCODE** | DIY machines (G-code) |

If you hover over a format the chosen machine does not read, the program says so: «… — not read by … machines».

After the machine formats comes one button for projects:

- **.SVG** — «Ink/Stitch, editable»: an SVG with Ink/Stitch parameters, to open in Inkscape with Ink/Stitch. **File ▸ Export Ink/Stitch SVG** makes the same file.

The thread lists and the stitch data (TXT, COL, EDR, INF, CSV) are explained in [11.3](11-03-print-threadlist.en.md); the PNG pictures further down this page.

### Several formats at once: ZIP

With **Several · ZIP** («Several formats, the thread list and pictures in one ZIP») each click on a format adds or removes it. On the right the list of the files in the archive appears; the **×** next to a file leaves it out. At the start, the default format, the thread list and the realistic picture are chosen.

In the archive the files are named as in Ink/Stitch: `name.pes`, `name_threadlist.txt`, `name_realistic.png`, `name_simple.png`. The checks and the colour sequence are about the first machine file of the list.

## The options

In the **File** section:

| Option | What it does | At the start | Values |
|---|---|---|---|
| File name | The name of the file, without extension | the design's name | |
| **PES version** | Only with PES. **v6 · exact threads**: adds the exact thread list (brand, code, name, colour); «older machines may not read v6». **v1 · Brother colours**: «For very old machines — Brother thread colours only». If you had chosen v1, it stays v1 | v6 | v1, v6 |
| **Origin** | **Centre**: the design is centred on the needle position. **Point**: a fixed point becomes the needle position; at the start it is the top-left corner of the design, and it is changed with **X** and **Y** | Centre | |
| **Frame out on stops** | **Stay**: the frame stays where the stop happens. **Move to point**: before every stop the needle goes to point **X**, **Y** of the hoop, so you can place appliqué fabric or foam | Stay | **Move to point** starts from the top centre of the hoop |
| **Repeats** | The design several times in the same file: **↔** copies side by side, **↕** copies below each other, each with its distance in mm, edge to edge | 1 × 1 | 1 to 20 copies; distance −1000 to 1000 mm |

The program cleans the file name of characters that cannot go in file names. For Brother machines it keeps only letters without accents, digits, `_` and `-`, and puts `_` in place of spaces. When the name changes, it writes it underneath: «Saved as “…”».

With **Repeats** the distance starts from the size of the embroidery plus 5 mm, and the program writes: «… copies · each colour sews all copies before the next colour». If the distance is smaller than the embroidery, it warns that the copies overlap. **Reset** goes back to a single copy.

**Origin** and **Frame out on stops** are saved in the design. The program remembers the format, the PES version, the choice between one file and ZIP and the picture settings, when you export.

## The right-hand column

**The figures.** Four boxes: the stitches, the colours with the trims, the size in millimetres, the sewing time at the machine's speed («at … spm»). They are the file's figures: with repeats they count every copy.

**The checks.** With a machine file the program compares the embroidery with the machine and the hoop. Each check has a green mark (fine), yellow (note) or red (problem). For example:

- «Fits the …», «Fits only turned by 90°», «Outside the …», «Larger than the machine's field»;
- jumps the machine won't cut, to snip by hand;
- «Outside the design hoop», when part of the design is outside the hoop in the editor;
- «Outside the hoop's corners», when the hoop has rounded corners and part is sewn in them ([1.5](01-05-frame-creator.en.md#rounded-corners-in-the-design)): a note, the file is exported all the same;
- the machine's limits on stitches and colour changes;
- with SEW, more than 12 colours: «… colours — SEW holds at most 12».

If there is a problem, the button turns red and says **Export anyway**: «The machine will probably reject this file».

**The colour sequence on the machine.** One line for each colour block, in sewing order, with the thread to load. It depends on the format:

- DST and EXP store no colours: «This format stores no colours: the machine stops at every change — load the threads in this order.»;
- PES (v1) and PEC store colours of Brother's thread table, JEF and SEW those of Janome's: next to your thread is the colour the machine shows, with the difference **ΔE**. The table colour is chosen as the eye sees it (CIEDE2000): a file saved with an earlier version may have a different colour number. With PES, if the nearest colour is more than ΔE 10 away, the program warns: «… colours look different on the machine screen»;
- if the file stores the exact threads, each line says **exact**;
- with VP3 and SEW, which have no stops, each stop becomes a colour change to a thread that is almost the same, and the summary says so: «2 stops saved as colour changes». The machine stops at the colour change. The open design does not change.

## Before you sew

In the left-hand column, under the options, the **Before you sew** box sums up what to prepare: **Fabric**, **Stabiliser**, **Topping**, **Needle point** and the metres of **Thread** («… m top, … m bobbin»). For special work it adds a warning: **CAP**, **APPLIQUÉ**, **FOAM 3D**, **LAYERED 3D**, **METALLIC THREAD**. The fabric and its values come from the fabric chosen for the design ([1.3](01-03-new-design.en.md#the-fabric)).

The **×** closes the box; it comes back the next time the window opens.

Below is the box **Also save the work sheet (PDF) beside the file**: the work sheet is explained in [11.2](11-02-worksheet.en.md).

## Pictures

In the **Pictures** section there are two PNGs:

- **Realistic picture**: the design as it will look sewn, for mock-ups, shops and customers;
- **Simple picture (lines)**: every stitch as a line in its thread colour, clear for checking.

With a picture chosen, the preview with the size in pixels is on the right, and the options on the left:

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Resolution** (with both pictures: **Realistic** and **Simple**) | Pixels per inch: 300 prints sharp at the real size; 150 for screens and e-mail | 300 dpi | 150, 300, 600, or 100 to 2000 |
| **Line width** | Only for the simple picture: the width of the stitch lines | 0.3 mm | 0.01 to 5 mm |
| Background | **Transparent**, **White** or **Fabric** (the fabric colour of the realistic view) | Transparent | |

## The default format

In **Edit ▸ Preferences…**, **Export** tab, choose the **Format** and the **PES version** the window starts with: «The export dialog starts with this format and remembers what you choose there.» At the start it is **.PES**.

## Example: a PES for a Brother 10 × 10 machine

1. Press `Ctrl+E`.
2. In **Machine** choose **Brother 10 × 10 cm**.
3. Click the hoop **M frame 10 × 10 cm**.
4. Click **.PES** and leave **PES version** on **v6 · exact threads**. For a very old machine choose **v1 · Brother colours**.
5. Type the name `School crest`: the program writes «Saved as “School_crest.pes”».
6. Check that the checks are green and read the **Colour sequence on the machine**.
7. Click **Export School_crest.pes** and save the file on the USB stick.

## One file for each fabric: Export for fabrics

**File ▸ Export for fabrics…** makes, from one design, a file for each fabric you choose, each with its preset. The open design does not change: the program works on a copy for each fabric.

1. In **Fabrics** tick the fabrics. **Search a fabric…** filters the list.
2. In **Formats** tick the formats: DST, PES, JEF, EXP, VP3, PEC, XXX, U01, TBF, SEW.
3. **Optimise every fabric**: on, each copy goes through **Optimise design** after the preset, and the result is kept only if it is better. Off, the preset and the saving only: order and passages stay as in the design. If the design is already optimised and the box is on, it starts from the design as it was before Optimise.
4. In **Folder** press **Choose…**. Below you see the file names: design, hyphen, fabric, for example `fiore-cotton.pes`.
5. Press **Export**: the button says how many files it makes.

For each fabric the program sets the preset, optimises if the box is on, then saves one file for each format. **Locked** and **Don't optimise** hold as in Optimise, and changes made by hand stay. If some of those files are in the folder already, one question only: **Replace all** or **Cancel**.

While it works the window says the fabric in progress. **Stop** stops and keeps the files already made. At the end there is a table with **Fabric**, **Stitches**, **Trims** and **File**, and the button **Open the folder**. The window remembers the last choice.

Export for fabrics writes into a folder: it is only in the desktop program.

## Common mistakes

- **«The Export button is grey».** The design has no stitches yet. With **Several · ZIP** at least one file is also needed in the list.
- **«The machine does not see the file».** Look at the checks: an embroidery larger than the field, even slightly, or a name with odd characters. For Brother machines choose the machine in **Machine**: the program cleans the name by itself.
- **«The DST lost its colours».** DST stores no colours. Load the threads in the order of the **Colour sequence on the machine**, or save the thread list beside it ([11.3](11-03-print-threadlist.en.md)).
- **«The colours are different on the machine».** PES v1 stores the colours of Brother's table: the order is right, the colour on screen is the nearest one. Export **v6 · exact threads** if your machine reads it.
- **«I changed the machine in the window and the design has another hoop».** The machine and hoop chosen here are the design's.
- **«I exported the file and closed without saving».** The machine file is not enough to edit the design: always save the `.nsd` too with `Ctrl+S`.
