# 4.8 Stitch direction

In a satin column the stitches run straight from one edge to the other. With the **Directions** tool (`D`) you place **direction guides**: lines across the column that set the stitch angle there. Between one guide and the next the angle changes gradually. They are needed in curves, points and letters, where straight stitches look poor.

**Directions** takes the place of the **Stitch direction** tool of earlier versions, with the same key. The guides are for satin columns. On a «Split and direct» group the same tool works on the group's direction lines ([5.3](05-03-split-direct.en.md#direction-lines-only-the-directions-tool)). Fills get their direction in other ways (see below).

## Opening the tool

- The `D` key;
- the button in the toolbar, after **Satin column**. Its tooltip says: «Directions: on a satin, click or drag across it for a guide (Shift: steps of 15°), drag its ends to turn it, Alt-click deletes it; on a «Split and direct» group its direction lines. A click on a line selects it, Del deletes it (D)»;
- the same item in the **Tools** menu;
- from the **Properties** panel of a satin, **Direction** row, **Edit** button.

## Step by step

1. With **Select** choose the satin column and press `D`. At the bottom of the canvas the program writes: «Directions · click or drag across for a guide · Shift: 15° · Alt-click deletes it · Del deletes the one selected».
2. Drag across the column: a guide is made along the line you drew. With `Shift` the angle goes in 15° steps. A plain click places a guide straight across the column at that point. The guide just placed stays selected: if it is not right, `Del` deletes it.
3. Drag an end of a guide (the yellow dots) to turn it round the other end; here too `Shift` gives 15° steps.
4. Drag the body of a guide to move it along the column.
5. Press `2` for the stitch view and see how the stitches turn.

The guides are red and their ends yellow, like the direction lines of **Split and direct**.

If you press `D` with no satin selected, the text says «Directions · select a satin or a «Split and direct» group». A click on a satin column chooses it and places a guide at that point straight away; the same happens when you click another satin while one is chosen.

With a satin chosen, every click or drag that does not fall on another satin goes to the chosen one: you can start dragging outside the column too.

If no satin is chosen and you click a fill or any other object that is not a satin, the program selects it and only says «Direction guides are for satin columns»: the tool does nothing else.

## Selecting and deleting a guide

| Action | How |
|---|---|
| Select a guide | Click the guide: its ends turn white and larger |
| Delete the selected guide | `Del` |
| Delete a guide without selecting it | `Alt`+click on the guide |
| Remove the last guide | `Backspace` |
| Clear the selection | `Esc` |
| Remove all the guides | The bin in the **Properties** panel, **Direction** row |

## The Direction row in the Properties panel

In the **Properties** panel of a satin, the **Direction** row says how many guides the satin has, or **Across** if it has none. It holds:

- **Edit** («Edit the guides on the canvas (D)»): picks the **Directions** tool; while the tool is on the button is not shown;
- the corner buttons (**Normal**, **Mitred**, **Capped**, **Overlap**), which place guides and cuts in all the sharp corners of the satin ([5.4](05-04-corners.en.md));
- the bin, when there are guides: «Remove all guides: stitches straight across the column again».

## The direction of fills

- **Tatami** and almost all fills: the **Angle** in the **Properties** panel, the **Fill angle** field in the context bar, or the angle handle on the canvas ([4.5](04-05-tatami.en.md)).
- **Guided**: the rows follow a guide line; a line of your own is used with **Path ▸ Use line as fill guide** ([4.6](04-06-fills.en.md)).
- **Sunburst** and **Circular**: the centre ([4.6](04-06-fills.en.md)).

## Example: a U-shaped satin curve

1. Draw a U-shaped satin column and leave it selected.
2. Press `D`.
3. At the bottom of the curve drag a guide from the inner edge to the outer one, pointing towards the centre of the curve.
4. Click at the start and at the end of the curve: two guides straight across the column.
5. Press `2` for the stitch view: the stitches fan out in the curve.

## Common mistakes

- **«The tool does nothing on the fill».** The guides are for satins only: for a fill use the **Angle**.
- **«I clicked and a guide appeared».** A click on the column places a straight guide at that point: to remove it press `Backspace`, or click it and press `Del`.
- **«The stitches turn where I didn't want».** Between two guides the angle changes gradually: add a guide where the direction must stay put.
- **«I can't find Stitch direction any more».** It is now called **Directions**: same `D` key, same place in the toolbar.
