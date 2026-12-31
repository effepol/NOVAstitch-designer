# 1.4 Opening, saving, importing

## The project format: .nsd

NOVAstitch Designer saves projects as **`.nsd`** files. A `.nsd` file holds the whole design: shapes, stitch types and their settings, threads, sewing order, hoop, fabric, machine and the pictures to trace.

It is a readable text file (JSON), with a public schema: it is meant as an open format for editable embroidery. A machine embroidery file (DST, PES…) holds only the stitches; the `.nsd` holds the design the stitches are computed from. **Always keep the `.nsd`**: it is your work.

## Saving

| Command | Key | What it does |
|---|---|---|
| **File ▸ Save** | `Ctrl+S` | Saves the design to its `.nsd` file. The first time it asks for a name |
| **File ▸ Save as…** | `Ctrl+Shift+S` | Always asks for a new name |

The file is written in two steps (first a temporary copy, then in place of the old one): if something goes wrong while saving, the previous file stays intact.

**Save** also asks for a name when the design does not come from a `.nsd` (a new design, an embroidery file opened): the name chosen is always a `.nsd`. If you do not type the extension, the program adds `.nsd`.

In the design bar, next to the name, **Saved** or **Edited** say whether there are changes not yet in the file.

## Opening

1. Choose **File ▸ Open…** (`Ctrl+O`).
2. Choose the file. The **All supported** filter shows every file the program can open from here. The other filters separate NOVAstitch projects, **Filum project**, **Ink/Stitch SVG** and **Embroidery files**.

What happens depends on the kind of file:

| File | What happens |
|---|---|
| `.nsd` project | Replaces the open design (if there are unsaved changes, it asks first) |
| Embroidery file (DST, PES, JEF, EXP, VP3…) or SVG | If the canvas is empty it becomes the design; if there is already a design, it is **added** to the open design, as with Import |
| Picture (PNG, JPG, WEBP, BMP, GIF) | Becomes a reference picture, to trace over ([see below](#pictures-to-trace)) |
| Thread list (TXT, COL, EDR, INF) | You cannot choose it in **File ▸ Open…**: drag it onto the program's window. The window opens to apply those colours to the design's threads (chapter 9) |

A file also opens with a double-click (see [1.1](01-01-installation.en.md#the-files-the-program-opens)). Dragging a file onto the program's window instead **imports** it: it adds it to the open design, even when it is a `.nsd`.

### A preset file

A `.nsd` file can hold presets instead of a design: frames, varieties, thread charts ([12.4](12-04-nsd-format.en.md#preset-files)). If you open it with **File ▸ Open…** or drop it on the window (in the program installed on the computer, also with a double click on the file), the program does not open it as a design: the **Install presets** window opens. «The open design does not change.»

1. Each preset has a tick box, its name, what it is, its author and its licence. **All** and **None** tick or clear every box.
2. The program says whether you have a preset already («You have it already, the same»), whether you have another version of it (**Update** or **Keep mine**), or whether you already have a different preset with the same name (**Add under another name** or **Replace mine**).
3. Press **Install**. The presets go among your presets.

### A font file

A `.nsd` file can also hold a font for lettering, exported from the Font Creator. If you open it with **File ▸ Open…**, double-click it or drop it on the window, the **Font to install** window opens ([7.3](07-03-font-creator.en.md#installing-a-nsd-font)). The open design does not change.

### The examples

**File ▸ Open an example…** opens one of the example designs of **Optimise design** ([8.5](08-05-optimise-in-practice.en.md)). The example opens as a new design: to repeat the test, open it, press **Optimise** and compare.

### A file made by a newer version

If the `.nsd` was written by a newer version of NOVAstitch Designer, the program opens it **read-only** and says so with a warning. **Save** asks for a new name (it offers «name (copy)») and never writes over the original file.

### A damaged file

If a file cannot be read, the program shows «Damaged file» with the file's name, and the open design stays as it was.

## Importing

Importing **adds** the contents of a file to the open design, instead of replacing it.

1. Choose **File ▸ Import artwork or embroidery…** (`Ctrl+I`), or the **Import artwork or embroidery file** button at the bottom of the toolbar.
2. Choose the file: an SVG, an embroidery file or a picture.

The imported objects are placed in the centre of the hoop and stay selected, so you can move or resize them at once. Threads of a colour the design already has are shared, not doubled.

### Vector artwork (SVG)


The shapes and lines of the SVG file come in as **vector paths**: objects with the file's shape, colour and name, but **with no stitches**. They are not sewn until you choose the stitch: you decide how each shape is embroidered.

- On the canvas a path is a thin line in its colour; inside closed shapes there is a light veil of the same colour. An open line is never filled.
- Each colour of the file becomes a thread of the design.
- A filled shape made of several separate parts becomes one object per part, each with its own holes: this way each part can be directed and ordered on its own. The fill and the outline of one element become two objects.
- The file's texts become the letters' paths, not editable lettering.

Only the elements that already carry Ink/Stitch or NOVAstitch stitch settings in the file stay embroidery, with their settings; all the others come in as paths.

#### From path to embroidery

1. Import the SVG: the shapes come in as paths, selected.

   ![Step 1: an imported SVG, the paths as lines with the veil](images/01-04-svg-tracciati.en.png)

2. Select a path. In the **Properties** panel, among the **Stitch options**, **No stitches (guide)** is chosen ([4.1](04-01-properties.en.md#changing-the-stitch-type)).

   ![Step 2: the path selected, with No stitches (guide)](images/01-04-svg-proprieta.en.png)

   1. **No stitches (guide)**, chosen: the path is not sewn.

3. Click the card of the stitch you want, for example **Tatami** for a closed shape or **Run** for a line. You can also use the stitch type buttons in the context bar, with several paths selected together. The path becomes embroidery.

   ![Step 3: the shape turned into a tatami](images/01-04-svg-ricamo.en.png)

4. Do the same with the other paths. Those you leave with no stitches stay on the canvas as guides and are not sewn.

### Embroidery files (DST, PES…)

An embroidery file holds stitches, not shapes. The program reads it like this:

- each colour block becomes an object of the **Manual** kind, with the stitches exactly as in the file;
- no lock stitches are added: the file's are already in the stitches;
- when the file becomes a new design, the hoop takes the size of the embroidery plus 5 mm on each side (at least 50 × 50 mm).

This way the embroidery can be moved, rotated, recoloured, reordered and exported again, but its stitches are not recomputed like those of a shape.

DST and EXP files hold no colours: to give them back you need the thread list that came with them (chapter 9).

## Pictures to trace

A reference picture is a drawing or a photo placed on the canvas to trace over it with the drawing tools. **It is never stitched.** The pictures are saved in the `.nsd` project.

### Adding a picture

In one of these ways:

- the **Add a picture to trace** button in the **Images** section of the left panel;
- **File ▸ Add reference picture…**, or the same item in the right-click menu on empty canvas;
- dragging the picture onto the canvas and dropping it on the **Reference picture** zone;
- the **Add a reference image** button in the toolbar;
- **File ▸ Open…** or **File ▸ Import artwork or embroidery…** choosing a picture;
- pasting it with `Ctrl+V` (a picture copied from another program).

Formats: PNG, JPG, WEBP, BMP, GIF.

The picture is placed in the centre of the hoop (or where you dropped it), four fifths the size of the hoop, at 60 % opacity, behind the stitches, and goes straight into **adjusting**.

![A picture just added, being adjusted](images/01-04-immagine.en.png)

### Adjusting the picture

While adjusting, the picture has a blue frame with handles, and above the canvas there is a bar with:

| Command | What it does |
|---|---|
| Opacity | The slider sets how much the picture shows |
| **Behind** / **Over** | Behind the stitches, or over them, like tracing paper |
| Grey | Shows the picture in grey: the thread colours stand out against it |
| Mirror | Mirrors the picture left to right (useful to trace from the back) |
| **W**, **H** | Width and height in millimetres (they keep the proportions) |
| Fit the hoop | Puts the picture in the centre of the hoop, nine tenths the size of the hoop and straight |
| Straighten | Puts the rotation back to 0° |
| Lock | The picture stays put and can no longer be picked with the mouse |
| Remove | Removes the picture (`Del`) |
| **Done** | Ends the adjusting (`Enter`) |

With the mouse and the keyboard:

| Action | How |
|---|---|
| Move | Drag the picture |
| Resize | Drag a corner |
| Rotate | Drag the round knob above the frame |
| Nudge | Arrows: 0.5 mm; with `Shift`: 5 mm |
| Finish | `Enter`, `Esc`, or a click outside the picture |
| Remove | `Del` or `Backspace` |

To adjust a picture again, double-click it with the **Select** tool. A locked or hidden picture is not picked by the double-click: unlock it or show it first, from the **Images** section.

### The Images section

In the left panel, below the sequence, the **Images** section lists the design's pictures. For each one: preview, name, opacity, and the buttons to **lock** it, **hide** it, move it **up** (drawn later) or **down** (drawn earlier), **remove** it.

## Example: tracing a logo

![The reference logo and the outline drawn over it](images/01-04-esempio-ricalcare.en.png)

1. `Ctrl+N` for a new design, then choose hoop and fabric ([1.3](01-03-new-design.en.md)).
2. Drag the logo file onto the canvas, onto the **Reference picture** zone.
3. Type in **W** the width the embroidery must have, in millimetres.
4. Lower the opacity enough to see well the lines you will draw over it.
5. Press **Done**, then **Lock** from the **Images** section: this way the picture does not move while you draw.
6. Draw the shapes over the picture with the pen and the other tools (chapter 3).
7. `Ctrl+S` to save the `.nsd` project: the picture stays in the project.

## Common mistakes

- **Opening a DST to «edit» it and expecting the shapes.** An embroidery file becomes manual stitches: for an embroidery with editable shapes you need the `.nsd` it was made from.
- **Opening an embroidery file while a design is already there.** The embroidery is added to the open design. To have it on its own, first open a new design (`Ctrl+N`).
- **Handing over only the machine file.** Always keep the `.nsd` too: without it, future changes are made on the stitches.
- **The picture moves while you draw.** Lock it from the **Images** section.
- **Double-clicking the picture does nothing.** The picture is locked or hidden, or the **Select** tool is not active.
