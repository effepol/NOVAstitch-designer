# 3.3 Freehand, rectangle, ellipse

Three tools for drawing quickly: **Freehand** (`F`) follows the mouse like a pencil; **Rectangle** (`R`), which also makes polygons and stars, and **Ellipse** (`E`) draw geometric shapes by dragging.

## Freehand

### Drawing

1. Choose **Freehand**: the `F` key, its button in the toolbar, or **Tools ▸ Freehand**.
2. Press the left button and draw by dragging. The line follows the pointer with a little delay, as if pulled on a string: this way the curves come out smooth even if the hand shakes.
3. Let go of the button: the stroke becomes a clean Bézier path, which you can touch up with the node tool (`A`, [3.4](03-04-nodes.en.md)).

To **close** the stroke, end it where you began: the stroke is closed if its last part comes back near the start (it may also go a little past it). Very small strokes are ignored.

### The options

In the context bar, while Freehand is active:

| Option | What it does | At the start |
|---|---|---|
| **Output** | What the stroke becomes: **Run** (running stitch), **Triple** (triple stitch) or **Satin** (a satin column along the stroke) | Run |
| **Column width** (the mm field) | With **Satin** only: the width of the column, from 0.5 to 12 mm | 3 mm |
| **Smoothing** | How far behind the pointer the line trails: higher, smoother curves | 50 % |
| **Corners** | Turns sharper than this stay corners, the others become curves | 65° |
| **Lines** | When on, straight runs of the stroke become straight lines | on |
| **Loops** | What a closed stroke becomes: **Outline** (stays a line) or **Fill** (a filled area) | Outline |

With **Run** and **Triple** the stitch length is the one set for the Pen ([3.2](03-02-pen.en.md)). The program remembers the options.

## Rectangle, polygon, star

1. Choose **Rectangle**: the `R` key, its button in the toolbar, or **Tools ▸ Rectangle**.
2. In the context bar choose the shape: **Rectangle**, **Polygon** or **Star**.
3. Drag from one corner of the shape to the opposite corner.
4. Hold `Shift` while dragging for a square, or for a regular polygon or star.

The shape becomes a **filled** area (fill) at once and stays selected.

| Option | For | What it does | At the start |
|---|---|---|---|
| **sides** | Polygon | The number of sides, from 3 to 40 | 6 |
| **points** | Star | The number of points, from 3 to 40 | 6 |
| **inner** | Star | The inner radius, as a share of the outer radius (5 to 95 %) | 50 % |
| **corners** | All | The corner radius, from 0 (sharp corners) to 50 mm | 0 mm |

Corners can also be rounded later, with the node tool's corner widgets ([3.4](03-04-nodes.en.md)) or with **Path ▸ Effects ▸ Round corners…** ([3.6](03-06-path.en.md)).

## Ellipse

1. Choose **Ellipse**: the `E` key, its button in the toolbar, or **Tools ▸ Ellipse**.
2. Drag from one corner to the other of the box that holds the ellipse.
3. Hold `Shift` for a circle.

The ellipse too becomes a filled area and stays selected. Ellipse has no options.

## Keys

| Tool | Key | While dragging |
|---|---|---|
| Freehand | `F` | — |
| Rectangle, polygon, star | `R` | `Shift`: square, regular shape |
| Ellipse | `E` | `Shift`: circle |

Rectangle and Ellipse are always drawn from corner to corner: there is no key to draw them from the centre. To put the shape in the centre of the hoop, then use **Object ▸ Centre in hoop** ([3.1](03-01-select.en.md)).

## Example: a star patch with a hand-drawn border

![The filled star and the 2 mm satin line](images/03-03-esempio-stella.en.png)

1. Press `R` and choose **Star**, **points** `5`, **inner** `45 %`.
2. Hold `Shift` and drag: a regular filled star.
3. **Object ▸ Centre in hoop**.
4. Press `F`, choose **Output: Satin** and type `2` in the column width.
5. Draw by hand a wavy line below the star: it becomes a satin column.

## Common mistakes

- **«The rectangle came out filled, I only wanted the outline».** Rectangle, polygon, star and ellipse are always fills. For an outline change the stitch type in the properties panel, or create an outline with **Path ▸ Outlines & offsets…** ([3.6](03-06-path.en.md)).
- **«The freehand stroke did not close».** You did not come back close enough to the start: go over the starting point.
- **«The closed freehand stroke is just a line».** **Loops** is set to **Outline**: choose **Fill**.
- **«The freehand curve has too many corners».** Raise **Smoothing** or lower **Corners**.
