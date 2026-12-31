# 3.4 Editing nodes and the Cutter

The **Edit nodes** tool (`A`) changes the shape of a path point by point: it moves points and handles, adds and removes points, makes corners sharp or smooth. The **Cutter** (`C`) splits a line in two or cuts a fill.

## Edit nodes

### Opening the tool

- The `A` key, its button in the toolbar, or **Tools ▸ Edit nodes**.
- Or, with the **Select** tool, double-click an object.

The tool works on the selected objects: their points appear on the path. Click another object to work on its points; `Shift`+click adds it. Points of locked objects cannot be grabbed.

### Selecting points

| Action | How |
|---|---|
| Select a point | Click the point |
| Add or remove a point | `Shift`+click |
| Box select | Drag on an empty area. `Shift`+drag adds, `Alt`+drag removes |
| Select all points | `Ctrl+A` |
| Clear the point selection | `Esc` (a second `Esc` goes back to **Select**) |

### Moving points and handles

| Action | How |
|---|---|
| Move the selected points | Drag them, with their handles |
| Move only horizontally or vertically | `Shift`+drag |
| Move without snapping to other points | `Ctrl`+drag |
| Nudge | Arrows: 0.1 mm; with `Shift`: 1 mm |
| Change a curve | Drag a handle. If the two handles are in line, the other one turns with it |
| Break the handles | `Alt`+drag a handle: only that one moves |
| Bend a segment | Drag the segment between two points: the two points stay put |

The arrow step for points is changed in **Edit ▸ Preferences…**, **Editing** page, **Arrow keys** section, **Points** row.

### Adding and deleting points

| Action | How |
|---|---|
| Add a point | Click a segment: the point appears there, without changing the shape |
| Delete a point | `Alt`+click the point |
| Delete the selected points, keeping the shape | `Del` or `Backspace`: the program re-fits the curve |
| Plain delete of the selected points | `Shift+Del` |
| Corner ↔ smooth | Double-click the point |

A path needs at least two points: if fewer are left, the path is removed.

### The points context bar

With points selected, the context bar shows «N points» and these commands:

| Command | Key | What it does |
|---|---|---|
| **Corner** | `Shift+C` | Corner point, no handles |
| **Smooth** | `Shift+S` | Handles in line |
| **Symmetric** | `Shift+Y` | Handles in line and of equal length |
| **Straight segments** | `Shift+L` | Straight segments between the selected points |
| **Curved segments** | `Shift+U` | Curved segments between the selected points |
| **Break** | `Shift+B` | Breaks the path at the selected points. A closed path opens there; an open path is split into pieces that stay in the same object |
| **Join** | `Shift+J` | Joins two selected end points: of the same path (it closes) or of two paths (they become one). If the ends do not meet, a straight segment is added |
| Close / open | — | Closes the path, or opens it at the selected point |
| Align horizontally, Align vertically | — | Puts two or more points on the same row or the same column |
| Delete | `Del` | Deletes keeping the shape (`Shift+Del`: plain delete) |

With a single point selected, **Straight segments** and **Curved segments** change the two segments on either side of it.

### Rounding a corner

Next to every corner of the path there is a small corner widget (shown when at most 12 objects are selected).

- **Drag** the widget: you round that corner; the label shows the radius in mm.
- `Shift`+drag: you round every corner.
- `Alt`+click the widget: changes the corner style: round, inverted, chamfer.

To round with an exact measure use **Path ▸ Effects ▸ Round corners…** ([3.6](03-06-path.en.md)).

### The Path ▸ Nodes menu

These commands work on whole selected **objects**, not on points:

| Item | Key | What it does |
|---|---|---|
| **Make all corners sharp** | — | Removes every handle: every point becomes a sharp corner, every segment straight |
| **Average points** | `Ctrl+Alt+J` | Moves the selected points onto their average point. Works only with the node tool and at least two points selected |
| **Reverse path direction** | — | Swaps the start and end of the path: the needle runs it the other way |

Letterings are not changed by these commands.

## Cutter

1. Choose the **Cutter**: the `C` key, its button in the toolbar, or **Tools ▸ Cutter**.
2. Then:
   - **split a line**: move close to a line (running stitch, manual stitch or centre-line satin) until the cut point and «Click to cut here» appear; click;
   - **cut a fill**: drag across the fill.

There is no need to select the object first.

| On | Result |
|---|---|
| An open line | Two objects, named after the original plus «a» and «b» («Split into two objects») |
| A closed line | It stays one object, opened at the point clicked |
| A fill | Two fills, cut along the straight line you drew (extended beyond its ends) |

The cut by dragging cuts **all** the visible, unlocked fills that the line crosses, not only the selected ones. The cut edges become straight segments: the curves of the two pieces lose their handles.

## Example: a heart from a circle

![Before the circle with its four points, after the heart](images/03-04-esempio-cuore.en.png)

1. Press `E` and, with `Shift`, draw a circle.
2. Press `A`: the circle's four points appear (top, bottom, right, left).
3. Click the bottom point and press `Shift+C`: it becomes a corner, the tip of the heart. Drag it a little lower.
4. Click the top point, press `Shift+C` and drag it a little down: the notch of the heart.
5. Drag the handles of the side points upwards to swell the two lobes.

## Common mistakes

- **«I can't see the points».** The object is not selected, or it is locked.
- **«I deleted a point and the shape hardly changed».** `Del` re-fits the curve to keep the shape: use `Shift+Del` for a plain delete.
- **«Break did not make two objects».** **Break** splits the path inside the same object. To make separate objects, then use **Path ▸ Compound path ▸ Release** ([3.6](03-06-path.en.md)), or the Cutter.
- **«Average points is grey».** It needs the node tool with at least two points selected.
- **«The Cutter also cut another fill».** Cutting by dragging goes through every fill on its line: hide or lock those you do not want touched.
