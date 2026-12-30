# 8.2 Start, end and connections

Every object begins at one point, the **start** (**S**), and finishes at another, the **end** (**E**). Between one object and the next the machine has to go from the end of one to the start of the other: it cuts the thread (**trim**), jumps without cutting (**jump**) or sews on through (**sew through**). At the start and the end of an object it can make **lock stitches**, so the thread does not come loose.

If you choose nothing, the program decides. Choosing start, end and connections well gives fewer cuts, fewer threads to snip and a cleaner embroidery.

## The S and E pins

Select **one** object with **Select** (`V`). Two pins appear on the canvas:

- **S**, green: where the object starts;
- **E**, red: where it ends.

If they are a little transparent, the program chose them; if they are solid, you chose them. Locked or hidden objects, **Manual stitches** objects and guides have no pins.

A lettering in an embroidery font has one **S** and one **E** for each letter, not for each object: they are dragged along the letter and a double click puts them back to the lettering's rule ([7.1](07-01-text.en.md#moving-a-letters-s-and-e)).

When you select an object, two rings with a number also appear on the canvas: the red one («‹3») is where the object sewn before ends, the green one («5›») where the object sewn after starts. So you see where S and E had best go.

### Step by step

1. Select the object.
2. Drag the **S** pin where you want the object to start. Beside the pointer the program writes «Start point».
3. Drag the **E** pin where you want it to end («End point»).
4. To go back to the program's choice, **double-click** the pin.

The pin always stays on the object:

- **fills, appliqués, satin columns**: inside the shape or on its edge; if you drop it outside, it goes to the nearest point of the edge;
- **lines**: on the line, at its nearest point;
- **motif** and **3D foam**, which are sewn starting from one end: **S** goes to the nearest end and **E** to the other end.


### S and E exact on columns and lines

On a plain **satin column** (without **Bisatin**, not over 3D foam, not **Blanket**, not made of several columns) a marker you place is an exact point. If **S** or **E** is within 1 mm of an end of the column:

- the object's first stitch is at **S**: from there the thread runs straight, under the column, to where the sewing begins;
- its last stitch is at **E**: the column reaches it along its last row. If **E** is 0.3 mm or less from the nearest needle point of the last row, the column ends on that point, with no last stitch that is too short.

Farther from an end, the marker only gives the way the column is sewn.

In a column wider than it is long, **S** and **E** go to the nearer end. With **Split above** on, the stitch that closes at **E** is split as the rows are too. With **S** and **E** at the same end, the column ends at **E**.

With **Bisatin** on, the same holds when **S** is on an end, or when there is **E** alone on an end: the first stitch is at **S**, the last at **E**, even with **E** partway along the column. The bisatin comes back to the end it begins from: **E**'s end, if **E** is on one, otherwise **S**'s. If **S** is on the other end, the thread runs from **S** to that end under the centre of the column, hidden. The half sewn first is the one on **S**'s rail.

On an open **line** made of a single stretch, with **Run**, **Triple** or **Heavy** (with an odd number of **Repeats**: 1, 3, 5…), if **S** is within 1 mm of an end and **E** is on the same end or partway along the line, the line goes out and back:

- the first stitch is at **S**: from there the whole line is sewn to the other end, with its repeats and its triple stitches;
- then it comes back in the holes just made, in a single plain pass, to **E**, where the last stitch is.

The way back stays hidden in the line already sewn. With **E** on the other end, the line is sewn once, from one end to the other.

With **E** alone, it decides the way:

- **E** on an end: a line or a satin column ends at **E** and starts from the other end, even if the object before ended elsewhere;
- **E** partway along a line or a satin column (bisatin too): the object starts from the end nearest the thread arriving from the object before, is sewn whole, and its last stitch is at **E**. The line goes to the other end and comes back in its holes to **E**;
- a fill ends at **E** and starts from the point handiest for the thread arriving from the object before.

If the line or the column passes over itself again, a marker within 1 mm of an end counts for that end, even where another stretch passes nearer. Elsewhere, if two passages are at the same distance, **S** goes on the first and **E** on the last.

On the other stitch types S and E say where the object begins and ends, but the first and last stitch do not always fall exactly there.

This also holds for S and E written into the file by **Optimise** ([8.5](08-05-optimise-design.en.md)): the program treats them the same way.

![S and E exact on a satin column: first stitch at S, last at E](images/08-02-esatti.en.png)

When you move, copy or rotate an object, S and E move with it. When a command splits the object into several pieces, S and E go to the piece that holds them, or to the nearest piece within 2 mm; further away they are lost.

### The direction of lines

On a running-stitch line and on a single-line satin column, beside the selected object there is a circle with an arrow: it shows the direction of sewing. A click on the arrow turns the direction round: start and end swap.

### Seeing everyone's start and end

Click **Start and end** in the design bar: every object shows **S** and **E**, with its number in the sewing order beside them. Click again to remove them. The program remembers the choice.

In the **Sequence** ([8.1](08-01-sequence.en.md)) an object with a start or end chosen by hand has a pin icon: a click puts it back to automatic.

## Connections between objects

After every object there is a connection to the next one. You choose among four:

| Choice | What the machine does | Line on the canvas |
|---|---|---|
| **Trim** | Makes the lock stitch, cuts the thread and goes to the next object | Red |
| **Jump** | Makes the lock stitch and jumps to the next object **without cutting** the thread; at the start of the next object it makes the lock stitch again | Blue |
| **Sew through** | Sews to the next object in running stitch, with stitches of 2.5 mm at most, without lock stitches and without cutting, at any distance. Where a needle would fall on bare fabric, outside what is sewn, a stretch up to 5 mm is one stitch | Green |
| **Automatic** | The program decides (see below) | Faint |

Lock stitches are made only where they are on (see [Lock stitches](#lock-stitches)).

### How to choose

- In the **Sequence**: click the connection icon, on the object's second line. Its tooltip says the current choice, for example «After: the program decides (click to change the connection)».
- On the canvas: turn on **Connections** in the design bar, take **Select** and click the line between two objects. The same menu opens.
- In the **Properties** panel, **Commands** section: **Trim after** on is the same as choosing **Trim**.

### Automatic

With **Automatic** the program looks at the gap between the end of the object and the start of the next:

- if it is longer than the object's **Min. jump**, it cuts the thread. **Min. jump** starts equal to **Trim jumps over**, in the **Design** panel, **Stitch-out** section: 10 mm;
- if it is shorter, it sews on through. But if the stretch is longer than **Sew through up to** (3 mm, in the same section) and would stay uncovered, because nothing sewn later goes over it, it cuts all the same. This check is not made if you changed the object's **Min. jump** by hand.

**Trim jumps over** is for designs that are not optimised, and under the row the program says so: «For designs not optimised: «Optimise design» always trims beyond «Sew through up to»». In a design through **Optimise design**, the thread is always cut beyond **Sew through up to**, even if something sewn later would cover it ([8.5](08-05-optimise-design.en.md#hidden-passages)).

If in the **Stitch-out** section you set **Jumps without trim up to** above 0, a connection between two objects that would be trimmed becomes a jump without a cut, up to that length.

### The connection lines

With **Connections** on, the canvas shows a line from the end of each object to the start of the next: red for a trim, blue for a jump, green for sewn through. The line is solid and thicker if you chose the connection, faint if the program chose it. The last cut of the design is a small red cross. The program remembers whether **Connections** is on.

If you choose **Sew through** and the sewn stretch stays uncovered, a triangle appears before the name in the **Sequence**: «The sewn connection to the next object stays uncovered».

### When the connection does not count

- Between two objects of **different colours** the machine changes thread: the chosen connection does not count.
- With **Stop after** on the machine cuts the thread and stops, whatever connection is chosen.
- After the last object of the design there is no connection: **Trim after** and **Stop after** do nothing.

## Lock stitches

**Lock stitches** are a few small stitches at the start and end of an object, which hold the thread.

- In the **Sequence**: the two icons of the lock stitch at the start and at the end. Green on, red off; a click changes it.
- In the **Properties** panel, **Commands** section: **Locks**, with **Both**, **Start**, **End**, **None**.

A lock stitch turned back on from the **Sequence** takes the shape chosen for the whole design: **Design** panel, **Stitch-out** section, **Start lock** and **End lock**. If **Tie-in / tie-off** is off there, the program makes no lock stitches at all.

**Force lock** makes the lock stitches even when the next object is sewn on through: «Lock the end and the next start even when the next object follows without a trim».

## The stop

**Stop after** (in the **Sequence** and in the **Commands** section) stops the machine after the object: «Machine pause (appliqué, puff foam, …)». Before stopping, the machine cuts the thread.

## The options of the Commands section

In the **Properties** panel, the **Commands** section ([4.1](04-01-properties.en.md)) is closed at first; it is open if the object has a start or end chosen by hand. **Start point** and **End point** are there only with one object selected.

| Option | What it does | At first | Values |
|---|---|---|---|
| **Start point** | Where the object starts: the coordinates of **S**. **Reset** goes back to the program's choice | «Nearest the last object» | |
| **End point** | Where the object ends: the coordinates of **E**. **Reset** as above | «Automatic» | |
| **Trim after** | Cuts the thread after the object | off | |
| **Stop after** | Stops the machine after the object | off | |
| **Locks** | Where to make lock stitches | Both | Both, Start, End, None |
| **Force lock** | Makes the lock stitches even when the next object follows without a trim | off | |
| **Min. stitch** | Drops stitches shorter than this | The one in the **Design** panel, **Stitch-out** section | 0 to 20 mm |
| **Min. jump** | Gaps after the object up to this long are sewn through, with no lock stitches and no trim | **Trim jumps over** (10 mm) | 0 to 20 mm |

Until **Min. stitch** and **Min. jump** are changed, the value is faint. Afterwards, the **Default** button goes back to the design's value.

With several objects selected, **Trim after** and **Stop after** apply to the last one sewn among them.

## Keys

| Action | How |
|---|---|
| Move the start or the end | Drag **S** or **E** |
| Go back to the program's choice | Double-click **S** or **E** |
| Turn round the direction of a line or a satin | Click the arrow beside the object |
| Change a connection on the canvas | With **Connections** on, click the line |

## Example: two circles without a cut

1. Draw two filled circles of the same colour, about 20 mm apart ([3.3](03-03-shapes.en.md)).
2. Click **Start and end** and **Connections** in the design bar. Between the circles there is a faint red line: the program cuts, because the gap is longer than 10 mm.
3. Select the first circle and drag **E** onto the edge, on the side of the second circle.
4. Select the second circle and drag **S** onto the edge, on the side of the first.
5. Take **Select** and click the line between the two circles: choose **Jump**. The line turns blue and solid.
6. Press `2` for the stitch view and check the jumps ([2.3](02-03-viewing.en.md#the-needle-path)).

## Common mistakes

- **«I can't see S and E».** Select one object only, with the **Select** tool. A locked object does not show them.
- **«The pin does not stay where I drop it».** S and E always stay on the object: outside the shape they go to the nearest edge.
- **«I move the E of a motif and S moves too».** Motif and 3D foam start at one end and finish at the other.
- **«I chose Jump but the machine changes thread».** The two objects have different colours: between them there is the colour change.
- **«I chose Sew through and the thread shows».** The sewn stretch stays uncovered: the **Sequence** marks it with a triangle. Move **E** and **S** closer, or choose **Jump**.
- **«I click the connection line and the object gets selected».** **Connections** must be on and the tool must be **Select**; click right on the line.
