# 11.1 Exporting the embroidery

**Exporting** means writing the file the embroidery machine reads: a DST, a PES, a JEF… The machine file holds only the stitches. The design with its shapes stays in the `.nsd` project, which you save with **File ▸ Save** ([1.4](01-04-files.en.md)): always keep it.

The **Export** window does it all in one place: you choose the machine and the format, and on the right you see straight away what the machine will make of the file, with the checks against its limits and the colour sequence.

## Opening the window

- **File ▸ Export embroidery…** (`Ctrl+E`);
- the **Export** button in the design bar ([1.2](01-02-workspace.en.md)).

## Step by step

1. Open the window with `Ctrl+E`. In **Machine** choose your machine and click the hoop you will use.
2. In **Format** leave **One file** and click the format, for example **.PES**; in **File** type the name, without extension.
3. Read the right-hand column and the verdict at the bottom left: «Ready for the machine», or how many notes or problems there are.
4. Click **Export name.pes** and choose where to save.

## Keys

| Action | How |
|---|---|
| Open the **Export** window | `Ctrl+E` |

## The machine

The **Machine** list holds **Design hoop** («Checks against the hoop set in the document») and the machines grouped by brand. The machine chosen here is **the design's machine**, the same as in the **Design** tab, with its values (speed, thread cutter, longest stitch); the one new designs start with is chosen in the preferences ([1.3](01-03-new-design.en.md#the-machine-for-new-designs)). If the machine does not read the chosen format, the program switches to the first one it reads.

**The machine's hoops** are buttons: a click makes that hoop the design's hoop. Caps, cylinders and the like are under **Special frames**.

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

After the machine formats comes one button for projects:

- **.SVG** — «Ink/Stitch, editable»: an SVG with Ink/Stitch parameters, to open in Inkscape with Ink/Stitch. **File ▸ Export Ink/Stitch SVG** makes the same file.

The thread lists and the stitch data (TXT, COL, EDR, INF, CSV) are explained in [11.3](11-03-print-threadlist.en.md); the PNG pictures further down this page.

### Several formats at once: ZIP

With **Several · ZIP** («Several formats, the thread list and pictures in one ZIP») each click on a format adds or removes it. On the right the list of the files in the archive appears; the **×** next to a file leaves it out. At the start, the default format, the thread list and the realistic picture are chosen.

In the archive the files are named as in Ink/Stitch: `name.pes`, `name_threadlist.txt`, `name_realistic.png`, `name_simple.png`. The checks and the colour sequence are about the first machine file of the list.

## The options

In the **File** section:

| Option | What it does | At the start |
|---|---|---|
| **PES version** | **v6 · exact threads** adds the exact thread list; «older machines may not read v6». **v1 · Brother colours** is for very old machines | v6 |
| **Origin** | **Centre**: the design is centred on the needle position. **Point**: point **X**, **Y** becomes the needle position | Centre |
| **Frame out on stops** | **Stay**, or **Move to point**: before every stop the needle goes to point **X**, **Y** of the hoop, to place appliqué fabric or foam | Stay |
| **Repeats** | The design several times in the same file, **↔** side by side and **↕** below each other, 1 to 20 copies, with the distance edge to edge; each colour sews all copies before the next | 1 × 1 |

The program cleans the file name of characters that cannot go in it; for Brother machines it keeps only letters without accents, digits, `_` and `-`, and writes it underneath: «Saved as “…”». **Origin** and **Frame out on stops** are saved in the design.

## The right-hand column

![The right-hand column of the Export window, with its parts numbered](images/11-01-colonna-destra.en.png)

1. Stitches, colours and trims, size and time at the machine's speed: the file's figures (with repeats they count every copy).
2. The checks against the machine and the hoop, green, yellow or red: whether it fits the hoop, the jumps to snip by hand, the parts outside the hoop or its rounded corners ([1.5](01-05-frame-creator.en.md#rounded-corners-in-the-design)), the limits on stitches and colour changes, SEW over 12 colours. With a problem the button turns red, **Export anyway**: «The machine will probably reject this file».
3. The colour sequence on the machine, with the thread to load for each block:
   - DST and EXP store no colours: the machine stops at every change;
   - PES (v1) and PEC use Brother's table, JEF and SEW Janome's: next to the thread is the machine's colour with its ΔE; with PES above ΔE 10 the program warns;
   - **exact** if the file stores the exact threads;
   - VP3 and SEW have no stops: each one becomes a colour change to a thread that is almost the same, and the summary says so.

## Before you sew

In the left-hand column, under the options, the **Before you sew** box sums up what to prepare: **Fabric**, **Stabiliser**, **Topping**, **Needle point** and the metres of **Thread** («… m top, … m bobbin»). For special work it adds a warning: **CAP**, **APPLIQUÉ**, **FOAM 3D**, **LAYERED 3D**, **METALLIC THREAD**. The fabric and its values come from the fabric chosen for the design ([1.3](01-03-new-design.en.md#the-fabric)).

The **×** closes the box; it comes back the next time the window opens.

Below is the box **Also save the work sheet (PDF) beside the file**: the work sheet is explained in [11.2](11-02-worksheet.en.md).

## Pictures

In the **Pictures** section there are two PNGs: **Realistic picture**, the design as it will look sewn, and **Simple picture (lines)**, each stitch as a line in its thread's colour. The options: **Resolution** (300 dpi at the start; 150 for screens and e-mail; 100 to 2000), **Line width** of the simple picture (0.3 mm) and the background **Transparent**, **White** or **Fabric**.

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

1. Tick the **Fabrics** and the **Formats** (DST, PES, JEF, EXP, VP3, PEC, XXX, U01, TBF, SEW).
2. **Optimise every fabric**: on, each copy goes through **Optimise design** after the preset, and the result is kept only if it is better; off, the preset and the saving only.
3. In **Folder** press **Choose…**: the files are named design, hyphen, fabric, for example `fiore-cotton.pes`. Press **Export**.

**Locked**, **Don't optimise** and changes made by hand hold as in Optimise. **Stop** keeps the files already made; at the end a table gives the **Stitches** and **Trims** of each fabric. It is only in the desktop program.

## Common mistakes

- **«The machine does not see the file».** Look at the checks: an embroidery larger than the field, even slightly, or a name with odd characters.
- **«The DST lost its colours».** DST stores no colours. Load the threads in the order of the **Colour sequence on the machine**, or save the thread list beside it ([11.3](11-03-print-threadlist.en.md)).
- **«I exported the file and closed without saving».** The machine file is not enough to edit the design: always save the `.nsd` too with `Ctrl+S`.
