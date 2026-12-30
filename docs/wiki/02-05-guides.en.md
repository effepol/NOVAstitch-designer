# 2.5 Rulers and guides

The **rulers** are the two marked strips along the edge of the canvas, at the top and on the left. They show centimetres, with zero at the centre of the hoop. Out of the rulers you drag **guides**: light blue lines across the whole canvas, horizontal or vertical. The points you place and the objects you move snap to the guides, so you line several things up on the same measurement without hunting for it.

Guides are not sewn and never go into the embroidery file. They stay in the design's `.nsd` file: when you open it again they are where you left them.

![The cursor cross on, two guides dragged out of the rulers and the pink snap cross](images/02-05-croci.en.png)

1. **Ruler**: shows centimetres, with zero at the centre of the hoop; it is always there, and you drag guides out of it.
2. **Guide**: the light blue line dragged out of a ruler; it stays in the design until you drag it back onto the ruler.
3. **Cursor cross**: the two lines that follow the pointer, when you turn it on with the cross button; grey, red with **Select**, green where it is aligned with the last point, pink while the pointer is snapped.
4. **Pink snap cross** (enlarged in the box): it appears at the snapped point while you place a point, move a node, drag a guide or an object, even with the cursor cross off; it goes when the snap ends.

## Dragging out a guide

1. Move the pointer onto the **top ruler** (for a horizontal guide) or the **left ruler** (for a vertical guide).
2. Press the left button and drag towards the canvas. While you are still over the ruler the guide is dashed and pale: if you let go there, nothing is made.
3. On the canvas the guide turns solid. While you drag it, it snaps to the other guides, the grid, the edges and centres of objects and the hoop, as chosen in **View ▸ Snap to** ([see below](#snap-to)). Where it snaps a **pink cross** appears.
4. Let go: the guide stays. It is one **Undo** step (`Ctrl+Z`).

![Step 2: the guide dragged out of the top ruler](images/02-05-trascina.en.png)

1. The top ruler, where the drag starts.
2. The guide, still held: it has snapped to the hoop's centre, and the pink cross marks it.

To place it without snapping, hold `Ctrl` while you drag: the guide goes exactly where you let go.

## Moving and removing a guide

- **Move:** with the **Select** tool (`V`) take the guide (a few screen pixels from the line is enough) and drag it. It snaps here too, and not with `Ctrl`.
- **Remove one guide:** drag it back onto its ruler and let go: it disappears.
- **Remove all guides:** **View ▸ Clear all guides**. The item is grey when the design has no guides.
- **Hide them:** **View ▸ Show guides** turns them off and on again. Hidden guides are not shown and cannot be taken with the mouse, but they stay in the design. The program remembers the choice.

Every move and every removed guide is one **Undo** step.

## Snap to

The **View ▸ Snap to** menu has five switches, each on or off:

| Item | What it snaps to |
|---|---|
| **Guides** | The guides dragged out of the rulers |
| **Nodes** | The existing points of paths |
| **Grid** | The grid lines. Only while the grid is shown ([2.2](02-02-grids.en.md)) |
| **Object edges and centres** | The edges and centres of the other visible objects |
| **Hoop (edges and centre)** | The edges and centre of the hoop |

![The View ▸ Snap to menu](images/02-05-menu.en.png)

The same five switches are in the design bar, after the magnet: one small button each, coloured when on; the name appears when you hover over it.

At first they are all on. **Nodes** and **Object edges and centres** are the same switches as in **Edit ▸ Preferences…**, **Snapping** section (**Snap to points** and **Smart guides**). The program remembers the other three.

What snaps:

- **the points you place** with **Pen**, **Curvature** and **Satin column**, and the nodes you move with **Edit nodes**: to all five. If a node is near, the node wins; otherwise the point snaps across and up-and-down, each on its own, to the nearest line;
- **the objects you move or scale**: to guides, other objects and the hoop (not to the grid).

The **pink cross** marks the snapped point and goes away when the snap ends. `Ctrl` while dragging or clicking: no snapping that time.

![Step 3: a pen point snapped where two guides cross, with the pink cross](images/02-05-aggancio.en.png)

## Example: three circles on one line

1. Drag a guide from the top ruler to the middle of the hoop: with **Hoop** on, it snaps to the centre (pink cross).
2. Drag guides from the left ruler: one 3 cm left of the centre, one at the centre and one 3 cm to the right. Read the measurement on the top ruler.
3. Draw a circle and move it: its centre snaps where the horizontal guide crosses the first vertical one.
4. Duplicate the circle (`Ctrl+D`) and take the copies to the other two crossings.
5. When you have finished, **View ▸ Show guides** to see the design clean.

![Step 4: three circles lined up on the guides](images/02-05-esempio.en.png)

## Common mistakes

- **«I drag from the ruler and nothing appears».** You let go over the ruler: a guide is made only on the canvas.
- **«I can't take the guide».** The guides are hidden (**View ▸ Show guides**), or the **Select** tool (`V`) is not active.
- **«The guide won't stop where I want».** It snaps to something nearby: hold `Ctrl` while dragging, or turn the item off in **View ▸ Snap to**.
- **«Grid is on in Snap to, but points don't go onto the grid».** The grid snaps only while it is shown: turn it on in **View ▸ Show ▸ Grid**, and not in the realistic view.
- **«I exported the embroidery and the guides are not there».** That is right: guides are only for drawing and stay in the `.nsd` file.
