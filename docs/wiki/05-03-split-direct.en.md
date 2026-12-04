# 5.3 Split and direct

The **Split and direct** tool (`K`) turns a filled shape into satin columns. You draw the **cut lines** (brown), where the shape is to be split, and the **direction lines** (red), which set the stitch angle in the piece they lie in. Each piece becomes a two-rail satin. The program does not choose where to cut: it cuts where you drew.

It is for letters, logos and shapes that are to be sewn as satin columns rather than with a fill.

## Opening the tool

- The `K` key;
- the button in the toolbar, after **Two-rail satin**. Its tooltip says: «Split and direct: drag with the left button for cut lines (brown), with the right one for direction lines (red); Enter applies, Esc cancels (K)»;
- on a group already made: double-click one of its pieces, or **Edit lines** in the **Split and direct** panel (see below).

## Step by step

1. With **Select** choose the filled shape to split.
2. Press `K`. At the bottom of the canvas the program writes: «Split and direct · drag with the left button for a cut, with the right one for a direction · Enter applies».
3. **Drag with the left button** across the shape: a cut line is made, brown. Its ends attach to the shape's outline; an end can also stop on another cut, as a T.
4. **Drag with the right button** inside a piece: a direction line is made, red. The stitches of that piece take its angle.
5. To move a line, drag one of its ends: it slides along the outline.
6. Press `Enter`: the shape is replaced by the satin columns.

A grey line does not count: it is a cut that does not cross the shape, or a direction outside a piece. A plain click, without dragging, places no line.

### Keys

| Action | How |
|---|---|
| Cut line | Drag with the left button |
| Direction line | Drag with the right button |
| Move a line | Drag one of its ends |
| Remove the last line | `Backspace` |
| Remove all the lines | `Esc` |
| Apply | `Enter` |

### When something is wrong

- **A piece in red.** «A piece is not a column (more than two ends, rails not facing each other, or a hole): it is red and is not sewn. The grey dashed cut solves it: click it to add it.» While there is a red piece, `Enter` does nothing.
- **A piece without a direction line.** The program makes it all the same and warns: «One or more parts have no direction line: their stitches follow the shape, across its middle line. Check that this is right.»
- **A shape that cannot be split.** «This shape cannot be turned into satins.»

## The result

In place of the shape there are, in a group:

- a running stitch contour round the shape, sewn first, under the columns («… – contour underlay» in the layers);
- the pieces, two-rail satins, named like the shape with a number («… 1», «… 2»…);
- the running stitch links between one piece and the next («… – link 1»…), hidden under the columns.

Inside the group the objects are sewn one after the other without cutting the thread: there are no jumps and no trims. Where two pieces touch, one goes a little into the other: it is the group's **Overlap** (see below). The satin settings are the starting settings of satins; they are changed as for any satin ([4.4](04-04-satin.en.md)) and apply to the whole group.

## The sewing order

The group is sewn by branches, starting from the start. Each branch not yet sewn is reached with a running stitch along the middle of the branch; then the branch's satin is sewn coming back and covers it. So a link always passes under a satin sewn after it, never over a satin already sewn.

For example a «k» with the start at the top of the stem and the end at the foot of the leg: the upper part of the stem, down to where the arm joins it; a running stitch down the middle of the lower part of the stem, which is then sewn going back up; the piece joining the stem to the arm; a running stitch up the middle of the arm, which is then sewn coming back down; last the leg, to the end.

Where a link would still pass over a satin already sewn, the program parts the column there by itself: you have nothing to do.

The group's sewing starts exactly on the start and ends exactly on the end you placed. If the end is halfway along a piece, the program cuts the piece there, with a cut you do not see among the group's lines, and sews it with the same rule as the branches: the satin up to the cut, a hidden running stitch along the middle of the part that is left, then the satin of that part, which comes back, covers it and ends on the end.

## Editing the group

The group stays editable. Select it and press `K` (or double-click a piece, or **Edit lines**): its lines come back on the canvas, with the **start** (green circle) and the **end** (purple square). The text at the bottom says: «Split and direct · drag the lines, the start (circle) and the end (square) · Backspace takes the last line away».

- Move, add or remove a line: the group is made again at once, without `Enter`. Every change is one step of `Ctrl+Z`.
- Drag the start or the end to another point of the shape: the order of the pieces, their direction and the links change. If you do not move them, the program chooses them: the start near the object sewn before, the end near the one sewn after; and it updates them when those objects change.
- If a link still stays uncovered, the program warns: «With this start and end a link stays uncovered (sewn over a satin already made). If there is one, the grey T cut solves it: click it to add it; otherwise move the start or the end.»

The group stays a single object, with one row in the **Sequence** ([8.1](08-01-sequence.en.md)), one start and one end, even when you move the start and the end or change the corner style ([5.4](05-04-corners.en.md)). If you move or rotate the whole group together, it stays whole and the start and the end follow it.

The colour you give the group stays when you move the start and the end, or change the corner style, the **Overlap** or the lines. If the pieces have different colours, when the group is made again it takes the colour of most of the pieces; on a tie, that of the first piece sewn.

If you change the settings of a single piece by hand, at the next change of the lines it will be like the others again. If you delete or reshape a piece or a link by hand, the group becomes plain satins: «A piece of the «Split and direct» group was changed by hand: the group is now plain satins.» One `Ctrl+Z` brings back the piece and the group.

## The Split and direct panel

Open **View ▸ Split and direct**: the panel is added to the tabs of the left panel. With a group selected it says how many pieces and links it has (««Split and direct» group: 3 pieces, 2 links.»), reminds you how the lines are edited and warns if a piece was changed by hand.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Overlap (mm)** | How far one piece goes into the other where they touch: the whole value into the piece whose flank the cut runs along, half each way between two ends | The fabric's overlap, for flat hoops or cap frames ([1.3](01-03-new-design.en.md#the-fabric)); 0.2 mm without a fabric | 0 to 5 mm |

- **Edit lines**: picks the **Split and direct** tool on the group.
- **Unlink**: drops the lines; the satins and links stay as they are, but are no longer made again.

## Example: a letter L

1. Draw a filled L with the **Pen** ([3.2](03-02-pen.en.md)), **Closed shapes: Fill**.
2. Select it and press `K`.
3. With the left button drag a cut in the corner of the L, from the inner corner to the outer one.
4. With the right button drag a direction line across the upright, and one across the base.
5. Press `Enter`: the L becomes two satin columns, with the contour underneath.
6. Press `2` for the stitch view and check the columns.

## Common mistakes

- **«I click and the program tells me to select a shape».** «Select a filled shape to split first.» The tool works on a selected filled shape, not on a satin.
- **«The line is grey».** It does not count: the cut must cross the shape, the direction must lie inside a piece.
- **«I press Enter and nothing happens».** There is a red piece: click the grey dashed cut, or add a cut of your own.
- **«The stitches of a piece run crooked».** The piece has no direction line: draw one with the right button.
- **«The group is no longer made again».** You changed a piece by hand, or pressed **Unlink**: they are now plain satins.
