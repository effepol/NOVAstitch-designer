# 5.4 Satin corners

Four buttons, **Normal**, **Mitred**, **Capped** and **Overlap**, choose how the sharp corners of a satin column are sewn: all the corners of the satin together. To give each corner its own style there is the **Corners** tool (`L`, [see below](#the-corners-tool-one-corner-at-a-time)). They place direction lines and cuts like the ones you would draw by hand with **Split and direct** ([5.3](05-03-split-direct.en.md)).

A sharp corner is a point where the column's edge turns by at least 30°. The buttons work on single-line columns and on two-rail ones.

## Where they are

The buttons appear when a satin column is selected, in the **Properties** panel, on the **Direction** row ([4.8](04-08-direction.en.md#the-direction-row-in-the-properties-panel)). Above the buttons the row says «All corners». After the four styles come **Make editable** and **One by one**, which opens the **Corners** tool.

## Step by step

1. Select the satin column.
2. In the **Properties** panel, **Direction** row, click one of the four buttons. All the sharp corners of the satin change together.
3. The button of the style the corners have now stays highlighted.
4. To change style, click another button.

Every choice is one step of `Ctrl+Z`. If the satin has no sharp corners, the program says «This satin has no sharp corners.» and changes nothing.

## The four styles

The tooltip of each button says what it does:

| Button | What it does | The satin becomes |
|---|---|---|
| **Normal** | «In every sharp corner of the satin a direction line from the inner vertex to the outer one, no cuts» | It stays a single satin; the lines are its direction guides ([4.8](04-08-direction.en.md)) |
| **Mitred** | «In every sharp corner a cut from the outer vertex to the inner one; each piece goes on into the corner with its arm's direction» | A **Split and direct** group |
| **Capped** | «In every sharp corner a cut from edge to edge through the inner vertex; a triangle towards the outer vertex, sewn along the cut, and the two arms» | A **Split and direct** group |
| **Overlap** | «No cut; in every sharp corner each arm goes on to the outer tip and the two overlap in the corner» | A **Split and direct** group |

With **Normal** the direction guides the satin had away from the corners stay.

With **Mitred**, **Capped** and **Overlap** the satin becomes a group of two-rail satins, with the running stitch contour and links, as with the **Split and direct** tool: the group is edited as explained in [5.3](05-03-split-direct.en.md), with the **Overlap**, the start and the end, **Edit lines** and **Unlink**. It is sewn with no jumps and no trims, starts exactly on the start and ends exactly on the end, even halfway along an arm, and is a single object, with one row in the **Sequence**, one start and one end.

## The Corners tool: one corner at a time

Each sharp corner can have its own style. The **Corners** tool shows them all and changes them one by one, with a click.

You choose it with the `L` key, with its button in the toolbar (right after **Directions**), with **Tools ▸ Corners**, or with the **One by one** button on the **Direction** row.

### Step by step

1. Select the satin column (or the **Split and direct** group it has become) and press `L`. A marker appears on each sharp corner, halfway between the inner and the outer vertex.

   ![Step 1: the markers of the three corners of a satin W](images/05-04-strumento.en.png)

2. The marker shows the style the corner is sewn with, by a colour and a letter:

   | Marker | Style |
   |---|---|
   | grey, **N** | Normal |
   | blue, **M** | Mitred |
   | teal, **C** | Capped |
   | orange, **S** | Overlap |
   | white with a purple ring and a pencil | Editable ([see below](#make-editable)) |
   | white, no letter | The corner has no style: its stitches follow the direction lines away from the corner |

3. Click a marker: the corner moves on to the next style, **Normal → Mitred → Capped → Overlap → Normal**. The marker changes and the corner is worked out again at once.

   ![Step 3: after one click the bottom left corner is Mitred (M, blue)](images/05-04-clic.en.png)

4. Keep clicking until the corner has the style you want. Each click is one `Ctrl+Z` step.
5. A style that corner cannot have is skipped, and the text on the canvas says why, for example «Capped not possible here: a piece would not be a column». If no other style is possible, the text says «No other style possible here: a piece would not be a column» and nothing changes.

   ![Step 5: a style skipped, with the text that says why](images/05-04-saltato.en.png)

6. Press `V` to go back to selecting. The first corner that becomes **Mitred**, **Capped** or **Overlap** turns the satin into a **Split and direct** group, which stays selected: the tool goes on working on the group.

### Make editable

The lines a style puts in a corner are grey and dashed and cannot be moved by hand: «A corner's line: to move it by hand, «Make editable» first».

- **One corner:** with the **Corners** tool, right-click its marker. The marker turns white with the purple ring and the pencil. The corner leaves the turn: a left click says «Editable corner: right click to put it back in the turn». Another right click puts it back to **Normal**.
- **All corners:** the **Make editable** button on the **Direction** row.

The lines of an editable corner become ordinary lines, to move by hand with **Split and direct**. The stitches stay the same, and the buttons for all corners no longer touch it.

![A corner made editable with a right click](images/05-04-modificabile.en.png)

## Changing style on a group

On a group already made, another button replaces only the corners' lines. The lines you drew by hand with **Split and direct** stay. The group stays a group even if you choose **Normal**: at every change of style it stays a single object, with its start, its end and its colour.

If with the chosen style a piece would not be a column, nothing changes.

## Example: a satin V

1. Press `S` and set the width to `4` mm with the wheel ([5.1](05-01-satin-column.en.md)).
2. Click at the top left, at the bottom centre and at the top right. Press `Enter`: the V stays selected.
3. In the **Properties** panel, **Direction** row, click **Mitred**.
4. Press `2` for the stitch view and look at the point of the V.
5. Click **Capped**, then **Overlap**, and compare. Choose the style you prefer.

## Common mistakes

- **«I can't see the buttons».** Select a satin column: the buttons are on the **Direction** row of the **Properties** panel.
- **«It says the satin has no sharp corners».** Corners that turn less than 30° are not sharp corners: to guide the stitches there use the **Directions** tool ([4.8](04-08-direction.en.md)).
- **«After Mitred the satin has become a group».** **Mitred**, **Capped** and **Overlap** make a **Split and direct** group. With `Ctrl+Z` you go back to the satin you had.
- **«I changed style and my lines are still there».** A button changes only the corners' lines: yours are removed with the **Split and direct** tool (`Backspace` removes the last one).
- **«I clicked and nothing changed».** With that style a piece would not be a column: try another style.
- **«With the Corners tool I see no markers».** No satin or **Split and direct** group with sharp corners is selected: the text on the canvas says so.
- **«I click the marker and a style is skipped».** That style is not possible in that corner: the text on the canvas says which and why.
- **«A marker no longer changes when I click».** It is editable (white with the pencil): right-click to put it back in the turn.
- **«I cannot move a corner's line».** **Make editable** first.
