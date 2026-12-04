# 4.10 Cross stitch and tartan

Two special fills: **cross stitch**, a grid of little crosses with the hand-embroidered look, and **tartan**, a woven plaid in several thread colours.

## The cross-stitch fill

Select a closed shape and, in the **Properties** panel, **Stitch options**, click the **Cross** card. The shape fills with little crosses on a grid.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Cross order** | Which diagonal goes first (`\` then `/`, or `/` then `\`; all crosses alike), and how often each is sewn (1, 3 or 5) | `\` then `/`, 1 | |
| **Cell** | The size of one cross | 3 mm | 1 to 8 mm |
| **Cell height** | For cells that are not square; **Square** makes them square again | | 0.8 to 12 mm |
| **Coverage** | How much of a cell must be inside the shape to get a cross | 50 % | 10 to 100 % |
| **Stitches** | **Both diagonals**, **Half cross: one diagonal**, **Upright cross**, **Double cross**, **Smyrna cross** | Both diagonals | |
| **Dense** | Upright cross only: a second grid of upright crosses shifted by half a cell, for a closed, woven look | off | |
| **Split longer** | Splits stitches longer than this; 0 = never | 11 mm | 0 to 20 mm |

## Cross stitch shapes

**Stitch ▸ Cross stitch shapes…** turns the selected filled shapes into cross stitch, all together, with a few more choices:

| Option | What it does | At the start |
|---|---|---|
| **Cell** and **Square cells** | The size of one cross | 2.5 mm, square |
| **Stitches** | The five kinds of cross | |
| **Coverage** | How much of a cell must be inside a shape | 50 % |
| **Snap to grid** | Replaces the outlines by the grid cells they cover: what will be sewn, editable as shapes | on |
| **No overlaps** | A cell covered by several shapes goes to the one in front | on |
| **Grid on the cells** | Shows the canvas grid at the cell size | on |

Press **Make cross stitch**. The **From a picture…** button opens the digitizer instead (see below).

## Cross stitch from a picture

**File ▸ Cross stitch from a picture…** turns a picture into cross stitch on a grid. The digitizer window opens ([3.8](03-08-digitize.en.md)) with **Style ▸ Output** already on **Cross stitch** and eight colours. The tabs become **Style**, **Colours**, **Crosses** and **AI**.

In the **Crosses** tab:

- **Cells**: **Cell** (2.5 mm at the start) with **Square cells**, **Coverage** (50 %); below, how many columns and rows of cells, how many crosses and in how many colours;
- **Stitches**: the five kinds of cross and **Grid on the cells**.

Choose **Add to design (centred)** or **Replace current design** and press the button at the bottom. The crosses come in snapped to the grid; the program says how many crosses and in how many colours.

## Tartan

Select a closed shape and click the **Tartan** card. The program makes one object per thread colour, each sewn as a layer of its own, and sets up a ready plaid. The tartan is edited in the **Tartan** section of the **Properties** panel:

- **the stripes**: one row per stripe, with its **colour**, **width** (0.1 to 50 mm) and state: **Sewn**, **Left out** (the fabric shows) or **As before** (in the colour before it). The bin removes the stripe, **Stripe** adds one;
- **Mirrored**: a symmetric sett, the stripes reflect at the first and the last one (the usual tartan);
- **Warp ≠ weft**: different stripes across and down; the **Warp** and **Weft** tabs appear;
- **Size** (25 to 400 %) and **Turn** (−90° to 90°).

The **Weave** section, closed at the start, has:

| Option | What it does | At the start |
|---|---|---|
| **Twill angle** | The angle of the rows to the stripes; −45° is a twill | −45° |
| **Rows / thread** | Rows of one direction before warp and weft change over | 2 |
| **Herringbone** | The twill turns every this many mm; 0 = a plain twill | 0 mm |
| **Lines below** | Stripes this narrow or narrower are sewn as running-stitch lines | 1 mm |
| **Offset** | Shifts the stripes across and down (mm) | 0, 0 |
| **Code** | The sett written as an Ink/Stitch code: each stripe as (colour)width, for example `(#b71c1c)4` | |

To remove the tartan, click another fill card: the objects become one again.

## Example: a cross-stitch heart

1. Draw a heart ([3.4](03-04-nodes.en.md)) and leave it selected.
2. **Stitch ▸ Cross stitch shapes…**
3. **Cell** `3` mm, **Stitches**: **Both diagonals**.
4. **Make cross stitch**.
5. Press `3` for the realistic view.

## Common mistakes

- **«I can't see the Cross or Tartan card».** The shape is open: close it.
- **«The crosses spill out of the shape».** Raise **Coverage**: cells only partly covered will get no cross.
- **«A tartan needs at least one sewn stripe».** All stripes are **Left out**: sew at least one.
- **«No stripes in the code».** The **Code** is not written correctly: each stripe is (colour)width, for example `(#b71c1c)4`.
- **«The Cross card's cell differs from the Cross stitch shapes one».** The card starts at 3 mm, the window at 2.5 mm: type the size you want.
