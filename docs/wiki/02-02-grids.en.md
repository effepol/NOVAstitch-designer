# 2.2 Grids, target and cursor cross

These are aids for drawing straight and to the right size: the **grid** gives measures on the canvas, the **target** shows the hoop's centre, the **cursor cross** tells you when the point you are placing is aligned with the previous one, **snapping** makes objects and points meet. None of these aids changes the design or is stitched.

The buttons are in the design bar, at the top: small buttons with an icon, whose name (**Grid 10 mm**, **Target**, **Cross: off**) appears when you hover over them. When an aid is on, its button has another colour ([1.2](01-02-workspace.en.md#2-the-design-bar)).

![The canvas with the 5 mm grid, the target and the cursor cross](images/02-02-aiuti.en.png)

![The cursor cross on, two guides dragged out of the rulers and the pink snap cross](images/02-05-croci.en.png)

1. **Ruler**: shows centimetres, with zero at the centre of the hoop; it is always there, and you drag guides out of it ([2.5](02-05-guides.en.md)).
2. **Guide**: the light blue line dragged out of a ruler; it stays in the design until you drag it back onto the ruler.
3. **Cursor cross**: the two lines that follow the pointer, when you turn it on with the cross button; grey, red with **Select**, green where it is aligned with the last point, pink while the pointer is snapped.
4. **Pink snap cross** (enlarged in the box): it appears at the snapped point while you place a point, move a node, drag a guide or an object, even with the cursor cross off; it goes when the snap ends.

## The grid

The grid is a net of thin lines, every so many millimetres, through the hoop's centre. Together with the grid the canvas shows the hoop's two centre lines.

- **Showing or hiding it:** **View ▸ Show ▸ Grid**. It starts on; the program remembers the choice.
- **Changing the step:** click the grid button in the design bar: beside its icon is the step in use (for example 10). Each click goes to the next step: 1, 2, 5, 10 mm, then 1 again. The program remembers the step chosen.

If the zoom is so low that the lines would be closer than 4 screen pixels, the canvas shows a 10 mm grid (5 mm if the zoom is high): the grid never becomes a grey smudge.

The **View ▸ Show ▸ Grid spacing** menu also has **Automatic (5 / 10 mm)** and **2.5 mm**. The program remembers the step chosen from the menu too.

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

When not aligned the cross is grey; with the **Select** tool it is red. When the pointer snaps to a guide, a node, the grid, an object or the hoop, the cross is pink.

**The three modes**

Click the cross button in the design bar: each click goes to the next mode. The same modes are in the **View** menu.

| Button | View menu item | What it does |
|---|---|---|
| **Cross: off** | Normal cursor | The normal pointer, no cross |
| **Cross: canvas** | Cursor cross on the canvas | The lines run across the canvas |
| **Cross: window** | Cursor cross across the whole window | The lines run across the whole window, rulers and panels too |

While the cross is on, the normal pointer disappears over the canvas: the point is where the two lines meet. The program remembers the mode chosen.

## Snapping

The **View ▸ Snap to** menu (and the five small buttons after the magnet, in the design bar) has five switches: **Guides**, **Nodes**, **Grid**, **Object edges and centres** and **Hoop (edges and centre)**. With **Grid** on, the points you place snap to its lines, but only while the grid is shown. All the snapping, with the guides dragged out of the rulers, is explained in [2.5](02-05-guides.en.md#snap-to). To skip snapping once, hold `Ctrl` while dragging or clicking.

## Example: a straight rectangle in the hoop's centre

![The straight rectangle in the centre, with the aids on](images/02-02-esempio-rettangolo-dritto.en.png)

1. Click **Target**: you see the axes of the hoop's centre.
2. Click **Grid** until it reads **Grid 5 mm**.
3. Click the cross until it reads **Cross: canvas**.
4. With the pen (`P`) click the first point on an axis of the target.
5. Move the pointer to the right: when the horizontal line of the cross turns green, the new point is at the same height as the first. Click.
6. Go on like this for the other sides, watching the vertical line for the vertical strokes.

## Common mistakes

- **«The grid has gone».** You are in the realistic view (`3`), or the grid is off in **View ▸ Show ▸ Grid**.
- **«The target shows no circles».** The zoom is too low: zoom in.
- **«The object jumps while I move it».** It snaps to another object or to the hoop: hold `Ctrl` while dragging, or turn off **View ▸ Snap to ▸ Object edges and centres** ([2.5](02-05-guides.en.md#snap-to)).
- **«The cross never turns green».** It turns green only while you draw a path, compared with the last point placed.
