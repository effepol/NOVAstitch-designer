# 8.4 Organising objects

A design can have dozens of objects. To work tidily you can **group** them, **hide** them while you work on something else, **lock** them so they do not move by mistake, and **select them by colour**. All of this is done from the **Object** menu, from the right-click menu and from the **Sequence** ([8.1](08-01-sequence.en.md)).

## Groups

A group holds several objects together: one click on the canvas selects them all, and they move together ([3.1](03-01-select.en.md)). Groups can sit inside other groups.

### Step by step

1. Select two or more objects (or groups).
2. Choose **Object ▸ Group** (`Ctrl+G`). The program says: «Grouped 2 items · Alt-click picks one inside».
3. In the **Sequence** the group's header appears, named «Group 1», with the objects under it.
4. To rename it, double-click the name in the header (or press `F2` on the header), type and press `Enter`. `Esc` cancels. With an empty name the group goes back to its automatic name.
5. To fold or unfold it, click the arrow beside the name.

**Group changes the sewing order**: the objects of the group go one after the other, at the place of the last one sewn among them. That is why **Group** is not done when it would move a locked object or, on an optimised design, an object whose order Optimise chose: as for **Stitch order** ([8.3](08-03-order.en.md#changing-the-order-by-hand)). Check the **Sequence** after grouping.

For one object inside a group: `Alt`+click on the canvas.

### Ungrouping

**Object ▸ Ungroup** (`Ctrl+Shift+G`) opens one level of group: what was inside moves into the group above. An object picked inside a group with `Alt`+click leaves the group. If there is nothing to ungroup the program says «Nothing to ungroup».

The colour layers of a gradient or a tartan are a group that always stays together ([4.9](04-09-gradients.en.md)): **Ungroup** does not split them.

### The group in the Sequence

The header shows the name, how many rows the group has and up to five colours of its threads. The header's eye and lock apply to every object of the group. Dragging the header moves the whole group in the sewing order.

## Hiding

A hidden object **is not sewn** and does not show on the canvas. It is for working on what lies underneath, or for trying the design without a piece.

- In the **Sequence**: click the row's eye. The name fades.
- **Object ▸ Hide** (`Ctrl+3`): hides the selection. The program says «Hidden 1 object · Object ▸ Show all brings them back».
- **Object ▸ Show all** (`Ctrl+Alt+3`): shows all hidden objects again, and selects them.
- `Alt`+click on a row's eye: shows **only** that object and hides all the others. Another `Alt`+click on the same eye shows everything again.

Hidden objects are not selected with the selection box or with **Select all** ([3.1](03-01-select.en.md)).

## Locking

A locked object shows and is sewn, but **cannot be selected on the canvas**: «Locked objects can't be selected on the canvas». It is for not moving a background or a finished object by mistake.

A locked object:

- is selected only from the **Sequence**, where its row shows the lock;
- is not moved, not changed, and **Delete** does not remove it: if it is selected together with others, only the others change;
- is not dragged in the **Sequence**: the other objects move around it;
- is not reordered by **Optimise design**, which does not change its start and end either ([8.7](08-07-optimise-design.en.md)).

- In the **Sequence**: click the row's lock, or right-click the lock and choose **Locked**.
- **Object ▸ Lock** (`Ctrl+2`): locks the selection.
- **Object ▸ Unlock all** (`Ctrl+Alt+2`): unlocks all locked objects, and selects them.

A locked object does not show the S and E pins ([8.2](08-02-start-end.en.md)). Pictures to trace are locked from the **Images** section ([1.4](01-04-files.en.md#the-images-section)).

**Show all** and **Unlock all** are also in the right-click menu, clicking on the empty canvas.

### The lock with three states

In the **Sequence** the lock of each row has three states. A click moves to the next one: Free → Locked → Don't optimise → Free. A right click on the lock opens the menu with the three states, and the one now is ticked.

| State | What it means |
|---|---|
| **Free** | «it moves, it can be changed, Optimise works on it» |
| **Locked** | «it does not move and cannot be changed, Optimise leaves it as it is» |
| **Don't optimise** | «it moves and can be changed, Optimise leaves it as it is» |

A **Don't optimise** object is worked like a free one: you select it on the canvas, move it, change it. **Optimise design**, though, leaves it stitch for stitch as it is, like a locked object.

With several rows chosen in different states, the lock says «Some free, some not»; a click makes them all **Locked**.

**The stitch types Optimise does not work** show **Don't optimise** by themselves: «Optimise does not work this stitch type: it stays as it is». For these the menu has only **Locked** and **Don't optimise**. They are:
- fills other than tatami and its varieties, the layers of a gradient or of a tartan, and fills whose density changes;
- satin over foam, **Bisatin** and **Multi-column**;
- appliqué;
- **Ripple** and **Zig-zag** lines.

If you change the stitch type to one Optimise works on, the object is free again.

A lettering made with a font marked «Don't optimise» is born **Don't optimise**. If you choose another state yourself, yours holds.

### The optimised design

After **Optimise design** the whole design is held as it is. A change to the optimised objects, to their order or to the design settings that change the stitches (fabric, machine, options) is not made, and the notice «Design optimised» appears, with **De-optimise** and **Close**. You can always select, look, show and hide, save, export, undo and add new objects; a copy is born free. To change the rest, **De-optimise** ([8.9](08-09-after-optimise.en.md)).

## Selecting by colour

- **Edit ▸ Select same ▸ Colour** selects all objects with the same thread as the first selected object; **▸ Stitch type** those with the same stitch type ([4.1](04-01-properties.en.md#selecting-the-same-objects)). The program says how many objects it selected.
- **View ▸ Stitch colours ▸ Only the active colour** makes the other colours faint, to look at one at a time ([2.3](02-03-viewing.en.md#only-the-active-colour)).

## Names

Each object's name shows in its row of the **Sequence** and at the top of the **Properties** panel. A lettering takes its name from its first line of text. A group's name is changed as explained above.

## Keys

| Action | Key |
|---|---|
| Group | `Ctrl+G` |
| Ungroup | `Ctrl+Shift+G` |
| Pick one object inside a group | `Alt`+click on the canvas |
| Hide | `Ctrl+3` |
| Show all | `Ctrl+Alt+3` |
| Show only one object | `Alt`+click on its eye in the **Sequence** |
| Lock | `Ctrl+2` |
| Unlock all | `Ctrl+Alt+2` |
| Rename a group | Double-click the name, or `F2` on the header |
| Fold or unfold a group | Click the arrow, or `←` and `→` on the header |

## Example: a logo with a background

![The background and the letters, with the Sequence](images/08-04-esempio-fondo.en.png)

1. The logo has a filled background and three satin letters on top.
2. Select the background and press `Ctrl+2`: now you no longer pick it when clicking the letters.
3. Select the three letters and press `Ctrl+G`. In the **Sequence** double-click «Group 1» and type `Letters`.
4. To work on the background without the letters in front, click the eye of the «Letters» header.
5. When you are done, click the eye again, and press `Ctrl+Alt+2` to unlock the background.
6. Check in the **Sequence** that the background is sewn before the letters.

## Common mistakes

- **«I hid an object and it is not in the exported file».** Hidden objects are not sewn: show it with the eye or with **Object ▸ Show all**.
- **«I can't select an object on the canvas».** It is locked: unlock it from the lock in the **Sequence**, or with **Object ▸ Unlock all**.
- **«After Group the sewing order changed».** The objects of the group are put one after the other, at the place of the last one sewn: put the order back in the **Sequence**.
- **«Group is grey».** You need to select at least two objects.
- **«I click an object and the whole group gets selected».** That is how groups work: use `Alt`+click for one object.
- **«All the other objects disappeared».** You `Alt`+clicked an eye: do it again on the same eye to show everything.
