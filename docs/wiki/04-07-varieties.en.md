# 4.7 Stitch varieties, carving and Bisatin

A **variety** changes the stitch pattern of a tatami fill or a satin: the stitch lengths along the row and the shift from one row to the next. So the same fill can look smooth, like brickwork, zig-zag, rotating. A **carving** lines up the needle points of a tatami into a pattern, for an embossed design inside the fill; it is chosen in the same place as the varieties. **Bisatin** sews a wide satin column as two columns half as wide.

A variety never changes the density, the compensation or the underlay.

## Where it is

In the **Properties** panel, **Stitch options**, just above the **Underlay** section, there is the **Variety** row. It appears:

- for a **Tatami** fill (not for gradients and tartans);
- for a **satin**, except when it is over 3D foam: then the panel says «Variety and Bisatin are not available on a satin over foam.»

## Choosing a variety

The **Variety** row shows cards, each with a drawing of the stitches and the name. The first is **Normal**: no variety, the normal stitches. Click a card to use it; every choice is undone with `Ctrl+Z`.

| Variety | For | What it does |
|---|---|---|
| **Long-short** | tatami and satin | Stitches of 4 and 2 mm in turn, shifted by a third from one row to the next |
| **Brickwork** | tatami | 4 mm stitches: groups of six rows with the stitches lined up, each group shifted by half a stitch from the one before |
| **Multi-column** | tatami | 2 mm stitches, rows not shifted: the needle points form columns |
| **Flat** | tatami | 3.5 mm stitches, shifted by a third from one row to the next |
| **Rotating** | tatami | 4 mm stitches, with a shift that drops little by little from row to row, over twelve rows |
| **Zigzag** | tatami | 4 mm stitches, with a shift that goes and comes back over twelve rows: the needle points draw a zig-zag |

Going back to **Normal**, the tatami keeps the stitch length it has, and loses its carving if it had one. If the object's values match no variety, the panel says «Own values (not in the library)».

On a satin the variety decides where the stitches are split. It works on every satin wider than 2 mm (the column's width, without the compensation):

- in a column up to 2 mm wide the stitch stays whole;
- a stitch no longer than the variety's longest length is split once only: the variety's lengths are reduced in proportion to the stitch and no piece is shorter than 0.5 mm. For example **Long-short** on a 3 mm stitch: 2 + 1 mm and 1 + 2 mm, in turn from one stitch to the next;
- longer stitches are split on the variety's lengths.

## Carving

For a tatami, after the varieties, the **Variety** row has the heading **Carving** and five cards: **Diamonds**, **Waves**, **Chevrons**, **Bricks**, **Circles**. Each card shows a small picture of the stitches with that pattern. A carving lines up the tatami's needle points into the chosen pattern: the rows stay the tatami's, but where the needle points line up an embossed design shows.

Variety and carving are **one choice**: the tooltip on the **Carving** heading says «Needle points lined up into a pattern: an embossed look. Choosing a carving takes the variety away, and the other way round.»

- Choosing a carving removes the variety and **Random**.
- Choosing a variety or **Normal** removes the carving.
- The highlighted card is always the one in use: a variety, **Normal** or a carving.

With a carving chosen, **Carving size** appears under the cards, the size of the pattern:

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Carving size** | «Size of the pattern (1–40 mm)»: larger, larger diamonds, waves, circles… | 6 mm | 1 to 40 mm, in 0.5 mm steps |

Going from one carving to another the size stays the one you gave. With a carving the **Random** switch is not there: the pattern decides the needle points.

In earlier versions the carving was a separate field, **Carving**, in the tatami's options: that field is gone. A file with a carved tatami opens with that carving already chosen in the **Variety** row, with its size. The **Carved** card of the **Fill** group ([4.1](04-01-properties.en.md)) is still there: it makes a tatami with the **Diamonds** carving at 6 mm.

## Random

With **Random** on, lengths and shifts are random within two ranges:

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Length (mm)** min and max | Which lengths to choose from | 2.5 to 4.5 mm | 0.5 to 12 mm |
| **Shift** min and max | The shift from one row to the next, as a share of the length | 0 to 1 | 0 to 1 |
| **Seed** | The same seed always gives the same stitches | 1 | 1 to 9973 |

**New seed** gives another seed: other random stitches.

## Your own varieties

A variety is a `.json` file in the `varieta` folder of the program's data:

- Windows: `%APPDATA%\app.novastitch.designer\varieta\`
- Linux: `~/.config/app.novastitch.designer/varieta/`

**Open varieties folder** creates it if missing, with a `LEGGIMI.txt` file that explains the format, and opens it. After adding a file press **Reload**. A file that is not valid is skipped.

## Bisatin

For satins, below the varieties, there is **Bisatin (two columns)**: the column is split along its middle line into two columns half as wide. The first is sewn from start to end, the second on the way back, joined by a running stitch with no trim or jump. Each half has its own underlay and compensation, so the two halves overlap a little in the middle.

It is meant for wide columns, where the stitches of a normal satin would be too long.

## Example: an embossed diamond background

1. Select a tatami fill.
2. In the **Properties** panel, **Variety** row, under the **Carving** heading, click **Diamonds**.
3. In **Carving size** type `10`: 10 mm diamonds.
4. Press `3` for the realistic view and look at the pattern.
5. To remove the carving, click **Normal** or a variety.

## Example: a brickwork background

1. Select a tatami fill.
2. In the **Properties** panel, **Variety** row, click **Brickwork**.
3. Press `3` for the realistic view and look at the effect.
4. To go back to the normal fill, click **Normal**.

## Common mistakes

- **«I can't see the Variety row».** The object is not a tatami or a satin, it is a gradient or a tartan, or it is a satin over foam.
- **«I can't find the Carving field any more».** The carving is now chosen in the **Variety** row, under the **Carving** heading.
- **«I chose a variety and the carving disappeared».** That is intended: variety and carving are one choice.
- **«I can't see the carvings on the satin».** The carvings are for the tatami only.
- **«Long-short changes nothing on the satin».** The column is 2 mm wide or less: the stitches stay whole.
- **«I added my own file and it does not show».** Press **Reload**; if it still does not show, the file is not valid (check `LEGGIMI.txt`).
- **«Bisatin will not turn on».** The satin is over 3D foam.
