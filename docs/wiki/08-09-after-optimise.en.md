# 8.9 After Optimise: Sequence, De-optimise, fabric

An optimised design is sewn as it is. This page explains what changes in the program after **Optimise design** ([8.7](08-07-optimise-design.en.md)) and how to go back.

## The Sequence after Optimise

**Optimise design** may sew a column in several stretches and add passages and sparse satins. The **Sequence** panel ([8.1](08-01-sequence.en.md)) does not show these pieces one by one:

- there is **one row for each object** of the design, with its name, in the place of its first stretch sewn;
- if the object is sewn in several stretches, the row has a small mark: on mouse-over it says «Split by Optimise into 3 stretches»;
- a click on the row selects **all the pieces** of the object: the stretches, the passages and the sparse satins.

The design does not change: only what the Sequence shows.

![An optimised design: De-optimise, the Sequence, the message](images/08-07-dopo.en.png)

1. **De-optimise** in the design bar, in another colour.
2. In the **Sequence**, one row per object.
3. The before → after message, item by item; below it, «Optimised in m:ss».

**Why the thread in sight goes up.** In the example the message says «Trims from 10 to 2 · thread in sight from 0.0 to 15.1 mm». Optimise accepts short stretches in sight, under **Sew through up to** (3 mm, unless you changed it), to remove eight trims: a shorter move is sewn straight, a longer one is cut. Here the thread in sight is in 8 stretches; the longest, from border to border, is 2.2 mm.

## An optimised design is locked

What **Optimise design** did stays as it is. If you try to move, change or delete an optimised piece, or to change its order (dragging a row, with **Object ▸ Stitch order** or **Group**), the program does not do it and opens the **Design optimised** window: «It is locked. To move it, change it, delete it or change the order, De-optimise first. You can still select, look, show and hide, save, export, undo and add new objects.» The buttons are **De-optimise** and **Close**.

Neither the fabric, nor the rows of the **Stitch-out** section (for example **Sew through up to**, trims, locks), nor the design's options (thread weight, basting, knockdown) can be changed. The name, the hoop, the guides, the pictures, the speed and the times, the origin and the rows of the **Path optimiser**, which count at the next Optimise ([8.8](08-08-optimise-settings.en.md#on-an-optimised-design)), can.

An object added after the optimisation can be moved, but not between two objects whose order Optimise chose.

![The Design optimised window: De-optimise first](images/08-07-ordine-bloccato.en.png)

## De-optimise

On an optimised design the **Optimise** button in the design bar becomes **De-optimise**, in another colour: «The design is optimised: go back to the design as it was before the optimisation».

1. Click **De-optimise**.
2. The program asks you to confirm: «The design goes back to how it was before the optimisation. You can go back with Undo.» If you have changed the design since the optimisation, it says so: «The design goes back to how it was before the optimisation: the changes made since are lost (Undo brings them back).» Only changes you made count: what **Optimise design** did, from the button or from Assisted, does not count as a change.
3. Click **De-optimise** to confirm, or **Cancel**.

At the end the program says «De-optimise: the design before is back.» The pieces of «Split and direct» groups come back too, and the starts and ends set by hand. It is all one `Ctrl+Z` step, which also brings back the changes made since.

A design optimised with an old version of the program may not have the design before. Then **De-optimise** puts the columns back together and takes the passages out: «De-optimise: columns put back together and passages taken out; the order and ties before were no longer kept.»

## Fabric changed

The program records in the file the fabric the design was optimised for.

On an optimised design the fabric cannot be changed: **De-optimise** first. When you open an optimised file whose fabric is no longer that one, the **Fabric changed** notice appears: «The fabric has changed since the optimisation: it is worth optimising again.»

- **Optimise again**: runs **De-optimise**, then **Optimise design**, each with its own confirmation.
- **Close** (or `Esc`): closes the notice. The embroidery does not change.

A file optimised with a version that did not record the fabric gives no notice.

![The Fabric changed notice](images/08-07-tessuto.en.png)

## Example: changing an optimised design

![Before and after De-optimise, a change and Optimise](images/08-09-esempio-cambiare.en.png)

1. Click **De-optimise** in the design bar and confirm.
2. Make your changes: move, add, change the stitches.
3. Click **Optimise** and confirm: the program optimises the whole design again.

## Common mistakes

- **«I can't move a row in the Sequence», «I can't change the fabric».** The design is optimised: **De-optimise** first.
- **«I de-optimised and lost my changes.»** `Ctrl+Z` brings them back.
- **«Fabric changed appeared as soon as I opened the file.»** The file was optimised for another fabric: **Optimise again**, or **Close** if it is fine as it is.
