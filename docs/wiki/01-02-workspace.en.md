# 1.2 The workspace

This page introduces the parts of the window and says what each one is for. The tools and panels are explained in detail in the following chapters.

![The NOVAstitch Designer window with its parts numbered](images/01-02-area.en.png)

| No. | Part | What it is for |
|---|---|---|
| 1 | Menu bar | All the program's commands, grouped by subject |
| 2 | Design bar | Design name, fabric, hoop, view aids, Optimise, Export |
| 3 | Fixed row | Align, distribute, mirror, move by a measurement, shape operations: always in the same place |
| 4 | Context bar | The options of the tool in use or of the selected object |
| 5 | Toolbar | The tools for drawing and editing |
| 6 | Left panel | The sewing sequence, the issues, the pictures to trace |
| 7 | Canvas | The design in the hoop |
| 8 | View modes | Vector, stitch, realistic, finished piece |
| 9 | Properties panel | The settings of the selection and of the design |
| 10 | Bottom bar | Threads, stitch colours, zoom, stitch count, stitch-out preview |
| 11 | Status bar | What the mouse and keys do right now |

## 1. The menu bar

The menus hold all the commands, each in its place according to what it acts on:

- **File**: new design, opening, importing, saving, exporting, printing.
- **Edit**: undo, copy and paste, selecting, preferences, language.
- **Object**: align, stitch order, rotate, mirror, group, hide, lock, combine shapes.
- **Path**: effects, outlines, nodes, conversions.
- **Stitch**: appliqué, knockdown, gradients, test swatches, optimising.
- **Threads**: thread colours, palettes, thread list.
- **View**: view modes, grid, snapping and guides ([2.5](02-05-guides.en.md)), zoom, panels, theme.
- **Tools**: the drawing tools, with their keys.
- **Help**: command palette, keyboard shortcuts (also as a PDF), the manual (PDF), the NOVAstitch Wiki, the variety catalogue (PDF, [4.7](04-07-varieties.en.md#the-100-varieties-by-family)), optional downloads, licences, about the program, lessons ([below](#manual-wiki-and-lessons)).

Next to the menus there are three buttons: **Save** (`Ctrl+S`), **Undo** (`Ctrl+Z`) and **Redo** (`Ctrl+Shift+Z` or `Ctrl+Y`). At the far right, the magnifier opens the **Command palette** (see below).

## 2. The design bar

From left to right:

- **The design name**: click and type to change it. It is the name offered when you save and export.
- **Saved / Edited**: says whether there are changes not yet saved to a file.
- **Fabric**: the fabric you embroider on. It sets density and underlay (see [1.3](01-03-new-design.en.md)).
- **Hoop**: the design's hoop (see [1.3](01-03-new-design.en.md)).
- **The view aids**: small buttons with an icon. The name appears when you hover over one; when an aid is on, its button has another colour. In order:
  - **Grid**: the grid, with its step written beside the icon (for example 10); each click moves to the next step ([2.2](02-02-grids.en.md));
  - **Target**: axes through the hoop's centre and circles ([2.2](02-02-grids.en.md));
  - **Start and end** and **Connections**: show on the canvas where each object begins and ends and how one object leads to the next ([8.2](08-02-start-end.en.md));
  - **Needle path**: shows the needle's path in the stitch view ([2.3](02-03-viewing.en.md));
  - **Cross**: the cursor cross; each click moves to the next mode, and the name says which is in use (**Cross: off**, **Cross: canvas**, **Cross: window**).
- **Snap to**: after a magnet, five small buttons turn the snaps on and off: **Guides**, **Nodes**, **Grid**, **Object edges and centres**, **Hoop (edges and centre)**. They are the same switches as **View ▸ Snap to** ([2.5](02-05-guides.en.md#snap-to)).
- **Optimise**: works out the needle path of the whole design again ([8.7](08-07-optimise-design.en.md)). On an optimised design it becomes **De-optimise** ([8.9](08-09-after-optimise.en.md)).
- **Export**: opens the export window for the machine (`Ctrl+E`).

## 3. The fixed row

Below the design bar there is a row that never changes: the buttons are always in the same place, even when they cannot be used (then they are grey). From left to right:

- **Align**: six buttons for left edges, horizontal centre, right edges, top edges, vertical centre, bottom edges. With several objects selected they align to the selection; with one object, to the hoop. The button's tooltip says which.
- **Distribute** horizontally and vertically, with equal gaps: with at least three objects selected.
- **Mirror** horizontally and vertically, and **Centre in hoop**.
- **Move**: two fields, **X** and **Y**, in millimetres, and a button that moves the selection by that much (Y down, as the rulers). Locked objects stay where they are; it is one **Undo** step. The two values stay while the program is open, so you move the next selection by the same amount.
- **The shape operations**: **Unite**, **Subtract**, **Intersect**, **Exclude** and **Swap**, as symbols only; the name shows when you hover. When an operation cannot be done the button is grey and its tooltip says why. Only while the pointer is on one of these buttons does the canvas show which shape commands (A) and which undergoes (B) ([3.5](03-05-builder.en.md#object--combine-shapes)).

![The fixed row, below the design bar](images/01-02-riga-fissa.en.png)

## 4. The context bar

It changes with what you are doing:

- with a drawing tool active it shows the tool's options (for example the satin column's width);
- with an object selected it shows the main settings of its stitch (stitch type, angle, row spacing, underlay…);
- with several objects selected it shows how many there are (the commands to arrange them are in the fixed row, above);
- with nothing selected it reminds you: «Select an object to edit its stitch settings».

## 5. The toolbar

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
| Directions | `D` | Guide the stitch angle of a satin, or the direction lines of a «Split and direct» group |
| Corners | `L` | The style of each sharp corner of a satin, one by one ([5.4](05-04-corners.en.md)) |
| Manual | `N` | Place the stitches one by one |
| Rectangle | `R` | Draw rectangles |
| Ellipse | `E` | Draw ellipses and circles |
| Lettering | `T` | Write text to embroider |
| Gradient | `G` | Colour gradients, density gradients and colour blends |
| Shape builder | `B` | Merge or delete the overlapping regions of several shapes |
| Point out | `I` | Mark a point or an area for Assisted. It is only in the program installed on the computer, not in the browser ([13.1](13-01-assisted.en.md#point-out-telling-the-model-there)) |

After the tools there are three buttons: **Import artwork or embroidery file**, **Add a reference image** ([1.4](01-04-files.en.md#pictures-to-trace)) and **Thread colours**.

At the foot of the bar, in the corner just above the bottom bar, is the **Font Creator** icon: it opens the Font Creator, and stays highlighted while you work in it ([7.3](07-03-font-creator.en.md)). Above it, in the program installed on the computer, is the **Chat** button: it opens and closes the Assisted chat, and stays highlighted while it is open ([13.1](13-01-assisted.en.md#the-chat-in-the-program)).

Press `Esc` to go back to the Select tool.

## 6. The left panel

It has two tabs, shown as icons (the name shows when you hover):

- **Sequence**: the list of objects in the order the machine sews them. For each object: its place in the order, a preview, its name, its stitch count, and the buttons to hide it, lock it and set its ties, trim and stop. Drag a row to change the sewing order.
- **Issues** (the warning triangle, with the number of issues): the list of what would sew badly. While the tab is open, the issue markers show on the canvas.

Below the list there is the **Images** section, with the pictures to trace (see [1.4](01-04-files.en.md#pictures-to-trace)).

## 7. The canvas

The canvas shows the hoop (the dashed rectangle or oval) with the design inside. Along the edges are the rulers in centimetres; when the grid is on, the two grey lines crossing pass through the centre of the hoop.

To move around the canvas:

| Action | How |
|---|---|
| Zoom in or out | Mouse wheel; or `+` and `-` |
| Move the view | Hold `Space` and drag; or drag with the middle or right button; or the Pan tool (`H`) |
| See the whole hoop | `0` |
| See the whole design | `Shift+0` |

## 8. The view modes

At the top right of the canvas, four buttons change the way you see the design:

| Button | Key | What it shows |
|---|---|---|
| Vector view | `1` | The shapes and lines you draw |
| Stitch view | `2` | The computed stitches, as lines |
| Realistic view | `3` | The stitches as real threads on the fabric |
| Finished piece | `4` | The embroidery as it will be when finished: without the jump threads you snip by hand and without the basting. It works in the stitch view and in the realistic view |

While the program computes the stitches, the canvas shows «generating stitches…».

## 9. The properties panel

It has two tabs. When you select an object the **Selection** tab opens by itself; when you clear the selection it goes back to **Design**.

- **Selection**: the settings of the selected objects (stitch type, colour, sizes…).
- **Design**: the settings of the whole design: Hoop, Fabric & thread, Stitch processing, Machine, Stitch-out, Time estimates, Path optimiser, Fabric look, Design info ([1.3](01-03-new-design.en.md#the-design-tab)).

To find a setting:

- the **Search properties** field (`Ctrl+F`) filters the settings as you type;
- the column to the left of the sections has one button per section: a click takes you to the section;
- a click on a section's title opens or closes it; `Ctrl`+click opens only that one and closes the others.

## 10. The bottom bar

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

## 11. The status bar

The last line at the bottom reminds you what the mouse and the keys do with the tool in use. On the right it says how many objects the design has. When you try a new tool, look here. A **Split and direct** group and a lettering count as one object.

The window fits the screen from 900 px wide. When it is narrow, the design's name and the fabric and hoop lists shrink first, then the X and Y fields; the buttons stay whole. The help line at the foot of the canvas wraps between one item and the next.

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
- **on empty space**: paste, paste in place; select all; show all, unlock all; fit hoop, fit design; add reference picture.

![The right-click menu on empty canvas](images/01-02-menu-tela.en.png)

## Panels and theme

From the **View ▸ Panels** menu:

- **Layers panel** and **Properties panel** show or hide the left and right panels (the left panel is still called «Layers panel» in the menu);
- **Hide panels** / **Show panels** (`Ctrl+\`) hides both for more room for the canvas, and puts them back as they were;
- **Layers on the left** / **Layers above properties** moves the left panel to the right, above the properties panel;
- **Reset panel layout** puts everything back as at the start.

The properties panel also hides with the button at the top right of the panel.

**View ▸ Theme** chooses the **Light** or **Dark** theme.

## Manual, wiki and lessons

![The Lessons panel at step 1, with the satin highlighted on the canvas](images/01-02-lezioni.en.png)

From the **Help** menu:

- **Manual (PDF)** opens the manual in the computer's PDF reader, in the program's language. It is the same text as this wiki, installed with the program: it opens without internet too. If the file is not there, for example in the program opened in the browser, the wiki opens instead.
- **NOVAstitch Wiki** opens this wiki in the browser, in the program's language.
- **Keyboard shortcuts (PDF)** saves the list of keys in a PDF to print ([12.1](12-01-shortcuts.en.md)).

### Lessons

**Lessons** guide you step by step on a practice design. You find them in the **Lessons** tab of the left panel: open it from **Help ▸ Lessons** or **View ▸ Lessons**, and close it with its ×.

The tab shows the lessons grouped by subject, for example **Vector drawing**. For now the program has one: «Example: the width of a satin». Beside a lesson you see «done» or «in progress».

1. Press **Start**. The lesson's design opens as a new design. If the open one is not saved, the program first asks «Discard unsaved changes?».
2. The tab shows «Step 1 of 3» and what to do. The object or button the step talks about is highlighted.
3. Do what it asks. When it is done, the next step appears by itself. If what you do is not right, a hint appears below.
4. A step to read ends with **Next**.
5. At the end the tab says «Lesson completed.». **Start again** does it again, **Back to the list** goes back to the lessons.

- **Reset** puts the design back as it was at the start of the step, or at the start of the lesson. `Ctrl+Z` undoes it.
- **Leave** leaves the lesson. The design stays as it is.
- If you save the design half-way through a lesson, the lesson goes on from your step when you open it again.
- In the program installed on the computer, how far you got in each lesson stays saved when you close the program too.

A lesson of your own goes in the «lessons» folder of the program's data. Then press **Reload**. If a lesson has an error, the tab writes «Lessons refused: …» and says why.

## Common mistakes

- **«The keys do nothing».** You are probably typing in a field (a number, a name): click on the canvas and try again.
- **«The Finished piece button is grey».** It only works in the stitch view (`2`) and in the realistic view (`3`).
- **«I can't find a command».** Use the **Command palette** (`Ctrl+K`).
- **«The panels have gone».** Press `Ctrl+\`, or **View ▸ Panels ▸ Reset panel layout**.
