# 4.11 Variety Creator

A **variety** decides where the needle points fall in a tatami or a satin: the stitch lengths along each row, and how far each row is shifted from the one before ([4.7](04-07-varieties.en.md)). With the **Variety Creator** you make your own: you draw them, try them on the open design and save them with a name. Then you find them in the **Choose…** window of the **Variety** row of every object, under **Mine**.

## Where it is

**Tools ▸ Variety Creator**. A new tab opens in the left panel, beside the sewing sequence and the issues; the design stays open beside it. To close it, press the × on the tab. If you close it and open it again while the program is running, you find your work as you left it.

In the properties panel of a tatami or a satin, in the **Variety** row, the **Create variety** button opens the Variety Creator with that object's variety already in it.

## The four steps

At the top there are four buttons: **Open**, **Draw**, **Try**, **Save**. You move forward with the button at the bottom right and back with the one at the bottom left, or with a click on the step. Until you have opened or created a variety, the other three steps are off.

Beside the variety's name there are **Undo in the preset** and **Redo in the preset**: they undo changes to the variety, not to the design. In the **Draw** and **Save** steps `Ctrl+Z` and `Ctrl+Y` also act on the variety; in the **Try** step they act on the design. While the variety has unsaved changes, «not saved» is written beside its name.

### 1. Open

![The Open step, with the program's varieties to copy](images/04-11-apri.en.png)

Choose where to start from:

- **New for tatami** or **New for satin**: a new variety, with 4 mm stitches and two rows, the second shifted by half;
- **From the selected object**: the variety of the first tatami or satin selected in the design. If no selected object has a variety, the program says so;
- **Copy of a NOVAstitch variety**: opens the list of the program's varieties and carvings, grouped as **Tatami**, **Carving** and **Satin**. At the top you can search («Search by name or family») or pick a family in the menu (**All of them** shows them all). The program's own cannot be changed: a click opens a copy, with «(copy)» in its name;
- **My presets**: your saved varieties. A click opens one; the bin deletes it, after a question. The designs that use it do not change;
- **Open a file…**: a variety from a `.nsd` preset file, for example one you were given. If the file holds more than one, the program asks which;
- **Reload**: reads the preset folder again.

If you are working on a variety with unsaved changes and open another, the program first asks whether to save.

### 2. Draw

![The Draw step: lengths, rows and sample](images/04-11-disegna.en.png)

1. The **stitch lengths** along a row.
2. The **rows**, to drag to move the needle points.
3. The **sample** sewn by the engine, which changes as you work.

**Needle points** (tatami only): **By rows** for a variety made of lengths and shifts, **Carving** for an engraved pattern (below).

**Stitch lengths** has three choices:

- **The object's**: the variety does not change the length; the object keeps its own;
- **In sequence**: one or more lengths in mm, which follow one another along every row, then start again. The **+** adds one; the × beside a length removes it;
- **Random**: lengths picked at random between a minimum (**from**) and a maximum (**to**).

**Shift from row to row** has the same three choices. With **In sequence** the drawing shows the rows with their needle points:

- drag a row left or right to shift it; with `Shift` the shift is finer;
- or click a row and use the `←` and `→` arrows; `Alt+↑` and `Alt+↓` move it up or down in the list;
- the **Row n, shift** field gives the shift of the chosen row, as a percentage of the sequence of lengths;
- **Add**, **Duplicate**, **Remove**, **Up** and **Down** act on the chosen row;
- **There and back** repeats the rows backwards, for a zigzag pattern.

The pale rows are the repeat: after the last row it starts again from the first.

With **Random** you type the smallest and largest shift, as a percentage.

**The sample.** Below, the engine sews a test piece with the variety: a 24 × 16 mm rectangle for tatami, a 24 × 12 mm column for satin. In **Sample size** you can change its size, the row distance and (for tatami) the angle: these values are for the sample only and do not go into the variety.

**Carving.** With **Needle points ▸ Carving** you choose the **Pattern** (Diamonds, Waves, Chevrons, Bricks, Circles) and the **Size**. **Keep the object's**, on, leaves each object its own pattern size; off, you type a size in mm.

![Carving in the Variety Creator](images/04-11-carving.en.png)

### 3. Try

![The Try step: the variety applied to a tatami in the design](images/04-11-prova.en.png)

1. Select one or more objects in the design of the variety's kind: tatami for a tatami variety, satin for a satin one. The panel says how many there are, and how many other selected objects are left as they are.
2. Press **Apply**.

The variety goes on the objects in one step: **Undo** in the design (`Ctrl+Z`) takes it away. Locked objects do not change. If the objects already have that variety, the panel says so and nothing changes.

If an object had **Random** on ([4.7](04-07-varieties.en.md#random)), the variety turns it off; only the lengths or shifts that the variety itself gives as **Random** stay random. The same goes for a click in **My varieties**.

If the variety has a wrong value (see **Save**), **Apply** stays off.

### 4. Save

![The Save step, with a warning about short stitches](images/04-11-salva.en.png)

1. Type the **Name**. You can add the name in the other language (optional).
2. In **Family** choose where the «Choose…» window lists it, or **None**.
2. In **Description, author and licence** you can say who made it and what others may do with it: **CC0-1.0**, **CC-BY-4.0**, **CC-BY-SA-4.0**, or **Other…** with your own text («All rights reserved» to begin with). If the variety is a copy of one of the program's, its licence stays: «It comes from the NOVAstitch variety you copied and cannot be changed.»
4. Look at the **Check**:
   - ✕ an error: it must be corrected, and **Save** stays off;
   - ⚠ a warning: you can save all the same;
   - ✓ **All right**.
5. Press **Save**.

In the program installed on the computer there is also **Save a copy…**: it saves the variety in a `.nsd` file to give to others. Whoever opens it installs it ([12.4](12-04-nsd-format.en.md#preset-files)).

The Variety Creator has three warnings:

| Warning | When |
|---|---|
| **Short stitches** | A length under 1 mm |
| **Long stitches** | A length over 7 mm |
| **Needle points one under the other** | For 3 rows or more the needle points fall within 0.3 mm of those of the row before: a groove may form |

The name cannot be that of one of the program's varieties, nor that of another of your own.

## Your varieties in the design

![The Variety row in the properties panel and the varieties window on Mine](images/04-11-mie.en.png)

1. **Choose…**: in the varieties window, **Mine** shows your varieties of the object's kind. A click applies one to the selected objects ([4.7](04-07-varieties.en.md#choosing-a-variety)).
2. **Create variety**: opens the Variety Creator with the object's variety.

When you save a design that uses one of your varieties, as you saved it, the `.nsd` file carries a copy of it, so that another computer has it too ([12.4](12-04-nsd-format.en.md#preset-files)). The stitches do not depend on the copy: the variety's values are written in the objects. Opening the design does not add the variety to your presets.

## Where saved varieties are kept

In the program for Windows and Linux your varieties are `.nsd` files in the `preset` folder of the program's data:

- Windows: `%APPDATA%\app.novastitch.designer\preset\`
- Linux: `~/.config/app.novastitch.designer/preset/`

The **Open the folder** button, in the **Open** step, creates it if missing and shows it. The same folder holds the Frame Creator's hoops ([1.5](01-05-frame-creator.en.md)). In the web version they are kept in the browser's storage.

## Example: a brick tatami

![The tatami before and after the brick variety](images/04-11-esempio-mattoni.en.png)

1. **Tools ▸ Variety Creator**, then **New for tatami**.
2. In **Stitch lengths**, with **In sequence**, press **+** and type 2 in the second length: now the stitches are 4 mm, 2 mm, 4 mm…
3. There are already two rows, the second shifted by 50 %: in the sample the needle points make a brick wall.
4. Select a tatami in the design, go to **Try** and press **Apply**.
5. Go to **Save**, type «Short bricks» and press **Save**. It is now in **Mine**, in the **Choose…** window of every tatami.

## Common mistakes

- **«Apply» is off.** No object of the right kind is selected in the design (a tatami for a tatami variety, a satin for a satin one), or the variety has an error: look at the **Save** step.
- **Lengths and shifts all «The object's».** The variety would change nothing: the check asks you to choose at least one.
- **Changing one of the program's varieties.** You cannot: open it with **Copy of a NOVAstitch variety** and save it under another name.
- **Undoing with `Ctrl+Z` in the wrong step.** In **Draw** and **Save** `Ctrl+Z` undoes in the variety; to take a variety off the design, undo from the **Try** step or from the design.
