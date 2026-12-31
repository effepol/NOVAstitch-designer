# 4.3 Manual stitch

In **Manual stitch** objects every node is a needle penetration: the program does not calculate the stitches, it sews exactly the nodes there are, in their order. This is how embroideries opened from a machine file arrive, and it is the way to place stitches one by one where you want them.

## Where they come from

- **A machine file** (DST, PES…) opened with **File ▸ Open…** or **File ▸ Import artwork or embroidery…** ([1.4](01-04-files.en.md)): every colour becomes a manual stitch object. The file's locks stay as they are.
- **The Manual tool**, to draw stitches by hand (see below).

The stitch type cards do not turn another object into manual stitches: in the **Properties** panel, instead of the cards, it reads «Manual stitches (imported)». The context bar has no stitch type buttons either: a manual stitch object stays a manual stitch object.

## The Manual tool

It is in the toolbar, after **Corners**; the key is `N`.

1. Press `N`.
2. Click where the needle should go in, one point after another.
3. `Backspace` removes the last point; `Esc` cancels everything.
4. `Enter` creates the object, which is undone with a single `Ctrl+Z`.

At least 2 points are needed. The object takes the active thread and is called «Manual» with a number.

While you draw, a stitch longer than 12.1 mm turns orange with the label «{mm} mm > 12.1 mm (DST)»: it is the longest a DST file can hold.

## The options

In the **Properties** panel, **Stitch options**:

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Split longer** | Splits stitches longer than this into equal parts; 0 = keeps them as they are | 0 | 0 to 12 mm |
| **Bean pattern** | For each stitch, how many times it is repeated back and forth, in turn: for example `1` (triple) or `0 1` | empty | numbers 0 to 5 |

The program adds no locks to manual stitch objects, unless **Force lock** is on in the **Commands** section ([4.1](04-01-properties.en.md)). They have no start and end pins.

## Editing the stitches

- With the **Edit nodes** tool (`A`) you move, add and remove stitches like the nodes of any path ([3.4](03-04-nodes.en.md)).
- The **Cutter** (`C`) cuts manual stitch objects too.
- To re-stitch them differently, resize them or change the fill, turn them into shapes: the **rebuild shapes from the stitches…** link in the panel, or **Path ▸ Convert ▸ Rebuild shapes from stitches…** ([3.9](03-09-rebuild.en.md)).

Manual stitches are not recalculated: if you enlarge an object, the stitches get longer.

## The DST limit

A DST file cannot hold stitches longer than 12.1 mm. If a manual stitch is longer:

- the **Issues** panel says «Manual stitch too long for DST», for each stitch;
- on export the stitch is split into shorter stitches, and the needle also goes in where you did not click.

To decide yourself where it is split, add a node in the long stitch, or use **Split longer**.

## Example: three long decorative stitches

![Three long stitches, each sewn three times](images/04-03-esempio-punti-lunghi.en.png)

1. With no object selected, choose the thread in the bottom bar.
2. Press `N` and click three points 8 mm apart, then a fourth.
3. Press `Enter`.
4. In the **Properties** panel type `1` in **Bean pattern**: every stitch is sewn three times.
5. Press `2` for the stitch view and check.

## Common mistakes

- **«I enlarged the imported embroidery and the stitches are too long».** Manual stitches are not recalculated: rebuild the shapes from the stitches and then resize.
- **«The Issues panel reports stitches too long».** They are longer than 12.1 mm: add a node with **Edit nodes** or use **Split longer**.
- **«Enter creates nothing».** There is only one point: at least 2 are needed.
- **«I can't find the manual stitch card».** There is none: they are made only with the **Manual** tool or by importing.
