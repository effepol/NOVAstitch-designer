# 3.9 Rebuild shapes from stitches

**Rebuild shapes from stitches…** turns the stitches of an embroidery back into real shapes: fills or outlines that can be re-stitched, resized or given another fill. It is meant above all for designs opened from a machine file (for example a DST), where every colour is a **Manual stitch** object: every node is a needle penetration, and those stitches cannot be recalculated.

## Opening the window

1. Select the objects to rebuild (for example the colours of an imported DST).
2. Open **Path ▸ Convert ▸ Rebuild shapes from stitches…**. The item is active only with a selection.

With a **Manual stitch** object selected, the same window also opens from the **rebuild shapes from the stitches…** link in the properties panel.

The **Rebuild shapes from stitches** window opens. On the right the preview shows the stitches in light grey and, on top, the rebuilt shapes in the colour of their thread.

## How it works

The program thickens the stitch lines until neighbouring rows touch and become one shape, then shrinks it back, removes the small bits and smooths the outline. Every change shows in the preview after a moment.

## The options

At the top, three presets:

| Preset | For what | Buffer | Inset | Smoothness | Threshold |
|---|---|---|---|---|---|
| **Filled areas** | Fills and satins with rows up to 0.6 mm apart | 0.3 mm | 0.3 mm | 0.3 mm | 10 mm² |
| **Open fills** | Light fills and wide rows, up to 1.2 mm apart | 0.6 mm | 0.6 mm | 0.4 mm | 10 mm² |
| **Closed lines** | Outlines and running stitch: only closed loops of stitches become shapes | 0.001 mm | 0 mm | 0.3 mm | 10 mm² |

**Filled areas** is chosen at the start. Then the fields, which can be changed one by one:

| Option | What it does | Values |
|---|---|---|
| **Buffer** | How much the stitch lines are thickened. Half the row spacing or more merges the rows of a fill into one shape | 0.001 to 2 mm |
| **Inset** | How much the shapes are shrunk back. Usually as much as the buffer, so the shapes keep their size | 0 to 5 mm |
| **Smoothness** | How far the outline may leave the stitches: more gives simpler, rounder paths | 0.01 to 5 mm |
| **Threshold** | Shapes and holes smaller than this area are left out | 0 to 100 mm² |
| **Stitch as** | **Fill** (an object that was already a fill keeps its settings) or **Outline** (a running stitch along the outlines) | Fill |
| **Keep original** | Adds the shapes and also keeps the stitched objects | off |

The program remembers Buffer, Inset, Smoothness and Threshold for the next time.

## Step by step

1. Select the objects and open the window.
2. Choose the preset closest to the embroidery.
3. Look at the preview and, at the bottom, how many shapes come out. If the fill stays striped, raise **Buffer** (and **Inset** with it).
4. Choose **Stitch as** and, to keep the original stitches too, turn on **Keep original**.
5. Press **Replace with shapes** (or **Add shapes**, with **Keep original** on).

Each object is replaced in its place in the sequence, with its thread; with **Keep original** the new shape comes right after the original object. The new objects stay selected and the program says how many shapes it rebuilt from how many objects. Everything is undone with a single `Ctrl+Z`.

The object's start and end points stay if they lie on the new shape, or within 2 mm of it.

## Example: redoing the fill of a DST

![The DST before and after Rebuild shapes from stitches](images/03-09-esempio-dst.en.png)

1. **File ▸ Open…** and choose the DST file: every colour is a **Manual stitch** object.
2. Select the background colour.
3. **Path ▸ Convert ▸ Rebuild shapes from stitches…**, preset **Filled areas**.
4. In the preview the shape is solid, without stripes: press **Replace with shapes**.
5. The background is now a fill: in the properties panel you can change the density and the angle of the rows, or resize it and the program recalculates the stitches.

## Common mistakes

- **«An object gave no shape».** At the bottom «try a larger buffer» appears: raise **Buffer**, or choose **Open fills**.
- **«The shape is striped».** The buffer is less than half the row spacing: raise it.
- **«The shape is bigger than the embroidery».** **Inset** is smaller than **Buffer**: make them equal.
- **«Small details are missing».** Lower **Threshold**; for more faithful outlines lower **Smoothness**.
- **«The button is greyed out».** No shape was rebuilt: check that the selected objects have stitches.
