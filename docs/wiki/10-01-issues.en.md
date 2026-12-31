# 10.1 The Issues panel

The **Issues** panel is the list of what in the design would sew badly: objects outside the hoop, satins too wide or too narrow, fills too dense, lines sewn twice, shapes that cannot be filled. For many issues there is a button that fixes it with one click.

The program checks the design while you work: the list updates by itself. On top of the basic checks come those of the chosen fabric, those of the manual stitch and those of 3D.

## Opening the panel

- The **Issues** tab of the left panel, right after the **Sequence** ([1.2](01-02-workspace.en.md#6-the-left-panel)). The number beside the name says how many errors and warnings there are;
- **Stitch ▸ Troubleshoot…**;
- **View ▸ Panels ▸ Issues**.

The two menu commands also open the left panel, if it is hidden.

If there is nothing to report, the panel says: «No problems found. Markers appear on the canvas while this tab is open.»

## What a row shows

Each row is an issue. On the left an icon says how serious it is:

| Icon | Level | What it means |
|---|---|---|
| Octagon | Error | The design does not sew as it should: it must be fixed |
| Triangle | Warning | It sews, but probably badly |
| Circle with an «i» | Note | Worth a look; often it is fine as it is |

The number on the tab counts only errors and warnings, not notes.

Beside the icon: the title of the issue in bold, then the name of the object and the explanation. On the right, when there is one, the button that fixes the issue.

Hidden objects are not checked ([8.4](08-04-organize.en.md#hiding)).

## Step by step

1. Open the **Issues** tab.
2. On the canvas a marker with an exclamation mark appears for each issue: red for errors, yellow for warnings, blue for notes.
3. Click a row: the program selects the object and moves the view to the spot of the issue.
4. If the row has a button, click it: the program fixes the object. Each fix is one `Ctrl+Z` step.
5. If there is no button, fix it by hand, as the explanation says. The row goes away when the issue is gone.

A click on a marker on the canvas also selects the object. The markers show only while the **Issues** tab is open.

## The design checks

| Issue | When it appears | Button | What to do by hand |
|---|---|---|---|
| **Outside the hoop** (error) | Part of the object lies outside the hoop ([1.3](01-03-new-design.en.md#the-hoop)) | **Move inside**: moves the object just enough to bring it back in | Move or shrink the object, or choose a bigger hoop |
| **Outside the oval hoop** (error) | With an oval hoop, part of the object lies outside the ellipse the machine can reach | **Move to the centre**: brings the centre of the object to the centre of the hoop | Bring the object closer to the centre or shrink it |
| **Produces no stitches** (warning) | The object has a stitch type but gives no stitches | — | The shape is too small or does not suit that stitch type: enlarge it or change the stitch type |
| **Lettering too small for the thread** (warning) | The letters are lower than the minimum for the thread weight (with No. 40 thread, 5 mm). One row per lettering | — | Use finer thread or larger text ([9.3](09-03-thread-weight.en.md)) |
| **Satin too wide** (warning) | A single-line satin is wider than 9 mm and **Split above** is 0. With a variety, with **Random** or with **Bisatin**, the longest stitch sewn counts too: it must be over 9 mm. If the variety has lengths of its own, the warning appears even with **Split above** on, and there is no **Split at 7 mm** button | **Split at 7 mm**: sets **Split above** to 7 mm ([4.4](04-04-satin.en.md#splitting-long-stitches)) | Narrow the column or use a fill |
| **Satin too narrow** (warning) | A single-line satin is narrower than 0.8 mm | **Use triple run**: turns it into a 1.8 mm triple running stitch | Widen the column |
| **Rows run along the gradient** (warning) | In a colour gradient the rows run the way the gradient goes: each colour sews short pieces, with many trims | **Turn rows across**: turns every colour of the gradient ([4.9](04-09-gradients.en.md)) | Change the **Angle** of the fills |
| **Very small fill** (note) | A fill is smaller than 2.5 mm even on its longer side | — | Use satin or running stitch |
| **Very dense fill** (warning) | A **Tatami**, **Contour** or **Spiral** fill has its **Row spacing** under 0.2 mm | **Set 0.25 mm (Ink/Stitch)** | Raise the **Row spacing** ([4.5](04-05-tatami.en.md)) |
| **Very short running stitches** (warning) | A running stitch has its **Length** under 1 mm | **Set 1.5 mm** | Raise the **Length** ([4.2](04-02-running.en.md)) |
| **Piece shorter than the minimum stitch** (warning) | A sewn object is shorter than the machine's **Min. stitch** ([8.2](08-02-start-end.en.md)): the machine sews it in one hole, often with a trim, a jump and a lock of its own | — | Join the piece to the one next to it or remove it. In a lettering it may come from the font: fix it in the Font Creator |
| **Long stitches** (warning) | An object that is neither a satin nor a manual stitch has a stitch longer than 8 mm. The marker is on the stitch | — | Shorten the stitches or split the shape |
| **Very large design** (note) | The design has more than 100,000 stitches | — | Check the density and the sewing time |

### Lines sewn twice

The program compares the lines: running stitches, manual stitches and single-line satins. If a line runs within 0.3 mm of another for at least 2 mm, that stretch is sewn twice: the thread piles up and the line looks heavier. The line sewn later is the one reported.

| Issue | When it appears | Button |
|---|---|---|
| **Line on top of another line** (note) | Almost the whole line lies on another: «It lies on “…”: the thread is sewn twice there (… mm).» | **Delete it**: removes the line |
| **Lines on top of each other** (note) | A stretch of the line lies on another | **Cut out the doubled part** |

They are notes because a line on top of another is often meant.

### Shapes

| Issue | When it appears | What to do |
|---|---|---|
| **Not a closed shape** (error) | A fill has no closed outline | Close the path or use a running stitch |
| **Invalid shape** (error) | The outline encloses no area | Redraw the shape |
| **Border crosses itself** (warning) | The outline of a fill crosses itself; the marker is on the crossing. Parts of the shape may be left out or sewn twice | With **Edit nodes** (`A`), move the points near the mark until the border no longer crosses <!-- B88: 0's text, PR #752 (not merged on 30/12) --> |
| **Guided fill without a guide line** (warning) | A **Guided** fill has no guide line: the rows fall back to straight ones | Draw the guide line ([4.6](04-06-fills.en.md#guided)) |
| **Shape too small for its crosses** (warning) | A cross stitch fill is smaller than half a cell: no cross fits | Use a smaller cell ([4.10](04-10-cross-tartan.en.md)) |
| **Rung misses a rail** (warning) | A two-rail satin has a line across it (a rung) that does not cross both rails: the program ignores it | Lengthen the rung across the column with **Edit nodes** ([3.4](03-04-nodes.en.md)) |
| **Rails with unequal points** (note) | The two rails of a satin have a different number of points, and there are no rungs or guides: the rails pair up by length only | Add direction guides with the **Directions** tool (`D`, [4.8](04-08-direction.en.md)) |

## The fabric checks

These checks use the values of the fabric chosen in the design ([1.3](01-03-new-design.en.md#the-fabric)).

| Issue | When it appears | Button | What to do by hand |
|---|---|---|---|
| **Stitches too dense for thread and fabric** (warning) | The **Spacing** of a satin is under three quarters of the satin spacing suggested for its thread weight: with No. 40 thread, under 0.3 mm. Not for satin over foam | **Set … mm**: sets the spacing to the minimum | Raise the **Spacing** ([4.4](04-04-satin.en.md)) |
| **Satin with zig-zag underlay only** (warning) | A satin has zig-zag underlay but no contour, and the underlay is not **Auto**: the satin's edge has nothing under it | **Add contour underlay** | Turn on **Contour** in the underlay ([4.4](04-04-satin.en.md#the-underlay)) |
| **Rows too close in the narrow part** (warning) | In a **Curved**, **Flow** or **Guided** fill the rows, where the shape narrows, come closer than the **Row spacing**. The explanation says where (x and y in mm) | — | Look at the spot in the stitch view (`2`) and adjust the shape or the **Row spacing** ([4.6](04-06-fills.en.md)) |

On stretchy fabrics (**Knit / Jersey**, **Piqué / Polo**, **Fleece**, **Towel / Terry**, **Organza / Sheer**) there are two more checks:

| Issue | When it appears | What to do |
|---|---|---|
| **Fills sewing towards each other** (warning) | Two neighbouring fills (less than 1 mm apart) advance towards each other: they push the fabric towards their shared edge | Make the rows of both fills advance the same way, for example by moving the start and end of one of them ([8.2](08-02-start-end.en.md#the-s-and-e-pins)) |
| **Contour away from its shape** (warning) | The contour of a fill (a running stitch or a satin along its edge) is not sewn right after the fill | In the **Sequence** bring the contour right after its shape ([8.1](08-01-sequence.en.md)) |

## The other checks

These checks appear only in some cases.

- **Outside the hoop's corners** (error): with a hoop with rounded corners, part of the object is sewn outside the corners ([1.5](01-05-frame-creator.en.md#rounded-corners-in-the-design)).
- **Manual stitch too long for DST**: a manual stitch longer than 12.1 mm ([4.3](04-03-manual.en.md)).
- **3D goes last**: other objects are sewn after a satin over foam ([6.2](06-02-foam.en.md)).
- **Layered 3D under 6 mm**: the column of a layered 3D is too narrow ([6.3](06-03-layered.en.md)).

## Tiny objects

If the design has tiny or empty objects, at the top of the panel a line says how many there are (fills under 3 mm², lines under 1.5 mm), with the **Clean up** button. Cleaning up is explained in [10.2](10-02-swatches.en.md#cleaning-up-tiny-objects).

## Example: a satin too wide

![Before 10 mm stitches, after split at 7 mm](images/10-01-esempio-satin-largo.en.png)

1. Press `S` for the **Satin column** ([5.1](05-01-satin-column.en.md)) and with the wheel set the width to `10` mm.
2. Click two points and press `Enter`.
3. Open the **Issues** tab. There is the row **Satin too wide**, with a triangle, and on the canvas a yellow marker on the column.
4. Click the row: the column is selected and the view moves to it.
5. Click **Split at 7 mm**. The row goes away: in the **Properties** panel **Split above** is now 7 mm.
6. Press `3` for the realistic view and look at the split stitches: halfway across the column there is an extra row of needle points.

## Common mistakes

- **«I can't see the markers on the canvas».** The markers show only while the **Issues** tab is open.
- **«The tab says 2 but there are 4 rows».** The number counts only errors and warnings: notes are not counted.
- **«An object has a problem but is not in the list».** The object is hidden: hidden objects are not checked.
- **«There is no button to fix it».** Not every issue has an automatic fix: follow the explanation in the row.
- **«I don't like the fix».** Undo with `Ctrl+Z`.
- **«On cotton the warning about fills sewing towards each other does not appear».** That check, and the one about the contour away from its shape, apply only to stretchy fabrics.
- **«The panel says Outside the hoop but the design looks inside to me».** One point outside is enough. Click the row to see where, or use **Move inside**.
