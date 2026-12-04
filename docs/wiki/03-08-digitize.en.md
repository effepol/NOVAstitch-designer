# 3.8 Digitize a picture

**Digitize a picture…** turns a picture (a logo, a drawing, a photo) into objects to embroider: fills, satin columns and lines, with their threads. It is a starting point: the result is checked and touched up with the tools of chapters 3 and 4.

It works best with logos and flat artwork. Photos can be handled, but the result is simpler than the original.

## Opening the window

In one of these ways:

- **File ▸ Digitize a picture…**;
- the **Digitize a picture** button in the toolbar;
- **File ▸ Open…** (`Ctrl+O`) or **File ▸ Import artwork or embroidery…** (`Ctrl+I`) choosing a picture (PNG, JPG, WEBP, BMP, GIF);
- dragging a picture onto the canvas and dropping it on the **Auto-digitize** zone;
- the **Auto-digitize this picture** button in the bar of a picture to trace ([1.4](01-04-files.en.md#pictures-to-trace)).

The **Auto-digitize image** window opens. If there is no picture yet, drag it into the window, paste it with `Ctrl+V` or with **Paste**, or press **Choose image…**.

![The Auto-digitize image window](images/03-08-digitalizza.en.png)

## How the window is laid out

- **On the left**, the settings tabs: **Style**, **Colours**, **Shapes**, **Lines**, **Stitches**, **AI**. A dot on a tab means something there differs from the starting values.
- **On the right**, the preview, with the tabs **Original**, **Regions**, **Shapes** and **Stitches**. Below the preview: how many objects (fills, satins, running), how many threads, how many stitches, the sewing time and the size; the ⚠ warns that the embroidery is larger than the hoop.
- **At the bottom**, the buttons.

Every change shows in the preview after a moment. The program remembers the settings for the next time.

## Step by step

1. **Style ▸ Output**: leave **Shapes** (fills, satin columns and lines).
2. **Style ▸ Preset**: choose the one closest to the picture: **Logo**, **Illustration**, **Line art**, **Photo** or **Pixel art**. Each preset starts from the starting values and changes the suitable ones.
3. **Style ▸ Size**: type the width (**W**) or the height (**H**) in mm; the other follows the picture's proportions. **Fit hoop** brings the picture to nine tenths of the hoop. The box says **fits hoop** or **larger than hoop**.
4. **Colours**: check the number of colours and the background (see below).
5. Look at the preview in the **Stitches** tab, in **Realistic** or **Stitch** view.
6. At the bottom choose **Add to design (centred)** or **Replace current design**, and press the **Add to design** (or **Replace design**) button.

The new objects come in at the centre of the hoop, with their threads, and stay selected. The program says how many objects and how many colours it created. With **Replace**, the design also takes the picture's name.

## The tabs

### Style

| Group | What it chooses |
|---|---|
| **Output** | **Shapes**; **Zig-zag photo** (the photo rendered with rows of zig-zag, denser or sparser); **Cross stitch** (explained in chapter 4) |
| **Preset** | Logo, Illustration, Line art, Photo, Pixel art |
| **Look** | **Outlines**: None, As drawn (the picture's own) or Even (all the same width). **Detail**: Bold, Normal or Fine. **Background**: Left out, Enclosed or Stitched. **Border** around the whole design (patches, stickers): None, Running or Satin |
| **Size** | W, H, **Fit hoop** |

With **Zig-zag photo**, **Row spacing**, **Angle**, **Contrast** and **Leave light** appear.

### Colours

- **Palette**: **Colours** (from 2 to 16, 6 at the start) and **Merge similar** (merges nearly identical colours). **Thread chart** replaces the picture's colours with the nearest threads of a chart; **Exact colours** keeps the picture's colours.
- **Background & left-out areas**: whether the background is stitched or not, and where it counts as background (at the edge, outside & holes, everywhere). **Review** opens the **Regions** preview: there a click on an area stitches it or leaves it out, `Alt`+click does the same with its whole colour.
- **Colours**: one row per colour. You can change the thread colour and the role: **Auto**, **Fill**, **Line** or **Omit**. **Pick on picture** lets you click the colours directly on the picture.
- **Sew order**: the arrows change the order of the colours; **Auto** goes back to the starting order, largest colour first.

### Shapes

How the picture is traced and cleaned up: resolution, noise, **Seamless** (neighbouring shapes touch, without gaps), corners, gradients, smoothing, minimum region, simplification, overlap between shapes.

### Lines

How the picture's lines (the ink strokes) are handled: maximum width, gaps to bridge, minimum length, which strokes become **Satin strokes** and which running-stitch **Hairlines**, and any **Extra lines** along the edges between colours.

### Stitches

The **Fill** method (Tatami, Flow, Curved, Contour, Spiral, Sunburst, Circular, Meander, Hilbert, Stipple), the **Density**, the **Underlay** and the **Direction** of the rows (per shape, from the picture, or fixed at an angle). Fills are explained in chapter 4.

### AI

Two aids that run on the computer, without the internet:

- **Objects**: **Select objects**, then click the parts of the picture (`Alt`+click or right button to exclude). You can keep only those, remove them, erase them from the picture or separate them.
- **Text**: **Find text** looks for lettering in the picture; the ticked lines are removed from the picture and added as real, editable embroidered lettering.

### Resetting

Below the tabs, **Reset** followed by the tab's name (for example **Reset style**) brings the open tab back to its starting values; **Reset all** starts again from the **Logo** preset.

## Example: a three-colour logo on a white background

1. **File ▸ Digitize a picture…** and choose the logo file.
2. **Style ▸ Preset**: **Logo**.
3. **Size**: W `90` mm.
4. **Colours**: set **Colours** to `4` (three colours plus the white background). Check that the **Background** is left out: in the **Regions** preview the white around the logo is marked as left out.
5. **Stitches** tab of the preview: check that the small letters have become satins and not fills.
6. **Add to design**.
7. Close the window, press `2` for the stitch view and touch up what is needed with the node tool.

## Common mistakes

- **«The result has too many tiny pieces».** Choose **Detail: Bold**, or raise the minimum region in the **Shapes** tab; reduce the **Colours**.
- **«The white background gets embroidered».** In the **Colours** tab turn on **Background**, or set the background colour to **Omit**.
- **«Two nearly identical colours became different threads».** Raise **Merge similar**, or reduce **Colours**.
- **«The embroidery is larger than the hoop».** The ⚠ under the preview says so: reduce W and H, or press **Fit hoop**.
- **«I lost the design that was there».** **Replace current design** was chosen: undo with `Ctrl+Z`.
- **«A photo does not come out well».** Try **Zig-zag photo**, or the **Photo** preset. Photos embroider less well than flat artwork.
