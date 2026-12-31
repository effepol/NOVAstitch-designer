# 4.7 Stitch varieties, carving and Bisatin

A **variety** changes the stitch pattern of a tatami fill or a satin: the stitch lengths along the row and the shift from one row to the next. So the same fill can look smooth, like brickwork, zig-zag, rotating. A **carving** lines up the needle points of a tatami into a pattern, for an embossed design inside the fill; it is chosen in the same place as the varieties. **Bisatin** sews a wide satin column as two columns half as wide.

A variety never changes the density, the compensation or the underlay.

## Where it is

In the **Properties** panel, **Stitch options**, just above the **Underlay** section, there is the **Variety** row. It appears:

- for a **Tatami** fill (not for gradients and tartans);
- for a **satin**, except when it is over 3D foam: then the panel says «Variety and Bisatin are not available on a satin over foam.»

## Choosing a variety

The **Variety** row shows the stitch picture of the variety in use and its name («Random», or «Own values (not in the library)» if the values match no variety). **Choose…** opens the **Variety** window: on the left **All of them**, **★ Favourites**, **Mine** and the families, at the top «Search by name or family», on the right a picture for each variety; the first is **Normal**, the normal stitches.

- Point at a picture: after a moment the object shows its stitches with that variety, without changing the design (not in the vector view).
- Click a picture to use the variety (`Ctrl+Z` undoes it); `Esc` closes and leaves everything as it was. The star ☆ puts it among the **Favourites**.

Under **Choose…**, **Favourites and last used** shows up to six varieties; **Create variety** opens the Variety Creator ([4.11](04-11-variety-creator.en.md)).

The long-standing varieties are **Long-short** (tatami and satin), **Brickwork**, **Flat**, **Rotating** and **Zigzag** (tatami). **Multi-column** can no longer be chosen, but a design that has it keeps it. Going back to **Normal**, the tatami keeps its stitch length and loses its carving if it had one.

On a satin the variety decides where the stitches are split, only in columns wider than 2 mm; no piece is shorter than 0.5 mm.

## The varieties by family

Besides the varieties above, the program has another 100, in eleven families: Plain, Weaves, Lines and waves, Geometric, Animals and skins, Earth and stone, Wood and plants, Water, air and fire, Metal and engineering, Borders, Figures. The boards show them as the **Variety** window does (in **All of them**, with the carvings at the end).

![The varieties for the tatami, as the Variety window shows them](images/04-07-tavola-tatami.en.png)

![The varieties for the satin](images/04-07-tavola-satin.en.png)

A ⚠ after the name is a warning, read at the foot of the window when you hover over the tile: **not for delicate fabrics** (a missing warning is not a guarantee), or **needs an area of at least 25 mm**. **Mirror** (6 mm stitches, so fewer stitches) and **Close-set**, **Rice**, **Basket**, **Talc** and **Double moss stitch** (more stitches than a normal tatami) change the density. Minimum sizes and uses are in the catalogue: **Help ▸ Variety catalogue (PDF)**, only in the program installed on the computer. Before a job, sew a test on the same fabric.

## Carving

For a tatami there are also five carvings: «Diamonds (carving)», «Waves (carving)», «Chevrons (carving)», «Bricks (carving)» and «Circles (carving)», in **All of them** after the varieties. A carving lines up the tatami's needle points into the pattern: where they line up an embossed design shows.

Variety and carving are **one choice**: choosing a carving removes the variety and **Random**, choosing a variety or **Normal** removes the carving. With a carving, **Carving size** appears, the size of the pattern: 6 mm at the start, 1 to 40 mm.

The old **Carving** field of the tatami's options is gone: a file with a carving opens with that carving already chosen in the **Variety** row.

## Random

With **Random** on, lengths (2.5 to 4.5 mm at the start) and shifts are random within two ranges; the same **Seed** always gives the same stitches, **New seed** gives others. Choosing a variety or **Normal** turns **Random** off.

## Your own varieties

You make a variety of your own with the **Variety Creator** ([4.11](04-11-variety-creator.en.md)) and then find it under **Mine**. Those who type the values by hand put a `.json` file in the `varieta` folder of the program's data: **Open varieties folder**, at the bottom of the window, creates it with a `LEGGIMI.txt` that explains the format; then press **Reload**. A file that is not valid is skipped.

## Bisatin

For satins, below the varieties, there is **Bisatin (two columns)**: the column is split along its middle line into two columns half as wide. The first is sewn from start to end, the second on the way back, joined by a running stitch with no trim or jump. Each half has its own underlay and compensation, so the two halves overlap a little in the middle.

It is meant for wide columns, where the stitches of a normal satin would be too long.

## Example: an embossed diamond background

![Before plain tatami, after 10 mm diamonds](images/04-07-esempio-rombi.en.png)

1. Select a tatami fill.
2. In the **Properties** panel, **Variety** row, press **Choose…** and click «Diamonds (carving)».
3. In **Carving size** type `10`: 10 mm diamonds.
4. Press `3` for the realistic view and look at the pattern.
5. To remove the carving, in **Choose…** click **Normal** or a variety.

## Common mistakes

- **«I can't see the Variety row».** The object is not a tatami or a satin, it is a gradient or a tartan, or it is a satin over foam.
- **«Long-short changes nothing on the satin».** The column is 2 mm wide or less: the stitches stay whole.
