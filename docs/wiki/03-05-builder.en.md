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
| Minus front | Like the menu command |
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

Select two or more objects and choose:

| Item | Result |
|---|---|
| **Unite** | One single shape, made of all of them |
| **Minus front** | The bottom shape (sewn first) minus all the others |
| **Intersect** | Only the part where they all overlap |
| **Exclude** | The parts where an odd number of shapes overlap (double overlaps become holes) |
| **Divide into regions** | Every overlap region becomes an object of its own, styled like the shape on top in that region |
| **Shape builder** | Opens the tool described above (`B`) |

What happens:

- **Unite**, **Minus front**, **Intersect** and **Exclude** replace the selected objects with **one** new object. Its name is the object's name plus the operation in brackets.
- The style (thread and stitch settings) comes from the **top** shape; with **Minus front**, from the bottom one.
- The result is a fill (an appliqué stays an appliqué). If the style comes from a satin or a line, the result takes the normal fill settings; a gradient, tartan or colour blend is removed.
- Satins and lines count too: a satin counts as the area of its column, a running-stitch line as a thin band.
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
- **«The result has the wrong colour».** The style comes from the top shape (with **Minus front**, from the bottom one). In the Shape builder, from the first region touched: start the drag again from the region of the right colour.
- **«The result is empty».** With **Intersect**, the shapes have no part in common to all of them.
- **«It does not work on a gradient or a clone».** Gradients, tartans and colour blends keep one shape for all their colours; linked clones follow their original. First remove the gradient, or unlink the clone (**Edit ▸ Unlink clone**).
