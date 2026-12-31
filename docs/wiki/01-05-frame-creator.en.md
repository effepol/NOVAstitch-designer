# 1.5 Frame Creator

The **Frame Creator** makes hoops of your own, fuller than those of the **New hoop** window ([1.3](01-03-new-design.en.md#my-hoops)): besides sizes and shape, rounded corners, the outer size, the maker and the code. You draw them, try them over the open design and save them with a name. Then you find them in the hoop lists, in the **My hoops (presets)** group.

## Where it is

**Tools ▸ Frame Creator**. A new tab opens in the left panel, beside the sewing sequence and the issues; the design stays open beside it. To close it, press the × on the tab. If you close it and open it again while the program is running, you find your work as you left it.

When the design's hoop is one of your presets, **Edit hoop** in the **Hoop** section of the **Design** tab opens the Frame Creator on that hoop.

## The four steps

At the top there are four buttons: **Open**, **Draw**, **Try**, **Save**. They work as in the Variety Creator ([4.11](04-11-variety-creator.en.md#the-four-steps)): forward and back with the buttons at the bottom or with a click on the step; **Undo in the preset** and **Redo in the preset** beside the name; «not saved» while there are changes to save.

### 1. Open

![The Open step, with the search among the program's hoops](images/01-05-apri.en.png)

- **New hoop**: a 150 × 150 mm rectangle, with no name;
- **From the design's hoop**: the sizes of the open design's hoop, with no name;
- **Copy of a NOVAstitch hoop**: the program's 137 hoops, grouped by maker. Type part of the name in the **Find a hoop** field (for example «Bernina» or «oval»): only those that contain it remain. A click opens a copy, with «(copy)» in its name: the program's hoops cannot be changed;
- **My presets**: your saved hoops. A click opens one; the bin deletes it, after a question. The designs that use it do not change;
- **Open a file…**: a hoop from a `.nsd` preset file; **Reload** reads the preset folder again.

### 2. Draw

![The Draw step: the hoop to scale, with rounded corners and outer size](images/01-05-disegna.en.png)

At the top is the hoop drawn to scale, with the sizes of the sewing area. Below:

- **Shape**: **Rectangle** or **Oval or round** (a circle when width and height are the same);
- **Sewing area**: **Width** and **Height** in mm, from 10 to 2000, as the hoop sits on the machine, seen from above. Only this counts: the embroidery must fit inside it;
- **Corner radius** (rectangle only): rounds the four corners of the area, at most half the shorter side;
- **Swap width and height**: turns the hoop a quarter turn, outer size included;
- **Outer size**: with **Give the outer size** on, you type the hoop's overall size (at first the area plus 40 mm). It is information only: in the drawing it is dashed;
- **Kind**: **Flat** or **Cap**;
- **Maker and code (optional)**: the hoop's maker and the maker's code.

### 3. Try

![The Try step: the hoop tried over the design, one object sticks out](images/01-05-prova.en.png)

The hoop you are making is drawn in red over the design, which does not change. It starts at the top left corner of the design's hoop: the objects stay where they are.

The panel says whether the design fits:

- **The whole design fits**;
- **Objects that stick out**, with their names (the first 8, then «and … more»). An object that sticks out only at the rounded corners is marked «(only at a corner)»;
- **In the middle of the hoop it would fit: move it in the design**, when the design is smaller than the hoop but in the wrong place.

**Use in this design** makes this hoop the design's hoop, in one step: **Undo** in the design (`Ctrl+Z`) goes back to the hoop before.

### 4. Save

![The Save step](images/01-05-salva.en.png)

As in the Variety Creator ([4.11](04-11-variety-creator.en.md#4-save)): the **Name** (and the one in the other language, optional), **Description, author and licence**, the **Check**, then **Save**; in the program installed on the computer also **Save a copy…**, to give the hoop to others in a `.nsd` file. The Frame Creator's check also says:

- **Same size as “…”**, a warning, when another hoop (yours or the program's) has the same area, shape, radius and kind;
- that the radius is more than half the shorter side, and which radius is used;
- that the outer size is smaller than the sewing area.

## Your hoops in the design

Once saved, the hoop appears in the **Hoop** list of the design bar and in **Preset** in the **Hoop** section, in the **My hoops (presets)** group. Choosing it puts it in the design, like **Use in this design**.

When you save a design that uses one of your hoops, the `.nsd` file carries a copy of it, so that another computer has it too ([12.4](12-04-nsd-format.en.md#preset-files)). Your hoops are kept in the same folder as the varieties ([4.11](04-11-variety-creator.en.md#where-saved-varieties-are-kept)).

## Rounded corners in the design

![An object in the rounded corner, flagged in the issues](images/01-05-angoli.en.png)

When the design's hoop has rounded corners, the canvas draws them with a grey line. An object sewn outside the corners too appears in the **Issues** panel as **Outside the hoop's corners**, with the radius: move it or make it smaller.

The **Export** window says so too, among its checks: **Outside the hoop's corners**, with the objects' names (the first three, then how many more) and the radius. It is a yellow warning: the file is exported all the same. The check is there with a machine format and a single copy ([11.1](11-01-export.en.md)).

![The rounded-corners warning in the Export window](images/01-05-esporta.en.png)

## Example: a rounded square hoop

![Try: the red hoop over the design](images/01-05-esempio-quadrato-stondato.en.png)

1. **Tools ▸ Frame Creator**, then **New hoop**.
2. **Width** 80, **Height** 80, **Corner radius** 15.
3. Go to **Try**: the red hoop appears over the design and the panel says which objects stick out.
4. Go to **Save**, type «Rounded square 80» and press **Save**.
5. It is now in the **Hoop** list, in the **My hoops (presets)** group.

## Common mistakes

- **The radius does not go past a certain value.** The radius goes at most to half the shorter side: beyond that the hoop would be an oval. For a round hoop choose **Oval or round**.
- **The design «sticks out» but the hoop is big enough.** The tried hoop starts at the top left corner: if the panel says «In the middle of the hoop it would fit», move the design (for example with **Centre in hoop**, in the fixed row).
- **Changing one of the program's hoops.** You cannot: open it with **Copy of a NOVAstitch hoop** and save it under another name.
- **Relying on the outer size.** The program checks only the sewing area: the outer size is information.
