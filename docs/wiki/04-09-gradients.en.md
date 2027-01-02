# 4.9 Gradients and density

A filled shape can change from one colour to another, or from dense to open. The program has three kinds of gradient, all made with the **Gradient** tool (`G`):

- **Colour**: multi-colour gradients, with the colours mixed by dithering;
- **Density**: a single colour, with dense rows that open up across the shape;
- **Blend**: one colour fades out while a second one appears.

Gradients need a closed, filled shape. Lettering must first be converted to shapes.

## Opening the tool

- The `G` key, or **Tools ▸ Gradient**, or the button in the toolbar;
- **Stitch ▸ Gradient ▸ Colour blending** or **▸ Density gradient**, with a single fill selected: it picks the tool already in the right mode;
- the **Shading** and **Gradient** cards in the **Properties** panel, **Fill** group: **Shading** («Shading (a gradient fill): dense rows that open up across the shape») makes a density gradient, **Gradient** («Multi-colour gradient with dithering») a two-colour gradient. Then drag the direction with the `G` tool.

In the context bar, **Gradient type** chooses between **Colour**, **Density** and **Blend**.

## Colour gradient

1. Press `G`, choose **Colour** and select a closed shape.
2. Drag across the shape, from where the first colour starts to where the last one ends. With `Shift` the direction goes in 45° steps.
3. The program makes one object per colour, sewn on top of each other. The second colour is the design's thread that contrasts most with the first.

On the canvas:

- drag the ends to change the direction;
- drag a colour **stop** along the line to move it;
- click the line to add a stop;
- `Alt`+click or double-click a stop to remove it (at least 2 remain).

### The Properties panel

The objects of a gradient are edited together, as one object.

| Option | What it does |
|---|---|
| Kind | **Linear** (straight from start to end), **Reflect** (mirrored around the start), **Radial** (circles around the start), **Conic** (sweeps around the start), **Mesh** (a grid of colour nodes: click inside to add lines, drag the nodes), **Points** (freeform colour points, each with its own spread: click the shape to add them) |
| **Rows** | What the rows are like: **Straight**, **Curved** or **Flow** |
| Stops | The colour bar: for each **Stop** the thread and the position (**at**, in %); **Reverse the colours**; **Delete this stop** |
| **Transition** | How the colour changes: **Linear**, **Smooth**, **Ease in**, **Ease out**, **Sharp**, **Steps** |
| **Mix** | With straight rows: **Blend** (the colours share the rows, the density stays even), **Rows** (every row in one colour, alternating), **Dither** (the rows cut into cells of one colour) |
| Dither | **Rows** (smooth stripes, fewest extra stitches), **Diffusion** (the most even, finest mix), **Woven** (regular, pixel look), **Noise** (organic, painterly mix), **Bands** (no mixing, hard edges) |
| **Stitching** | **Cell length**, **Row angle**, **Row spacing** |

**Remove gradient** brings the shape back to a plain fill.

## Density gradient and colour blending

1. Press `G` and choose **Density** or **Blend** in the context bar.
2. Drag across the shape: where you start is dense, where you end is open. With `Shift` in 45° steps.

With **Density** a single object remains, with no underlay. With **Blend** the objects become two: the second colour is the active thread (or the next one), and the two densities run opposite ways: where one is dense, the other is open.

On the canvas, the dot is the **dense end** and the ring the **open end**: drag them to move them. Dragging across the shape again gives a new direction.

In the context bar:

| Option | What it does | At the start |
|---|---|---|
| **Profile** | How the density changes: **Linear**, **Ease in**, **Ease out**, **S-curve**, **Centre dense**, **Centre open** | Linear |
| **Dense** | The row spacing at the dense end | 0.25 mm |
| **Open** | The row spacing at the open end | 2 mm |
| **Remove** | Back to a plain fill (a blend keeps the first colour) | |

Changes apply to the selected gradient and stay for the next one. These gradients are edited only here, not from the **Properties** panel.

### In tatami

A tatami also has a simple gradient in the **Properties** panel: **Gradient end** is the row spacing at the far end (0 = off), with **Even blend** ([4.5](04-05-tatami.en.md)).

## The density map

**View ▸ Show ▸ Density map** (`Shift+D`) colours the embroidery by how dense it is: use it to check that a gradient is not too dense anywhere ([2.3](02-03-viewing.en.md)).

## Example: a sky from blue to light blue

![The rectangle from blue to light blue](images/04-09-esempio-cielo.en.png)

1. Draw a rectangle.
2. Press `G`, **Gradient type**: **Colour**.
3. Drag from top to bottom holding `Shift`.
4. In the **Properties** panel, click the first stop and choose the blue thread; the second, the light-blue thread.
5. **Dither**: **Diffusion**.
6. Press `3` for the realistic view.

## Common mistakes

- **«Gradients need a closed shape».** The shape is open, or it is lettering: close it or convert it to shapes.
- **«The density gradient won't apply».** The shape already has a colour gradient: remove it first.
- **«I can't find the density gradient options in the panel».** They are in the context bar of the `G` tool.
- **«Too many jumps between the colours».** **Dither** cuts the rows into cells: try **Rows** or **Blend** in **Mix**.
