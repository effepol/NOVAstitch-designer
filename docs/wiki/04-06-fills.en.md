# 4.6 Other fills

Besides tatami ([4.5](04-05-tatami.en.md)), a closed shape can be filled in other ways: rows that follow the outline, spirals, rays, quilted patterns. Choose the card in the **Properties** panel, **Stitch options**, **Fill** group. Choosing a card, the row spacing and the stitch length move to the values that suit that fill.

## The fills

| Card | What it does | At the start |
|---|---|---|
| **Contour** | Follows the outline inwards | rows 0.25 mm, stitch 4 mm |
| **Spiral** | One continuous spiral | 0.25 mm, 4 mm |
| **Sunburst** | Rays from a centre | 0.3 mm, 4 mm |
| **Circular** | One spiral around a centre you can drag | 0.25 mm, 2.5 mm |
| **Curved** | Rows that follow the outline of the shape, as much as **Follow the shape** says | 0.4 mm, 2.5 mm |
| **Guided** | Rows follow a guide line you can bend on the canvas | 0.25 mm, 4 mm |
| **Maze** | Hilbert curve — textured, even | 1.2 mm, 2.5 mm, no underlay |
| **Stipple** | Meandering running stitch — light, quilted texture | 1.5 mm, 2.5 mm, no underlay |
| **Meander** | A random walk over a lattice or one of the 75 Ink/Stitch tiles — quilted look, few stitches | stitch 2.5 mm |
| **Flow** | Rows follow a direction field | 0.4 mm, 2.5 mm |

The other cards of the group have a page of their own: **Carved** (a tatami with a carving, [4.7](04-07-varieties.en.md#carving)), **Shading** and **Gradient** ([4.9](04-09-gradients.en.md)), **Cross** and **Tartan** ([4.10](04-10-cross-tartan.en.md)). **Appliqué** is explained in chapter 6.

## The common options

Almost all fills have **Angle**, **Spacing** (the row spacing, up to 4 mm for Maze and Stipple), **Max stitch** and **Travel stitch**, like tatami. **Angle** is missing for Maze, Stipple, Guided and Circular. **Random length** is there for Contour, Spiral, Guided and Circular. All have the **Underlay** section ([4.5](04-05-tatami.en.md#the-underlay)).

## The options of each fill

### Contour and Spiral

- **Clockwise**: the direction the fill turns (on at the start).
- **Repeats** (1 to 5) and next to it **bean** (0 to 6, in steps of 2): how many times the path is repeated and whether it is sewn in triple stitch.
- Spiral only: **Double spiral**: in on every other ring and back out on the rest, so it ends next to where it started.

### Sunburst and Circular

The centre is moved by dragging its handle on the canvas, or with the **cx** and **cy** fields (0 to 1: the position within the shape's box, 0.5 = in the middle). Circular also has **Repeats** and **bean**.

### Curved

**Follow the shape**: 0 % straight rows along the angle, 100 % the rows follow the outline (100 % at the start).

### Guided

Choosing the card, the program puts an S-shaped guide line across the shape, dashed on the canvas: drag its points and handles to bend it.

- **Rows**: **Copies** (copies of the guide shifted across, which bunch where it bends), **Parallel** (parallel to the guide at an even distance), **Around** (also round its ends).
- **Guide ▸ Reset** brings the guide back to the S-curve.

To use a line you drew as the guide: select the fill and the line, then **Path ▸ Use line as fill guide**.

### Meander

- **Pattern**: a lattice (**Square**, **Triangle**, **Honeycomb**) or one of the Ink/Stitch tiles, which can be searched by name.
- **Scale** and **Height**: the size of the pattern.
- **Smoothness**: 0 = sharp corners, 1 = soft curves.
- **Zig-zag**: sews the path in zig-zag, with length and width.
- **Clip to shape**.
- **Variation ▸ Shuffle**: another random path.
- **Repeats** and **bean**: how many times the path is sewn, and how many times each stitch goes back and forth.

### Flow

The **Flow** card is active only for flow fills that carry a direction field. For a gradient, pick **Flow** under **Rows** in the gradient settings: the rows follow its colour bands.

## Example: a sunburst circle with the centre moved

![The sunburst with the centre moved](images/04-06-esempio-raggiera.en.png)

1. Draw a circle with the **Ellipse** and `Shift` ([3.3](03-03-shapes.en.md)).
2. In the **Properties** panel click the **Sunburst** card.
3. With the **Select** tool, drag the centre handle to the top left; or type **cx** `0.3` and **cy** `0.3`.
4. Press `3` for the realistic view.

## Common mistakes

- **«The Flow card is greyed out».** It applies only to flow fills with a direction field. For a gradient, pick **Flow** under **Rows** in the gradient settings.
- **«I can't find the Angle».** Maze, Stipple, Guided and Circular have none: the direction comes from the pattern, the guide or the centre.
- **«The guided fill does not follow my line».** The line must be made a guide: select fill and line, then **Path ▸ Use line as fill guide**.
- **«Changing card changed the density».** Each fill starts from its own values: set **Spacing** again.
