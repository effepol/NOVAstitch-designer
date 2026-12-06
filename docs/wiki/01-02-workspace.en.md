# 1.2 The workspace

This page introduces the parts of the window and says what each one is for. The tools and panels are explained in detail in the following chapters.

![The NOVAstitch Designer window with its parts numbered](images/01-02-area.en.png)

| No. | Part | What it is for |
|---|---|---|
| 1 | Menu bar | All the program's commands, grouped by subject |
| 2 | Design bar | Design name, fabric, hoop, view aids, Optimise, Export |
| 3 | Context bar | The options of the tool in use or of the selected object |
| 4 | Toolbar | The tools for drawing and editing |
| 5 | Left panel | The sewing sequence, the issues, the pictures to trace |
| 6 | Canvas | The design in the hoop |
| 7 | View modes | Vector, stitch, realistic, finished piece |
| 8 | Properties panel | The settings of the selection and of the design |
| 9 | Bottom bar | Threads, stitch colours, zoom, stitch count, stitch-out preview |
| 10 | Status bar | What the mouse and keys do right now |

## 1. The menu bar

The menus hold all the commands, each in its place according to what it acts on:

- **File**: new design, opening, importing, saving, exporting, printing.
- **Edit**: undo, copy and paste, selecting, preferences, language.
- **Object**: align, stitch order, rotate, mirror, group, hide, lock, combine shapes.
- **Path**: effects, outlines, nodes, conversions, routing.
- **Stitch**: appliqué, knockdown, gradients, test swatches, optimising.
- **Threads**: thread colours, palettes, thread list.
- **View**: view modes, grid, zoom, panels, theme.
- **Tools**: the drawing tools, with their keys.
- **Help**: command palette, keyboard shortcuts, optional downloads, licences, about the program.

Next to the menus there are three buttons: **Save** (`Ctrl+S`), **Undo** (`Ctrl+Z`) and **Redo** (`Ctrl+Shift+Z` or `Ctrl+Y`). At the far right, the magnifier opens the **Command palette** (see below).

## 2. The design bar

From left to right:

- **The design name**: click and type to change it. It is the name offered when you save and export.
- **Saved / Edited**: says whether there are changes not yet saved to a file.
- **Fabric**: the fabric you embroider on. It sets density and underlay (see [1.3](01-03-new-design.en.md)).
- **Hoop**: the design's hoop (see [1.3](01-03-new-design.en.md)).
- **Grid, Target, Cross**: the view aids on the canvas.
- **Start and end, Connections**: show on the canvas where each object begins and ends and how one object leads to the next.
- **Needle path**: shows the needle's path in the stitch view.
- **Optimise**: reorders the sewing for fewer colour changes and fewer jumps, without changing what lies on top of what.
- **Export**: opens the export window for the machine (`Ctrl+E`).

## 3. The context bar

It changes with what you are doing:

- with a drawing tool active it shows the tool's options (for example the satin column's width);
- with an object selected it shows the main settings of its stitch (stitch type, angle, row spacing, underlay…);
- with several objects selected it shows how many there are and the commands to arrange them;
- with nothing selected it reminds you: «Select an object to edit its stitch settings».

## 4. The toolbar

Hovering over a button shows its name and its key. The tools are:

| Tool | Key | What it is for |
|---|---|---|
| Select | `V` | Pick, move, rotate and resize objects |
| Pan | `H`, or hold `Space` | Move the view of the canvas |
| Ruler | `M` | Measure distances and angles |
| Edit nodes | `A` | Edit the points of a path |
| Cutter | `C` | Split a line or cut a fill |
| Pen | `P` | Draw a path point by point, with corners and curves |
| Curvature | `U` | Draw a smooth path through the points you click |
| Freehand | `F` | Draw freehand |
| Satin column | `S` | Draw a satin column |
| Two-rail satin | `W` | Draw a satin by clicking its two edges |
| Split and direct | `K` | Split a filled shape into satin columns, each with its own direction |
| Manual | `N` | Place the stitches one by one |
| Directions | `D` | Guide the stitch angle of a satin, or the direction lines of a «Split and direct» group |
| Rectangle | `R` | Draw rectangles |
| Ellipse | `E` | Draw ellipses and circles |
| Lettering | `T` | Write text to embroider |
| Gradient | `G` | Colour gradients, density gradients and colour blends |
| Shape builder | `B` | Merge or delete the overlapping regions of several shapes |

After the tools there are three buttons: **Import artwork or embroidery file**, **Digitize a picture** and **Thread colours**.

At the foot of the bar, in the corner just above the bottom bar, is the **Font Creator** icon: it opens the Font Creator, and stays highlighted while you work in it ([7.3](07-03-font-creator.en.md)).

Press `Esc` to go back to the Select tool.

## 5. The left panel

It has two tabs:

- **Sequence**: the list of objects in the order the machine sews them. For each object: its place in the order, a preview, its name, its stitch count, and the buttons to hide it, lock it and set its ties, trim and stop. Drag a row to change the sewing order.
- **Issues**: the list of what would sew badly. While the tab is open, the issue markers show on the canvas.

Below the list there is the **Images** section, with the pictures to trace (see [1.4](01-04-files.en.md#pictures-to-trace)).

## 6. The canvas

The canvas shows the hoop (the dashed rectangle or oval) with the design inside. Along the edges are the rulers in centimetres; the two grey lines crossing pass through the centre of the hoop.

To move around the canvas:

| Action | How |
|---|---|
| Zoom in or out | Mouse wheel; or `+` and `-` |
| Move the view | Hold `Space` and drag; or drag with the middle or right button; or the Pan tool (`H`) |
| See the whole hoop | `0` |
| See the whole design | `Shift+0` |

## 7. The view modes

At the top right of the canvas, four buttons change the way you see the design:

| Button | Key | What it shows |
|---|---|---|
| Vector view | `1` | The shapes and lines you draw |
| Stitch view | `2` | The computed stitches, as lines |
| Realistic view | `3` | The stitches as real threads on the fabric |
| Finished piece | `4` | The embroidery as it will be when finished: without the jump threads you snip by hand and without the basting. It works in the stitch view and in the realistic view |

While the program computes the stitches, the canvas shows «generating stitches…».

## 8. The properties panel

It has two tabs. When you select an object the **Selection** tab opens by itself; when you clear the selection it goes back to **Design**.

- **Selection**: the settings of the selected objects (stitch type, colour, sizes…).
- **Design**: the settings of the whole design, saved with the design: Hoop, Fabric & thread, Hidden stitching, Stitch processing, Machine, Stitch-out, Time estimates, Fabric look, Design info.

To find a setting:

- the **Search properties** field (`Ctrl+F`) filters the settings as you type;
- the column to the left of the sections has one button per section: a click takes you to the section;
- a click on a section's title opens or closes it; `Ctrl`+click opens only that one and closes the others.

## 9. The bottom bar

From left to right:

- **The design's threads**, one small square per colour in sewing order. Hovering shows name, colour code, stitches and metres of thread. A click picks the active colour (with objects selected, it recolours them); a double-click opens **Thread colours**. The **+** adds a thread.
- **Show only the active colour**: dims the other colours.
- **Colour the stitches by**: **Thread colours** (the real colours), **Colour sequence** (a hue per colour block, to check the order and the colour changes), **Monochrome** (a single colour, to judge coverage and density).
- **Thread colours…**: opens the threads window.
- **Fit**: shows the whole design (`Shift+0`). The button next to it shows the whole hoop (`0`).
- **0.5×, 1×, 2×, 4×, 6×**: fixed zooms. 1× is actual size, if the screen is calibrated; «not calibrated» warns that it is not (calibration is explained in [2.1](02-01-zoom.en.md#calibrating-the-screen)).
- **The design's figures**: total stitches, width × height in millimetres, estimated sewing time (minutes:seconds).
- **Animate**: the stitch-out preview stitch by stitch, with the timeline of the colour blocks.
- **Video**: records a video of the preview.

## 10. The status bar

The last line at the bottom reminds you what the mouse and the keys do with the tool in use. On the right it says how many objects the design has. When you try a new tool, look here.

## Command palette

Every menu command can also be found by typing its name:

1. Press `Ctrl+K` (or `Ctrl+Shift+P`, or the magnifier at the top right).
2. Type part of the name, for example «satin».
3. Choose with the arrows `↑` `↓` and press `Enter`. `Esc` closes.

![The command palette searching for «satin»](images/01-02-cerca-comandi.en.png)

Under each command you can read which menu it is in: this way you also learn where the commands are.

## The right-click menu

A right-click on the canvas opens a menu with the most used commands:

- **on an object**: cut, copy, paste, duplicate, delete; stitch order, align, rotate, mirror; group, ungroup, hide, lock; select same, stitch properties; convert;
- **on empty space**: paste, paste in place; select all; show all, unlock all; fit hoop, fit design; add reference picture, digitize a picture.

![The right-click menu on empty canvas](images/01-02-menu-tela.en.png)

## Panels and theme

From the **View ▸ Panels** menu:

- **Layers panel** and **Properties panel** show or hide the left and right panels (the left panel is still called «Layers panel» in the menu);
- **Hide panels** / **Show panels** (`Ctrl+\`) hides both for more room for the canvas, and puts them back as they were;
- **Layers on the left** / **Layers above properties** moves the left panel to the right, above the properties panel;
- **Reset panel layout** puts everything back as at the start.

The properties panel also hides with the button at the top right of the panel.

**View ▸ Theme** chooses the **Light** or **Dark** theme.

## Common mistakes

- **«The keys do nothing».** You are probably typing in a field (a number, a name): click on the canvas and try again.
- **«The Finished piece button is grey».** It only works in the stitch view (`2`) and in the realistic view (`3`).
- **«I can't find a command».** Use the **Command palette** (`Ctrl+K`).
- **«The panels have gone».** Press `Ctrl+\`, or **View ▸ Panels ▸ Reset panel layout**.
