# 9.3 Thread weight

The **thread weight** says how thick the thread is. In the program it is called **Weight** and is written as a number: **No. 40** is the normal embroidery thread, a higher number is a finer thread, a lower number a heavier thread. There are five weights: 75, 60, 40, 30 and 12. After 75 the lists also have a thread with a name: **Amann Serafil 200/2** ([below](#amann-serafil-2002)).

The weight matters because a fine thread covers less than a heavy one: with a No. 60 thread the stitches must lie closer, with a No. 30 thread further apart. The program does this by itself.

The weight new threads start with, with the table of spacings and needles, is explained in [1.3](01-03-new-design.en.md#the-thread-weight). This page explains the weight of each thread.

## The weight belongs to the thread

The weight belongs to the thread, not to the design. One design can hold a white No. 40, a red No. 40 and a red No. 60: the red No. 40 and the red No. 60 are two different threads.

The design's weight, in the **Design** panel, **Fabric & thread** section, **Thread** row, only applies to new threads («Weight of new threads.»). If you change it, the threads already there keep their weight. When the design's threads have different weights, the program lists them below the row, for example «The design's threads: Thread No. 60, Thread No. 40.».

## Where to change it

- **Selection panel**, **Thread** section, **Weight** row: the weight of the selected objects' thread. The thread's card, above, shows it as «Thread No. 40».
- **Thread colours window** ([9.1](09-01-colours.en.md#the-thread-colours-window)): in each row, the list with the weight number: «Thread weight — a heavier or finer thread than the design's gets its own spacing and counts by its thickness in the density map».

The two ways do not do the same thing:

- in the **Thread colours** window you change the thread: all the objects that use it take the new weight;
- in the **Selection** panel you change only the selected objects. If the thread is also used by other objects, the program makes a new identical thread (colour, brand, code) with the new weight, for the selection only: «Thread also used by … other objects: changing the weight makes a new thread for the selection only.». If the design already has an identical thread with that weight, it uses that one.

### Step by step

1. Select the objects.
2. In the **Selection** panel, **Thread** section, open the **Weight** list.
3. Choose **Thread No. 75**, **Thread Amann Serafil 200/2**, **Thread No. 60**, **Thread No. 40**, **Thread No. 30** or **Thread No. 12**.

If the selected objects have threads of different weights, the list shows **Mixed weights**: the choice brings them all to the same weight.

## The options

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Weight** (**Selection** panel) | «Thread weight (No. 40 = standard; higher = finer). It belongs to the thread: when other objects use it too, a new thread like it gets this weight» | the weight of the design's new threads; at the start No. 40 | 75, Amann Serafil 200/2, 60, 40, 30, 12 |
| The weight number (**Thread colours** window) | The thread's weight, for all its objects | as above | 75, Amann Serafil 200/2, 60, 40, 30, 12 |

## What the weight changes

**The stitch spacing.** When it calculates the stitches, the program multiplies the satin spacing ([4.4](04-04-satin.en.md)) and the row spacing of fills ([4.5](04-05-tatami.en.md)) by a number that depends on the weight of the object's thread:

| Weight | The spacing becomes |
|---|---|
| No. 75 | × 0.5 (denser) |
| Amann Serafil 200/2 | × 0.467 (7 % denser than No. 75) |
| No. 60 | × 0.875 |
| No. 40 | × 1 (as written) |
| No. 30 | × 1.25 |
| No. 12 | × 2 (more open) |

The value written in the stitch options does not change: the number of stitches does. With a No. 60 thread the object has more stitches, with a No. 12 thread about half the rows.

**The realistic view.** In the realistic view (`3`) each thread shows with its own thickness ([2.3](02-03-viewing.en.md#the-view-modes)).

**The density map.** Each thread counts by its thickness (chapter 10).

**Small lettering.** The program warns «Lettering too small for the thread» when the letters are smaller than the thread allows:

| Weight | Smallest text (cap height) |
|---|---|
| No. 75 | 2.5 mm |
| Amann Serafil 200/2 | 2.5 mm |
| No. 60 | 3 mm |
| No. 40 | 5 mm |
| No. 30 | 6.3 mm |
| No. 12 | 10 mm |

The check looks at the weight of the lettering's thread. The design checks are explained in chapter 10.

## Amann Serafil 200/2

In the weight lists, after No. 75, there is **Amann Serafil 200/2**: the **Selection** panel reads «Thread Amann Serafil 200/2», the **Thread colours** window «Amann Serafil 200/2». It is a fine thread like No. 75, sewn a little denser: the spacing becomes × 0.467, 7 % denser than No. 75.

For this thread the file keeps weight 75, and beside it the name and its number: so the design sews the same even where the list changes, and a program that does not know the name reads a No. 75 thread. Needle 60/8, smallest text 2.5 mm. If you give a Serafil thread a weight number, it becomes a thread of that weight, without the name.

## Example: small lettering in fine thread

![The 4 mm lettering, the warning and the No. 60 thread row](images/09-03-esempio-filo-fine.en.png)

1. Write a lettering 4 mm high ([7.1](07-01-text.en.md)), with a No. 40 thread.
2. In the **Issues** tab of the left panel «Lettering too small for the thread» appears: the No. 40 thread needs 5 mm.
3. Open **Threads ▸ Thread colours…**: in the row of the lettering's thread, in the weight list (**wt**), choose **60**. A selected lettering has no **Thread** section in the panel: a lettering's weight is changed here.
4. The weight belongs to the thread: if the same thread is also used by other objects, they become No. 60 too. If you don't want that, first give the lettering a colour of its own.
5. The warning disappears: the No. 60 thread needs 3 mm. The lettering's spacing becomes denser by itself.

## Common mistakes

- **«I changed the weight in the Design tab but the threads do not change».** That weight only applies to new threads. For the threads already there use the **Selection** panel or the **Thread colours** window.
- **«I changed the weight of one object and the threads have a double colour».** The thread was also used by other objects: the program made a new thread with the new weight. That is right: on the machine they are two different spools.
- **«I changed the weight in the Thread colours window and many objects changed».** In the window you change the thread, so all its objects. To change only some objects use the **Selection** panel.
- **«The Spacing is always 0.4 mm but the stitches are denser».** The thread is finer than No. 40: the program multiplies the spacing when it calculates the stitches, the written value does not change.
- **«The satin in No. 12 thread is open».** That is right for such a heavy thread: the spacing is doubled. If you want it to cover more, lower the object's **Spacing** ([4.4](04-04-satin.en.md)).
