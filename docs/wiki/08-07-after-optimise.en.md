# 8.7 After Optimise: Sequence, De-optimise, fabric

An optimised design is sewn as it is. This page explains what changes in the program after **Optimise design** ([8.5](08-05-optimise-design.en.md)) and how to go back.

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

## Optimise's order is not changed by hand

The order chosen by **Optimise design** stays as it is. If you drag a row, try to change its connection, or use **Object ▸ Stitch order** or **Group** on these objects, the program does not do it and opens a window: «Optimised design: to change the order, De-optimise first», with the buttons **De-optimise** and **Close**.

An object added after the optimisation can be moved, but not between two objects whose order Optimise chose.

![The window: to change the order, De-optimise first](images/08-07-ordine-bloccato.en.png)

## De-optimise

On an optimised design the **Optimise** button in the design bar becomes **De-optimise**, in another colour: «The design is optimised: go back to the design as it was before the optimisation».

1. Click **De-optimise**.
2. The program asks you to confirm: «The design goes back to how it was before the optimisation. You can go back with Undo.» If you have changed the design since the optimisation, it says so: «The design goes back to how it was before the optimisation: the changes made since are lost (Undo brings them back).»
3. Click **De-optimise** to confirm, or **Cancel**.

At the end the program says «De-optimise: the design before is back.» It is all one `Ctrl+Z` step, which also brings back the changes made since.

A design optimised with an old version of the program may not have the design before. Then **De-optimise** puts the columns back together and takes the passages out: «De-optimise: columns put back together and passages taken out; the order and ties before were no longer kept.»

## Fabric changed

The program records in the file the fabric the design was optimised for.

If the fabric changes after the optimisation, the **Fabric changed** notice appears: «The fabric has changed since the optimisation: it is worth optimising again.» The notice appears when you change the fabric and when you open an optimised file whose fabric is no longer that one.

- **Optimise again**: runs **De-optimise**, then **Optimise design**, each with its own confirmation.
- **Close** (or `Esc`): closes the notice. The embroidery does not change.

A file optimised with a version that did not record the fabric gives no notice.

![The Fabric changed notice](images/08-07-tessuto.en.png)

## Example: changing an optimised design

1. Click **De-optimise** in the design bar and confirm.
2. Make your changes: move, add, change the stitches.
3. Click **Optimise** and confirm: the program optimises the whole design again.

## Common mistakes

- **«I can't move a row in the Sequence.»** The design is optimised: **De-optimise** first.
- **«I de-optimised and lost my changes.»** `Ctrl+Z` brings them back.
- **«Fabric changed appeared as soon as I opened the file.»** The file was optimised for another fabric: **Optimise again**, or **Close** if it is fine as it is.
