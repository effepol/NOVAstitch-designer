# 2.2 Grids, target and cursor cross

These are aids for drawing straight and to the right size: the **grid** gives measures on the canvas, the **target** shows the hoop's centre, the **cursor cross** tells you when the point you are placing is aligned with the previous one, **snapping** makes objects and points meet. None of these aids changes the design or is stitched.

The buttons are in the design bar, at the top: **Grid 10 mm**, **Target**, **Cross: off**.

![The canvas with the 5 mm grid, the target and the cursor cross](images/02-02-aiuti.en.png)

## The grid

The grid is a net of thin lines, every so many millimetres, through the hoop's centre. Together with the grid the canvas shows the hoop's two centre lines.

- **Showing or hiding it:** **View ▸ Show ▸ Grid**. It starts on; the program remembers the choice.
- **Changing the step:** click the **Grid 10 mm** button in the design bar. Each click goes to the next step: 1, 2, 5, 10 mm, then 1 again. The program remembers the step chosen.

If the zoom is so low that the lines would be closer than 4 screen pixels, the canvas shows a 10 mm grid (5 mm if the zoom is high): the grid never becomes a grey smudge.

The **View ▸ Show ▸ Grid spacing** menu also has **Automatic (5 / 10 mm)** and **2.5 mm**: that choice lasts until the program is closed.

In the realistic view the grid is not shown.

## The target

The target is a grid made for centring: two red axes through the hoop's centre, across the whole canvas, and a circle every 10 mm, from the centre out to the hoop's farthest corner. It has no numbers.

- **Showing or hiding it:** click **Target** in the design bar. While it is on, the button is highlighted.
- The target goes off when you close the program.
- At a very low zoom the circles are not drawn (they would be a smudge); the axes stay.
- In the realistic view the target is not shown.

It is for centring a symmetrical design, for seeing at a glance how far an object is from the centre, for laying objects out in a circle.

## The cursor cross

The cursor cross is two lines, one horizontal and one vertical, that follow the pointer. While you draw a path, each line of the cross turns **green and thicker** when the pointer is aligned with the last point placed:

- the **vertical** line turns green when the pointer is on the same vertical as the last point;
- the **horizontal** line turns green when it is on the same horizontal.

Aligned means equal to the tenth of a millimetre, the precision of a DST file. This way you make perfectly straight strokes without searching.

When not aligned the cross is grey; with the **Select** tool it is red.

**The three modes**

Click the cross button in the design bar: each click goes to the next mode. The same modes are in the **View** menu.

| Button | View menu item | What it does |
|---|---|---|
| **Cross: off** | Normal cursor | The normal pointer, no cross |
| **Cross: canvas** | Cursor cross on the canvas | The lines run across the canvas |
| **Cross: window** | Cursor cross across the whole window | The lines run across the whole window, rulers and panels too |

While the cross is on, the normal pointer disappears over the canvas: the point is where the two lines meet. The program remembers the mode chosen.

## Snapping

The **View ▸ Snapping** menu has two aids, on at the start:

| Item | What it does | To skip snapping once |
|---|---|---|
| **Smart guides** | While you move or resize an object, its edges and centre snap to the edges and centres of the other visible objects and of the hoop | Hold `Ctrl` while dragging |
| **Snap to points** | With the pen and the node tool, new and moved points snap to existing points | Hold `Ctrl` |

The same switches are in **Edit ▸ Preferences…**, **Editing** page, **Snapping** section.

## Example: a straight rectangle in the hoop's centre

1. Click **Target**: you see the axes of the hoop's centre.
2. Click **Grid** until it reads **Grid 5 mm**.
3. Click the cross until it reads **Cross: canvas**.
4. With the pen (`P`) click the first point on an axis of the target.
5. Move the pointer to the right: when the horizontal line of the cross turns green, the new point is at the same height as the first. Click.
6. Go on like this for the other sides, watching the vertical line for the vertical strokes.

## Common mistakes

- **«The grid has gone».** You are in the realistic view (`3`), or the grid is off in **View ▸ Show ▸ Grid**.
- **«I chose 2.5 mm from the menu and the next day it was back to 10 mm».** The step chosen from the menu lasts while the program stays open; the one from the button in the design bar stays.
- **«The target shows no circles».** The zoom is too low: zoom in.
- **«The object jumps while I move it».** It snaps to another object or to the hoop: hold `Ctrl` while dragging, or turn **Smart guides** off.
- **«The cross never turns green».** It turns green only while you draw a path, compared with the last point placed.
