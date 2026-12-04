# 10.2 Test swatches and fabric calibration

Before embroidering a real design it pays to test. The program has two tools for that:

- **Test swatches**: copies of an object in a grid, with one setting that changes from copy to copy. You sew them once and keep the best;
- **fabric calibration**: you sew a fixed swatch, measure it, and the program works out how much pull compensation that fabric needs. New objects on that fabric start from your numbers.

At the end of the page is the clean-up of tiny objects.

## Test swatches

### Opening the window

Select an object and choose **Stitch ▸ Test swatches…**. With nothing selected the item is off.

The window works on one object: with several objects selected it uses the first in the sewing order. The object must be a running stitch, a satin or a fill; otherwise the window says «Select a running stitch, satin or fill to make swatches of.»

### Step by step

1. Select the object to test and open **Stitch ▸ Test swatches…**.
2. In **Setting** choose what changes from one copy to the next.
3. In **From · step** write the value of the first copy and how much it grows at each copy.
4. In **Grid** choose how many columns and how many rows, and the gap between the copies.
5. Below, «Values: » shows the values the copies will have (the first eight).
6. Click **Make N swatches**.

The copies **take the place of the object**: the first sits where the object was, the others go to the right and then down. In the sewing order they sit where the object was. The name of each copy is the object's name followed by the setting and its value, so on the fabric you know which is which. The copies stay selected and the program says how many swatches it made and from which value to which.

It is all one `Ctrl+Z` step.

### The options

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Setting** | The setting that changes from one copy to the next (see the table below) | the first in the list | |
| **From · step** | The first field is the value of the first copy, the second how much it changes at each copy | the object's current value; the setting's step | |
| **Grid** | Columns × rows, and the gap between the copies | 3 × 2, 5 mm | columns and rows 1 to 10; gap 0 to 50 mm |

The settings you can test:

| Object | Setting | Step at the start |
|---|---|---|
| Running stitch | **Stitch length** | 0.5 mm |
| Running stitch | **Bean repeats** | 2 |
| Satin | **Spacing (density)** | 0.05 mm |
| Satin | **Pull compensation** (the panel's **Pull comp.**) | 0.1 mm |
| Satin | **Width**: only for single-line satins | 0.5 mm |
| Satin | **Short stitch** | 10 % |
| Fill | **Row spacing (density)** | 0.05 mm |
| Fill | **Pull compensation** | 0.1 mm |
| Fill | **Angle** | 15° |
| Fill | **Stitch length** (the panel's **Max stitch**) | 0.5 mm |
| Fill | **Underlay spacing** | 0.25 mm |

The settings are explained in [4.2](04-02-running.en.md), [4.4](04-04-satin.en.md) and [4.5](04-05-tatami.en.md).

## Calibrating the fabric

How much stitches pull depends on the fabric, the backing, the hooping and the machine together. Calibration measures how much they really pull on your fabric: you sew a swatch, measure it, and new satins and fills on that fabric start from the compensation worked out, on top of the fabric's values ([1.3](01-03-new-design.en.md#what-the-fabric-changes)).

The calibration is saved **on this device**, one per fabric: it is not in the design file.

### Opening the window

- **Stitch ▸ Calibrate fabric…**;
- the button with the ruler next to **Fabric**, in the **Design** tab, **Fabric & thread** section ([1.3](01-03-new-design.en.md#calibrating-the-fabric)). The button is lit if the fabric is already calibrated.

The window is called **Calibrate a fabric**. At the top is the list of fabrics, with the design's fabric already chosen; a ✓ marks the fabrics already calibrated. Beside it, the state: «Calibrated» with the date, or «Standard numbers».

The window has three steps, **Sew the swatch**, **Measure it**, **Save**. You move from one to the next with the buttons at the bottom or by clicking the name of the step.

### The swatch

The swatch is 100 × 100 mm, with four pieces, each with its letter sewn in running stitch:

| Piece | What it is | Drawn size along the stitches | Drawn size across them |
|---|---|---|---|
| **A** | Disc, rows across: a round tatami fill | 24 mm | 24 mm |
| **B** | Disc, rows up and down | 24 mm | 24 mm |
| **C** | Bar lying: a satin column | 4 mm (the width) | 30 mm (the length) |
| **D** | Bar standing | 4 mm | 30 mm |

The pieces use the fabric's settings but **no pull compensation**, so the fabric shows what it does. The thread weight is that of the selected object (with no selection, that of new threads); the machine is the design's.

### Step by step

1. Open **Stitch ▸ Calibrate fabric…** and check the fabric at the top.
2. Step **Sew the swatch**: on the left you see the swatch, on the right what to use: **Backing** (the one you always use, with the suggested one), **Topping**, **Needle**, **Hooping** («as you hoop real designs, the letters upright»).
3. Choose your machine's format in the list and click **Download swatch**. Save the file and sew it.
4. Take the swatch out of the hoop and let it rest a minute. Click **I've sewn it**.
5. Step **Measure it**: with a ruler or calipers, to a tenth of a millimetre, measure each piece in both directions, **Along the stitches** and **Across them**. Measure the stitched area only, outside edge to outside edge.
6. Write the measurements in millimetres; both `23.6` and `23,6` are fine. In grey in the field is the drawn size; below, the difference («as drawn», or how much more or less). The diagram on the left shows which measurement you are writing.
7. Click **See the result**.
8. Step **Save**: check the numbers and click **Save for** followed by the fabric's name.

One disc and one bar, measured in both directions, are enough; with all four pieces the result is more reliable. Without the measurements of at least one disc or one bar, the **Save** step says so and the button stays off.

### The result

| Card | Value | Where it comes from |
|---|---|---|
| **Satin columns** | **Pull compensation** | How much narrower than 4 mm the bars came out: the column is widened by that much in total |
| **Satin columns** | **Ends pulled in** | Half of how much longer than 30 mm the bars came out: each end starts that much further in |
| **Fills** | **Pull compensation** (each side) | Half of how much the discs pulled in along the rows, plus half of how much they grew across them: every row reaches that much further |
| **Fills** | **Shape** | Half of how much the discs grew across the rows: the shape is stitched that much smaller on each side |

The values are rounded to 0.05 mm. Beside each value is the one before («before», or «standard» if the fabric was not calibrated). A card with no measurements says «Not measured: these keep their current numbers.»

Notes may appear under the cards: for example that the bars came out wider than drawn (satins need no compensation on that fabric), or that one disc pulled in more than the other (the fabric gives more in one direction: hoop it the same way, or use a firmer backing).

A measurement very far from the drawn size (more than 1.5 mm and more than 15 %) is almost always a typo: the field is coloured, a note says «Check …» and the **Save for** button stays off until you correct it.

If the window's fabric is the design's, **Also update the … objects in this design (undo with Ctrl+Z)** appears too: turned on, it gives the new values to the satins and fills already there as well.

### Back to the standard numbers

If the fabric is calibrated, at the bottom left there is **Standard numbers**: it forgets that fabric's calibration, and new objects start from the fabric's values again.

## Cleaning up tiny objects

A design that was imported or edited many times can have objects so small that they do not sew well, or empty ones. The program removes them all together:

- **Stitch ▸ Clean up tiny objects**;
- or, in the **Issues** panel ([10.1](10-01-issues.en.md#tiny-objects)), the **Clean up** button in the line at the top.

These are removed:

| Object | When |
|---|---|
| Empty objects | They have no line with at least two points |
| Fills | The area is under 3 mm² |
| Running stitches and satins | The length of all their lines is under 1.5 mm |

Locked objects and lettering are never removed; hidden ones are. The clean-up is one `Ctrl+Z` step. The program says how many objects it removed, or «Nothing to clean up».

## Example: finding the right density for a satin

1. Draw a satin column 4 mm wide and 30 mm long ([5.1](05-01-satin-column.en.md)).
2. Select it and choose **Stitch ▸ Test swatches…**.
3. In **Setting** choose **Spacing (density)**.
4. In **From · step** write `0.3` and `0.05`.
5. In **Grid** leave 3 × 2 and 5 mm. «Values: » shows six values, from 0.3 to 0.55 mm.
6. Click **Make 6 swatches** and sew the design.
7. Pick the best column: its name says the spacing. Give it to all the satins with the **Properties** panel ([4.1](04-01-properties.en.md#several-objects-selected)).

## Example: calibrating knit

1. Choose the **Knit / Jersey** fabric for the design ([1.3](01-03-new-design.en.md#choosing-the-fabric)).
2. Open **Stitch ▸ Calibrate fabric…**, choose the format and click **Download swatch**.
3. Sew the swatch with the backing and needle you always use. Let it rest a minute.
4. Click **I've sewn it**. Measure disc A and bar C in both directions and write the measurements.
5. Click **See the result**, then **Save for Knit / Jersey**.
6. Draw a new satin: in the **Properties** panel the **Pull comp.** is the measured one.

## Common mistakes

- **«Test swatches is greyed out».** Nothing is selected.
- **«After the swatches the original object is gone».** The copies take its place: the first copy sits where the object was, with the first value. To get it back, `Ctrl+Z`.
- **«Width is not in the list».** The column has two rails: the rails make the width.
- **«Save for is greyed out».** A disc or a bar measured in both directions is missing, or a measurement is too far from the drawn size: see the note «Check …».
- **«I calibrated but the objects in the design did not change».** The calibration applies to new objects. For those already there, turn on **Also update the … objects in this design** before saving.
- **«On another computer the calibration is not there».** It is saved on the device, not in the design: do it there too.
- **«The clean-up did not remove a small lettering».** Lettering and locked objects are never removed.
