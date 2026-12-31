# 11.2 The work sheet

The **work sheet** is an A4 page in PDF for the embroiderer. It says what to prepare before sewing: the fabric, the stabiliser, the topping, the needle, the hoop. It shows the preview of the embroidery and, for each colour block, the thread, the stitches, the trims and the metres of top and bobbin thread.

The sheet is made in two ways: from the menu, whenever you want; or by itself, beside the machine file, every time you export.

## Making the sheet

- **File ▸ Print / PDF…** (`Ctrl+P`): the program asks where to save the PDF and suggests the project's name, for example `crest.pdf`;
- with the export: in the **Export** window ([11.1](11-01-export.en.md)) turn on **Also save the work sheet (PDF) beside the file**. When you export a machine file, the sheet is saved in the same folder, with the same name and the `.pdf` extension: `crest.dst` → `crest.pdf`.

The program does not open the system's print window: it writes the PDF straight away and says «Work sheet saved: …». To have it on paper, open the PDF and print it ([11.3](11-03-print-threadlist.en.md)).

The sheet is written in the program's language.

## Step by step

1. Choose the design's fabric ([1.3](01-03-new-design.en.md#the-fabric)): stabiliser, topping and needle point come from there.
2. If you use a metallic thread, set its **Type** to **Metallic** in the **Thread colours** window ([9.1](09-01-colours.en.md#a-row-of-the-list)).
3. Press `Ctrl+P`.
4. Choose the folder and save.
5. Open the PDF and check the sheet before giving it to the embroiderer.

## Keys

| Action | How |
|---|---|
| Save the work sheet | `Ctrl+P` |

## What is on the sheet

### At the top

The logo, «NOVAstitch Designer» and the title **Work sheet**. Below, two columns:

| Line | What it says |
|---|---|
| **File** | The name of the machine file; from the menu, the name of the `.nsd` project |
| **Size** | Width × height of the embroidery, in mm |
| **Stitches**, **Jumps**, **Trims**, **Colour changes** | The figures of the embroidery |
| **Fabric** | The chosen fabric; without a fabric from the list, for example «Cotton (no preset)» |
| **Stabiliser** | Type and weight, for example «Tear-away, medium» |
| **Topping** | For example «Water-soluble film» or «None» |
| **Needle** | The needle size and the point: «normal point» or «ballpoint» |
| **Hoop** | The name and size of the hoop |

Without a fabric from the list, **Stabiliser** and **Topping** show «—». The point is ballpoint when the fabric asks for it (knits) or when there is foam.

### The boxes

For special work the sheet has a box with a red border:

| Box | When | What it says |
|---|---|---|
| **CAP** | The hoop is for caps ([1.3](01-03-new-design.en.md#the-hoop)) | |
| **APPLIQUÉ** | There is an appliqué ([6.1](06-01-applique.en.md)) | «Spray adhesive, tack-down.» |
| **FOAM 3D** | There is foam ([6.2](06-02-foam.en.md)) | «Ballpoint needle, softer tension, never hoop the foam, not for children's clothes.» |
| **LAYERED 3D** | There is a layered 3D ([6.3](06-03-layered.en.md)) | |
| **METALLIC THREAD** | An object uses a thread of type **Metallic** | «Special needle. Silicone the thread: thread in a plastic bag, silicone spray, shake, then thread the machine.» |

Only visible objects count.

### The preview

Below is the embroidery drawn with its stitches. If it fits on the page, it is at 1:1: «Preview at 1:1 (actual size)». If it does not fit, it is reduced and the scale is written in red, for example «Reduced preview: scale 1:1.50 (67%)».

### The colour table

One row for each colour block, in sewing order. A thread used twice has two rows.

| Column | What it says |
|---|---|
| **No.** | The number of the block |
| **Colour** | The colour square, then brand, code and name of the thread |
| **Stitches** | The block's stitches |
| **Trims** | The block's trims |
| **Wt.** | The thread weight ([9.3](09-03-thread-weight.en.md)) |
| **Needle** | The needle for that thread. If it differs from the needle on the **Needle** line at the top, it is red with a «!» in front |
| **Top m** | The metres of top thread |
| **Bobbin m** | The metres of bobbin thread |

The last row, **Total**, adds up stitches, trims and metres. If the rows do not fit on the first page, the table goes on on the second, titled «colour table (continued)». At the bottom of each page: «Page 1 of 2».

The sheet does not give the sewing time: you find it in the **Export** window ([11.1](11-01-export.en.md#the-right-hand-column)).

## The needle

The needle depends on the thread weight:

| Weight | Needle |
|---|---|
| 75 | 60/8 |
| 60 | 65/9 |
| 40 | 65/9–75/11 |
| 30 | 75/11 |
| 12 | 100/16, with the note «Burmilana 12: tension on the top thread only» |
| metallic thread | «special needle» |

The needle on the **Needle** line at the top is the one of the heaviest thread of the job (the weight with the lowest number), not counting metallic threads.

## The options

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Also save the work sheet (PDF) beside the file** (**Export** window) | At every export of a machine file, also saves the sheet beside the file | off | on, off |
| **Type** (**Thread colours** window, for each thread) | «Metallic thread: the work sheet says «special needle» and «silicone the thread»» | Standard | **Standard**, **Metallic** |

The box in the **Export** window appears only when a machine format is chosen, and the program remembers it.

## Example: an embroidery with metallic thread

![The badge, the Metallic gold thread and the work sheet](images/11-02-esempio-metallico.en.png)

1. In the **Thread colours** window set the **Type** of the gold thread to **Metallic**.
2. Press `Ctrl+E`, choose **.DST** and turn on **Also save the work sheet (PDF) beside the file**.
3. Click **Export crest.dst** and save on the USB stick.
4. Next to `crest.dst` you find `crest.pdf`.
5. Open it: there is the **METALLIC THREAD** box, and in the table the gold thread's row has «! special needle» in red.

## Common mistakes

- **«I press Ctrl+P and the print window does not open».** `Ctrl+P` saves the sheet as PDF. To print it, open the PDF.
- **«The File line has the .nsd name, not the DST's».** From the menu the sheet uses the project's name. To have the machine file's name, make the sheet with the export.
- **«I exported a ZIP and there is no sheet».** The sheet beside the file is saved only with **One file**. With ZIP, make the sheet with `Ctrl+P`.
- **«I can't see the work sheet box».** A format that is not for the machine is chosen (a picture, a thread list, the SVG): choose a machine format.
- **«Fabric: Cotton (no preset)».** The design has no fabric from the list: choose one ([1.3](01-03-new-design.en.md#choosing-the-fabric)), and the sheet also gives stabiliser and topping.
- **«There is an exclamation mark in the Needle column».** That thread wants a different needle from the job's: change the needle for that colour, or use threads of the same weight.
- **«The metallic thread box is missing».** The thread's **Type** is still **Standard**.
