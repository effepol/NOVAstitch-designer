# 9.1 Colours and palettes

Every object of the design is sewn with a **thread**. A thread has a name, a colour and, if it comes from a thread chart, also a **brand** and a **code** (for example Madeira 1147). The design's threads are a list: several objects can use the same thread.

This page explains how to give objects a colour, how to choose threads from the manufacturers' thread charts and how to tidy up the threads in the **Thread colours** window. To fit the whole design to the spools you really have see [9.2](09-02-match-threads.en.md); for the thread weight see [9.3](09-03-thread-weight.en.md).

## Where the threads are

- **The bottom bar**: one swatch per thread, in sewing order. A click chooses the active colour and, if objects are selected, gives them that colour. It is explained in [1.2](01-02-workspace.en.md#10-the-bottom-bar).
- **The Selection panel**, **Thread** section: the thread of the selected objects.
- **The Thread colours window**: all the design's threads, with the thread charts and the tools to change them.

New objects are created with the active colour; if there is no active colour, with the design's first thread.

## The thread of the selected objects

Select one or more objects. In the **Selection** panel, the **Thread** section shows:

- with a single object, its thread's card: colour, name, brand and code (or «custom colour»), the weight («Thread No. 40»), how many stitches and metres it sews, and in which colour block. Beside it there are two buttons: **Show only this colour (dim the others)** ([2.3](02-03-viewing.en.md#only-the-active-colour)) and **Thread colours…**;
- the design's threads, as swatches. The swatch with the check mark is the objects' thread;
- the **+**: «More colours: thread charts, custom, recent»;
- the **Weight** row ([9.3](09-03-thread-weight.en.md)).

If the selected objects have different threads, the program says «… colours — pick one to give it to all.»

### Step by step: giving a colour

1. Select the objects.
2. In the **Thread** section click the swatch of a design thread. The objects take that thread.
3. If the colour is not there yet, click the **+**. A box opens with three parts:
   - **the thread chart**: click a colour;
   - **Custom**: choose a colour with the colour picker, or type the hex code (for example `#3366CC`), then click **Use colour**;
   - **Recent**: the colours chosen recently.
4. The chosen colour becomes a thread of the design and the objects take it. If the design already has a thread with the same colour (and the same code), the program uses that one and does not make another.

`Esc` closes the box, without clearing the selection.

The **+** of the bottom bar opens the same box: the new thread is added to the design and becomes the active colour.

## Thread charts

A **thread chart** is a manufacturer's list of threads, with name, code and colour. The program contains many; at the start **Madeira Rayon** is chosen.

At the top of the chart there is the button with the chart's name. A click opens the list:

- the field «Search … charts — brand, line, collection»;
- at the top **My threads** ([9.2](09-02-match-threads.en.md)) and the **Recent** charts, then the **Installed** ones, then the others, grouped by brand;
- a tag beside each chart says where it comes from: «IS Ink/Stitch · EN Embroidery Nerds · MD Madeira card»;
- **Install palette (.gpl)…** adds a chart from a `.gpl` file; it stays available for later designs too. The bin beside an installed chart removes it;
- the charts you make yourself with the **Thread Creator** are among the **Installed** ones too. The bin beside one of these asks first: «Delete “…”? The designs that use it do not change.»;
- **Create or edit a chart…** opens the **Thread Creator**. It is not there when the chart opens inside a window;
- if there are more charts to download, a line at the bottom says so («… more charts from Embroidery Nerds: download in Preferences…») and opens **Preferences**, **Downloads** tab. The same tab opens with **Help ▸ Optional downloads…**.

Below the chart's name:

- the **Name, code or #hex** field searches the chart. With a hex code it shows the colours nearest to it;
- the **Nearest** row: the eight chart colours nearest to the starting colour, each with its ΔE difference (smaller is more alike);
- the grid of all the colours. Hovering a colour shows name, brand, code and hex code underneath.

The difference between two colours is measured in **ΔE** (CIEDE2000). The program describes it like this: below 1 «identical», below 3 «very close», below 6 «close», below 12 «similar», above «different».

## The Thread Creator

With the **Thread Creator** you make a thread chart of your own. It opens from **Tools ▸ Thread Creator**, or with **Create or edit a chart…** at the foot of the chart list. It has the four steps of the other creators ([4.11](04-11-variety-creator.en.md)): **Open**, **Colours**, **Try** and **Save**.

1. **Open**: press **New chart**, or start from one that exists: **Copy of a chart…**, **From my threads…** or **From the design's threads**. **Open a file…** also opens a `.gpl` file.
2. **Colours**: the chart's name is the brand of the threads taken from it. Add, duplicate, remove and sort the colours. With **Paste from a spreadsheet…** you copy the code, name and colour columns from a spreadsheet.
3. **Try**: you see the threads of the open design and the nearest colour of the chart. **Use for the chosen thread** changes that thread in the design, with one Undo step.
4. **Save**: the chart goes among the **Installed** ones of the chart list. **Export .gpl…** saves it for other programs, only in the program installed on the computer.

## The Thread colours window

The window opens with:

- **Threads ▸ Thread colours…**;
- a double click on a colour of the bottom bar;
- the **Thread colours…** button of the bottom bar, or the **Thread colours** button at the bottom of the toolbar;
- the **Thread colours…** button in the thread's card, in the **Selection** panel.

While the window is open, the design behind it updates at once. **Done** or `Esc` closes it.

### The parts of the window

- **At the top**: how many threads, how many colour blocks, how many colour changes and how many metres of top thread. The **Sort by sew order** button («List threads in the order they are sewn»).
- **The sequence strip**: one block per colour change, as wide as its stitches, with the block's number. A click on a block chooses its thread.
- **The Fit threads to row**: it is explained in [9.2](09-02-match-threads.en.md).
- **On the left**, the list of the design's threads.
- **On the right**, two tabs: **Thread charts** and **My threads** ([9.2](09-02-match-threads.en.md)).
- **At the bottom**: **Merge similar**, **Remove unused**, importing and exporting `.gpl` palettes.

### A row of the list

A click on a row chooses the thread. From the left:

| Part | What it shows or does |
|---|---|
| **Swatch** | The colour, with the numbers of the blocks the thread is sewn in. A click opens the colour picker: «Edit colour» |
| **Name** | The thread's name; type it directly |
| **Hex code** | The colour as `#RRGGBB`; type it and press `Enter` |
| **Brand** and **Code** | The spool's brand and code |
| **Weight** | The list with the thread's weight number ([9.3](09-03-thread-weight.en.md)) |
| **Type** | **Standard** or **Metallic**. «Metallic thread: the work sheet says «special needle» and «silicone the thread»» |
| **Use** | Stitches and metres, and how many objects use it; or «unused» |
| **Chart** | The nearest colour in the chart on the right. «chart ✓» means the thread already is that colour; otherwise there is the code with its ΔE, and a click takes it: «Snap to …» |
| **Padlock** | «Lock: fitting keeps this spool» ([9.2](09-02-match-threads.en.md)) |
| **Crosshair** | **Select its objects** |
| **Arrows** | **Move up** and **Move down** in the list |
| **Duplicate** | Makes a copy of the thread, just below |
| **Merge…** | «Merge into another thread: its objects take that thread». The thread disappears |
| **Bin** | **Delete**. Only for unused threads: for a thread in use, «In use: merge it into another thread instead» |

The order of the list is the order of the threads, not the sewing order: that is changed in the **Sequence** ([8.1](08-01-sequence.en.md)).

### Changing a thread's colour

The colour is changed with the swatch or with the hex code. All the thread's objects change colour.

Brand and code name a real spool. If you move the colour a little (less than ΔE 1 from the spool's colour) they stay; if you move it further, the program removes them, because the colour is no longer the spool's. If you bring the colour back, they return.

### Replacing a thread with a chart colour

1. Click the thread's row in the list.
2. On the right, in the **Thread charts** tab, the program writes «Replace … with a chart colour».
3. Choose the chart and click a colour, in the **Nearest** row or in the grid.

The thread takes the spool's name, brand, code and colour. The previous colour is remembered: the chart column shows the previous colour, the arrow and the ΔE, with the **Back to the original colour** button.

With no thread chosen, a click on a colour says «Select a thread first».

### Merging, removing, sorting

| Option | What it does | At the start | Values |
|---|---|---|---|
| **Merge similar** with **ΔE <** | «Merge threads whose colours differ by less than this ΔE». Of each group of close colours the most used thread stays; the others take its spool and are sewn as one colour | 6 | 1 to 30 |
| **Remove unused** | Removes the threads no object uses | — | — |

The **ΔE <** value also applies to the menu command **Threads ▸ Merge similar colours (ΔE < …)**. A locked thread is not merged. Merging can be undone: merged threads remember their colour, and **Revert all** or **Threads ▸ Revert fitted colours** put them back as they were ([9.2](09-02-match-threads.en.md#going-back-to-the-original-colours)).

The same commands are in the **Threads** menu: **Merge similar colours (ΔE < …)**, **Remove unused threads**, **Sort threads by sew order**.

## .gpl palettes

A `.gpl` palette is a file of colours (the palette format of GIMP and Ink/Stitch).

- **Threads ▸ Palette ▸ Import (.gpl)…**, or the «Import a .gpl palette as threads» icon at the bottom of the window: the palette's colours become threads of the design. Colours the design already has are skipped. The brand of the new threads is the palette's name. The program says how many threads it added.
- **Threads ▸ Palette ▸ Export (.gpl)…**, or the «Export the threads as a .gpl palette» icon: saves the design's threads, with name and code.

To add a palette as a thread chart, and not as design threads, use **Install palette (.gpl)…** in the list of charts.

## Keys

| Action | How |
|---|---|
| Undo, in the **Thread colours** window | `Ctrl+Z` |
| Redo, in the **Thread colours** window | `Ctrl+Y` or `Ctrl+Shift+Z` |
| Confirm the hex code | `Enter` |
| Close the window or the colour box | `Esc` |

## Example: a logo in Madeira colours

1. Draw a circle and a rectangle ([3.3](03-03-shapes.en.md)).
2. Select the circle. In the **Thread** section click the **+**.
3. In the box, open the list of charts and choose **Madeira Rayon**. In the search field type `1147` and click the colour found. The circle takes that thread.
4. Select the rectangle and give it a custom colour: in the **+**, under **Custom**, type `#2050A0` and click **Use colour**.
5. Open **Threads ▸ Thread colours…**. Click the row of the blue thread: the chart column shows the nearest spool and its ΔE.
6. Click that spool: the thread takes the Madeira name, brand and code.
7. Click **Done**.

## Common mistakes

- **«I clicked a colour in the bottom bar and the objects changed colour».** They were selected. Undo with `Ctrl+Z`, clear the selection with `Esc` and click the colour again.
- **«The bin is grey».** The thread is used by some object: merge it into another thread with **Merge…**.
- **«I changed the colour and brand and code disappeared».** The colour moved away from the spool: the code was no longer true. Bring the colour back, or choose a spool from the chart.
- **«I click a chart colour and nothing happens».** No thread is chosen in the list: the program says «Select a thread first».
- **«After Merge similar I have fewer colours than expected».** The ΔE was too high. **Revert all** puts the colours back; lower the value and try again.
- **«I imported a palette and not all the colours arrived».** The colours the design already had were skipped.
