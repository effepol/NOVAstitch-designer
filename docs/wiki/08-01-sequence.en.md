# 8.1 The Sequence panel

The **Sequence** panel is the list of the objects of the design **in the order the machine sews them**: the first at the top is the first sewn. Each row says how many stitches the object has, whether it has lock stitches, what happens after it (trim, jump, sewn through, stop), and has the eye and the lock.

It is for seeing and changing the sewing order, and for setting lock stitches and connections without opening the **Properties** panel.

You decide the order of the colours here, before **Optimise design**: you choose the order of the colours; Optimise finds the route ([8.6](08-06-before-optimise.en.md#1-decide-first-what-goes-underneath-and-what-goes-on-top)).

## Opening the panel

The **Sequence** is the first tab of the left panel, with the icon of a numbered list ([1.2](01-02-workspace.en.md)). It is always there: it does not close.

If the left panel is hidden, bring it back with **View ▸ Panels ▸ Layers panel**, or with `Ctrl+\`, which hides and shows both panels together.

With no objects the panel says: «No objects: the sewing sequence shows here.» At the bottom there is always the **Images** section, with the pictures to trace ([1.4](01-04-files.en.md#the-images-section)).

## What a row shows

A row is an object. A lettering is **one row**, named after its first line of text, with a small **T** in front; with an embroidery font it can be split into one row per letter ([see below](#letterings)). A **Split and direct** group is one row too ([5.3](05-03-split-direct.en.md)).

On the first line, from the left:

| Part | What it shows or does |
|---|---|
| **Handle** (the dots) | «Drag to change the sewing order» |
| **Eye** | Hides or shows the object: «Hide … (Alt-click: show only this)». Hidden objects are not sewn ([8.4](08-04-organize.en.md)) |
| **Lock** | Three states: **Free**, **Locked**, **Don't optimise**. A click moves to the next one; a right click opens the menu to choose ([8.4](08-04-organize.en.md#locking)) |
| **Number** | The object's place in the sewing order, from 1 |
| **Preview** | The object's shape, in its thread colour |
| **Name** | The object's name. A triangle before the name warns: «The sewn connection to the next object stays uncovered» ([8.2](08-02-start-end.en.md)) |

On the second line, at the right:

| Part | What it shows or does |
|---|---|
| **Stitches** | How many stitches the row has: «… stitches in this row». While the program is counting, «…» shows |
| **Start pin** | Only there if you chose by hand where the object starts. A click puts it back to automatic: «Start point set by hand: click to go back to automatic» |
| **End pin** | The same for the end: «End point set by hand: click to go back to automatic» |
| **Lock stitch at the start** | Green on, red off. A click turns it on or off: «Lock stitch at the start: on (click to turn it off)» |
| **Lock stitch at the end** | Like the start one, for the end of the object |
| **Connection after** | What the machine does between this object and the next. A click opens the menu **Trim**, **Jump**, **Sew through**, **Automatic** ([8.2](08-02-start-end.en.md#connections-between-objects)) |
| **Stop after** | The machine stops after the object. A click adds or removes it: «Stop after: no (click to add one)» |

The colour of the connection icon is that of its line on the canvas: red trim, blue jump, green sewn through; faint when the program chose it.

Every click on these icons is one `Ctrl+Z` step.

A lettering takes several places in the sewing order, one for each of its objects: that is why the row numbers can skip.

## Step by step: changing the order

1. Put the pointer on the row of the object to move.
2. Drag the row up or down.
3. Drop it on the upper half of another row: the object will be sewn **before** that one. On the lower half: **after**.
4. The row numbers change at once, and the design is computed again.

Dragging a group's row moves the whole group. For the other ways to change the order see [8.3](08-03-order.en.md).

## Selecting from the sequence

- A **click** on a row selects the object, like a click on the canvas.
- `Ctrl`+click or `Shift`+click adds the row to the selection, or takes it away if it is already selected.
- When you select an object on the canvas, its row lights up and the panel scrolls to it.
- A **locked** object is selected only from here; its row cannot be dragged.

## After Optimise

On an optimised design ([8.7](08-07-optimise-design.en.md)) there is one row for each object, even when Optimise sews it in several stretches: the mark on the row says «Split by Optimise into 3 stretches», and a click selects all the pieces. Optimise's order cannot be dragged: the program opens the **Design optimised** window («It is locked. To move it, change it, delete it or change the order, De-optimise first…»), with **De-optimise** and **Close**. All in [8.9](08-09-after-optimise.en.md).

## Groups

A group has a header row: the arrow to fold and unfold it, the name, how many rows it holds, up to five colours of its threads, the eye and the lock. The group's rows are below it, indented. Groups are explained in [8.4](08-04-organize.en.md#groups).

## Keys

With a row reached with the `Tab` key:

| Action | How |
|---|---|
| Select the row | `Enter`; on object rows also `Space` |
| Fold or unfold a group (on its header) | `←` and `→` |
| Rename a group (on its header) | `F2` |
| Show only one object | `Alt`+click on its eye |

## Example: sewing the outline after the fill

![The outline sewn before and after the fill, with the Sequence below](images/08-01-esempio-contorno.en.png)

1. Draw a filled circle and then, on its edge, a circle in running stitch ([3.3](03-03-shapes.en.md)).
2. In the **Sequence** the fill is row 1, the outline row 2.
3. As a test, drag the outline's row onto the upper half of row 1: now the outline is sewn first, and the fill covers it.
4. Press `Ctrl+Z`: the outline goes back after the fill.
5. Look at the fill's second line: the connection icon says what the machine does before the outline.

## Letterings

A lettering is a single row. With an embroidery font it can be split into characters:

1. Right-click the lettering's row.
2. Choose **Split into characters**.
3. In place of the lettering's row there are the rows of its letters, one per letter, named by the letter and the text, for example «A» · Anna.

It is one step of `Ctrl+Z`. A split lettering stays split: even if you change the text it does not go back to a single row, and the command no longer appears in the menu. The letters are sewn as before, each with its own S and E ([7.1](07-01-text.en.md#branching-letters-how-the-letters-are-sewn)). Outline fonts have no **Split into characters**.

## Common mistakes

- **«The order in the panel is upside down».** In the **Sequence** the first at the top is the first sewn: what is lower is sewn later, so on top.
- **«The numbers skip».** There is a lettering: one row, but one place for each of its objects.
- **«I click the lock stitches and nothing changes».** Lock stitches are made only if they are on for the whole design: **Design** panel, **Stitch-out** section, **Tie-in / tie-off**.
- **«A row has a faded name».** The object is hidden: click its eye.
- **«I cannot drag a row».** The design is optimised, or the object is locked: **De-optimise** ([8.9](08-09-after-optimise.en.md)) or unlock it.
