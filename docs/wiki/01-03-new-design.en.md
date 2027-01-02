# 1.3 New design, hoop and fabric

Before drawing, three things are decided: **the hoop**, that is the area the machine can embroider; **the fabric**, which sets density, underlay and compensations; **the thread weight**. They can be changed later too, but it is better to start right: the values the program gives new objects depend on the fabric.

## A new design

1. Choose **File ▸ New design** (`Ctrl+N`).
2. If the open design has unsaved changes, the program asks whether you want to lose them. Answer no if you want to save them first.
3. An empty canvas opens, named «Untitled».

A new design starts with:

- the hoop and machine chosen in the preferences (see «The machine for new designs» below); if you have chosen nothing, a 100 × 100 mm hoop;
- the fabric **Cotton**;
- **Back and forth** lock stitches at the start and the end of the design.

## The hoop

The design's hoop is the dashed rectangle (or oval) on the canvas. The design must stay entirely inside: what goes outside is reported in the **Issues** panel as «Outside the hoop».

### Choosing a hoop from the list

1. Open the **Hoop** list in the design bar (at the top, next to the fabric). The same list is in the properties panel, **Design** tab, **Hoop** section, under **Preset**.
2. Choose the hoop. The list has:
   - **My hoops**: the ones you made with **New hoop** (see below);
   - **My hoops (presets)**: the ones you made with the **Frame Creator** ([1.5](01-05-frame-creator.en.md));
   - **Generic**: common sizes, from 100 × 100 mm to 360 × 200 mm, plus a cap frame (Cap 130 × 60 mm) and a small one (Mini 70 × 70 mm);
   - the machines' hoops, grouped by brand.

Changing the hoop is undone with `Ctrl+Z` like any other change.

![The Design tab with the Hoop and Fabric & thread sections](images/01-03-disegno.en.png)

### A custom hoop for this design

In the **Hoop** section of the **Design** tab:

- **W** and **H**: width and height in millimetres;
- **Shape**: **Rectangle** or **Oval**. When width and height are equal, the **Oval** button is called **Round**: the hoop is a circle.

These sizes are for this design only. If you often use a hoop that is not in the list, make it one of your hoops: with **New hoop** below, or with the **Frame Creator** ([1.5](01-05-frame-creator.en.md)), which adds rounded corners, outer size, maker and code.

### My hoops

Your hoops stay in the program and appear under **My hoops** in every design.

**Making a hoop**

1. In the **Hoop** section of the **Design** tab press **New hoop**.
2. Fill in the window:
   - **Name**: required; without a name the **Save** button stays off;
   - **Width** and **Height**: in millimetres, as the hoop sits on the machine (at least 10 mm);
   - **Shape**: **Rectangle** or **Oval**;
   - **Kind**: **Flat** or **Cap frame**.
3. Press **Save** (or `Enter` in the name field).

The new hoop goes into **My hoops** and at once becomes the design's hoop.

![The New hoop window](images/01-03-nuovo-telaio.en.png)

**Editing or deleting a hoop**

When the design's hoop is one of yours, next to **New hoop** there is **Edit hoop**. It opens the same window with the hoop's data and the **Delete** button, which asks for confirmation.

Editing or deleting a hoop does not change designs already made: each design keeps its own sizes.

**The «Cap frame» kind**

A cap frame tells the program that the design goes on a cap. The program takes it into account:

- the overlap of the fills uses the fabric's value for caps: 0.4 mm with every fabric, while on flat hoops it is 0.2 or 0.4 mm depending on the fabric;
- the work sheet for the embroiderer shows the **CAP** box.

## The fabric

### Choosing the fabric

Open the fabric list in the design bar, or **Fabric** in the **Fabric & thread** section of the **Design** tab. There are thirteen fabrics:

Cotton · Polyester · Denim · Knit / Jersey · Piqué / Polo · Fleece · Towel / Terry · Organza / Sheer · Silk / Satin · Canvas · Leather / Vinyl · Felt · Cap / Structured

### What the fabric changes

Each fabric has its own starting values, taken from the technical literature of embroidery: density, underlay, pull compensation, overlap between objects, contour underlay on satins wide enough.

- **New objects** start from the chosen fabric's values. If you have calibrated the fabric (see below), your measured values go on top.
- **When you change fabric**, the new fabric's values go on every object of the design, **except the values you changed by hand**: those stay as you set them. The shapes of the objects do not change.

Changing the fabric is a single step to undo with `Ctrl+Z`.

### The box under the fabric

Under the fabric there is a box. Its first line says what the fabric does to the stitches, for example «Wider spacing (denim / heavy twill)». For **Cotton** and **Polyester** it says **Standard settings**.

Then the box reminds you what you need to embroider on that fabric:

- **Backing** (the stabiliser);
- **Topping** (the film over the fabric, for example on towel);
- **Needle**;
- **Smallest text**: the smallest letter height that still reads well.

Stabiliser, topping and needle also go onto the work sheet for the embroiderer.

### Calibrating the fabric

In the **Fabric & thread** section, the button next to the **Fabric** list (**Calibrate this fabric**) is for calibrating the fabric: you sew a swatch, measure it, and new objects start from your pull compensation. It is explained in chapter 10.

## The thread weight

In the **Fabric & thread** section, the **Thread** row chooses the weight new threads of the design start with («Weight of new threads»):

| Weight | Thread | Satin spacing | Needle |
|---|---|---|---|
| 75 | extra fine | 0.20 mm | 60/8 |
| 60 | fine | 0.35 mm | 60/8–65/9 |
| 40 | standard | 0.40 mm | 65/9–75/11 |
| 30 | heavy | 0.50 mm | 75/11–80/12 |
| 12 | very heavy | 0.80 mm | 100/16 |

The higher the number, the finer the thread. The weight belongs to the thread, not to the design: one design can have threads of different weights. The thread weight of the selected objects is changed in the **Selection** tab (chapter 9).

## The machine for new designs

If you always work with the same machine and the same hoop, make every new design start that way:

1. Open **Edit ▸ Preferences…** (`Ctrl+,`) and choose **Export**.
2. In **Machine for new designs**, under **New designs**, choose the machine.
3. Under **Hoop** choose the hoop new designs start in (the row appears when the machine has hoops).

![The preferences: Export and Machine for new designs](images/01-03-macchina-nuovi.en.png)

The choice applies to new designs. Each design keeps its own machine and hoop, which are changed in the **Design** tab (**Hoop** and **Machine** sections).

## The Design tab

In the properties panel, the **Design** tab has the settings of the whole design. The sections are, in this order:

| Section | Where it is explained |
|---|---|
| **Hoop** | [above](#the-hoop) |
| **Fabric & thread** | [above](#the-fabric) and [The thread weight](#the-thread-weight) |
| **Stitch processing** | **Basting** and **Knockdown**, in [6.4](06-04-knockdown.en.md#whole-design) |
| **Machine** | [11.1](11-01-export.en.md#the-machine) |
| **Stitch-out** | [8.8](08-08-optimise-settings.en.md) and [8.2](08-02-start-end.en.md) |
| **Time estimates** | below |
| **Path optimiser** | [8.8](08-08-optimise-settings.en.md) |
| **Fabric look** | below |
| **Design info** | below |

All the sections are saved with the design, except **Fabric look**.

### Time estimates

![The Design tab with Time estimates and Design info open](images/01-03-scheda.en.png)

They are used to work out the sewing time the program writes at the bottom ([10.4](10-04-simulation.en.md)).

| Field | Unit | What it does |
|---|---|---|
| **Speed** | spm (stitches per minute), at least 100 | How many stitches a minute the machine sews |
| **Trim time** | s | How long each thread trim takes |
| **Colour change** | s | How long each colour change takes |

The values change when you choose a machine in the **Machine** section. **Speed** becomes the machine's rated speed: 800 spm if it is not known. On a multi-needle machine a trim takes 3 s and a colour change 4 s. On a one-needle machine a trim takes 6 s and a colour change 40 s, because you change the thread yourself. With the **Ink/Stitch** choice the values are 700 spm, 10 s and 10 s.

Under the fields the program writes: «The rated top speed: dense designs with short stitches run slower. A one-needle machine waits for you to rethread at every colour change.»

### Fabric look

It only changes how you see the fabric on the canvas: it does not go in the file and is not exported. It stays on this computer, for every design. The section starts closed.

| Field | What it does |
|---|---|
| **Fabric colour** | Eight one-click colours: **Natural**, **White**, **Light grey**, **Charcoal**, **Black**, **Navy**, **Burgundy**, **Forest**. The last square opens any colour. It starts at **Natural** |
| **Texture** | The weave in the realistic view. **Auto — …** uses the weave of the design's fabric. The others are **Plain weave**, **Fine weave**, **Canvas**, **Organza**, **Twill**, **Jersey**, **Piqué**, **Fleece**, **Felt**, **Terry**, **Leather** and **None (plain colour)** |
| **Visible weave** | On (at the start): the weave is coarse enough to see when zoomed out. Off: the weave has the true thread size, and shows only close up |
| **In every view** | On (at the start): the fabric colour shows in the vector and stitch views too |

### Design info

The numbers of the whole design. The section starts closed. While the program counts, it writes «Counting…».

- **Objects** and **Dimensions** (width × height in mm).
- **Colours**, **Colour changes**, **Jumps**, **Trims**, **Stops** and **Stitches**.
- **Small stitches (removed)**: the stitches shorter than the **Min. stitch** of the **Stitch-out** section, which the program does not sew.
- **Min stitch length** and **Max stitch length**.
- **Filter stitches smaller than**: the **Min. stitch** of the **Stitch-out** section.

With up to 40 objects, **Each object (…)** shows the same numbers for every object. **Copy table** copies every object's info as a table, to paste into a spreadsheet.

## Example: a logo on a cap

![The 130×60 hoop and the Cap fabric box](images/01-03-esempio-cappellino.en.png)

1. `Ctrl+N` for a new design.
2. In the fabric list choose **Cap / Structured**.
3. If your cap frame is not in the list: **New hoop**, name «Cap 130×60», width 130, height 60, shape **Rectangle**, kind **Cap frame**, **Save**.
4. Read the box under the fabric: it tells you the backing, topping and needle to prepare.
5. Start drawing: the objects are born with the cap's values.

The sewing order of a cap is done by hand in the **Sequence**: **Optimise design** does not take it into account ([Optimise and caps](08-05-optimise-in-practice.en.md#optimise-and-caps)).

## Common mistakes

- **Changing the fabric at the end of the work.** Values changed by hand stay, all the others change: check the design again. Better to choose the fabric before drawing.
- **Choosing a small hoop and drawing past its edge.** The parts outside are reported in **Issues** as «Outside the hoop».
- **Entering the hoop's sizes the wrong way round.** Width and height are as the hoop sits on the machine.
- **Looking for a hoop you just made in a different group.** Your hoops are at the top of the list, in the **My hoops** and **My hoops (presets)** groups.
