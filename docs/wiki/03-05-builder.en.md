# 3.5 Shape builder and Combine shapes

When two or more shapes overlap, the program can combine them: unite them into one, subtract one from another, keep only the common part, divide them into the overlap regions. There are two ways:

- the **Shape builder** (`B`): you drag across the overlap regions and choose, region by region, what to merge and what to delete;
- the commands of **Object ▸ Combine shapes**: one operation on the whole selection at once.

## The Shape builder

### How to use it

1. Choose the **Shape builder**: the `B` key, its button in the toolbar, **Tools ▸ Shape builder**, or **Object ▸ Combine shapes ▸ Shape builder**.
2. Click a fill, then `Shift`+click the fills that overlap it. The canvas shows the **regions**: each part covered by one particular set of shapes.
3. Then:
   - **merge**: drag across the regions to merge. They become a new shape, cut out of the original shapes;
   - **make a region its own shape**: click the region;
   - **delete**: `Alt`+drag across the regions (or choose **Delete** in the context bar and drag). The regions disappear from their shapes; a shape left empty disappears.

The new shape takes the thread and stitch settings of the shape on top in the **first** region you touched, and takes its place in the sewing order.

The Shape builder works only on closed, visible **fills**.

### The context bar

The bar shows «Shape builder · N shapes» and:

| Command | What it does |
|---|---|
| **Merge** / **Delete** | What dragging across regions does: merge them into one shape, or delete them |
| Divide | Every overlap region becomes its own shape |
| Unite (one shape from all) | Like **Object ▸ Combine shapes ▸ Unite** |
| Subtract | Like the menu command |
| Intersect | Like the menu command |
| Exclude | Like the menu command |

### Keys

| Action | How |
|---|---|
| Choose a shape | Click the shape (outside the regions) |
| Add a shape | `Shift`+click |
| Merge regions | Drag across the regions |
| A region becomes its own shape | Click the region |
| Delete regions | `Alt`+drag |
| Clear the selection | Click on empty space |

## Object ▸ Combine shapes

Select two shapes or more: **the first one you click commands (A)**, the others undergo (B). If you select them with a box, the one highest in the **Sequence** commands. The same commands are in the fixed row at the top ([1.2](01-02-workspace.en.md#3-the-fixed-row)), with **Swap**: the first B commands and A undergoes, without clicking again. When you put the pointer on one of these buttons, on the canvas A has a solid blue outline with «A commands», the Bs a dashed orange outline with «B undergoes».

| Item | Result |
|---|---|
| **Unite** | A and the Bs become one shape, in place of the B highest in the Sequence |
| **Subtract** | Each B loses the part covered by A; **A stays** |
| **Intersect** | Each B keeps only the part covered by A; A goes |
| **Exclude** | A and the Bs become one shape made of the parts covered only once, in place of the B highest in the Sequence |
| **Divide into regions** | Every overlap region becomes an object of its own, styled like the shape on top in that region |
| **Shape builder** | Opens the tool described above (`B`) |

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

1. Press `E` and draw three circles overlapping a little, in a row.
2. Press `V` and select them all with a box.
3. **Object ▸ Combine shapes ▸ Unite**: the three circles become one cloud, a single fill.

The same with the Shape builder: press `B`, click one circle, `Shift`+click the other two, then drag across all the regions.

## Common mistakes

- **«The Shape builder shows no regions».** The selected shapes are not closed fills, or they do not overlap, or you selected only one: add the others with `Shift`+click.
- **«The result has the wrong colour».** The result keeps the look of the shape that undergoes (B): perhaps the other one was commanding. Undo, press **Swap** and do it again. In the Shape builder, the style comes from the first region touched: start the drag again from the region of the right colour.
- **«The result is empty».** With **Intersect**, A touches no B; with **Subtract**, A covers all the Bs.
- **«The Shape builder or Divide into regions does not work on a gradient or a clone».** Gradients, tartans and colour blends keep one shape for all their colours; linked clones follow their original. First remove the gradient, or unlink the clone (**Edit ▸ Unlink clone**).
