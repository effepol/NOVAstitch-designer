# 4.4 Satin

**Satin** sews dense stitches from one edge of a column to the other: borders, lettering, smooth and shiny outlines. A satin column is drawn with the **Satin column** tool (`S`), with **Freehand** ([3.3](03-03-shapes.en.md)) or in other ways explained in chapter 5; here are its settings.

A satin column can be made in two ways:

- **a single line**, the centre line: the width is chosen with the **Width** option;
- **two rails**, the two edges of the column: the width is the distance between the rails, and it changes along the column.

## The satin types

Select the column and, in the **Properties** panel, **Stitch options**, choose a card:

| Card | What it sews | Spacing it sets |
|---|---|---|
| **Satin** | Satin column — smooth, shiny borders and lettering | 0.4 mm |
| **Zig-zag** | Open zig-zag — light borders, tack-downs | 1.4 mm |
| **S-stitch** | Short slanted stitches in an S rhythm — a corded edge | 0.6 mm |
| **Blanket** | E-stitch / blanket stitch — appliqué edges | 2 mm |

On an object made of **a single line**, the **Zig-zag** card does not make a satin but a zig-zag line, with its own options: **Width** (0.5 to 8 mm, 2 mm at the start), **Spacing** (the length of one zig and one zag together), **Angle** (for spokes), **Pull comp.** and **Repeats**.

## The options

They apply to all four types. The starting values are Ink/Stitch's; the fabric preset can change some of them.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Density** | Three ready values for the spacing: **Open** 0.6 mm (light, flexible), **Normal** 0.4 mm (the standard), **Dense** 0.3 mm (full, shiny coverage). **Satin** only | — | — |
| **Width** | The width of the column. Single-line columns only | 3 mm | 0.5 to 12 mm |
| **Spacing** | The distance between stitches: smaller is denser | 0.4 mm | 0.2 to 2 mm |
| **Pull comp.** | Widens the column by this much in total (half per side), because the stitches pull the fabric in | 0 mm | |
| **Pull comp. %** | Widens the column by a share of its width | 0 % | |
| **Split above** | Splits stitches longer than this; 0 = off | 0 mm | from 0 mm |
| **Short stitch** | In tight curves every other stitch is shortened by this share, where stitches come closer than the distance | 15 %, 0.25 mm | 0–90 %, 0–2 mm |
| **Push comp.** | Pulls the column's ends in: satins push the fabric out where they start and end | 0 mm | 0 to 3 mm |
| **Texture** | Random width (wider **%+**, narrower **%−**) and random spacing (**%↔**) for a hand-made look; **Shuffle** gives another pattern | 0 | |
| **Direction** | The stitch direction guides: **Across** if there are none. **Edit** opens the **Directions** tool ([4.8](04-08-direction.en.md)) | | |
| **Reverse** | Sews the column the other way | off | |

Two-rail columns also have:

- **Swap rails**: swaps the first rail with the second;
- **Rail direction**: a rail drawn the other way twists the satin. **Auto** detects it; if a satin looks odd, set **As drawn**, **Reverse first**, **Reverse second** or **Reverse both** by hand.

### Splitting long stitches

In wide columns long stitches snag. With **Split above** above 0, longer stitches are split and these appear:

- **Split pattern**: where they are split: **Even** (the points line up), **Simple**, **Stagger 3**, **Stagger 4** (staggered from stitch to stitch), **Random**;
- **Split jitter**, only with **Even**, **Simple** and **Random**: moves every split point by up to this share of a split stitch (with **Random**: varies the length of the split stitches).

**Variety** and **Bisatin**, just above the underlay, are explained in [4.7](04-07-varieties.en.md).

### Colour stripes

The **Colour stripes** section, closed at the start, splits the column lengthwise into stripes of different threads. Each stripe has its thread and its relative width; **Stripe** adds one, the bin removes it. **Overlap** says how far each stripe reaches under its neighbour (0.2 mm at the start). **Split into stripes** replaces the column by one satin per stripe.

## The underlay

The underlay is sewn before the satin: it holds the fabric and lifts the stitches. The **Underlay** section has five ready choices:

| Choice | When |
|---|---|
| **Auto** | Chosen by the column's width and the fabric; the panel says the sizes used |
| **None** | Thin columns |
| **Centre** | Centre walk — narrow columns (under 2.5 mm) |
| **Edges** | Contour underlay — crisp edges (2.5 to 4 mm) |
| **Full** | Contour + zig-zag — wide columns, lofty look |

At the start the underlay is **None**. Outside **Auto** the parts can be set one by one: **Centre walk** with its **Walk** (how many passes and where across the width), **Run length**, **Contour** with **Contour inset**, **Zig-zag** with **ZZ spacing**, **ZZ inset** and **ZZ split**.

## Example: a 4 mm satin border

![The 4 mm satin border, with the panel rows](images/04-04-esempio-bordo.en.png)

1. Draw the column with the **Satin column** tool, or select a line and click the **Satin** card.
2. **Width** `4` mm, **Density**: **Normal**.
3. **Underlay**: **Edges**.
4. **Pull comp.** `0.2` mm if the fabric is soft.
5. Press `3` for the realistic view and check that the edges are crisp.

## Common mistakes

- **«I can't see the Width option».** The column has two rails: the width is the distance between the rails. Move them with **Edit nodes**.
- **«The satin twists halfway along the column».** One rail runs the other way: set **Rail direction** by hand.
- **«On the embroidery the column is narrower than the design».** Raise **Pull comp.**
- **«In wide columns the stitches are loose».** Give **Split above** a value, or use **Bisatin**.
- **«In tight curves the satin bunches up».** Check **Short stitch**.
- **«I chose Zig-zag and it is not a satin».** The object is a single line: it becomes a zig-zag line.
