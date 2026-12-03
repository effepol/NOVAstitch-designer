# 4.8 Stitch direction

In a satin column the stitches run straight from one edge to the other. With the **Stitch direction** tool (`D`) you place **direction guides**: lines across the column that set the stitch angle there. Between one guide and the next the angle changes gradually. They are needed in curves, points and letters, where straight stitches look poor.

The guides are for satin columns. Fills get their direction in other ways (see below).

## Opening the tool

- The `D` key;
- **Tools ▸ Stitch direction** or **Stitch ▸ Stitch direction**;
- the button in the toolbar;
- from the **Properties** panel of a satin, **Direction** row, **Edit…** button.

## Step by step

1. Press `D` and click a satin column to choose it.
2. Drag across the column: a guide is made along the line you drew. With `Shift` the angle goes in 15° steps. A plain click places a guide straight across the column at that point.
3. Drag an end of a guide to turn it: a label shows the angle in degrees.
4. Drag the body of a guide to move it along the column.
5. `Alt`+click on a guide deletes it.
6. Click another satin to switch to it.

Clicking a fill or any other object that is not a satin, the program says «Direction guides are for satin columns».

## The context bar

At the top, the bar says how many guides the chosen satin has («{n} guides»), or **Across** if it has none, and reminds you of the commands: «Drag across a satin to guide its stitch angle · drag an end to turn it · Alt-click to delete · Shift: 15° steps». The bin removes all guides: the stitches go straight across the column again.

The same bar holds the corner buttons (**Normal**, **Mitred**, **Capped**, **Overlap**), which place guides and cuts in all the sharp corners of the satin: they are explained in chapter 5.

The same information is in the **Properties** panel, on the **Direction** row.

## The direction of fills

- **Tatami** and almost all fills: the **Angle** in the **Properties** panel, the **Fill angle** field in the context bar, or the angle handle on the canvas ([4.5](04-05-tatami.en.md)).
- **Guided**: the rows follow a guide line; a line of your own is used with **Path ▸ Use line as fill guide** ([4.6](04-06-fills.en.md)).
- **Sunburst** and **Circular**: the centre ([4.6](04-06-fills.en.md)).

## Example: a U-shaped satin curve

1. Draw a U-shaped satin column.
2. Press `D` and click the column.
3. At the bottom of the curve drag a guide from the inner edge to the outer one, pointing towards the centre of the curve.
4. Place a guide at the start and one at the end of the curve, straight across the column.
5. Press `2` for the stitch view: the stitches fan out in the curve.

## Common mistakes

- **«The tool does nothing on the fill».** The guides are for satins only: for a fill use the **Angle**.
- **«The stitches turn where I didn't want».** Between two guides the angle changes gradually: add a guide where the direction must stay put.
- **«I can't remove a guide».** Use `Alt`+click on the guide, or the bin to remove them all.
