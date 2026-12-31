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

1. In **Setting** choose what changes from one copy to the next.
2. In **From · step** write the value of the first copy and how much it grows at each copy; in **Grid** the columns, rows (3 × 2 at the start) and gap.
3. Click **Make N swatches**.

**The copies take the place of the object** (one `Ctrl+Z` step): the first sits where the object was, the others to the right and then down. The name of each copy gives the setting and its value.

![Five copies of a satin column made with Test swatches, from 0.30 to 0.70 mm of Spacing (density), realistic view](images/10-02-campione-densita.en.png)

Once the swatch is sewn, you pick the best copy by eye: its name says the value.

### The options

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

From **Stitch ▸ Calibrate fabric…**, or with the ruler button next to **Fabric** in the **Design** tab ([1.3](01-03-new-design.en.md#calibrating-the-fabric)), lit if the fabric is already calibrated. At the top is the fabric, with the state «Calibrated» or «Standard numbers»; there are three steps: **Sew the swatch**, **Measure it**, **Save**.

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

The program works out, rounded to 0.05 mm, the **Pull compensation** of satins (how much narrower than 4 mm the bars came out) and of fills, the **Ends pulled in** and the **Shape**, beside the values before. A measurement more than 1.5 mm and more than 15 % away from the drawn size is almost always a typo: a note says «Check …» and **Save for** stays off.

If the window's fabric is the design's, **Also update the … objects in this design (undo with Ctrl+Z)** gives the new values to the satins and fills already there as well.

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

![Six test columns, with the dialog rows](images/10-02-esempio-densita.en.png)

1. Draw a satin column 4 mm wide and 30 mm long ([5.1](05-01-satin-column.en.md)).
2. Select it and choose **Stitch ▸ Test swatches…**.
3. In **Setting** choose **Spacing (density)**.
4. In **From · step** write `0.3` and `0.05`.
5. In **Grid** leave 3 × 2 and 5 mm. «Values: » shows six values, from 0.3 to 0.55 mm.
6. Click **Make 6 swatches** and sew the design.
7. Pick the best column: its name says the spacing. Give it to all the satins with the **Properties** panel ([4.1](04-01-properties.en.md#several-objects-selected)).

## Example: calibrating knit

![A satin on the calibrated jersey, the measurements and the result](images/10-02-esempio-maglia.en.png)

1. Choose the **Knit / Jersey** fabric for the design ([1.3](01-03-new-design.en.md#choosing-the-fabric)).
2. Open **Stitch ▸ Calibrate fabric…**, choose the format and click **Download swatch**.
3. Sew the swatch with the backing and needle you always use. Let it rest a minute.
4. Click **I've sewn it**. Measure disc A and bar C in both directions and write the measurements.
5. Click **See the result**, then **Save for Knit / Jersey**.
6. Draw a new satin: in the **Properties** panel the **Pull comp.** is the measured one.

## Common mistakes

- **«After the swatches the original object is gone».** The copies take its place: the first copy sits where the object was, with the first value. To get it back, `Ctrl+Z`.
- **«Width is not in the list».** The column has two rails: the rails make the width.
- **«On another computer the calibration is not there».** It is saved on the device, not in the design: do it there too.
