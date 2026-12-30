# 3.1 Selecting and transforming

The **Select** tool (`V`) picks the objects of the design and moves, resizes, rotates and skews them. The **Pan** tool (`H`) moves only the view, without touching the design.

## Selecting

Choose **Select**: the `V` key, the first button of the toolbar, or **Tools ▸ Select**.

| Action | How |
|---|---|
| Select an object | Click the object. If it belongs to a group or a lettering, the whole group or lettering is selected |
| Add to or remove from the selection | `Shift`+click, or `Ctrl`+click |
| Pick one object inside a group | `Alt`+click |
| Box select | Drag on empty canvas: the objects lying **entirely** inside the box are selected. With `Shift` they are added to the selection |
| Select all | `Ctrl+A`, or **Edit ▸ Select all** |
| Clear the selection | `Esc`, or click on empty canvas |
| Edit an object's nodes | Double-click the object: it switches to the node tool ([3.4](03-04-nodes.en.md)). On a lettering, it opens text editing |

Hidden and locked objects are not picked by the box or by **Select all**.

With one object selected, the context bar and the properties panel show its stitch settings. With several, the context bar shows «N objects selected». The buttons to align and distribute are in the fixed row ([1.2](01-02-workspace.en.md#3-the-fixed-row)).

## Moving

| Action | How |
|---|---|
| Move | Drag the selection |
| Move only horizontally or vertically | Hold `Shift` while dragging |
| Move a copy | Hold `Alt` while dragging: the original stays where it was |
| Move without snapping | Hold `Ctrl` while dragging (the smart guides, [2.2](02-02-grids.en.md)) |
| Nudge | Arrows: 0.5 mm; with `Shift`: 5 mm |

While you drag, the label at the bottom of the canvas shows how far you moved, in millimetres.

The arrow step is changed in **Edit ▸ Preferences…**, **Editing** page, **Arrow keys** section, **Objects** row. Locked objects do not move.

## Resizing, rotating, skewing

Around the selection there is a box with eight handles: four at the corners and four halfway along the sides.

| Action | How |
|---|---|
| Resize | Drag a corner or side handle |
| Keep the proportions | Hold `Shift` while dragging a handle (letterings always keep their proportions) |
| Resize from the centre | Hold `Alt` while dragging a handle |
| Rotate | Drag the knob above the box, or drag just outside a corner |
| Rotate in 15° steps | Hold `Shift` while rotating |
| Skew | `Ctrl`+drag a **side** handle (up to 80°; with `Shift` in 15° steps) |
| Move the rotation pivot | `Alt`+drag the pivot in the middle of the box; `Alt`+double-click puts it back in the centre |

If you drag a handle past the opposite side, the object flips. While you drag, the label shows the measures: width × height in mm and in percent, or the angle.

A lettering that is flipped or skewed becomes a set of shapes: it can no longer be edited as text.

If the selection holds a locked object, the handles do not work.

## The Transform section

In the properties panel, **Selection** tab, the **Transform** section gives exact measures:

- **Reference point**: the grid of 3 × 3 squares chooses which point of the selection to use (a corner, the middle of a side, the centre). At the start it is the centre.
- **X** and **Y**: the position of the reference point, in mm, measured **from the hoop's centre** (the machine's origin).
- **W** and **H**: width and height in mm (at least 0.1).
- The padlock between W and H: **Proportions locked** or free. At the start it is locked.
- **⟲**: rotates by the degrees you type, around the reference point. After the rotation the field goes back to 0.
- The buttons **Rotate 90° left**, **Rotate 90° right**, **Mirror horizontally**, **Mirror vertically**.
- **⧄ H** and **⧄ V**: skew horizontally and vertically by the degrees you type.

The program remembers the reference point and the padlock.

## Copying, duplicating, deleting

| Command | Key | What it does |
|---|---|---|
| **Edit ▸ Cut** | `Ctrl+X` | Removes the selection and puts it on the clipboard |
| **Edit ▸ Copy** | `Ctrl+C` | Copies the selection to the clipboard |
| **Edit ▸ Paste** | `Ctrl+V` | Pastes the objects, offset by 5 mm (another 5 mm with each further paste) |
| **Edit ▸ Paste in place** | — | Pastes the objects exactly where they were |
| **Edit ▸ Duplicate** | `Ctrl+D` | A copy moved 5 mm right and down |
| **Edit ▸ Clone (linked copy)** | `Alt+D` | A copy in place that follows the original: change the original and the clone changes too. **Unlink clone** makes it independent |
| **Edit ▸ Delete** | `Del` or `Backspace` | Deletes the selection |

Pasting with `Ctrl+V` a picture copied from another program adds it as a picture to trace ([1.4](01-04-files.en.md#pictures-to-trace)).

## The Object menu

| Item | Key | What it does |
|---|---|---|
| **Align** | — | With two or more objects: **Left**, **Centre horizontally**, **Right**, **Top**, **Centre vertically**, **Bottom**. With one object (or one group) the items become **Left in hoop**, **Right in hoop**, **Top in hoop**, **Bottom in hoop** and align to the hoop. **Distribute horizontally** and **vertically** put equal gaps between three or more objects |
| **Centre in hoop** | — | Puts the selection in the centre of the hoop. With nothing selected, it centres the whole design |
| **Rotate** | — | **90° clockwise**, **90° counter-clockwise**, **180°** |
| **Mirror horizontally**, **Mirror vertically** | — | Mirrors the selection around its centre |
| **Repeat: wreath, kaleidoscope, mirror-merge…** | — | Makes copies of the selection around a centre ([below](#repeating-around-a-centre)) |
| **Group** | `Ctrl+G` | Joins two or more objects in a group, which is selected and moved together. Groups can sit inside other groups |
| **Ungroup** | `Ctrl+Shift+G` | Opens one level of group |

## Repeating around a centre

![The Wreath · Kaleidoscope · Mirror-merge window, in Wreath mode](images/03-01-ripeti.en.png)

**Object ▸ Repeat: wreath, kaleidoscope, mirror-merge…** makes copies of the selection around a centre. The item works only with something selected. The **Wreath · Kaleidoscope · Mirror-merge** window opens. The canvas behind stays visible, and you can still zoom it with the wheel.

At the top, choose how to repeat:

- **Wreath**: the copies rotate around the centre, evenly spaced. Use it for rings, flowers, borders.
- **Kaleidoscope**: the rotated copies plus their mirror images, as in a snowflake. There are twice as many copies in all as **Copies**.
- **Mirror ↔**: one copy mirrored across a vertical line through the centre.
- **Mirror ↕**: one copy mirrored across a horizontal line through the centre.
- **Mirror 4×**: the two mirrored copies, plus one turned by 180°.

The fields:

- **Copies** (**Wreath** and **Kaleidoscope** only): how many repeats around the centre, from 2 to 36. It starts at 6. The original counts as one.
- **Centre**: **Below selection** (**Next to selection** for the mirrors) or **Hoop centre**.
- **Radius** (**Wreath** and **Kaleidoscope** only, with **Below selection**): the distance in mm from the selection's centre to the wreath centre. It starts at 25 mm.

With **Next to selection**, the mirror line passes beside the selection, a fifth of the **Radius** from its edge: 5 mm with the starting radius. For **Mirror ↔** it is to the right of the selection, for **Mirror ↕** below it; **Mirror 4×** uses both. So the copy does not land on the original.

On the right, a small drawing shows where the copies and the centre go. At the bottom the program writes how many copies there are in all, the original included.

Press **Create**. The program writes «Created … objects» and selects the original and the copies. Each copy is a new object, with its own groups. Fill angles follow every copy. Mirrored lettering becomes a set of shapes: it is no longer lettering. A single `Ctrl+Z` undoes it all.

**Cancel** or `Esc` closes the window and does nothing. With nothing selected, the window says «Select the objects to repeat first.» and **Create** cannot be pressed.

## Pan

The **Pan** tool (`H`) moves the canvas by dragging, like a hand. With any tool you can do the same by holding `Space` and dragging, or by dragging with the middle or right mouse button. See also [2.1](02-01-zoom.en.md).

## Example: a logo 70 mm wide, in the centre

![Before the small logo, after 70 mm in the centre, with the Transform section](images/03-01-esempio-logo-70.en.png)

1. Press `V` and drag a box around the whole logo.
2. `Ctrl+G` to group it.
3. In the **Transform** section, with the padlock closed, type `70` in **W**: the height follows.
4. Choose the middle square of the **Reference point** and type `0` in **X** and in **Y**: the logo is in the centre of the hoop.

## Common mistakes

- **«I click one letter and the whole lettering is selected».** That is intended: to pick a single object inside a group use `Alt`+click.
- **«The box does not select an object».** The object is not entirely inside the box, or it is hidden or locked.
- **«The handles do not work».** The selection holds a locked object.
- **«The object stretches instead of growing».** Hold `Shift` while dragging a corner, or use **W** with the padlock closed.
- **«X and Y are not zero at the hoop's corner».** The measures start from the hoop's centre, not from the corner.
