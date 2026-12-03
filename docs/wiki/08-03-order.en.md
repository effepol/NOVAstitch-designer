# 8.3 Order and routes

The machine sews the objects one after the other, in the order of the **Sequence** ([8.1](08-01-sequence.en.md)): the first at the top is the first sewn. What is sewn later goes **on top of** what is sewn earlier. That is why the order decides what shows, how many colour changes there are and how many jumps and cuts the machine makes.

You change the order by hand, or the program does it with **Optimise**. The commands of the **Path ▸ Route** menu instead join lines and columns into one route, to remove jumps.

## Changing the order by hand

There are three ways:

- **drag** the row in the **Sequence** ([8.1](08-01-sequence.en.md#step-by-step-changing-the-order));
- select the objects and choose **Object ▸ Stitch order**;
- right-click an object: **Stitch order** is there too.

**Object ▸ Stitch order** has four items:

| Item | Key | What it does |
|---|---|---|
| **Sew last (to front)** | `Ctrl+Shift+]` | The selection goes to the end of the sequence: it is sewn last, on top of everything |
| **Sew later** | `Ctrl+]` | Every selected object moves after the unselected object that follows it |
| **Sew earlier** | `Ctrl+[` | Every selected object moves before the unselected object that precedes it |
| **Sew first (to back)** | `Ctrl+Shift+[` | The selection goes to the top of the sequence: it is sewn first, under everything |

The selected objects keep their order among themselves. The items are grey when nothing is selected. Every command is undone with `Ctrl+Z`.

## Optimising the order

**Optimise** reorders the whole design for fewer colour changes and less needle travel.

- The **Optimise** button in the design bar («Reorder to minimise colour changes and jumps (keeps stacking)»);
- **Stitch ▸ Optimise stitch order** («Fewer colour changes, jumps and trims»).

### Step by step

1. Click **Optimise**.
2. The program reorders the objects and says what it gained, for example: «Optimised: colour changes 5 → 2, travel 310 → 140 mm».
3. Check the result in the **Sequence** and in the stitch view (`2`). If you do not like it, `Ctrl+Z`.

### What does not change

**Optimise** does not change what lies on top of what. Two overlapping objects keep their order:

- if they have different threads;
- if they have the same thread but the order shows: different stitch types, or the upper one is a line, a satin, a manual-stitch object or an appliqué, or either has a stop after it.

The other objects of the same thread can be moved freely. The program keeps the same thread as long as possible and, within a thread, picks the nearest object. Two threads with the same colour, brand and code count as one colour.

Hidden objects go to the end, in their order.

## Automatic routes

The **Path ▸ Route** menu has three items. All of them open the **Route** window, each on its own tab: **Running stitch**, **Satin columns**, **Jumps**.

### Running stitch

**Auto-route running stitch…** (active only if a running-stitch line is among the selected objects): «One path through the selected running-stitch lines, sewn twice where it travels».

Lines with the same thread and the same settings become **one object**, in place of the first. Lines with a different thread or settings make a route of their own.

| Option | What it does | At first | Values |
|---|---|---|---|
| **Out and back** | «Redwork: every line sewn twice, once each way — one path, no jumps». The path ends where it began | off | on, off |

Off: «Lines are joined into as few paths as possible; where the route has to travel, it sews over a line twice.» The **Route** button runs it.

### Satin columns

**Auto-route satin columns…** (active only if a satin is among the selected objects): «One sewing order through the selected satins, cut where the route turns, running underpaths instead of jumps». «Running lines in the selection show where the route may travel.»

The result is a new group, in place of the columns.

| Option | What it does | At first | Values |
|---|---|---|---|
| **Trim** | «Trim between parts that do not touch, instead of a jump» | off | on, off |
| **Keep order** | «Keep the order of the selection — only split satins and add underpaths» | off | on, off |
| **Keep originals** | «Keep the original satins (hidden) to edit them later» | off | on, off |

### Jumps

**Jumps to running stitch…**: «Short jumps between objects of one colour become running stitches». Between two objects of the same thread, sewn one after the other, the program adds a running-stitch line from the end of the first to the start of the second. It does not do so after an object with **Trim after** or **Stop after**.

It applies to the selected objects, or to the whole design if nothing is selected. The button is **Convert jumps**.

| Option | What it does | At first | Values |
|---|---|---|---|
| **Shortest** | «Jumps shorter than this stay jumps (the machine sews through them anyway)» | 1 mm | 0 mm to **Longest** |
| **Longest** | «Longer jumps stay jumps and are trimmed» | 15 mm | **Shortest** to 100 mm |

The window remembers the options.

## Seeing the order

- **Start and end** and **Connections**, in the design bar, show where each object starts and ends and how it goes on to the next ([8.2](08-02-start-end.en.md)).
- **Needle path** shows the needle's route in the stitch view ([2.3](02-03-viewing.en.md#the-needle-path)).
- The bottom bar, with **Colour sequence**, gives each colour block a tint of its own ([2.3](02-03-viewing.en.md#the-stitch-colours)).

## Keys

| Action | Key |
|---|---|
| Sew last | `Ctrl+Shift+]` |
| Sew later | `Ctrl+]` |
| Sew earlier | `Ctrl+[` |
| Sew first | `Ctrl+Shift+[` |

## Example: a three-colour logo

1. Open a design whose colours alternate in the **Sequence**: red, blue, red, blue, and a black border.
2. Look at the colours in the bottom bar: there are several blocks of the same colour.
3. Click **Optimise**. The program says how many colour changes it removed.
4. In the **Sequence** the objects of the same colour are now together, where the overlaps allow it.
5. The black border must be sewn last: select it and press `Ctrl+Shift+]`.
6. Press `2` and turn on **Needle path** to check.

## Common mistakes

- **«Optimise does not put all the reds together».** A red object overlaps one of another colour: so as not to change what lies on top, it has to stay where it is.
- **«I pressed Sew later and the object moved one place only».** **Sew later** moves it one place; to send it to the end use **Sew last (to front)**.
- **«The outline disappeared under the fill».** It is sewn before the fill: move it after.
- **«Auto-route is grey».** There are no running-stitch lines in the selection (or satins, for the columns).
- **«Jumps to running stitch says there are no jumps».** «No jumps between 1 and 15 mm in the same thread»: the objects have different threads, or the jumps are shorter or longer than the limits.
