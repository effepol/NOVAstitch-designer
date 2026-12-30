# 5.3 Split and direct

The **Split and direct** tool (`K`) turns a filled shape into satin columns. You draw the **cut lines** (green), where the shape is to be split, and the **direction lines** (red), which set the stitch angle in the piece they lie in. Each piece becomes a two-rail satin. The program does not choose where to cut: it cuts where you drew.

It is for letters, logos and shapes that are to be sewn as satin columns rather than with a fill.

## Opening the tool

- The `K` key;
- the button in the toolbar, after **Two-rail satin**. Its tooltip says: «Split and direct: drag with the left button for cut lines (green), with the right one for direction lines (red); to move an end: click the line, then drag its dot; Del deletes it; Enter applies, Esc cancels (K)»;
- on a group already made: double-click one of its pieces, or **Edit lines** in the **Split and direct** panel (see below).

## Step by step, on the «k»

![1 the filled shape, 2 the green cuts, 3 the red directions](images/05-03-serie-a.en.png)

**1. The filled shape.** With **Select** choose the shape to split, here a «k» drawn with the **Pen** ([3.2](03-02-pen.en.md)), **Closed shapes: Fill**. Press `K`: at the bottom of the canvas the program writes «Split and direct · left: cut, right: direction · to move an end: click the line, then drag its dot · Enter applies».

**2. The cuts, left button.** Drag with the left button across the shape: a cut line is made, green. Here two: between the stem and the arm, between the arm and the leg. The ends attach to the outline; an end can also stop on another cut, as a T.

**3. The directions, right button.** Drag with the right button inside a piece: a direction line is made, red, and the stitches of that piece take its angle. One per piece.

To move an end of a line, first click the line, then drag its dot with the line's button: the left one for a cut, the right one for a direction line. Dragging always makes a new line, even from the end of a line that is not selected.

![4 the «k» in stitch view; 5 how it is sewn: the pieces numbered in order, the hidden passages dashed, the start S and the end E](images/05-03-serie-b.en.png)

**4. Enter.** «Splitting…» appears beside the shape and the lines stay still; meanwhile you can work on the rest of the design. When the work ends, the shape is replaced by the satin columns, here in stitch view (`2`).

**5. How it is sewn.** Here the start was put at the top of the stem and the end at the foot of the leg ([Editing the group](#editing-the-group)).

- **S** is the start, **E** the end: the group's sewing starts and ends exactly there.
- First of all the contour underlay, all round the shape, under the columns.
- **1–5**: the satin pieces, in the order they are sewn.
- **Orange dashes**: the running-stitch passages, along the middle of the piece sewn next, which covers them. The arrow gives the direction.

![6 a red piece with the offered cut, dashed yellow, and a grey direction line; 7 fixed](images/05-03-serie-c.en.png)

**6. The mistakes.** Here the cut between the arm and the leg is missing, and there is one direction line too many, crossing the stem's cut.

- The **red** piece is not a column and is not sewn; while it is there, `Enter` does nothing. The **dashed yellow** cut is the one the program offers: click its «+». If the piece stays red, another cut is offered: click that one too. Or draw the missing cut yourself.
- The **grey** line does not count: it does not lie wholly inside one piece. Click it and press `Del`.
- **7**: fixed, the grey line deleted and the cut between the arm and the leg drawn.

A cut that does not cross the shape is grey too. When you apply, and at each change of the group, the program says how many grey direction lines do not count, for example «2 grey direction lines do not count: they leave their piece.» («1 grey direction line does not count: it leaves its piece.» if there is one), and those lines blink white on the canvas for a couple of seconds. The messages at the bottom of the canvas sit above the tool's label.

If you drag but the two ends finish at nearly the same point, the line is not made. At the bottom of the canvas «Cut too short: not made» or «Direction too short: not made» appears, until your next click.

### Selecting and deleting a line

A plain click on a line, without dragging, **selects** it: a white line appears under it and its ends turn white and larger. The click places no new line.

- `Del` deletes the selected line. If the shape is already a group (see [Editing the group](#editing-the-group)), the group is made again and a single `Ctrl+Z` brings the line back.
- `Backspace` removes the last line drawn, as before, even if it is not selected.
- `Esc`, on a group, takes the selection off the line.

Dragging from a line, instead, draws a new one from there: that is how a T cut is made from another cut. Only the selected line's end moves, dragged with its button.

### Direction lines on cuts

When you move an end of a direction line near a cut, the end stops on the cut, as on a stretch of outline. When you then move that cut, the direction lines ending on it follow it and stay attached, like the T cuts. So a piece is not left with a direction that strays into the next piece.

### Direction lines stay inside the shape

A direction line goes from one edge of the shape to the other: its ends lie on the outline, or on a cut. When you draw a direction line or drag one of its ends, an end that falls within **2 mm** of the nearest edge (the outline, a hole's edge or a cut) goes onto the edge by itself. Farther away, the line is not made: «Point more than 2 mm from the edge: the direction line is not made»; if you were dragging an end, it goes back: «Point more than 2 mm from the edge: the end goes back».

In files made with earlier versions a direction line may leave the shape: it stays as it is, and the group is sewn as before, until you move it.

### Keys

| Action | How |
|---|---|
| Cut line | Drag with the left button |
| Direction line | Drag with the right button |
| Move an end | Click the line, then drag its dot: a cut with the left button, a direction line with the right |
| Select a line | Click the line |
| Delete the selected line | `Del` |
| Remove the last line | `Backspace` |
| Remove all the lines (shape not split yet) | `Esc` |
| Apply | `Enter` |

### When something is wrong

- **A piece in red** ([step 6](#step-by-step-on-the-k)). «A piece is not a column (more than two ends, rails not facing each other, or a hole): it is red and is not sewn. The dashed yellow cut solves it: click its «+» to add it.» If the program finds no cut, it says so: «… and no cut is found that solves it. Check the direction lines on that piece and how many ends it has: a column has two. Then add a cut yourself.» While there is a red piece, `Enter` does nothing. Before colouring a piece red the program tries to save it by itself (see [When a piece turns red](#when-a-piece-turns-red)).
- **A piece without a direction line.** The program makes it all the same and warns: «One or more parts have no direction line: their stitches follow the shape, across its middle line. Check that this is right.»
- **A shape that cannot be split.** «This shape cannot be turned into satins.»

## When a piece turns red

A piece becomes a satin column when it has two **rails**, the two edges the stitches run along, and two **ends**, where the column starts and finishes. Usually the program takes the sides of the piece made by the cuts as ends, and the sides made by the shape's outline as rails. How far across the edge a cut must be to act as an end is set by a rule on the angles (30°), which stays the same.

If with this rule a piece is not a column, the program tries a **wider rule**: it takes some sides made by the cuts, which would otherwise be ends, as rails.

- It starts from the straightest sides and changes as few as it can.
- Between two choices it picks the rails that face each other best.
- It saves the piece only if a true column comes out: the stitches stay inside the piece and do not fan out from a single point. Otherwise the piece stays red.
- With the same lines the result is always the same.
- A piece that touches no cut is left alone: for example a «t» with no cuts, its stem and bar crossing, stays red. There you need a cut of your own.

**Rounds and ovals.** A round or oval piece, with no sharp corners and no cut touching it, is divided into two halves by a line through its centre: the two halves are the rails. If there is a direction line, it decides. Without one, a round has level rows; an oval has them across its length, however it is turned.

## The result

In place of the shape there are, in a group:

- a running stitch contour round the shape, sewn first, under the columns («… – contour underlay» in the layers);
- the pieces, two-rail satins, named like the shape with a number («… 1», «… 2»…);
- the running stitch links between one piece and the next («… – link 1»…), hidden under the columns.

Inside the group the objects are sewn one after the other without cutting the thread. If the shape has separate parts, the thread jumps from one to the other without cutting up to **Sew through up to**; farther, the thread is cut. Where two pieces touch, one goes a little into the other: it is the group's **Overlap** (see below). The satin settings are the starting settings of satins; they are changed as for any satin ([4.4](04-04-satin.en.md)) and apply to the whole group.

## The sewing order

The group is sewn by branches, starting from the start. Each branch not yet sewn is reached with a running stitch along the middle of the branch; then the branch's satin is sewn coming back and covers it. So a link always passes under a satin sewn after it, never over a satin already sewn.

The «k» of step 5 is sewn this way ([see above](#step-by-step-on-the-k)).

Where a link would still pass over a satin already sewn, the program parts the column there by itself: you have nothing to do.

The group's sewing starts exactly on the start and ends exactly on the end you placed. If the end is halfway along a piece, the program cuts the piece there, with a cut you do not see among the group's lines, and sews it with the same rule as the branches: the satin up to the cut, a hidden running stitch along the middle of the part that is left, then the satin of that part, which comes back, covers it and ends on the end.

### The best route

The branch order is the starting point. Each time the group is made or made again (with `Enter`, by moving a line, the start or the end, by changing the **Overlap** or the corners), the program shows the group at once with the branch order. Then, without stopping your work, it looks inside the group for a better route, with the same rules as **Optimise design** ([8.7](08-07-optimise-design.en.md)):

- a column may be sewn in two stretches at most, coming in and going out in the middle too;
- a stretch of thread in sight is sewn only up to **Sew through up to**; beyond it the thread is cut, in the branch order too;
- over the sewing the thread runs at most for **Pieces over the sewing allowed up to** (1 mm), as in the whole design;
- never more trims or more jumps than the branch order;
- the route starts at the start and ends at the end you set.

The new route takes the place of the branch order **only if it is worse in nothing and better in at least one item**: thread in sight, thread over the sewing, trims, jumps. Otherwise the branch order stays. The shapes, the cuts, the lines, the corner styles and the outlines do not change: only the order, the direction of the pieces and the links change.

Usually the best route arrives within 1 second; on a large group, with more than 10 columns (a tribal), within 8 seconds. If it takes longer, the branch order stays. If you change the group again meanwhile, the program starts again from the new group.

The group and its best route are **one** `Ctrl+Z` step.

## Editing the group

The group stays editable. Select it and press `K` (or double-click a piece, or **Edit lines**): its lines come back on the canvas, with the **start** (green circle) and the **end** (purple square). The text at the bottom says: «Split and direct · an end: click the line, then drag its dot · drag the start (○) and end (□) · Del deletes · Backspace takes the last one away». Here too, to move a line's end, you click the line first. The start and the end are dragged at once, smoothly: the stitches are made again when you let go of the button.

- Move, add or remove a line: the group is made again by itself, without `Enter`. The new lines stay drawn and «Remaking the group…» appears beside the group: the group stays as it was until the work ends. Meanwhile `Del` and `Backspace` remove no line: the program says «Still remaking this group: wait for it to finish.». Every change is one step of `Ctrl+Z`. To remove any line, click it and press `Del`; `Backspace` removes the last one.
- Drag the start or the end to another point of the shape: the order of the pieces, their direction and the links change. If you do not move them, the program chooses them: the start near the object sewn before, the end near the one sewn after; and it updates them when those objects change.
- If a link still stays uncovered, the program warns: «With this start and end a link is left uncovered (stitched over a satin already made). The dashed yellow T cut solves it: click its «+» to add it, or move the start or the end.» If no T cut solves it, the message says so and asks you to move the start or the end, or to check the direction lines near the link.

The group stays a single object: selected, the top bar and the bottom line count 1 object. It has one row in the **Sequence** ([8.1](08-01-sequence.en.md)), one start and one end, even when you move the start and the end or change the corner style ([5.4](05-04-corners.en.md)). If you move or rotate the whole group together, it stays whole and the start and the end follow it.

The colour you give the group stays when you move the start and the end, or change the corner style, the **Overlap** or the lines. If the pieces have different colours, when the group is made again it takes the colour of most of the pieces; on a tie, that of the first piece sewn.

If you change the settings of a single piece by hand, at the next change of the lines it will be like the others again. If you delete or reshape a piece or a link by hand, the group becomes plain satins: «A piece of the «Split and direct» group was changed by hand: the group is now plain satins.» One `Ctrl+Z` brings back the piece and the group.

## Direction lines only: the Directions tool

Next to **Split and direct** there is the **Directions** tool (`D`). On a «Split and direct» group it works on the direction lines only: the cuts stay visible but cannot be moved, selected or deleted, and have no dots at their ends. It is for correcting the stitch angle without the risk of moving a cut.

- Drag, with the left or the right button, inside a piece: a direction line is made.
- To move an end of a direction line, first click the line, then drag its dot; it stops on the outline or on a cut, as in **Split and direct**. Dragging from a line that is not selected makes a new one.
- Click a direction line to select it, `Del` to delete it, `Backspace` to remove the last direction line.

The text at the bottom says: «Directions · drag a direction · to move an end: click the line, then drag its dot · Del deletes it». The group is made again at every change, as with **Split and direct**.

On a plain satin **Directions** places the column's direction guides ([4.8](04-08-direction.en.md)). On a fill, or on a filled shape not split yet, it does nothing: it only says «Direction guides are for satin columns».

## The colours of the lines

| Colour | What it is |
|---|---|
| Green | Cut line |
| Red | Direction line |
| Yellow | End of a line, to drag |
| White line under it, ends white and larger | Selected line |
| Grey | A line that does not count: a cut not crossing the shape, a direction outside a piece |
| Yellow dashed, thicker, with a «+» in the middle, blinking slowly | A cut offered by the program: click its «+» to add it. It shows and can be clicked with **Split and direct** and with **Directions** |
| Piece coloured red | A piece that is not a column and is not sewn |
| Green circle, purple square | Start and end of a group |

## The Split and direct panel

Open **View ▸ Split and direct**: the panel is added to the tabs of the left panel. With a group selected it says how many pieces and links it has (««Split and direct» group: 3 pieces, 2 links.»), reminds you how the lines are edited («… (Del the line selected, Backspace the last one); with «Directions» only the direction lines. The green circle is the start, the purple square the end…») and warns if a piece was changed by hand.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Overlap (mm)** | How far one piece goes into the other where they touch: the whole value into the piece whose flank the cut runs along, half each way between two ends | The fabric's overlap, for flat hoops or cap frames ([1.3](01-03-new-design.en.md#the-fabric)); 0.2 mm without a fabric | 0 to 5 mm |

- **Edit lines**: picks the **Split and direct** tool on the group.
- **Unlink**: drops the lines; the satins and links stay as they are, but are no longer made again.

## Common mistakes

- **«The direction line is not made, or jumps back».** It leaves the shape: draw it from one edge to the other, inside the shape ([see above](#direction-lines-stay-inside-the-shape)).
- **«I click and the program tells me to select a shape».** «Select a filled shape to split first.» The tool works on a selected filled shape, not on a satin.
- **«The line is grey».** It does not count: the cut must cross the shape, the direction must lie inside a piece.
- **«I press Enter and nothing happens».** There is a red piece: click the «+» of the dashed yellow cut, or add a cut of your own.
- **«Still splitting this shape: wait for it to finish.»** You pressed `Enter` while the program was still splitting it.
- **«The shape changed while I was splitting it: nothing applied.»** You changed the shape during the work. The lines come back: press `Enter` again.
- **«The group changed while I was remaking it: nothing applied.»** You changed the group while the program was remaking it. Its lines are back as they were.
- **«Split and direct» failed.** The message says why; the shape stays as it was and the lines come back.
- **«Split and direct» has not finished on «…» yet: in the file the shape is whole, not split.** You saved or exported during the work: wait for it to finish and save again. In the program installed on the computer, if you close it at that moment, it asks: «Close anyway? The file keeps what is there now.»
- **«I drag an end and a new line appears».** The line is not selected, or you used the other button: click the line, then drag its dot with its button (left for a cut, right for a direction).
- **«The stitches of a piece run crooked».** The piece has no direction line: draw one with the right button.
- **«With Directions I can't move a cut».** That is intended: **Directions** leaves the cuts where they are. For the cuts use **Split and direct** (`K`).
- **«I deleted the wrong line».** On a group, `Ctrl+Z` brings it back.
- **«The group is no longer made again».** You changed a piece by hand, or pressed **Unlink**: they are now plain satins.
