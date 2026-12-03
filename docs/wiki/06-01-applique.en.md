# 6.1 Appliqué

An **appliqué** sews a fabric patch onto the garment. It is one object that does all the steps: «Sews the placement line, stops so you can lay the fabric, tacks it down, stops so you can trim it, then covers the edge.»

## How to make it

There are three ways, all on closed shapes:

- **the card**: select the shape and, in the **Properties** panel, **Stitch options**, **Fill** group, click the **Appliqué** card («Fabric patch: placement, tack-down, cover»);
- **the menu**: select one or more shapes and choose **Stitch ▸ Make appliqué**. Letterings are skipped, and open lines are removed from the chosen objects. The program says how many appliqués it made;
- **around a design**: **Path ▸ Outlines & offsets…**, kind **Appliqué**, creates a new appliqué along the outline of the design ([3.6](03-06-path.en.md#outlines-and-offsets)).

## The steps

In the **Properties** panel the options are split into three sections, in the order the machine sews them:

1. **1 · Placement line**: a running-stitch line that shows where to lay the fabric. Then the machine stops.
2. **2 · Tack-down**: a seam a little inside the edge that holds the fabric. Then the machine stops again, to trim the fabric along the seam.
3. **3 · Cover**: a satin or an E-stitch over the raw edge of the fabric.

With **Machine stops** on, placement and tack-down are sewn with a thread the program adds by itself, «Appliqué», in a colour the design does not use; the cover is sewn with the object's thread. The second stop is this change of thread.

Where placement and tack-down start, and where the cover ends, is chosen in the **Commands** section with **Start point** and **End point**: the program starts at the point of the outline nearest **S** and ends the cover at the point nearest **E**.

## The options

### 1 · Placement line

The switch next to the title turns the line on or off.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Stitch length** | The length of the line's stitches | 2 mm | 1 to 4 mm |
| **Inset** | The distance of the line inside the edge | 1.25 mm | 0 to 3 mm |
| **Free edge** | Free-edge appliqué: see below | off | |

### 2 · Tack-down

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Stitch** | **Zig-zag**, **E-stitch**, **Running stitch** or **None** | Running stitch | |
| **Inset** | Distance inside the edge | 2 mm | 0 to 3 mm |
| **Width** | The width of the zig-zag or E-stitch | 1.6 mm | 0.5 to 4 mm |
| **Spacing** | The distance between the stitches of the zig-zag or E-stitch | 1.2 mm | 0.4 to 4 mm |

**Width** and **Spacing** appear only with **Zig-zag** and **E-stitch**.

### 3 · Cover

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Stitch** | **Satin**, **E-stitch (blanket)** or **None (raw edge)** | Satin | |
| **Width** | The width of the cover column | 4.5 mm | 1 to 8 mm |
| **Spacing** | The distance between stitches: smaller is denser | 0.4 mm | 0.2 to 2.5 mm |
| **Offset** | Shifts the cover outwards (+) or inwards (−) from the edge | 0 mm | −2 to 2 mm |
| **Pull comp.** | Widens the cover column, as in the satin ([4.4](04-04-satin.en.md)) | 0 mm | |
| **Underlay** | A centre walk under the cover | on | |
| **Flip prongs** | **E-stitch (blanket)** only: the prongs point into the appliqué; on, they turn the other way | off | |

With **None (raw edge)** the other cover options disappear.

### Machine stops

**Machine stops** («Stop after the placement line and after the tack-down»), at the bottom, is on at the start. Off, the machine sews everything without stopping.

## The free edge

**Free edge** makes a free-edge appliqué: the placement line is sewn 5 mm inside the edge, the tack-down is not sewn (whatever stitch is chosen in **2 · Tack-down**), there is a single stop, for the spray glue and the fabric, then the cover. With the free edge on, the placement line's **Inset** disappears: the distance is always 5 mm.

## Hidden stitching

In the **Design** panel, **Hidden stitching** section, the **Appliqué fabric** option (on at the start) says that the fabric of an appliqué hides what's under it; its placement, tack-down and cover are never cut.

## Example: a rectangular patch

1. Draw a 60 × 40 mm rectangle ([3.3](03-03-shapes.en.md)).
2. In the **Properties** panel, **Fill** group, click the **Appliqué** card.
3. In **2 · Tack-down** leave **Running stitch** with **Inset** `2` mm.
4. In **3 · Cover** leave **Satin**, **Width** `4.5` mm.
5. Check that **Machine stops** is on.
6. Press `2` for the stitch view and look at the three steps: the placement line, the tack-down inside the edge, the satin over the edge.

## Common mistakes

- **«I can't see the Appliqué card».** The shape is open: the cards of the **Fill** group are there only on closed shapes.
- **«Make appliqué does nothing».** The selection has no closed shapes, or only letterings: the program says «Select a closed shape (fill or outline) to turn into an appliqué».
- **«After Make appliqué a line of the object is gone».** The command keeps only the object's closed paths.
- **«The tack-down is not sewn».** **Free edge** is on, or the tack-down's **Stitch** is **None**.
- **«I can't find the placement line's Inset».** **Free edge** is on: the line is always 5 mm inside the edge.
- **«The machine does not stop for the fabric».** **Machine stops** is off.
- **«The threads include a colour I did not choose, Appliqué».** It is the thread of placement and tack-down, which the program adds when the stops are on.
