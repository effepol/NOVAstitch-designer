# 9.1 Colours and palettes

Every object of the design is sewn with a **thread**. A thread has a name, a colour and, if it comes from a thread chart, also a **brand** and a **code** (for example Madeira 1147). The design's threads are a list: several objects can use the same thread.

This page explains how to give objects a colour, how to choose threads from the manufacturers' thread charts and how to tidy up the threads in the **Thread colours** window. To fit the whole design to the spools you really have see [9.2](09-02-match-threads.en.md); for the thread weight see [9.3](09-03-thread-weight.en.md).

## Where the threads are

- **The bottom bar**: one swatch per thread, in sewing order. A click chooses the active colour and, if objects are selected, gives them that colour. It is explained in [1.2](01-02-workspace.en.md#10-the-bottom-bar).
- **The Selection panel**, **Thread** section: the thread of the selected objects.
- **The Thread colours window**: all the design's threads, with the thread charts and the tools to change them.

New objects are created with the active colour; if there is no active colour, with the design's first thread.

## The thread of the selected objects

In the **Selection** panel, the **Thread** section shows the thread's card (colour, name, brand and code, weight, stitches and metres), the design's threads as swatches, the **+** for more colours and the **Weight** row ([9.3](09-03-thread-weight.en.md)). If the selected objects have different threads, the program says so: pick one to give it to all.

### Step by step: giving a colour

1. Select the objects.
2. In the **Thread** section click the swatch of a design thread. The objects take that thread.
3. If the colour is not there yet, click the **+**: choose a colour of the **thread chart**, a **Custom** colour (picker or hex code, then **Use colour**) or one of the **Recent** ones.
4. The chosen colour becomes a thread of the design and the objects take it. If the design already has a thread with the same colour (and the same code), the program uses that one and does not make another.

The **+** of the bottom bar opens the same box: the new thread becomes the active colour.

## Thread charts

A **thread chart** is a manufacturer's list of threads, with name, code and colour. The program contains many; at the start **Madeira Rayon** is chosen.

- The button with the chart's name opens the list of charts: the search by brand, line and collection, **My threads** ([9.2](09-02-match-threads.en.md)), the **Recent** ones, the **Installed** ones (those of the **Thread Creator** too) and the others by brand. **Install palette (.gpl)…** adds one; **Create or edit a chart…** opens the **Thread Creator**; the charts to download are in **Preferences**, **Downloads** tab.
- **Name, code or #hex** searches the chart; **Nearest** shows the eight nearest colours, each with its ΔE; below, the grid of all the colours.
- The bin beside a **Thread Creator** chart asks first: «Delete “…”? The designs that use it do not change.»

The difference between two colours is the **ΔE** (CIEDE2000): below 1 «identical», below 3 «very close», below 6 «close», below 12 «similar», above «different».

## The Thread Creator

With the **Thread Creator** (**Tools ▸ Thread Creator**, or **Create or edit a chart…** at the foot of the chart list) you make a thread chart of your own, in the four steps of the other creators ([4.11](04-11-variety-creator.en.md)): **Open** (new, copied from another, from your threads, from the design's threads or from a `.gpl` file), **Colours** (the chart's name is the threads' brand; **Paste from a spreadsheet…** copies code, name and colour), **Try** on the threads of the open design and **Save** among the **Installed** ones.

## The Thread colours window

It opens from **Threads ▸ Thread colours…**, with a double click on a colour of the bottom bar or with the **Thread colours…** button. The design behind it updates at once; **Done** or `Esc` closes it.

### The parts of the window

![The Thread colours window, with its parts numbered](images/09-01-finestra-fili.en.png)

1. Threads, colour blocks, colour changes and metres of top thread; **Sort by sew order**.
2. The sequence strip: one block per colour change, as wide as its stitches; a click chooses the thread.
3. **Fit threads to** ([9.2](09-02-match-threads.en.md)).
4. The design's threads.
5. **Thread charts** and **My threads** ([9.2](09-02-match-threads.en.md)).
6. **Merge similar**, **Remove unused**, importing and exporting `.gpl` palettes.

### A row of the list

![A row of the thread list, enlarged](images/09-01-riga.en.png)

Two things about the row that the figure does not say: **Type** **Metallic** makes the work sheet say «special needle» and «silicone the thread»; the padlock keeps the spool when you fit the threads ([9.2](09-02-match-threads.en.md)). **Delete** is there only for an unused thread.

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

**Merge similar** with **ΔE <** (6 at the start, 1 to 30): of each group of close colours the most used thread stays, the others take its spool. A locked thread is not merged. **Remove unused** removes the threads no object uses. Merging can be undone: merged threads remember their colour, and **Revert all** or **Threads ▸ Revert fitted colours** put them back as they were ([9.2](09-02-match-threads.en.md#going-back-to-the-original-colours)).

The same commands are in the **Threads** menu: **Merge similar colours (ΔE < …)**, **Remove unused threads**, **Sort threads by sew order**.

## .gpl palettes

A `.gpl` palette is a file of colours (the palette format of GIMP and Ink/Stitch).

- **Threads ▸ Palette ▸ Import (.gpl)…**, or the «Import a .gpl palette as threads» icon at the bottom of the window: the palette's colours become threads of the design. Colours the design already has are skipped. The brand of the new threads is the palette's name. The program says how many threads it added.
- **Threads ▸ Palette ▸ Export (.gpl)…**, or the «Export the threads as a .gpl palette» icon: saves the design's threads, with name and code.

To add a palette as a thread chart, and not as design threads, use **Install palette (.gpl)…** in the list of charts.

## Example: a logo in Madeira colours

![The logo and the thread rows before and after the click](images/09-01-esempio-madeira.en.png)

1. Draw a circle and a rectangle ([3.3](03-03-shapes.en.md)).
2. Select the circle. In the **Thread** section click the **+**.
3. In the box, open the list of charts and choose **Madeira Rayon**. In the search field type `1147` and click the colour found. The circle takes that thread.
4. Select the rectangle and give it a custom colour: in the **+**, under **Custom**, type `#2050A0` and click **Use colour**.
5. Open **Threads ▸ Thread colours…**. Click the row of the blue thread: the chart column shows the nearest spool and its ΔE.
6. Click that spool: the thread takes the Madeira name, brand and code.
7. Click **Done**.

## Common mistakes

- **«I clicked a colour in the bottom bar and the objects changed colour».** They were selected. Undo with `Ctrl+Z`, clear the selection with `Esc` and click the colour again.
- **«After Merge similar I have fewer colours than expected».** The ΔE was too high. **Revert all** puts the colours back; lower the value and try again.
