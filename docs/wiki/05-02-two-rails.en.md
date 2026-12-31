# 5.2 Two-rail satin

The **Two-rail satin** tool (`W`) draws a satin column from its two edges, the **rails**. You click a point on the first rail, then the point opposite it on the second, and so on, in turn: each pair of points crosses the column. It is for columns that change width and for shapes you want to control point by point.

The result is an ordinary two-rail satin column: its settings are explained in [4.4](04-04-satin.en.md).

## Opening the tool

- The `W` key;
- the button in the toolbar, after **Satin column**. Its tooltip says: «Two-rail satin: left click = straight point, right click = curved point, rail 1 and rail 2 in turn; Enter makes it, Esc cancels (W)».

## Step by step

1. Press `W`. At the bottom of the canvas the program writes: «Two-rail satin · left click straight point, right click curved point · rail 1, then rail 2».
2. Click the first point of **rail 1** (blue).
3. Click the point opposite it, on **rail 2** (orange). A grey dashed line joins the two points of the pair.
4. Go on: a point on rail 1, one on rail 2. The text at the bottom says which rail the next point goes on («point of rail 1», «point of rail 2»).
   - **left click**: straight (corner) point;
   - **right click**: curved point: the rail passes smoothly through that point.
5. After at least two pairs the text says «Enter makes the satin». Press `Enter`.

The new satin is called «Satin 1» (then «Satin 2»…), has the active thread and is selected.

## Keys

| Action | How |
|---|---|
| Straight point | Left click |
| Curved point | Right click |
| Remove the last point | `Backspace` |
| Make the satin | `Enter` (at least two pairs are needed) |
| Cancel all the points | `Esc` |
| Go back to **Select** | `Esc` when there are no points |

The tool has no options in the context bar. The new satin has the starting settings of satins; its **Rail direction** is **As drawn**, because you made the pairs yourself ([4.4](04-04-satin.en.md)).

## The messages

- «At least two pairs of points are needed: keep clicking, one point per rail.» — you pressed `Enter` with fewer than two pairs: the points stay, go on.
- «Odd number of clicks: the last point had no pair and was dropped.» — the last point was alone on rail 1: the satin is made without it.

## Afterwards

- The curves of the curved points are worked out from the neighbouring points. To retouch them use **Edit nodes** ([3.4](03-04-nodes.en.md)). On a two-rail satin, **Edit nodes** adds and removes points in pairs, on both rails.
- The stitch direction is guided with **Directions** ([4.8](04-08-direction.en.md)); sharp corners with the corner buttons ([5.4](05-04-corners.en.md)).

## Example: a comma

![The comma in stitch view and sewn](images/05-02-esempio-virgola.en.png)

1. Press `W`.
2. Left click on the head of the comma, on the left; left click opposite, on the right: the first pair.
3. Lower down, right click on the left edge and right click on the right edge, a little closer to each other: the column narrows and curves.
4. At the bottom, left click and left click almost on the same spot: the tail.
5. Press `Enter`.
6. Press `2` for the stitch view and check the column.

## Common mistakes

- **«I press Enter and no satin is made».** At least two pairs of points are needed: keep clicking, one point per rail.
- **«The last point has disappeared».** It was a rail 1 point without its pair: the program drops it.
- **«Right click opens the menu».** The active tool is not **Two-rail satin**: press `W`.
- **«Esc lost all my points».** `Esc` cancels the satin you are drawing; to remove a single point use `Backspace`.
