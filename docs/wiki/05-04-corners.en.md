# 5.4 Satin corners

Four buttons, **Normal**, **Mitred**, **Capped** and **Overlap**, choose how the sharp corners of a satin column are sewn: all the corners of the satin together, with one click. They place direction lines and cuts like the ones you would draw by hand with **Split and direct** ([5.3](05-03-split-direct.en.md)).

A sharp corner is a point where the column's edge turns by at least 30°. The buttons work on single-line columns and on two-rail ones.

## Where they are

The buttons appear when a satin column is selected:

- in the **Properties** panel, on the **Direction** row;
- in the context bar of the **Stitch direction** tool (`D`, [4.8](04-08-direction.en.md)).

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
- **«It says the satin has no sharp corners».** Corners that turn less than 30° are not sharp corners: to guide the stitches there use the **Stitch direction** tool ([4.8](04-08-direction.en.md)).
- **«After Mitred the satin has become a group».** **Mitred**, **Capped** and **Overlap** make a **Split and direct** group. With `Ctrl+Z` you go back to the satin you had.
- **«I changed style and my lines are still there».** A button changes only the corners' lines: yours are removed with the **Split and direct** tool (`Backspace` removes the last one).
- **«I clicked and nothing changed».** With that style a piece would not be a column: try another style.
