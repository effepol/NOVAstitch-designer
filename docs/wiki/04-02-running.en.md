# 4.2 Running stitch

The **running stitch** sews a line stitch after stitch: outlines, details, thin lettering, quilting lines. It is the stitch of the lines drawn with the **Pen** and with **Freehand** ([3.2](03-02-pen.en.md), [3.3](03-03-shapes.en.md)).

## The running-stitch cards

Select the line and, in the **Properties** panel, **Stitch options** section, choose a card of the **Line** group (on a closed shape: of the **Outline** group):

| Card | What it sews |
|---|---|
| **Run** | Single running stitch — outlines and details |
| **Triple** | Triple (bean) stitch: every stitch is sewn forward, back and forward again — bold, hand-stitched look |
| **Heavy** | Five passes — very bold line |
| **Stem** | Slanted stitches that overlap by half — a rope-like, hand-sewn line |
| **Motif** | A small pattern (wave, scallop, loops, diamonds…) repeated along the line |

The same group holds **Ripple**, **Satin**, **Zig-zag**, **S-stitch** and **Blanket**: satin and its edges are explained in [4.4](04-04-satin.en.md).

## The options

For **Run**, **Triple** and **Heavy**:

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Stitch** | Three ready sizes: **Fine** 1.5 mm (tight curves, small details), **Normal** 2.5 mm (the standard), **Long** 3.5 mm (straight lines, quilting) | — | — |
| **Length** | The stitch length; the three **Stitch** buttons change the same value | 2.5 mm | 0.5 to 6 mm |
| **Tolerance** | How closely stitches follow curves: smaller is more faithful | 0.2 mm | from 0.01 mm |
| **Repeats** | Passes along the path: 2 = there and back | 1 | 1 to 9 |
| **Bean repeats** | 0 = single, 2 = triple stitch, 4 = five passes | 0 | 0 to 8, in steps of 2 |

The **Triple** and **Heavy** cards only set **Bean repeats** to 2 and 4: the length and the other options stay.

### Length pattern & texture

This section is closed at the start; it opens by itself if one of its options is in use.

- **Lengths**: several stitch lengths used in turn, separated by spaces: for example `2 1` for long-short. Empty: **Length** applies.
- **Bean pattern**: for each stitch, how many times it is repeated back and forth, in turn: for example `0 1`, where 1 = triple. Empty: **Bean repeats** applies.
- **Random length**: varies every stitch by up to the chosen percentage (10 % at the start, 1 to 90 %), so no lines or moiré form across parallel rows. **Shuffle** gives another random pattern.

### Stem

**Rope width**: how much the stitches slant across the line. 0.8 mm at the start, 0.2 to 3 mm.

### Motif

- **Motif**: Wave, Zig-zag, Scallop, Loops, Diamonds, Crosses.
- **Motif size**: the length of one motif along the line; the height is half of it. 4 mm at the start, 1.5 to 15 mm.

Choosing the **Motif** card sets the stitch length to 1.5 mm.

### Cutwork

The **Cutwork** section, below the options, splits the line by direction for cutwork needles (the blades that cut the fabric): each blade cuts in its own range of angles. It is not needed for normal embroidery.

## Example: a bold outline around a fill

1. Draw an outline around the fill with the **Pen** ([3.2](03-02-pen.en.md)).
2. In the **Properties** panel, click the **Triple** card.
3. In **Stitch**, click **Normal** (2.5 mm).
4. Press `2` for the stitch view and check that the outline follows the curves well; if the stitches cut across tight curves, click **Fine**.

## Common mistakes

- **«In curves the stitches cut across the line».** The stitch is too long: choose **Fine** or lower **Length**; lower **Tolerance** too.
- **«The line hardly shows».** Use **Triple** or **Heavy**, or a thicker thread (**Weight**, [4.1](04-01-properties.en.md)).
- **«I change the Length and nothing happens».** The **Lengths** field holds values, which take precedence: empty it.
- **«The line goes back and forth but I didn't want it».** **Repeats** is more than 1: set it back to 1.
