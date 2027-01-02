# 4.1 Stitch properties

Every object has a **stitch type** (running stitch, satin, fill…) and its settings. You see and change them in the **Properties** panel, on the right, when the object is selected. With nothing selected the panel says: «Select an object to see its settings. The hoop, fabric and machine are under Design.»

## The panel with one object selected

At the top there are the thread colour, the object's name and two buttons: the eye (**Hide**/**Show**) and the padlock (**Lock**/**Unlock**). Then the sections, from the top:

| Section | What it holds |
|---|---|
| **Transform** | Position, size, rotation, skew ([3.1](03-01-select.en.md)); below, how many **Nodes** the object has |
| **Thread** | The object's thread: change it by picking another from the list. **Weight**: the thickness of the thread |
| **Stitch options** | The stitch type and all its settings (see below) |
| **Commands** | **Start point** and **End point**, **Trim after**, **Stop after**, the **Locks** (Both, Start, End, None), **Force lock**, **Min. stitch** and **Min. jump** (with **Default** the machine's values apply) |
| **Element info** | Closed at the start: type, size, stitches, jumps, trims, stops, longest and shortest stitch |

If the object is a linked clone, the **Clone** section takes the place of **Stitch options**: the settings are changed on the original.

## Stitch options

The section starts with the **stitch type cards**, then a preview of the stitches with how many there are and how many metres of thread they need («{n} stitches · {m} m thread»), then the **Defaults** row, then the settings of the chosen type.

![The Properties panel of a fill: Transform, Thread and the Stitch options cards](images/04-01-proprieta.en.png)

### Changing the stitch type

Click a card. The cards depend on the shape:

- **closed shape**: the **Fill** group (Tatami, Carved, Shading, Cross, Tartan, Curved, Flow, Contour, Spiral, Sunburst, Maze, Stipple, Meander, Guided, Circular, Gradient, Appliqué) and the **Outline** group, to stitch only the edge;
- **open line**: the **Line** group (Run, Triple, Heavy, Stem, Motif, Ripple, Satin, Zig-zag, S-stitch, Blanket, and the 3D cards).

Open lines cannot become fills. Moving to a different base type (for example from a fill to a satin), the settings start from that type's starting values. Between cards of the same base type (for example between two fills, or between **Run**, **Triple** and **Heavy**) the other settings stay. **No stitches (guide)**, at the bottom, makes the object a guide that is not stitched. It is also the type of the paths that come in from an SVG: to make them embroidery, click a card ([1.4](01-04-files.en.md#vector-artwork-svg)).

The **Carved** card makes a tatami with a carving, the embossed pattern of the needle points. The carving is changed, or removed, in the **Variety** row: the tatami's settings have no separate **Carving** field ([4.7](04-07-varieties.en.md#carving)).

**Manual stitch** objects have no cards: only «Manual stitches (imported)» is shown ([4.3](04-03-manual.en.md)).

### Defaults

The **Ink/Stitch** button brings the main settings of the stitch type back to Ink/Stitch's values; when the object has different ones, «custom» shows next to it.

## Several objects selected

With several objects selected the panel says how many there are and shows:

- **Transform**, for all of them together;
- a **Stitch options** section for each stitch type present. It shows the values of the first object; the panel says where they differ. Every change goes to all objects of that type;
- **Thread**: if the objects have different colours the panel says so («{n} colours — pick one to give it to all»); the chosen thread goes to all of them;
- **Commands**: **Trim after** and **Stop after** apply to the last object in sewing order.

Linked clones, locked objects, gradients and tartans are left out and are edited one at a time: the panel says how many it left out.

## Copying and pasting properties

To give an object the same settings as another:

1. Select the model object and choose **Edit ▸ Stitch properties ▸ Copy** (`Ctrl+Shift+C`).
2. Select the objects to change and choose **Edit ▸ Stitch properties ▸ Paste** (`Ctrl+Shift+V`). **Paste with colour** also gives the model object's thread.

The whole stitch is copied: the type and every setting. So pasting a satin onto a running-stitch line turns it into a satin.

- Lettering and locked objects stay as they are.
- A fill or an appliqué is pasted only onto closed shapes: open lines are skipped, and the program says how many.
- A satin pasted onto another satin leaves the latter its own width.
- Everything is undone with a single `Ctrl+Z`.

## Selecting the same objects

**Edit ▸ Select same ▸ Colour** selects all objects with the same thread as the first selected object; **▸ Stitch type** those with the same type. Only visible, unlocked objects count. The type is the basic one: all fills are the same, and so are all lines (run, triple, motif…).

## Example: all outlines in triple stitch

![Three lines in triple stitch, and the Triple card](images/04-01-esempio-triplo.en.png)

1. Select a running-stitch outline.
2. In the **Properties** panel, **Stitch options**, click the **Triple** card.
3. **Edit ▸ Stitch properties ▸ Copy**.
4. **Edit ▸ Select same ▸ Stitch type**: all the lines of the design are selected.
5. **Edit ▸ Stitch properties ▸ Paste**: now they are all triple stitch, each with its own thread.

## Common mistakes

- **«I can't see the fill cards».** The shape is open: close it ([3.4](03-04-nodes.en.md)).
- **«I pasted the properties and the colour did not change».** Use **Paste with colour**.
- **«I pasted and a line became a satin».** The stitch type is pasted with its settings: undo with `Ctrl+Z`.
- **«One object does not change with the others».** It is locked, a linked clone, or part of a gradient or a tartan: edit it on its own.
- **«Trim after does not go on all of them».** With several objects it applies only to the last one sewn.
