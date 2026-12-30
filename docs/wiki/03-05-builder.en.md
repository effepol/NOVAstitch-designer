# 3.5 Combine shapes

When two or more shapes overlap, the program can combine them with the commands of **Object ▸ Combine shapes**: unite them into one, subtract one from another, keep only the common part, divide them into the overlap regions. Each command does one operation on the whole selection at once.

## Object ▸ Combine shapes

Select two shapes or more: **the first one you click commands (A)**, the others undergo (B). If you select them with a box, the one highest in the **Sequence** commands. The same commands are in the fixed row at the top ([1.2](01-02-workspace.en.md#3-the-fixed-row)), with **Swap**: the first B commands and A undergoes, without clicking again. When you put the pointer on one of these buttons, on the canvas A has a solid blue outline with «A commands», the Bs a dashed orange outline with «B undergoes».

| Item | Result |
|---|---|
| **Unite** | A and the Bs become one shape, in place of the B highest in the Sequence |
| **Subtract** | Each B loses the part covered by A; **A stays** |
| **Intersect** | Each B keeps only the part covered by A; A goes |
| **Exclude** | A and the Bs become one shape made of the parts covered only once, in place of the B highest in the Sequence |
| **Divide into regions** | Every overlap region becomes an object of its own, styled like the shape on top in that region |

What happens:

- The result takes **the place and look of B**: the same object, with its thread, its stitch settings, its place in the Sequence and its group. A B left empty goes; if everything is left empty, nothing changes.
- A gradient, a tartan or a colour blend counts as one shape: all its colours change together.
- **Separate parts**: if B is left split into more separate parts than it had, each part becomes an object of its own, with the same settings as B; then they are independent. They are named «name · 1», «name · 2»… in reading order (top to bottom, then left to right); «· 1» stays the same object. The parts follow one another in B's place in the Sequence. Optimise sews the links between them, as between any two objects.
- **Satin and running stitch**: Subtract and Intersect cut them along A's edge. A running stitch stays the same object (one object per piece, if it is left in separate pieces); a satin becomes a «Split and direct» group, with the same rules as its cuts (one group per separate part). **Unite** and **Exclude** are off: these are lines, not areas (the tooltip says so).
- A «Split and direct» group counts as the shape it is made from. If it undergoes, it is made again on the new shape, with its lines that stay inside it (in separate parts: one group per part, each with its own lines); if it goes, it goes whole. A broken group is never left.
- Locked objects are left out.
- Corners stay sharp, curves are rebuilt smooth.

None of these commands has a key. All are undone with `Ctrl+Z`.

## Example: a cloud from three circles

![Before three circles, after the cloud](images/03-05-esempio-nuvola.en.png)

1. Press `E` and draw three circles overlapping a little, in a row.
2. Press `V` and select them all with a box.
3. **Object ▸ Combine shapes ▸ Unite**: the three circles become one cloud, a single fill.

## Common mistakes

- **«The result has the wrong colour».** The result keeps the look of the shape that undergoes (B): perhaps the other one was commanding. Undo, press **Swap** and do it again.
- **«The result is empty».** With **Intersect**, A touches no B; with **Subtract**, A covers all the Bs.
- **«Divide into regions does not work on a gradient or a clone».** Gradients, tartans and colour blends keep one shape for all their colours; linked clones follow their original. First remove the gradient, or unlink the clone (**Edit ▸ Unlink clone**).
