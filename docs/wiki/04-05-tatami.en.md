# 4.5 Tatami fill

**Tatami** fills a closed shape with parallel rows of stitches, staggered so the needle points do not line up: it is the standard fill. It is chosen with the **Tatami** card in the **Properties** panel, **Stitch options**, **Fill** group («Rows of stitches — the standard fill»). Closed shapes drawn with Rectangle, Ellipse and the Pen with **Fill** are already tatami ([3.3](03-03-shapes.en.md)).

## The options

The starting values are Ink/Stitch's; the fabric preset can change some of them.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Density** | Three ready values for the row spacing: **Light** 0.40 mm (soft, flexible, fewer stitches), **Normal** 0.25 mm (the standard), **Dense** 0.20 mm (full coverage on dark or textured fabric) | — | — |
| **Angle** | The angle of the rows | 0° | −90° to 90° |
| **Row spacing** | Smaller is a denser fill | 0.25 mm | 0.15 to 1.2 mm |
| **Max stitch** | The length of the stitches along the row | 4 mm | 1 to 7 mm |
| **Random length** | Varies every stitch by up to this percentage, with a random start on each row: no lines or moiré. **Shuffle** gives another pattern | off (on: 10 %) | 1 to 90 % |
| **Travel stitch** | The length of the hidden running stitches that travel inside the shape | 2.5 mm | 1 to 6 mm |
| **Underpath** | Travel goes inside the shape, hidden under rows sewn later; off: along the outline only | on | |
| **Gap rows** | Extra rows sewn past the end of each section, so no gap opens between sections on stretchy fabric; always an even number | 0 | 0 to 10 |
| **Sewing order** | **One way**: from the top row down, the fabric is pushed one way only. **Centre out**: from the middle out to both sides. **Ink/Stitch**: least travel, often in two halves that meet in the middle | One way | |
| **Skip last** | Leaves out the last stitch of every row, which sits next to the first of the next one: less build-up at the edges | off | |
| **Staggers** | Rows repeat their needle pattern every N rows | 4 | 1 to 12 |
| **Gradient end** | The row spacing at the far end: the fill goes from dense to open ([4.9](04-09-gradients.en.md)); 0 = off | 0 | |
| **Pull comp.** | Rows grow at both ends by this much (mm) plus a share of their length (%) | 0 mm, 0 % | %: 0 to 30 |

The angle and the row spacing can also be changed from the context bar, at the top, with **Fill angle** and the spacing next to it, or on the canvas: with the **Select** tool and a single object selected, the centre of the shape has a handle that turns the angle and one that changes the row spacing. Still with **Select** and a single fill selected, the `[` and `]` keys turn the angle by 5° (with `Shift` by 15°).

**Variety**, just above the underlay, is explained in [4.7](04-07-varieties.en.md). The **carving** is chosen there too, the embossed pattern of the needle points (**Diamonds**, **Waves**, **Chevrons**, **Bricks**, **Circles**) with its size: the tatami's options no longer have a separate **Carving** field ([4.7](04-07-varieties.en.md#carving)). The **Carved** card is a tatami with the **Diamonds** carving already chosen.

## The underlay

The **Underlay** section has a switch at the top and five ready choices:

| Choice | When |
|---|---|
| **Auto** | Chosen by the shape's size and the fabric; the panel says the sizes used |
| **None** | Light fills, stable fabric |
| **Light** | Open grid that just holds the fabric |
| **Standard** | Good for most fabrics |
| **Heavy** | Stretchy or fluffy fabrics (knits, towels) |

At the start the underlay is on, with rows 0.75 mm apart, at 90° to the fill. Outside **Auto** you can set: **Edge run**, **Cross-hatch** (rows at ±45°), **Skip last**, **Stitch length**, **Angle (rel.)** (relative to the fill angle; in the **or a list** field you can type several angles, for example `30 90 150`), **Spacing** and **Inset**.

## Start and end

Where the fill starts and ends is chosen in the **Commands** section: **Start point** (at the start: nearest the last object) and **End point** (at the start: automatic). Drag the **S** and **E** pins on the canvas; double-click a pin to go back to automatic.

## Example: the background of a patch

![The patch background, with the panel rows](images/04-05-esempio-toppa.en.png)

1. Draw a 70 × 50 mm rectangle ([3.3](03-03-shapes.en.md)).
2. In the **Properties** panel check that the **Tatami** card is chosen.
3. **Density**: **Normal**; **Angle** `45`.
4. **Underlay**: **Standard**.
5. Drag the **S** pin to the bottom-left corner and **E** to the top-right one.
6. Press `3` for the realistic view.

## Common mistakes

- **«I can't see the Tatami card».** The shape is open: close it ([3.4](03-04-nodes.en.md)).
- **«Diagonal lines show in the fill».** The needle points line up: turn on **Random length**, or change **Staggers**.
- **«A gap remains between the fill and the satin border».** Raise **Pull comp.**
- **«The fabric puckers».** The fill is too dense or has no underlay: choose **Light** or **Normal** and an underlay.
- **«The fill ends far from the next object».** Move the **E** pin.
