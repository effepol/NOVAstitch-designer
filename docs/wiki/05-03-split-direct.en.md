# 5.3 Split and direct

The **Split and direct** tool (`K`) turns a filled shape into satin columns. You draw the **cut lines** (green), where the shape is to be split, and the **direction lines** (red), which set the stitch angle in the piece they lie in. Each piece becomes a two-rail satin. The program cuts only where you drew.

It opens with the `K` key, with the button after **Two-rail satin** in the toolbar, or, on a group already made, with a double-click on one of its pieces or with **Edit lines** in the panel.

## Step by step, on the «k»

![1 the filled shape, 2 the green cuts, 3 the red directions](images/05-03-serie-a.en.png)

**1. The filled shape.** With **Select** choose the shape, here a «k» drawn with the **Pen** ([3.2](03-02-pen.en.md)), **Closed shapes: Fill**, and press `K`.

**2. The cuts, left button.** Drag across the shape. Here two: between the stem and the arm, between the arm and the leg. The ends attach to the outline, or to another cut, as a T.

**3. The directions, right button.** Drag inside a piece: the stitches of that piece take the line's angle. One per piece.

![4 the «k» in stitch view; 5 how it is sewn: the pieces numbered in order, the hidden passages dashed, the start S and the end E](images/05-03-serie-b.en.png)

**4. Enter.** While the program splits, «Splitting…» shows beside the shape and you can work on the rest of the design. Then the shape becomes satin columns.

**5. How it is sewn.** First the contour underlay, under the columns; then the pieces, in the order of the numbers from **1** to **7**: two pieces are sewn in two goes. The running-stitch passages (orange dashes) run along the middle of a piece sewn later, which covers them. The «k» is sewn with 1 trim, the last one, and 0.4 mm of thread in sight. Here **S** and **E** are set by hand, halfway along the top of the stem and halfway along the bottom of the leg: the sewing starts and ends by itself on a corner of that side. A start or an end set on a corner stays there.

![6 a red piece with the offered cut, dashed yellow, and a grey direction line; 7 fixed](images/05-03-serie-c.en.png)

**6. The mistakes.** Here the cut between the arm and the leg is missing, and a direction line crosses the stem's cut.

- The **red** piece is not a column and is not sewn; while it is there, `Enter` does nothing. Click the «+» of the **dashed yellow** cut the program offers. If the piece stays red, another cut is offered: click that one too. Or draw the missing cut yourself.
- A dashed **purple** zone stays without stitches: no column covers it. After the split the program says so: «Part of the shape stays without stitches (marked in purple): no column covers it. Move or add a cut line.»
- The **grey** line does not count: it does not lie wholly inside one piece, or, if it is a cut, it does not cross the shape. Click it and press `Del`.

**7.** Fixed.

## Keys

| Action | How |
|---|---|
| Cut line | Drag with the left button |
| Direction line | Drag with the right button |
| Select a line | Click the line |
| Move an end | Click the line, then drag its dot with the line's button |
| Delete the selected line | `Del` |
| Remove the last line | `Backspace` |
| Remove all lines (shape not split yet) | `Esc` |
| Apply | `Enter` |

Dragging always makes a new line, even from a line that is not selected: that is how a T cut is made from another cut.

- **Inside the shape.** The end of a direction line always goes onto the edge: within **2 mm** to the nearest point, farther away to where the line you draw meets the edge. What you see while dragging is what stays. A line that leaves the shape is not made. In files from earlier versions a line that goes outside stays as it is until you move it.
- **On cuts.** An end of a direction line brought near a cut stops on the cut, and when you move the cut the line follows it.

## When a piece stays red

Before colouring it, the program tries to save it by itself, using some sides made by cuts as rails too. A piece that touches no cut stays red: for example a «t» with the stem and the crossbar crossing. There you need a cut of your own. A round or oval piece, with no sharp corners and no cuts touching it, splits by itself into two halves.

## The triangle on top of a trunk

Where two cuts meet in a point on top of a trunk, the triangle between them can become a piece of its own: the trunk stops straight below it, and the triangle is sewn from there to the point. This happens where without that piece a hole would be left, and where both cuts turn less than 30 degrees from the trunk's flanks, as in a T or a bent Y. In the «k» nothing changes. In a crossing some short strip may keep its rows running lengthwise: if you want it different, add a direction line.

## The result

In place of the shape there is a group with the contour underlay, the satin pieces («… 1», «… 2»…) and the running-stitch links («… – link 1»…). Inside the group the thread is not cut. Between separate parts the thread jumps without cutting up to **Sew through up to**; farther, it is cut. The satin settings are changed as for any satin ([4.4](04-04-satin.en.md)) and apply to the whole group.

## The sewing order

The program sews by branches and tries to pass every link under a satin sewn later.

### The best route

Then, without stopping your work, the program looks for a better route with the rules of **Optimise design** ([8.7](08-07-optimise-design.en.md)), and keeps it only if it is worse in nothing and better in at least one thing. If it keeps it, the links become passages («… · passage») and a piece may be sewn in two goes. The group and its route are a single `Ctrl+Z` step.

## Editing the group

Select it and press `K`: the lines come back, with the **start** (green circle) and the **end** (purple square).

- Move, add or remove a line: the group is made again by itself, without `Enter`. Each change is one `Ctrl+Z` step.
- Drag the start or the end: the order of the pieces, the direction and the links change. If you do not place them, the program does, near the object sewn before and the one sewn after.
- If a link stays uncovered, the program says so and offers a dashed yellow T cut: click its «+», or move the start or the end.
- If you change the shape of a piece or a link by hand, the group becomes plain satins. `Ctrl+Z` brings it back.
- If you save while the program is splitting, the file holds the whole shape: wait and save again.

## Direction lines only: the Directions tool

The **Directions** tool (`D`), on a «Split and direct» group, works on the direction lines only: the cuts stay put. It is for correcting the stitch angle without the risk of moving a cut. On a plain satin it places the column's direction guides ([4.8](04-08-direction.en.md)).

## The Split and direct panel

It opens from **View ▸ Split and direct**. It says how many pieces and links the group has.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Overlap (mm)** | How far one piece goes into the other where they touch | The fabric's overlap ([1.3](01-03-new-design.en.md#the-fabric)); 0.2 mm without a fabric | 0 to 5 mm |

- **Edit lines**: picks the **Split and direct** tool on the group.
- **Unlink**: drops the lines; the satins stay, but are no longer made again.

## Common mistakes

- **«I drag an end and a new line appears».** First click the line, then drag its dot with its button.
- **«The stitches of a piece go askew».** The piece has no direction line: draw one with the right button.
