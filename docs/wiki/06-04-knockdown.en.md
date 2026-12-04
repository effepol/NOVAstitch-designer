# 6.4 Knockdown, cutwork and basting

Three jobs that go with the embroidery: the **knockdown**, a net that flattens pile fabrics before the embroidery; **cutwork**, which splits cut lines for the cutwork needles; **basting**, long stitches that hold fabric and stabiliser together.

## The knockdown

The knockdown is «a light net sewn first under the whole design: flattens the pile of towels, fleece and fur». This way the embroidery does not sink into the pile.

It opens with **Stitch ▸ Knockdown…**. The **Knockdown** window has two buttons at the top:

- **Whole design**: automatic, under everything, following every edit;
- **Under the selection**: an editable object under the selected objects.

The window opens on **Under the selection** if something is selected, otherwise on **Whole design**.

The whole design's knockdown can also be turned on from the **Design** panel, **Stitch processing** section, **Knockdown** row: the switch turns it on, next to it you read the net and the spacing (for example «crossed · 2 mm»), and **Edit…** opens the window on **Whole design**.

### Whole design

Turn on the **Knockdown** switch. The knockdown is a design setting: «Saved with the design and redone with every edit». Changes show at once; **Done** closes the window.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Reach** | How far the net reaches beyond the design | 2 mm | 0 to 15 mm |
| **Keep holes** | Leave the pile standing inside the design's holes (letter counters, gaps) | off | |
| **Net** | **Single**: one layer. **Crossed**: two layers crossing at 90°, for deep pile | Crossed | |
| **Spacing** | Row distance of the net: the program gives 1.5–2 mm for deep pile, 2–2.5 mm for medium | 2 mm | 0.5 to 6 mm |
| **Stitch length** | Long stitches lie over the loops (about 4 mm) | 4 mm | 1 to 8 mm |
| **Angle** | The angle of the net's rows | 45° | |
| **Colour** | Usually the fabric's colour, so the knockdown disappears. **Fabric** sets the fabric colour back | the fabric's colour | |

The net is sewn before the whole design (after the basting, if there is one), with a thread of its own, «Knockdown», in the chosen colour.

With the knockdown on, the **Auto** underlay of fills and satins gets lighter; for fills the panel says «Knockdown is on: the net is the underlay, so shapes only get an edge run.»

### Under the selection

It creates «an editable fill under the selection, sewn before it — reorder, reshape or recolour it like any object». Select the objects to knock down first, then open the window.

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Reach** | How far the knockdown reaches beyond the selection (negative: inside) | 1 mm | −50 to 50 mm |
| **Keep holes** | Leave the pile standing inside the design's holes | on | |
| **Corners** | Corner style of the grown outline: **Round**, **Mitre**, **Bevel** | Round | |
| **Mitre limit** | With **Mitre** corners: sharp mitred corners reaching further than this many times the reach are cut off | 5 | 0.1 to 50 |
| **Shape** | **Design**: follows the design. **Rectangle** or **Circle**: a shape around it, with the design cut out (an embossed look) | Design | |
| **Shape margin** | Margin between the design's outline and the rectangle / circle | 1 mm | 0 to 50 mm |
| **Shape corners** | The corners of the rectangle | Round | |
| **Cut out design** | Off: the whole rectangle / circle is flattened, the design included | on | |
| **Stitch length** | Long stitches lie over the loops; the rows are √3⁄2 of it apart, with a ±60° underlay (Ink/Stitch) | 3 mm | 0.5 to 10 mm |
| **Colour** | As above | the fabric's colour | |

**Shape margin**, **Shape corners** and **Cut out design** appear only with **Rectangle** or **Circle**. The program remembers these settings.

Press **Create knockdown**. The new object is called «Knockdown» («Knockdown (rectangle)», «Knockdown (circle)»), is sewn before the first selected object and stays selected. It uses a thread of the design with the same colour; if there is none, it adds one, «Knockdown».

## Cutwork

Cutwork needles are blades: each cuts only in its own range of directions. The program splits a cut line by direction, into one piece per needle.

The line must be a running stitch. There are two ways:

- **Path ▸ Cutwork segmentation** splits the selected lines;
- in the running-stitch options, the **Cutwork** section ([4.2](04-02-running.en.md#cutwork)) has the needle settings and the **Split for cutwork needles** button.

| Option | What it does | At the start |
|---|---|---|
| **Needle 1** … **Needle 4** | The needle's colour and the angles its knife cuts (0–180°; the same start and end leaves the needle out) | Needle 1: 112–157°, Needle 2: 158–23°, Needle 3: 22–68°, Needle 4: 67–113° |
| **By needle** | Sew all pieces of one needle together (fewer needle changes) | on |
| **Keep original** | Keep the line (hidden) to split it again | off |

Overlapping ranges give overlapping pieces. The settings apply to all lines and the program remembers them.

Each piece becomes a running-stitch line, with 1 mm stitches and no lock stitches, in its needle's colour: the program uses a thread of the design with that colour or adds one, «Cutwork needle 1» and so on. The program says how many pieces it made («Cutwork: 6 pieces, one colour per needle»). On a piece, the **Cutwork** section says which needle cuts it («Cut by needle 2.»).

## Basting

Basting is «long stitches sewn first to hold fabric and stabiliser together (floating, hard-to-hoop items)». It is chosen in **Stitch ▸ Basting**:

- **None**: no basting;
- **Box around the design**: a rectangle around the whole design;
- **Following the design**: a line around the outer outline of the design.

The same choice is in the **Design** panel, **Stitch processing** section, **Basting** row, with two more options:

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Distance** | How far the basting stays from the design | 6 mm | 0 to 40 mm |
| **Stitch length** | The length of the basting stitches | 5 mm | 2 to 10 mm |

The basting is a running stitch and is sewn before everything, even before the knockdown; then the thread is tied off and cut. It is sewn in the knockdown's colour, if the knockdown is on, otherwise with the first object's thread. In the **Finished piece** view (`4`) the basting is not shown ([2.3](02-03-viewing.en.md#the-view-modes)).

## Example: a towel

1. **Stitch ▸ Basting ▸ Box around the design**.
2. Clear the selection (`Esc`) and choose **Stitch ▸ Knockdown…**: the window opens on **Whole design**.
3. Turn on **Knockdown**.
4. **Net**: **Crossed**; **Spacing** `2` mm.
5. Check that the **Colour** is the fabric's, or press **Fabric**.
6. **Done**.
7. Press `2` for the stitch view: first the basting, then the net, then the design.

## Common mistakes

- **«The Create knockdown button is grey».** Nothing is selected: the window says «Select the objects to knock down first.»
- **«The knockdown window has no Create button».** **Whole design** is chosen: there the knockdown is automatic and you close it with **Done**.
- **«The knockdown net shows».** The **Colour** is not the fabric's: press **Fabric**.
- **«The letters are full of net».** Turn on **Keep holes**.
- **«Cutwork segmentation is grey».** There is no running-stitch line in the selection.
- **«After splitting the original line is gone».** Turn on **Keep original** before splitting: the line stays, hidden.
- **«I can't see the basting in the view».** The **Finished piece** view is on (`4`).
