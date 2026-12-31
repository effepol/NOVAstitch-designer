# 4.8 Stitch direction

In a satin column the stitches run straight from one edge to the other. With the **Directions** tool (`D`) you place **direction guides**: lines across the column that set the stitch angle there. Between one guide and the next the angle changes gradually. They are needed in curves, points and letters, where straight stitches look poor.

**Directions** takes the place of the **Stitch direction** tool of earlier versions, with the same key. The guides are for satin columns. On a «Split and direct» group the same tool works on the group's direction lines ([5.3](05-03-split-direct.en.md#direction-lines-only-the-directions-tool)). Fills get their direction in other ways (see below).

## Opening the tool

- The `D` key;
- the button in the toolbar, after **Split and direct**. Its tooltip says: «Directions: on a satin, click or drag across it for a guide (Shift: steps of 15°); to turn it: click the guide, then drag its ends; Alt-click deletes it; on a «Split and direct» group its direction lines. Del deletes the chosen line (D)»;
- the same item in the **Tools** menu;
- from the **Properties** panel of a satin, **Direction** row, **Edit** button.

## Step by step

1. With **Select** choose the satin column and press `D`. At the bottom of the canvas the program writes: «Directions · click or drag for a guide · to move one: click it, then drag its dot or middle · Shift 15° · Alt-click deletes».
2. Drag across the column: a guide is made, each end on the edge of the column nearest where you started and finished. With `Shift` the guide keeps the drag's angle, in 15° steps, and its ends go where that line meets the edges. A plain click places a guide straight across the column at that point, from edge to edge. The guide just placed is not selected: if it is not right, `Backspace` takes it away.
3. To change a guide, first click it: you select it. Drag one of its ends (the dots) to turn it round the other end: the end slides along the edges. With `Shift` the guide turns in 15° steps and the end goes where it meets an edge.
4. Drag the middle of the selected guide to move it along the column: its ends stay on the edges. Dragging from a guide that is not selected makes a new guide.
5. Press `2` for the stitch view and see how the stitches turn.

The guides are red and their ends yellow, like the direction lines of **Split and direct**.

A guide has its ends on the column's edges. When you draw a guide or drag one of its ends, an end within **2 mm** of the edge goes onto the edge by itself. Farther away, the guide is not made: «Point more than 2 mm from the edge: the direction line is not made»; if you were dragging an end, it goes back: «Point more than 2 mm from the edge: the end goes back». A click across the column places a guide, as before.

In files made with earlier versions the guides may stick out a little beyond the edges: they stay as they are until you touch the guide. When you turn or move one of those guides, both its ends go onto the edges.

If you press `D` with no satin selected, the text says «Directions · select a satin or a «Split and direct» group». A click on a satin column chooses it and places a guide at that point straight away; the same happens when you click another satin while one is chosen.

With a satin chosen, every click or drag that does not fall on another satin goes to the chosen one: you can start dragging outside the column too.

If no satin is chosen and you click a fill or any other object that is not a satin, the program selects it and only says «Direction guides are for satin columns»: the tool does nothing else.

## Selecting and deleting a guide

| Action | How |
|---|---|
| Select a guide | Click the guide: a white line appears under it and its ends turn white and larger |
| Delete the selected guide | `Del` |
| Delete a guide without selecting it | `Alt`+click on the guide |
| Remove the last guide | `Backspace` |
| Clear the selection | `Esc` |
| Remove all the guides | The bin in the **Properties** panel, **Direction** row |

## The Direction row in the Properties panel

In the **Properties** panel of a satin, the **Direction** row says how many guides the satin has, or **Across** if it has none. It holds:

- **Edit** («Edit the guides on the canvas (D)»): picks the **Directions** tool; while the tool is on the button is not shown;
- the corner buttons (**Normal**, **Mitred**, **Capped**, **Overlap**), which place guides and cuts in all the sharp corners of the satin, then **Make editable** and **One by one**, which opens the **Corners** tool (`L`) to change one corner at a time ([5.4](05-04-corners.en.md));
- the bin, when there are guides: «Remove all guides: stitches straight across the column again».

## The direction of fills

- **Tatami** and almost all fills: the **Angle** in the **Properties** panel, the **Fill angle** field in the context bar, or the angle handle on the canvas ([4.5](04-05-tatami.en.md)).
- **Guided**: the rows follow a guide line; a line of your own is used with **Path ▸ Use line as fill guide** ([4.6](04-06-fills.en.md)).
- **Sunburst** and **Circular**: the centre ([4.6](04-06-fills.en.md)).

## Example: a U-shaped satin curve

![The U before and after the three guides](images/04-08-esempio-curva-u.en.png)

1. Draw a U-shaped satin column and leave it selected.
2. Press `D`.
3. At the bottom of the curve drag a guide from the inner edge to the outer one, pointing towards the centre of the curve.
4. Click at the start and at the end of the curve: two guides straight across the column.
5. Press `2` for the stitch view: the stitches fan out in the curve.

## Common mistakes

- **«The guide is not made, or jumps back».** A guide goes from one edge of the column to the other, without leaving it: draw it across the column.
- **«The tool does nothing on the fill».** The guides are for satins only: for a fill use the **Angle**.
- **«I clicked and a guide appeared».** A click on the column places a straight guide at that point: to remove it press `Backspace`, or click it and press `Del`.
- **«I drag a guide and another one appears».** The guide is not selected: click it, then drag it.
- **«The stitches turn where I didn't want».** Between two guides the angle changes gradually: add a guide where the direction must stay put.
- **«I can't find Stitch direction any more».** It is now called **Directions**: same `D` key; in the toolbar it comes after **Split and direct**.
