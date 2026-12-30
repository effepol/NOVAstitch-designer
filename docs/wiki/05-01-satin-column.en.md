# 5.1 Satin column

The **Satin column** tool (`S`) draws a satin column the way the **Pen** draws a path ([3.2](03-02-pen.en.md)): you click the points of the centre line and the column widens around it, already in satin. The width is chosen before placing each point, and it can change from one point to the next.

The satin settings (density, underlay, compensation…) are explained in [4.4](04-04-satin.en.md).

## Opening the tool

- The `S` key;
- **Tools ▸ Satin column**;
- the button in the toolbar.

## Step by step

1. Press `S`. Beside the pointer the program writes the width: «Satin 3.00 mm · click for corners, drag for curves».
2. **Click** to place a corner point; **drag** to place a curve point, as with the Pen.
3. Before placing the next point you can change the width with the mouse wheel or with the `[` and `]` keys. The canvas shows the column as it will be.
4. To change the width of a point already placed, put the pointer over the point and turn the wheel: «Point width … mm».
5. To finish:
   - **close the column**: click the first point (at least three points are needed, or two if one is a curve point);
   - **leave it open**: press `Enter` or `Esc`, or click the last point.

After finishing, the tool stays active for the next column.

If all the points have the same width, the column is made of **a single line**, the centre line, and its width is the satin's **Width** option. If the widths differ, the program makes a **two-rail** column: the two edges, at the distance chosen point by point ([4.4](04-04-satin.en.md)).

## Keys while drawing

| Action | How |
|---|---|
| Corner point | Click |
| Curve point | Drag |
| Angles of 15° from the previous point | `Shift`+click |
| Break the handles | `Alt`+drag while placing the point |
| Move the point while placing it | While dragging, hold `Space` |
| Do not snap to existing points | Hold `Ctrl` |
| Width of the next point | Wheel, or `[` and `]`: 0.1 mm at a time, with `Shift` 0.5 mm |
| Width of a point already placed | Wheel with the pointer over the point |
| Remove the last point | `Backspace` |
| Add a point on the column | Click a stretch already drawn |
| Move a point already placed | Drag it |
| Corner ↔ smooth | Double-click a point |
| Delete a point | `Alt`+click the point |
| Finish | `Enter`, `Esc`, or click the last point |
| Close | Click the first point |

With `Ctrl` held the wheel does not change the width but zooms the view.

## The options

In the context bar, while the tool is active:

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Width** («Width of the next point (scroll or [ ])») | The width of the points you will place | 3 mm | 0.3 to 15 mm |

Beside the field the bar reminds you of the commands: «Drag for curves · scroll over a point to change its width · click a segment to add a point · Alt-click to delete · click the first point to close». The program remembers the width.

## Continuing a column

Select an open single-line satin column, choose the **Satin column** and click one of its ends («Click to continue this path»). The program says «Continuing the path — Enter to finish». The column keeps its colour and settings.

## Afterwards

- The width of a single-line column is changed in the **Properties** panel ([4.4](04-04-satin.en.md)), or with the **Select** tool: with the column selected, `[` and `]` change it by 0.2 mm (with `Shift` 0.6 mm).
- The points are moved with **Edit nodes** ([3.4](03-04-nodes.en.md)).
- The stitch direction is guided with the **Directions** tool ([4.8](04-08-direction.en.md)); sharp corners with the corner buttons ([5.4](05-04-corners.en.md)).

## The satin pen: a column from its centre line

With the **Satin pen** you do not draw the two rails: you draw the centre line and give each node a width. A real satin column comes out, with its two rails and rungs. Variety, underlay, corners, Split and direct and Optimise work as for any satin.

The **Satin pen** button is in the tool column, just after the satin one. It is not the path **Pen** (`P`, [3.2](03-02-pen.en.md)): that one draws a path, the satin pen a satin column.

| While you draw | What it does |
|---|---|
| Click | A node |
| Drag | A curve |
| Wheel or `[` `]` on the node | The node's width |
| `Enter`, or a click on the last node | Finish: the column comes out |

The **Satin pen** panel has:
- **Width**: of the **Node chosen** and of **All nodes**. Between two nodes the width goes smoothly from one to the other;
- **Ends**: **Start** and **End**, each **Round** or **Square**. «Square» is cut square on the centre line;
- **Node**: **Sharp corner**, **Yes** or **No**.

If at a node the line bends tighter than half the width, the panel says so: inside the bend the stitches overlap. Open the bend or make it thinner.

A **double-click** on a column made with the satin pen opens it again with the satin pen, with its nodes, widths and ends. If the column was changed with other tools, the program asks first: **Open again with the satin pen** (that work is lost) or **Leave it as it is**. The satin pen is saved in the `.nsd` file, so the column opens like this also after saving and opening it again.

## Example: a tapering column

![The column from 4 to 1.5 mm, in stitch view and sewn](images/05-01-esempio-assottiglia.en.png)

1. Press `S`. With the wheel set the width to `4` mm.
2. Click the first point.
3. Drag the second point to make a curve.
4. Turn the wheel back to `1.5` mm and click the third point.
5. Press `Enter`: the column goes from 4 to 1.5 mm, with two rails.
6. Press `2` for the stitch view and check the column.

## Common mistakes

- **«I turn the wheel and the view does not zoom».** With the **Satin column** the wheel changes the width: to zoom, hold `Ctrl`.
- **«I changed the width but the finished column does not change».** The width in the bar applies to the points you will place. For a finished column use the **Properties** panel, or for a two-rail column **Edit nodes**.
- **«I can't see Width in the panel».** The points had different widths: the column has two rails, and the width is the distance between the rails.
- **«I press Esc and the column stays».** `Esc` finishes the column, it does not cancel it. To remove it, after finishing, use `Ctrl+Z`.
- **«The point jumps onto another point».** It is snapping to points: hold `Ctrl` while clicking.
