# 2.3 Viewing the embroidery

The same design can be looked at in different ways: as shapes to draw, as stitches to check, as finished embroidery on the fabric. Changing the way you look never changes the design or the stitches.

## The view modes

The four buttons at the top right of the canvas, the keys `1` to `4` and the first items of the **View** menu choose how to see the design.

| Mode | Key | What you see | When to use it |
|---|---|---|---|
| **Vector** | `1` | The shapes and lines you draw, in their threads' colours. No stitches | While you draw and edit the shapes |
| **Stitches** | `2` | The computed stitches, as lines in the thread's colour. At a high zoom you also see the dots where the needle goes in | To check direction, density and travel |
| **Realistic** | `3` | The stitches as real, shaded threads on the weave of the design's fabric | To see how the embroidery will look, to show it to the customer |
| **Finished piece** | `4` | The embroidery without the jump threads you snip by hand and without the basting | Together with the stitch or realistic view, to see the garment as delivered |

**Finished piece** turns on and off, and works in the stitch and realistic views: in the vector view the button is grey. The program remembers whether it is on.

The program always opens in the vector view.

## What to show

In the **View ▸ Show** menu:

| Item | At the start | What it does |
|---|---|---|
| **Jump stitches** | off | Shows the jumps, where the needle goes from one point to another without sewing |
| **Underlay** | on | Shows the underlay stitches, under the top stitches. Turn it off to see the top stitches only |
| **Grid** | on | The canvas grid (chapter [2.2](02-02-grids.en.md)) |
| **Grid spacing** | — | The grid step (chapter [2.2](02-02-grids.en.md)) |
| **Density map** | off | Shows in colour how dense the embroidery is in each area (`Shift+D`). It is explained in chapter 10 |

The program remembers these choices, except the **Density map**: it is always off when you open the program.

## The stitch colours

In the bottom bar, next to the threads, the **Colour the stitches by** list chooses how to colour the stitches in the stitch and realistic views. The same choice is in **View ▸ Stitch colours**.

| Choice | What it does | What it is for |
|---|---|---|
| **Thread colours** | Stitches in their threads' colours | The normal view |
| **Colour sequence** | A distinct hue per colour block | Checking the sewing order and the colour changes |
| **Monochrome** | All stitches in one colour | Judging coverage and density without the colours in the way |

The program remembers the choice.

## Only the active colour

To look at one colour at a time:

1. With no objects selected, click a colour in the bottom bar: it becomes the active colour. Careful: if objects are selected, the click changes their colour.
2. Click the **Show only the active colour** button next to the stitch colours list, or **View ▸ Stitch colours ▸ Only the active colour**.

The other colours are dimmed, in the stitch and realistic views. The button is grey until there is an active colour. Click the button again to see all colours.

## The needle path

The needle path shows, in the stitch view, the exact way the needle goes: a thin line in the thread's colour, the same width at every zoom.

- **On or off:** the **Needle path** button in the design bar, or **View ▸ Needle path**.
- It shows only in the stitch view (`2`), in place of the normal drawing of the stitches.
- The line breaks where the machine jumps, trims, changes colour or stops.
- The jumps the machine does **not** trim are dashed: they are the threads left on the embroidery, to be snipped by hand.

The **View** menu also has:

| Item | What it does |
|---|---|
| **Needle path: dots on the penetrations** | A dot at every point where the needle goes into the fabric |
| **Needle path: 1 px wide**, **2 px wide**, **3 px wide** | The width of the line, in screen pixels (1 px at the start) |

These items work only while the needle path is on. The program remembers the choices.

![The stitch view with the needle path and the dots on the penetrations](images/02-03-percorso.en.png)

## The theme

**View ▸ Theme** chooses the program's **Light** or **Dark** theme. The dark theme is easier on the eyes in a dim room. The program remembers the choice.

## Example: checking a design before exporting it

1. Press `2` for the stitch view and turn on **Needle path** with **dots on the penetrations**.
2. Zoom with **4×** and go through the design: look for long dashed jumps and stitches too close together.
3. Choose **Colour sequence** in the bottom bar: check that the colour order is the one you want.
4. Press `3` for the realistic view and `4` for the finished piece: this is how the embroidery will look on the garment.
5. Set **Thread colours** again and press `1` to go back to drawing.

## Common mistakes

- **«I can't see the stitches».** You are in the vector view: press `2` or `3`.
- **«The Finished piece button is grey».** It works only in the stitch and realistic views.
- **«The needle path does not show».** It shows only in the stitch view (`2`).
- **«I clicked a colour and the objects changed colour».** They were selected: a click on a colour of the bar changes the selection's colour. Undo with `Ctrl+Z`, clear the selection (`Esc`) and click the colour again.
- **«The colours look odd».** **Colour sequence** or **Monochrome** is chosen in the stitch colours list: set **Thread colours** again.
- **«The embroidery looks lighter than it is».** The underlay is hidden: **View ▸ Show ▸ Underlay**.
