# 10.3 Patch grids

A **patch grid** repeats a design in rows and columns in the same hoop, to sew several patches in one go. The selected design stays where it is, as the first piece top left; the copies are placed beside it, to the right and downwards.

Each copy is an ordinary, independent object: you can change it without touching the others. The grid only remembers which objects sit in which piece, to decide the sewing order: which piece first, and whether to sew one colour at a time across all pieces or one whole piece at a time.

## Opening the panel

The grid is made in the **Patch** panel:

- **View ▸ Patch**: the panel is added to the tabs of the left panel, with a shield icon. The × on the tab closes it.

At the top of the panel are the library's **Base shapes** ([3.7](03-07-library.en.md)); below them, the **Grid of patches** section.

There is also **Object ▸ Create patch from selection**, at the bottom of the menu: it makes the grid with the settings written in the **Patch** panel. With nothing selected the item is off.

## Step by step

1. Select all the objects of the design to repeat: for example the background, the border and the lettering of a patch.
2. Open **View ▸ Patch**. The **Grid of patches** section says: «Select the design to repeat: it stays where it is as the first piece, top left.»
3. Write the **Rows** and the **Columns**. Below, the program says how many pieces there will be: «… pieces in all, the original included».
4. Write the **Horizontal gap** and the **Vertical gap**: the space between the edges of two neighbouring pieces.
5. Choose the **Order of the pieces** and the **Colours** (see below).
6. Click **Create patch**.

The copies take the object's name followed by their place in the grid, row and column: for example «Background 2.3» is the copy of Background in the second row, third column. A linked clone copied into the grid becomes an ordinary object.

The grid is one `Ctrl+Z` step.

If the grid goes beyond the hoop, the panel shows: «The patch goes … mm beyond the hoop across and … mm down. Centre it?», with the **Centre in the hoop** and **Leave it** buttons.

## The options

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Rows** | How many pieces up and down, the original included | 2 | 1 to 20 |
| **Columns** | How many pieces across, the original included | 2 | 1 to 20 |
| **Horizontal gap** | The space between the right edge of a piece and the left edge of the next | 5 mm | 2 mm or more |
| **Vertical gap** | The space between the bottom edge of a piece and the top edge of the one below | 5 mm | 2 mm or more |
| **Order of the pieces** | In what order the machine goes from one piece to the next | **Row by row** | **Row by row**, **Serpentine** |
| **Colours** | How the colours are grouped | **One colour at a time across all pieces** | **One colour at a time across all pieces**, **One whole piece at a time** |

At least two pieces are needed: with 1 row and 1 column **Create patch** stays off.

### The order of the pieces

- **Row by row**: the first row from left to right, then the second from left to right, and so on.
- **Serpentine**: the first row from left to right, the second from right to left, the third from left to right again. The machine does not have to go back to the left at every row.

### The colours

- **One colour at a time across all pieces**: the first colour on all the pieces, then the second on all the pieces, and so on. The colours come in the order they first appear. Fewer colour changes.
- **One whole piece at a time**: one piece with all its colours, then the next piece.

In both cases the pieces follow the chosen **Order of the pieces**. In the **Sequence** ([8.1](08-01-sequence.en.md)) the grid's objects are all together, where the first of them was.

## The grids in the design

Under **Create patch**, the panel lists the **Patches in the design**. For each grid:

| Part | What it shows or does |
|---|---|
| «Patch … × …» | The rows and columns of the grid |
| **Order of the pieces** | Changes the order of the pieces of this grid |
| The two colour choices | **One colour at a time across all pieces** and **One whole piece at a time**, each with how many colour changes the grid makes («… colour changes») and the design's sewing time with that choice («about … min»). A click chooses |
| **Centre in the hoop** | Moves the whole grid to the centre of the hoop |

Each change is one `Ctrl+Z` step, and puts the grid's objects back in order in the **Sequence**.

When you change the order or the colours of a grid, or centre it:

- grid objects you have deleted leave the grid; a grid left with no objects disappears;
- an object that is in no grid, sewn after the grid's first object and with its centre inside the grid, joins the piece where its centre lies. That way you can add to a piece, for example, a different name for each patch.

The rows, columns and gaps of a grid already made cannot be changed: undo with `Ctrl+Z` and make the grid again.

## Example: six round patches

![Six round patches in the centre of the hoop](images/10-03-esempio-sei-toppe.en.png)

1. Draw a 30 mm circle with a satin border, or take the **Circle** from the **Base shapes** with **Width** and **Height** `30` ([3.7](03-07-library.en.md)). Choose a hoop big enough for six circles ([1.3](01-03-new-design.en.md#the-hoop)).
2. Select the background and the border.
3. Open **View ▸ Patch**. In **Grid of patches** write **Rows** `2`, **Columns** `3`: «6 pieces in all, the original included».
4. Leave the gaps at 5 mm, **Row by row** and **One colour at a time across all pieces**.
5. Click **Create patch**. The copies appear to the right of and below the circle.
6. In **Patches in the design** compare the colour changes of the two colour choices.
7. Click **Centre in the hoop**.

## Common mistakes

- **«Create patch is greyed out».** Nothing is selected, or the rows and columns make only one piece.
- **«The program says: The patch cannot be created».** A selected object is already in another patch grid: an object can be in one grid only.
- **«The grid goes beyond the hoop».** Click **Centre in the hoop**. If it still goes beyond, the grid is bigger than the hoop: remove a row or a column, reduce the gaps, or choose a bigger hoop.
- **«I changed one piece and the others did not change».** The copies are independent objects, not clones: change the other pieces one by one, or select them all together.
- **«I changed the Rows but the grid already made does not change».** The fields apply to new grids. Undo with `Ctrl+Z` and make the grid again.
- **«Object ▸ Create patch from selection made a 2 × 2 grid».** The command uses the settings of the **Patch** panel: write them there first.
