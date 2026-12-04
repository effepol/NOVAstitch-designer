# 6.3 Layered 3D

**Layered 3D** makes a raised column without foam: growing inner layers sewn one over the other, then the final layer that wraps them. From the column the program makes the inner layers by itself.

## How to make it

Select the object and, in the **Properties** panel, **Stitch options**, click the **Layered 3D** card, next to the satin cards (in the **Line** group; on closed shapes in the **Outline** group). A satin keeps its values (without the foam); any other object starts from the satin's starting values, so from a column 3 mm wide.

As for the satin, the column can be **a single line**, the centre line, with the width chosen in the panel, or **two rails**, with the width given by the distance between the rails ([4.4](04-04-satin.en.md)).

The layered 3D options take the place of the satin's.

## What it sews

In order:

1. **the core**, the narrowest layer, over an outline and two layers of zig-zag underlay (there and back);
2. the other inner layers, each wider than the one before;
3. **the final layer**, the whole column, which wraps everything.

The edges are staggered: each inner layer is narrower than the next by **Shrink per layer** (half on each side), so no stitch falls within 0.3 mm of a stitch of the layer before. Each layer starts where the one before ended.

## The options

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Width** | The width of the column. Single-line columns only | the satin's (3 mm) | 1 to 15 mm |
| **Stitch spacing** | The distance between the stitches of the layers: smaller is denser | the satin's (0.4 mm) | 0.2 to 1.5 mm |
| **Inner layers** | How many inner layers, plus the final one | 2 | 2 to 4 |
| **Core zig-zag** | Spacing of the core's zig-zag underlay: wider = higher | 3 mm | 0.5 to 8 mm |
| **Shrink per layer** | How much narrower each inner layer is than the next, both sides together. It does not go under 0.6 mm, to stagger the edges by 0.3 mm | 0.6 mm | 0.6 to 3 mm |
| **Inner layers' thread** | The thread the inner layers are sewn with | The object's own | the design's threads |

## The inner layers' thread

At the start all the layers are sewn with the object's thread. In **Inner layers' thread** you can choose another thread of the design: the thread you put in the machine for the inner layers. Then the inner layers are sewn with that thread, a colour change follows, and the final layer is sewn with the object's thread. The program suggests it for a metallic thread: «polyester under, the metallic only on top».

In the **Work sheet** (**File ▸ Print / PDF…**, `Ctrl+P`) a design with layered 3D has the **LAYERED 3D** box.

## Narrow columns

Under 6 mm the layers have no room to rise and the relief does not show. For a narrower column the **Issues** panel says «Layered 3D under 6 mm»: widen it or use a normal satin.

## Example: a raised column with metallic thread

1. Draw a line with the **Pen** ([3.2](03-02-pen.en.md)) and give it the metallic thread.
2. In the **Properties** panel, click the **Layered 3D** card.
3. **Width** `8` mm.
4. **Inner layers** `3`.
5. In **Inner layers' thread** choose a polyester thread of the design.
6. Press `2` for the stitch view: first the inner layers, then the colour change, then the final layer.

## Common mistakes

- **«The Issues panel says: Layered 3D under 6 mm».** The column is too narrow: widen it or use a normal satin.
- **«I can't see the Width option».** The column has two rails: the width is the distance between the rails.
- **«I can't set 5 layers».** There are 4 inner layers at most (and 2 at least).
- **«Shrink per layer does not go under 0.6».** Under 0.6 mm the edges of the layers would no longer be staggered by 0.3 mm.
- **«I can't find the thread I want in Inner layers' thread».** The list has the design's threads except the object's: add the thread to the design first.
- **«There is no colour change between the layers».** **Inner layers' thread** is **The object's own**.
